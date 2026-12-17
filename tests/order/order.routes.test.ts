import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {pool} from "../../src/db/index.js";
import {createEventAsOrganizer, createOnSaleEvent, createPublishedEvent, createTicketType} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {orderBody} from "../helpers/factories.js";

describe("/api/orders", () => {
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
        expect(response.body).toMatchObject({
            eventId: event.id,
            status: "paid",
            totalCents: 10000,
        });
        expect(response.body.tickets).toHaveLength(3);
        expect(response.body.tickets.every((ticket: {status: string}) => ticket.status === "active")).toBe(true);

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
});
