import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {createEventAsOrganizer, createPublishedEvent} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {eventBody} from "../helpers/factories.js";
import {pool} from "../../src/db/index.js";

describe("/api/events (haldus)", () => {
    it("tagastab 401, kui kasutaja pole sisse loginud", async () => {
        const response = await request(app).get("/api/events");

        expect(response.status).toBe(401);
    });

    it("loob korraldaja nimele uue ürituse mustandina", async () => {
        const {cookie, user} = await loginAs("organizer");

        const response = await request(app).post("/api/events").set("Cookie", cookie).send(eventBody());

        expect(response.status).toBe(201);
        expect(response.body).toMatchObject({status: "draft", organizerId: user.id});
    });

    it("tagastab 403, kui üritus kuulub teisele korraldajale", async () => {
        const {event} = await createEventAsOrganizer();
        const other = await loginAs("organizer");

        const response = await request(app).get(`/api/events/${event.id}`).set("Cookie", other.cookie);

        expect(response.status).toBe(403);
    });

    it("tagastab avaldatud ürituse kustutamisel 409", async () => {
        const {organizer, event} = await createPublishedEvent();

        const response = await request(app).delete(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(409);
    });

    it("tagastab 403, kui attendee proovib haldusroute'i kasutada", async () => {
        const attendee = await loginAs("attendee");

        const response = await request(app).get("/api/events").set("Cookie", attendee.cookie);

        expect(response.status).toBe(403);
    });

    it("tagastab korraldajale ainult tema enda üritused", async () => {
        const first = await createEventAsOrganizer();
        await createEventAsOrganizer();

        const response = await request(app).get("/api/events").set("Cookie", first.organizer.cookie);

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(1);
        expect(response.body[0].id).toBe(first.event.id);
    });

    it("tagastab adminile kõikide korraldajate üritused", async () => {
        const first = await createEventAsOrganizer();
        const second = await createEventAsOrganizer();
        const admin = await loginAs("admin");

        const response = await request(app).get("/api/events").set("Cookie", admin.cookie);

        expect(response.status).toBe(200);
        expect(response.body).toHaveLength(2);
        expect(response.body.map((event: {id: string}) => event.id)).toContain(first.event.id);
        expect(response.body.map((event: {id: string}) => event.id)).toContain(second.event.id);
    });

    it("tagastab 400, kui ürituse ID ei ole korrektne UUID", async () => {
        const organizer = await loginAs("organizer");

        const response = await request(app).get("/api/events/vale-id").set("Cookie", organizer.cookie);

        expect(response.status).toBe(400);
    });

    it("tagastab korraldajale tema enda ürituse", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        const response = await request(app).get(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(200);
        expect(response.body.id).toBe(event.id);
    });

    it("tagastab 404, kui üritust ei eksisteeri", async () => {
        const organizer = await loginAs("organizer");
        const nonexistentId = crypto.randomUUID();

        const response = await request(app).get(`/api/events/${nonexistentId}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(404);
    });

    it("tagastab 400, kui ürituse lõpp on enne algust", async () => {
        const organizer = await loginAs("organizer");

        const response = await request(app)
            .post("/api/events")
            .set("Cookie", organizer.cookie)
            .send(
                eventBody({
                    endsAt: "2026-12-01T18:00:00+02:00",
                }),
            );

        expect(response.status).toBe(400);
        expect(response.body.details).toHaveProperty("endsAt");
    });

    it("lubab korraldajal enda üritust muuta", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        const response = await request(app)
            .put(`/api/events/${event.id}`)
            .set("Cookie", organizer.cookie)
            .send(eventBody({title: "Muudetud kontsert"}));

        expect(response.status).toBe(200);
        expect(response.body.title).toBe("Muudetud kontsert");
    });

    it("lubab korraldajal enda mustandis ürituse kustutada", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        const response = await request(app).delete(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(204);
        expect(response.body).toEqual({});
    });

    it("kustutab mustandi kustutamisel ka selle piletitüübid", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        await pool.query(
            `INSERT INTO ticket_types (event_id, name, price_cents, capacity, sold)
             VALUES ($1, $2, $3, $4, $5)`,
            [event.id, "Tavapilet", 1000, 10, 0],
        );

        const response = await request(app).delete(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(204);

        const result = await pool.query("SELECT id FROM ticket_types WHERE event_id = $1", [event.id]);

        expect(result.rows).toHaveLength(0);
    });

    it("tagastab 404 pärast ürituse kustutamist", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        await request(app).delete(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        const response = await request(app).get(`/api/events/${event.id}`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(404);
    });

    it("lubab korraldajal enda ürituse avaldada", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        const response = await request(app).post(`/api/events/${event.id}/publish`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("published");
    });

    it("lubab korraldajal enda avaldatud ürituse tühistada", async () => {
        const {organizer, event} = await createPublishedEvent();

        const response = await request(app).post(`/api/events/${event.id}/cancel`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("cancelled");
    });

    it("tagastab 409, kui tühistatud üritust proovitakse uuesti avaldada", async () => {
        const {organizer, event} = await createPublishedEvent();

        await request(app).post(`/api/events/${event.id}/cancel`).set("Cookie", organizer.cookie);

        const response = await request(app).post(`/api/events/${event.id}/publish`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(409);
    });

    it("näitab avaldatud üritust avalikus nimekirjas", async () => {
        const {event} = await createPublishedEvent();

        const response = await request(app).get("/api/public/events");

        expect(response.status).toBe(200);
        expect(response.body.map((item: {id: string}) => item.id)).toContain(event.id);
    });
});
