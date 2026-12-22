import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {loginAs} from "../helpers/auth.js";

describe("API turvalisus", () => {
    it("lisab turvapäised ja eemaldab X-Powered-By päise", async () => {
        const response = await request(app).get("/api/public/events");

        expect(response.headers["x-content-type-options"]).toBe("nosniff");
        expect(response.headers["x-powered-by"]).toBeUndefined();
    });

    it("lubab CORS-päringud lubatud frontend'i aadressilt", async () => {
        const response = await request(app).get("/api/public/events").set("Origin", "http://localhost:5173");

        expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
        expect(response.headers["access-control-allow-credentials"]).toBe("true");
    });

    it("ei luba CORS-päringuid võõralt aadressilt", async () => {
        const response = await request(app).get("/api/public/events").set("Origin", "https://example.com");

        expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("blokeerib POST-päringu võõralt Origin-aadressilt", async () => {
        const response = await request(app).post("/api/events").set("Origin", "https://example.com").send({});

        expect(response.status).toBe(403);
    });

    it("ei blokeeri lubatud Origin-aadressilt saabuvat POST-päringut CSRF-kontrolliga", async () => {
        const organizer = await loginAs("organizer");

        const response = await request(app)
            .post("/api/events")
            .set("Cookie", organizer.cookie)
            .set("Origin", "http://localhost:5173")
            .send({});

        expect(response.status).not.toBe(403);
    });

    it("lisab API vastusele X-Request-Id päise", async () => {
        const response = await request(app).get("/api/public/events");

        expect(response.headers["x-request-id"]).toBeDefined();
        expect(response.headers["x-request-id"]).not.toBe("");
    });

    it("säilitab kliendi saadetud X-Request-Id väärtuse", async () => {
        const response = await request(app).get("/api/public/events").set("X-Request-Id", "minu-id");

        expect(response.headers["x-request-id"]).toBe("minu-id");
    });

    it("tagastab 429, kui ühe minuti jooksul tehakse üle 100 API-päringu", async () => {
        let response;

        for (let i = 0; i < 101; i++) {
            response = await request(app).get("/api/public/events");
        }

        expect(response!.status).toBe(429);
    });

    it("tagastab 413, kui päringu keha ületab 10 KB", async () => {
        const response = await request(app)
            .post("/api/events")
            .send({data: "a".repeat(11 * 1024)});

        expect(response.status).toBe(413);
        expect(response.body.error).toBe("Päringu keha on liiga suur");
    });
});
