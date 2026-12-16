import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {loginAs} from "../helpers/auth.js";

describe("GET /api/me", () => {
    it("tagastab 401, kui kasutaja pole sisse loginud", async () => {
        const response = await request(app).get("/api/me");

        expect(response.status).toBe(401);
    });

    it("tagastab sisselogitud kasutaja koos rolliga", async () => {
        const {cookie, user} = await loginAs("organizer");

        const response = await request(app).get("/api/me").set("Cookie", cookie);

        expect(response.status).toBe(200);
        expect(response.body).toMatchObject({id: user.id, role: "organizer"});
    });
});
