import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";

describe("OpenAPI documentation", () => {
    it("returns an OpenAPI 3.1 document", async () => {
        const response = await request(app).get("/api/openapi.json");

        expect(response.status).toBe(200);
        expect(response.body.openapi).toBe("3.1.0");
    });

    it("documents the required API paths", async () => {
        const response = await request(app).get("/api/openapi.json");

        expect(response.status).toBe(200);

        const requiredPaths = [
            "/api/auth/sign-in/social",
            "/api/auth/sign-out",
            "/api/me",
            "/api/public/events",
            "/api/public/events/{id}",
            "/api/events",
            "/api/events/{id}",
            "/api/public/events/{eventId}/ticket-types",
            "/api/events/{eventId}/ticket-types",
            "/api/events/{eventId}/ticket-types/{id}",
            "/api/events/{eventId}/staff",
            "/api/events/{eventId}/staff/{userId}",
            "/api/orders",
            "/api/orders/me",
            "/api/payments/webhook",
            "/api/tickets/{id}/cancel",
            "/api/tickets/{id}/qr",
            "/api/scan",
            "/api/admin/users",
            "/api/admin/users/{id}/role",
        ];

        for (const path of requiredPaths) {
            expect(response.body.paths).toHaveProperty(path);
        }
    });

    it("contains the required response schemas", async () => {
        const response = await request(app).get("/api/openapi.json");

        expect(response.status).toBe(200);

        const requiredSchemas = [
            "Event",
            "User",
            "Me",
            "PublicTicketType",
            "TicketType",
            "Staff",
            "Order",
            "Ticket",
            "Scan",
        ];

        for (const schema of requiredSchemas) {
            expect(response.body.components.schemas).toHaveProperty(schema);
        }
    });

    it("serves Scalar documentation as HTML", async () => {
        const response = await request(app).get("/api/docs");

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("text/html");
    });
});
