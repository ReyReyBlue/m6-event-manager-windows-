import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {loginAs} from "../helpers/auth.js";
import {eventBody} from "../helpers/factories.js";
import {expectMatchesContract} from "../helpers/contract.js";

describe("/api/admin/users", () => {
    it("tagastab 403, kui korraldaja proovib kasutajaid vaadata", async () => {
        const organizer = await loginAs("organizer");

        const response = await request(app).get("/api/admin/users").set("Cookie", organizer.cookie);

        expect(response.status).toBe(403);
    });

    it("admin näeb kõiki kasutajaid", async () => {
        const attendee = await loginAs("attendee");
        const organizer = await loginAs("organizer");
        const admin = await loginAs("admin");

        const response = await request(app).get("/api/admin/users").set("Cookie", admin.cookie);

        expect(response.status).toBe(200);
        expectMatchesContract(response, "get", "/api/admin/users");
        expect(response.body).toHaveLength(3);

        const ids = response.body.map((user: {id: string}) => user.id);

        expect(ids).toContain(attendee.user.id);
        expect(ids).toContain(organizer.user.id);
        expect(ids).toContain(admin.user.id);

        expect(response.body[0]).toHaveProperty("name");
        expect(response.body[0]).toHaveProperty("email");
        expect(response.body[0]).toHaveProperty("role");
        expect(response.body[0]).not.toHaveProperty("sessions");
        expect(response.body[0]).not.toHaveProperty("accounts");
    });

    it("uus roll kehtib kohe ilma uuesti sisse logimata", async () => {
        const admin = await loginAs("admin");
        const attendee = await loginAs("attendee");

        const updateResponse = await request(app)
            .patch(`/api/admin/users/${attendee.user.id}/role`)
            .set("Cookie", admin.cookie)
            .send({role: "organizer"});

        expect(updateResponse.status).toBe(200);
        expect(updateResponse.body.role).toBe("organizer");

        const eventResponse = await request(app).post("/api/events").set("Cookie", attendee.cookie).send(eventBody());

        expect(eventResponse.status).toBe(201);
    });

    it("tagastab 400, kui roll on vigane", async () => {
        const admin = await loginAs("admin");
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .patch(`/api/admin/users/${attendee.user.id}/role`)
            .set("Cookie", admin.cookie)
            .send({role: "superadmin"});

        expect(response.status).toBe(400);
    });

    it("ei luba adminil enda rolli muuta", async () => {
        const admin = await loginAs("admin");

        const response = await request(app)
            .patch(`/api/admin/users/${admin.user.id}/role`)
            .set("Cookie", admin.cookie)
            .send({role: "organizer"});

        expect(response.status).toBe(409);
    });

    it("tagastab 404, kui kasutajat ei leita", async () => {
        const admin = await loginAs("admin");

        const response = await request(app)
            .patch(`/api/admin/users/${crypto.randomUUID()}/role`)
            .set("Cookie", admin.cookie)
            .send({role: "organizer"});

        expect(response.status).toBe(404);
    });

    it("pagineerib administraatori kasutajate nimekirja limit ja offset parameetritega", async () => {
        await loginAs("attendee");
        await loginAs("attendee");
        await loginAs("attendee");
        await loginAs("attendee");

        const admin = await loginAs("admin");

        const firstResponse = await request(app).get("/api/admin/users?limit=2").set("Cookie", admin.cookie);

        expect(firstResponse.status).toBe(200);
        expect(firstResponse.body).toHaveLength(2);

        const secondResponse = await request(app).get("/api/admin/users?limit=2&offset=2").set("Cookie", admin.cookie);

        expect(secondResponse.status).toBe(200);
        expect(secondResponse.body).toHaveLength(2);
    });

    it("tagastab 400, kui administraatori kasutajate pagineerimise parameetrid on vigased", async () => {
        const admin = await loginAs("admin");

        const tooMany = await request(app).get("/api/admin/users?limit=101").set("Cookie", admin.cookie);

        const invalid = await request(app).get("/api/admin/users?limit=abc").set("Cookie", admin.cookie);

        expect(tooMany.status).toBe(400);
        expect(invalid.status).toBe(400);
    });
});
