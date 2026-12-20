import request from "supertest";
import {beforeEach, describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {buyPaidTickets} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {pool} from "../../src/db/index.js";
import {mockStripeCheckout, mockStripeRefund} from "../helpers/stripe.js";

describe("/api/tickets/:id/cancel", () => {
    beforeEach(() => {
        mockStripeCheckout();
    });
    it("tagastab 401, kui kasutaja ei ole sisse logitud", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`);

        expect(response.status).toBe(401);
    });

    it("tagastab 400, kui pileti ID ei ole korrektne UUID", async () => {
        const attendee = await loginAs("attendee");

        const response = await request(app).post("/api/tickets/invalid-id/cancel").set("Cookie", attendee.cookie);

        expect(response.status).toBe(400);
    });

    it("tühistab ostja pileti ja tagastab raha Stripe'i kaudu", async () => {
        const {buyer, ticketType, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        const stripeSpy = mockStripeRefund();

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("cancelled");

        expect(stripeSpy).toHaveBeenCalledWith(
            {payment_intent: "pi_test", amount: 2500},
            {idempotencyKey: `refund-${tickets[0].id}`},
        );

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(0);
    });

    it("tagastab 404, kui kasutaja proovib tühistada teise kasutaja piletit", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        const otherBuyer = await loginAs("attendee");

        const response = await request(app)
            .post(`/api/tickets/${tickets[0].id}/cancel`)
            .set("Cookie", otherBuyer.cookie);

        expect(response.status).toBe(404);
    });

    it("lubab adminil tühistada teise kasutaja piletit", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        const admin = await loginAs("admin");
        mockStripeRefund();

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", admin.cookie);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("cancelled");
    });

    it("tagastab 409, kui pilet on juba tühistatud", async () => {
        const {buyer, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        mockStripeRefund();

        const firstResponse = await request(app)
            .post(`/api/tickets/${tickets[0].id}/cancel`)
            .set("Cookie", buyer.cookie);

        const secondResponse = await request(app)
            .post(`/api/tickets/${tickets[0].id}/cancel`)
            .set("Cookie", buyer.cookie);

        expect(firstResponse.status).toBe(200);
        expect(secondResponse.status).toBe(409);
    });

    it("tagastab 409, kui üritus on juba alanud", async () => {
        const {buyer, event, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query("UPDATE events SET starts_at = NOW() - INTERVAL '1 hour' WHERE id = $1", [event.id]);

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(409);
    });

    it("jätab pileti aktiivseks, kui Stripe'i refund ebaõnnestub", async () => {
        const {buyer, ticketType, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        mockStripeRefund().mockRejectedValue(new Error("Stripe maas"));

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(500);

        const ticketResult = await pool.query("SELECT status FROM tickets WHERE id = $1", [tickets[0].id]);
        expect(ticketResult.rows[0].status).toBe("active");

        const ticketTypeResult = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(ticketTypeResult.rows[0].sold).toBe(1);
    });

    it("tühistab samaaegsete päringute korral pileti ainult ühe korra", async () => {
        const {buyer, ticketType, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        mockStripeRefund();

        const responses = await Promise.all([
            request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie),
            request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie),
        ]);

        const statuses = responses.map((response) => response.status).sort();

        expect(statuses).toEqual([200, 409]);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(0);
    });
});
