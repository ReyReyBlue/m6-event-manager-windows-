import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {createEventAsOrganizer, createPublishedEvent, createTicketType} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {eventBody} from "../helpers/factories.js";
import {pool} from "../../src/db/index.js";

describe("/api/events/:eventId/ticket-types", () => {
    it("lubab omanikul piletitüübi luua", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        const response = await request(app)
            .post(`/api/events/${event.id}/ticket-types`)
            .set("Cookie", organizer.cookie)
            .send({name: "Tavapilet", priceCents: 2500, capacity: 100});

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({
            eventId: event.id,
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 100,
            sold: 0,
        });
    });

    it("tagastab 403, kui teine korraldaja proovib piletitüüpi luua", async () => {
        const {event} = await createEventAsOrganizer();
        const other = await loginAs("organizer");

        const response = await request(app)
            .post(`/api/events/${event.id}/ticket-types`)
            .set("Cookie", other.cookie)
            .send({name: "Tavapilet", priceCents: 2500, capacity: 100});

        expect(response.status).toBe(403);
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

    it("kustutab mustandi kustutamisel ka selle piletitüübid", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        await createTicketType(event.id, organizer.cookie);

        const response = await request(app).delete(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(204);

        const result = await pool.query("SELECT id FROM ticket_types WHERE event_id = $1", [event.id]);

        expect(result.rows).toHaveLength(0);
    });

    it.todo("ei luba muuta piletitüübi kogust väiksemaks kui müüdud piletite arv");

    it.todo("ei luba kustutada piletitüüpi, millel on müüdud pileteid");
});
