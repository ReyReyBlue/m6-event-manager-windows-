import request from "supertest";
import {beforeEach, describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {
    buyPaidTickets,
    createEventAsOrganizer,
    createOnSaleEvent,
    createPublishedEvent,
    createTicketType,
} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {eventBody, orderBody} from "../helpers/factories.js";
import {pool} from "../../src/db/index.js";
import {mockStripeCheckout, mockStripeRefund} from "../helpers/stripe.js";
import {ticketService} from "../../src/ticket/ticket.routes.js";
import {expectMatchesContract} from "../helpers/contract.js";

describe("/api/events/:eventId/ticket-types", () => {
    beforeEach(() => {
        mockStripeCheckout();
    });

    it("ei luba muuta piletitüübi kogust väiksemaks kui müüdud piletite arv", async () => {
        const {organizer, event, ticketTypes} = await createOnSaleEvent([
            {name: "Tavapilet", priceCents: 2500, capacity: 10},
        ]);
        const attendee = await loginAs("attendee");

        const orderResponse = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketTypes[0].id, quantity: 2}]));

        expect(orderResponse.status).toBe(201);

        const response = await request(app)
            .put(`/api/events/${event.id}/ticket-types/${ticketTypes[0].id}`)
            .set("Cookie", organizer.cookie)
            .send({name: "Tavapilet", priceCents: 2500, capacity: 1});

        expect(response.status).toBe(409);
    });

    it("ei luba kustutada piletitüüpi, millel on müüdud pileteid", async () => {
        const {organizer, event, ticketTypes} = await createOnSaleEvent([
            {name: "Tavapilet", priceCents: 2500, capacity: 10},
        ]);
        const attendee = await loginAs("attendee");

        const orderResponse = await request(app)
            .post("/api/orders")
            .set("Cookie", attendee.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketTypes[0].id, quantity: 1}]));

        expect(orderResponse.status).toBe(201);

        const response = await request(app)
            .delete(`/api/events/${event.id}/ticket-types/${ticketTypes[0].id}`)
            .set("Cookie", organizer.cookie);

        expect(response.status).toBe(409);
    });

    it("ei luba kustutada piletitüüpi, millel on tühistatud pileteid", async () => {
        const {organizer, event, ticketType, buyer, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        mockStripeRefund();

        const cancelResponse = await request(app)
            .post(`/api/tickets/${tickets[0].id}/cancel`)
            .set("Cookie", buyer.cookie);

        expect(cancelResponse.status).toBe(202);

        await ticketService.refund(tickets[0].id);

        const deleteResponse = await request(app)
            .delete(`/api/events/${event.id}/ticket-types/${ticketType.id}`)
            .set("Cookie", organizer.cookie);

        expect(deleteResponse.status).toBe(409);
    });

    it("tagastab 403, kui attendee proovib piletitüüpi luua", async () => {
        const {event} = await createEventAsOrganizer();
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post(`/api/events/${event.id}/ticket-types`)
            .set("Cookie", attendee.cookie)
            .send({name: "Tavapilet", priceCents: 2500, capacity: 100});

        expect(response.status).toBe(403);
    });

    it("tagastab 404, kui üritust ei eksisteeri", async () => {
        const organizer = await loginAs("organizer");
        const nonexistentId = crypto.randomUUID();

        const response = await request(app)
            .post(`/api/events/${nonexistentId}/ticket-types`)
            .set("Cookie", organizer.cookie)
            .send({name: "Tavapilet", priceCents: 2500, capacity: 100});

        expect(response.status).toBe(404);
    });

    it("tagastab 404, kui proovitakse muuta teise ürituse piletitüüpi", async () => {
        const organizer = await loginAs("organizer");

        const firstEventResponse = await request(app)
            .post("/api/events")
            .set("Cookie", organizer.cookie)
            .send(eventBody());

        const secondEventResponse = await request(app)
            .post("/api/events")
            .set("Cookie", organizer.cookie)
            .send(eventBody());

        const ticketType = await createTicketType(firstEventResponse.body.id, organizer.cookie);

        const response = await request(app)
            .put(`/api/events/${secondEventResponse.body.id}/ticket-types/${ticketType.id}`)
            .set("Cookie", organizer.cookie)
            .send({name: "Muudetud pilet", priceCents: 3000, capacity: 100});

        expect(response.status).toBe(404);
    });

    it("tagastab 409, kui tühistatud üritusele proovitakse piletitüüpi lisada", async () => {
        const {organizer, event} = await createPublishedEvent();

        await request(app).post(`/api/events/${event.id}/cancel`).set("Cookie", organizer.cookie);

        const response = await request(app)
            .post(`/api/events/${event.id}/ticket-types`)
            .set("Cookie", organizer.cookie)
            .send({name: "Tavapilet", priceCents: 2500, capacity: 100});

        expect(response.status).toBe(409);
    });

    it("tagastab korraldajale ürituse piletitüübid OpenAPI lepingu järgi", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        await createTicketType(event.id, organizer.cookie);

        const response = await request(app).get(`/api/events/${event.id}/ticket-types`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(200);
        expectMatchesContract(response, "get", "/api/events/{eventId}/ticket-types");
        expect(response.body).toHaveLength(1);
    });

    it("kustutab mustandi kustutamisel ka selle piletitüübid", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        await createTicketType(event.id, organizer.cookie);

        const response = await request(app).delete(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(204);

        const result = await pool.query("SELECT id FROM ticket_types WHERE event_id = $1", [event.id]);

        expect(result.rows).toHaveLength(0);
    });
});
