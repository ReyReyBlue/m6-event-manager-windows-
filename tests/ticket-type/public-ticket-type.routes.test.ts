import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {createEventAsOrganizer, createPublishedEvent, createTicketType} from "../helpers/api.js";
import {expectMatchesContract} from "../helpers/contract.js";

describe("/api/public/events/:eventId/ticket-types (avalik)", () => {
    it("tagastab avaldatud ürituse piletitüübid koos alles olevate piletite arvuga", async () => {
        const {organizer, event} = await createPublishedEvent();

        await createTicketType(event.id, organizer.cookie, {capacity: 100});

        const response = await request(app).get(`/api/public/events/${event.id}/ticket-types`);

        expect(response.status).toBe(200);
        expectMatchesContract(response, "get", "/api/public/events/{eventId}/ticket-types");
        expect(response.body).toHaveLength(1);
        expect(response.body[0]).toMatchObject({
            name: "Tavapilet",
            priceCents: 2500,
            available: 100,
        });
    });

    it("ei väljasta avalikus vastuses capacity ega sold välju", async () => {
        const {organizer, event} = await createPublishedEvent();

        await createTicketType(event.id, organizer.cookie, {capacity: 100});

        const response = await request(app).get(`/api/public/events/${event.id}/ticket-types`);

        expect(response.status).toBe(200);
        expect(response.body[0]).not.toHaveProperty("capacity");
        expect(response.body[0]).not.toHaveProperty("sold");
    });

    it("tagastab mustandis ürituse piletitüüpide päringul 404", async () => {
        const {event} = await createEventAsOrganizer();

        const response = await request(app).get(`/api/public/events/${event.id}/ticket-types`);

        expect(response.status).toBe(404);
    });
});
