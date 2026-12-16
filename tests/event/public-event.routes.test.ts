import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {createEventAsOrganizer, createPublishedEvent} from "../helpers/api.js";

describe("/api/public/events", () => {
    it("näitab avalikus nimekirjas ainult avaldatud üritusi", async () => {
        const {event: publishedEvent} = await createPublishedEvent();

        const response = await request(app).get("/api/public/events");

        expect(response.status).toBe(200);
        expect(response.body.map((item: {id: string}) => item.id)).toContain(publishedEvent.id);
        expect(response.body).toHaveLength(1);
    });

    it("ei tagasta avalikus nimekirjas organizerId ega status välju", async () => {
        await createPublishedEvent();

        const response = await request(app).get("/api/public/events");

        expect(response.status).toBe(200);
        expect(response.body[0]).not.toHaveProperty("organizerId");
        expect(response.body[0]).not.toHaveProperty("status");
    });

    it("tagastab tühistatud ürituse päringul 404", async () => {
        const {organizer, event} = await createPublishedEvent();

        await request(app).post(`/api/events/${event.id}/cancel`).set("Cookie", organizer.cookie);

        const response = await request(app).get(`/api/public/events/${event.id}`);

        expect(response.status).toBe(404);
    });

    it("tagastab mustandis ürituse päringul 404", async () => {
        const {event} = await createEventAsOrganizer();

        const response = await request(app).get(`/api/public/events/${event.id}`);

        expect(response.status).toBe(404);
    });
});
