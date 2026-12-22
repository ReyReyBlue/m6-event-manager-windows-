import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {createEventAsOrganizer} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {expectMatchesContract} from "../helpers/contract.js";

describe("/api/events/:eventId/staff", () => {
    it("tagastab 401, kui kasutaja pole sisse loginud", async () => {
        const {event} = await createEventAsOrganizer();

        const response = await request(app).get(`/api/events/${event.id}/staff`);

        expect(response.status).toBe(401);
    });

    it("lubab korraldajal lisada enda üritusele turvatöötaja", async () => {
        const {organizer, event} = await createEventAsOrganizer();
        const security = await loginAs("security");

        const response = await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        expect(response.status).toBe(201);
        expectMatchesContract(response, "post", "/api/events/{eventId}/staff");
        expect(response.body).toHaveLength(1);
        expect(response.body[0]).toMatchObject({
            userId: security.user.id,
            email: security.user.email,
        });
        expect(response.body[0].addedAt).toBeDefined();
    });

    it("tagastab 409, kui lisatav kasutaja pole turvatöötaja", async () => {
        const {organizer, event} = await createEventAsOrganizer();
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: attendee.user.email});

        expect(response.status).toBe(409);
    });

    it("tagastab 409, kui turvatöötaja on juba üritusele lisatud", async () => {
        const {organizer, event} = await createEventAsOrganizer();
        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        const response = await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        expect(response.status).toBe(409);
    });

    it("tagastab 404, kui e-posti aadressiga kasutajat ei eksisteeri", async () => {
        const {organizer, event} = await createEventAsOrganizer();

        const response = await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: "puuduv-kasutaja@test.ee"});

        expect(response.status).toBe(404);
    });

    it("tagastab 403, kui teine korraldaja proovib ürituse turvatöötajaid hallata", async () => {
        const {event} = await createEventAsOrganizer();
        const otherOrganizer = await loginAs("organizer");

        const response = await request(app).get(`/api/events/${event.id}/staff`).set("Cookie", otherOrganizer.cookie);

        expect(response.status).toBe(403);
    });

    it("lubab korraldajal turvatöötaja eemaldada", async () => {
        const {organizer, event} = await createEventAsOrganizer();
        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        const response = await request(app)
            .delete(`/api/events/${event.id}/staff/${security.user.id}`)
            .set("Cookie", organizer.cookie);

        expect(response.status).toBe(204);

        const listResponse = await request(app).get(`/api/events/${event.id}/staff`).set("Cookie", organizer.cookie);

        expect(listResponse.status).toBe(200);
        expect(listResponse.body).toHaveLength(0);
    });
});
