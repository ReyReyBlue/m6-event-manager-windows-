import request from "supertest";
import {beforeEach, describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {pool} from "../../src/db/index.js";
import {createEventAsOrganizer, createOnSaleEvent, createPublishedEvent, createTicketType} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {orderBody} from "../helpers/factories.js";
import {CHECKOUT_URL, mockStripeCheckout} from "../helpers/stripe.js";
import {expectMatchesContract} from "../helpers/contract.js";

describe("/api/orders", () => {
    beforeEach(() => {
        mockStripeCheckout();
    });

    it("tagastab 401, kui kasutaja ei ole sisse logitud", async () => {
        const response = await request(app).post("/api/orders").send(orderBody(crypto.randomUUID(), []));

        expect(response.status).toBe(401);
    });

    it("loob tellimuse kolme piletiga", async () => {
        const {event, ticketTypes} = await createOnSaleEvent([
            {name: "Tavapilet", priceCents: 2500, capacity: 100},
            {name: "VIP", priceCents: 5000, capacity: 100},
        ]);
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(
                orderBody(event.id, [
                    {ticketTypeId: ticketTypes[0].id, quantity: 2},
                    {ticketTypeId: ticketTypes[1].id, quantity: 1},
                ]),
            );

        expect(response.status).toBe(201);
        expectMatchesContract(response, "post", "/api/orders");
        expect(response.body.checkoutUrl).toBe(CHECKOUT_URL);
        expect(response.body).toMatchObject({
            eventId: event.id,
            status: "pending",
            totalCents: 10000,
        });
        expect(response.body.tickets).toHaveLength(3);
        expect(response.body.tickets.every((ticket: {status: string}) => ticket.status === "pending")).toBe(true);

        const codes = response.body.tickets.map((ticket: {code: string}) => ticket.code);
        expect(new Set(codes).size).toBe(3);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = ANY($1)", [
            ticketTypes.map((ticketType: {id: string}) => ticketType.id),
        ]);

        expect(result.rows).toEqual(expect.arrayContaining([{sold: 2}, {sold: 1}]));
    });

    it("teeb ROLLBACK-i, kui kõiki pileteid ei ole piisavalt alles", async () => {
        const {event, ticketTypes} = await createOnSaleEvent([
            {name: "Tavapilet", priceCents: 2500, capacity: 100},
            {name: "VIP", priceCents: 5000, capacity: 1},
        ]);
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(
                orderBody(event.id, [
                    {ticketTypeId: ticketTypes[0].id, quantity: 2},
                    {ticketTypeId: ticketTypes[1].id, quantity: 2},
                ]),
            );

        expect(response.status).toBe(409);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketTypes[0].id]);

        expect(result.rows[0].sold).toBe(0);
    });

    it("tagastab 409, kui piletimüük ei ole avatud", async () => {
        const {event, organizer} = await createPublishedEvent();
        const ticketType = await createTicketType(event.id, organizer.cookie);
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 1}]));

        expect(response.status).toBe(409);
    });

    it("tagastab 404, kui üritus on mustand", async () => {
        const {event, organizer} = await createEventAsOrganizer();
        const ticketType = await createTicketType(event.id, organizer.cookie);
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 1}]));

        expect(response.status).toBe(404);
    });

    it("tagastab 404, kui piletitüüp kuulub teisele üritusele", async () => {
        const {event} = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 100}]);
        const {organizer: otherOrganizer, event: otherEvent} = await createEventAsOrganizer();
        const otherTicketType = await createTicketType(otherEvent.id, otherOrganizer.cookie);
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: otherTicketType.id, quantity: 1}]));

        expect(response.status).toBe(404);
    });

    it("näitab kasutajale ainult tema enda tellimusi koos piletitega", async () => {
        const {event, ticketTypes} = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);
        const buyerA = await loginAs("attendee");
        const buyerB = await loginAs("attendee");
        const body = orderBody(event.id, [{ticketTypeId: ticketTypes[0].id, quantity: 1}]);

        const orderA = await request(app).post("/api/orders").set("Cookie", buyerA.cookie).send(body);
        const orderB = await request(app).post("/api/orders").set("Cookie", buyerB.cookie).send(body);

        expect(orderA.status).toBe(201);
        expect(orderB.status).toBe(201);

        const response = await request(app).get("/api/orders/me").set("Cookie", buyerA.cookie);

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(1);
        expect(response.body[0]).toMatchObject({
            id: orderA.body.id,
            eventId: event.id,
            status: "pending",
        });
        expect(response.body[0].tickets).toHaveLength(1);
        expect(response.body[0].tickets[0].status).toBe("pending");
        expect(response.body.some((order: {id: string}) => order.id === orderB.body.id)).toBe(false);
    });

    it("müüb viimase pileti ainult ühele, kui kaks ostjat ostavad seda samal ajal", async () => {
        const {
            event,
            ticketTypes: [ticketType],
        } = await createOnSaleEvent([{capacity: 1}]);
        const buyerA = await loginAs("attendee");
        const buyerB = await loginAs("attendee");
        const body = orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 1}]);

        const responses = await Promise.all([
            request(app).post("/api/orders").set("Cookie", buyerA.cookie).send(body),
            request(app).post("/api/orders").set("Cookie", buyerB.cookie).send(body),
        ]);

        const statuses = responses.map((response) => response.status).sort();
        expect(statuses).toEqual([201, 409]);
    });

    it("saadab Stripe'ile tellimuse ID ja õiged hinnad", async () => {
        const stripeSpy = mockStripeCheckout();
        const {
            event,
            ticketTypes: [ticketType],
        } = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 2}]));

        expect(response.status).toBe(201);
        expect(stripeSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                client_reference_id: response.body.id,
                line_items: [
                    {
                        quantity: 2,
                        price_data: {
                            currency: "eur",
                            unit_amount: 2500,
                            product_data: {name: "Tavapilet"},
                        },
                    },
                ],
            }),
        );
    });

    it("vabastab broneeringu, kui Stripe'i Checkout Session'i loomine ebaõnnestub", async () => {
        const {
            event,
            ticketTypes: [ticketType],
        } = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);
        const attendee = await loginAs("attendee");

        mockStripeCheckout().mockRejectedValue(new Error("Stripe maas"));

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 2}]));

        expect(response.status).toBe(500);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(0);
    });

    it("tagastab 409, kui kasutajal on samale üritusele juba makse ootel tellimus", async () => {
        const {
            event,
            ticketTypes: [ticketType],
        } = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);
        const attendee = await loginAs("attendee");
        const body = orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 1}]);

        const firstResponse = await request(app).post("/api/orders").set("Cookie", attendee.cookie).send(body);

        const secondResponse = await request(app).post("/api/orders").set("Cookie", attendee.cookie).send(body);

        expect(firstResponse.status).toBe(201);
        expect(secondResponse.status).toBe(409);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(1);
    });

    it("lubab sama kasutaja sama ürituse kohta ainult ühe samaaegse ootel tellimuse", async () => {
        const {
            event,
            ticketTypes: [ticketType],
        } = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);
        const attendee = await loginAs("attendee");
        const body = orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 1}]);

        const responses = await Promise.all([
            request(app).post("/api/orders").set("Cookie", attendee.cookie).send(body),
            request(app).post("/api/orders").set("Cookie", attendee.cookie).send(body),
        ]);

        const statuses = responses.map((response) => response.status).sort();

        expect(statuses).toEqual([201, 409]);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(1);
    });

    it("tagastab 429, kui kasutaja teeb minutis üle 10 ostukatse", async () => {
        const attendee = await loginAs("attendee");

        let response;

        for (let i = 0; i < 11; i++) {
            response = await request(app).post("/api/orders").set("Cookie", attendee.cookie).send({});
        }

        expect(response!.status).toBe(429);
    });

    it("pagineerib kasutaja tellimuste nimekirja limit ja offset parameetritega", async () => {
        const attendee = await loginAs("attendee");

        for (let i = 0; i < 3; i++) {
            const {
                event,
                ticketTypes: [ticketType],
            } = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);

            const response = await request(app)
                .post("/api/orders")
                .set("Cookie", attendee.cookie)
                .send(orderBody(event.id, [{ticketTypeId: ticketType.id, quantity: 1}]));

            expect(response.status).toBe(201);
        }

        const firstResponse = await request(app).get("/api/orders/me?limit=2").set("Cookie", attendee.cookie);

        expect(firstResponse.status).toBe(200);
        expect(firstResponse.body).toHaveLength(2);

        const secondResponse = await request(app).get("/api/orders/me?limit=2&offset=2").set("Cookie", attendee.cookie);

        expect(secondResponse.status).toBe(200);
        expect(secondResponse.body).toHaveLength(1);
    });

    it("tagastab 400, kui tellimuste pagineerimise parameetrid on vigased", async () => {
        const attendee = await loginAs("attendee");

        const tooMany = await request(app).get("/api/orders/me?limit=101").set("Cookie", attendee.cookie);

        const invalid = await request(app).get("/api/orders/me?limit=abc").set("Cookie", attendee.cookie);

        expect(tooMany.status).toBe(400);
        expect(invalid.status).toBe(400);
    });
});
