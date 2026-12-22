import request from "supertest";
import {describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {pool} from "../../src/db/index.js";
import {buyPaidTickets} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {mockStripeCheckout} from "../helpers/stripe.js";
import {expectMatchesContract} from "../helpers/contract.js";

describe("/api/scan", () => {
    it("lubab turvatöötajal aktiivse pileti skannida ja salvestab skannija ning aja", async () => {
        mockStripeCheckout();

        const {organizer, event, tickets} = await buyPaidTickets(1, {
            name: "VIP",
            priceCents: 5000,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: event.id, code: tickets[0].code});

        expect(response.status).toBe(200);
        expectMatchesContract(response, "post", "/api/scan");
        expect(response.body).toMatchObject({
            ticketId: tickets[0].id,
            ticketType: "VIP",
        });
        expect(response.body.usedAt).toBeDefined();

        const result = await pool.query("SELECT status, scanned_by, used_at FROM tickets WHERE id = $1", [
            tickets[0].id,
        ]);

        expect(result.rows[0].status).toBe("used");
        expect(result.rows[0].scanned_by).toBe(security.user.id);
        expect(result.rows[0].used_at).not.toBeNull();
    });

    it("tagastab 409, kui pilet on juba kasutatud", async () => {
        mockStripeCheckout();

        const {organizer, event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        await pool.query("UPDATE tickets SET status = 'used', used_at = NOW() - INTERVAL '1 minute' WHERE id = $1", [
            tickets[0].id,
        ]);

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: event.id, code: tickets[0].code});

        expect(response.status).toBe(409);
        expect(response.body.error).toContain("Pilet on juba kasutatud");
    });

    it("lubab samaaegsetest skannimistest läbi ainult ühe", async () => {
        mockStripeCheckout();

        const {organizer, event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const security1 = await loginAs("security");
        const security2 = await loginAs("security");

        for (const security of [security1, security2]) {
            await request(app)
                .post(`/api/events/${event.id}/staff`)
                .set("Cookie", organizer.cookie)
                .send({email: security.user.email});
        }

        const responses = await Promise.all([
            request(app)
                .post("/api/scan")
                .set("Cookie", security1.cookie)
                .send({eventId: event.id, code: tickets[0].code}),
            request(app)
                .post("/api/scan")
                .set("Cookie", security2.cookie)
                .send({eventId: event.id, code: tickets[0].code}),
        ]);

        expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);

        const result = await pool.query("SELECT status FROM tickets WHERE id = $1", [tickets[0].id]);
        expect(result.rows[0].status).toBe("used");
    });

    it("tagastab 403, kui turvatöötaja pole üritusele lisatud", async () => {
        mockStripeCheckout();

        const {event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const security = await loginAs("security");

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: event.id, code: tickets[0].code});

        expect(response.status).toBe(403);
    });

    it("tagastab 409, kui pilet on tühistatud", async () => {
        mockStripeCheckout();

        const {organizer, event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        await pool.query("UPDATE tickets SET status = 'cancelled' WHERE id = $1", [tickets[0].id]);

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: event.id, code: tickets[0].code});

        expect(response.status).toBe(409);
        expect(response.body.error).toContain("Pilet on tühistatud");
    });

    it("tagastab 409, kui skannimine pole veel avatud", async () => {
        mockStripeCheckout();

        const {organizer, event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '7 days', ends_at = NOW() + INTERVAL '7 days 3 hours' WHERE id = $1",
            [event.id],
        );

        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: event.id, code: tickets[0].code});

        expect(response.status).toBe(409);
    });

    it("tagastab 404, kui pileti koodi ei leita", async () => {
        mockStripeCheckout();

        const {organizer, event} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${event.id}/staff`)
            .set("Cookie", organizer.cookie)
            .send({email: security.user.email});

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: event.id, code: "PUUDUV-PILET"});

        expect(response.status).toBe(404);
    });

    it("tagastab 409, kui pilet kuulub teisele üritusele", async () => {
        mockStripeCheckout();

        const first = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        const second = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [first.event.id],
        );

        const security = await loginAs("security");

        await request(app)
            .post(`/api/events/${first.event.id}/staff`)
            .set("Cookie", first.organizer.cookie)
            .send({email: security.user.email});

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: first.event.id, code: second.tickets[0].code});

        expect(response.status).toBe(409);
        expect(response.body.error).toContain("Pilet on teisele üritusele");
    });

    it("lubab administraatoril skannida ilma ürituse töötajaks lisamata", async () => {
        mockStripeCheckout();

        const {event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query(
            "UPDATE events SET starts_at = NOW() + INTERVAL '1 hour', ends_at = NOW() + INTERVAL '3 hours' WHERE id = $1",
            [event.id],
        );

        const admin = await loginAs("admin");

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", admin.cookie)
            .send({eventId: event.id, code: tickets[0].code});

        expect(response.status).toBe(200);
    });

    it("tagastab 401, kui kasutaja pole sisse loginud", async () => {
        const response = await request(app).post("/api/scan").send({
            eventId: crypto.randomUUID(),
            code: "TEST",
        });

        expect(response.status).toBe(401);
    });

    it("tagastab 403, kui kasutajal puudub security roll", async () => {
        const attendee = await loginAs("attendee");

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", attendee.cookie)
            .send({eventId: crypto.randomUUID(), code: "TEST"});

        expect(response.status).toBe(403);
    });

    it("tagastab 400, kui päringu andmed on vigased", async () => {
        const security = await loginAs("security");

        const response = await request(app)
            .post("/api/scan")
            .set("Cookie", security.cookie)
            .send({eventId: "vigane-uuid", code: ""});

        expect(response.status).toBe(400);
    });
});
