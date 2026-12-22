import request from "supertest";
import {beforeEach, describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {buyPaidTickets} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {pool} from "../../src/db/index.js";
import {mockStripeCheckout, mockStripeRefund} from "../helpers/stripe.js";
import type {RefundTicketJob} from "../../src/jobs/queues.js";
import {queuedJobs} from "../helpers/jobs.js";
import {ticketService} from "../../src/ticket/ticket.routes.js";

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

    it("lisab ostja pileti tühistamise järjekorda ja tagastab 202", async () => {
        const {buyer, ticketType, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(202);

        const jobs = await queuedJobs<RefundTicketJob>("refund-ticket");
        expect(jobs).toContainEqual({ticketId: tickets[0].id});

        const ticketResult = await pool.query("SELECT status FROM tickets WHERE id = $1", [tickets[0].id]);
        expect(ticketResult.rows[0].status).toBe("active");

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(1);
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

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", admin.cookie);

        expect(response.status).toBe(202);

        const jobs = await queuedJobs<RefundTicketJob>("refund-ticket");
        expect(jobs).toContainEqual({ticketId: tickets[0].id});
    });

    it("tagastab 409, kui pilet on juba tühistatud", async () => {
        const {buyer, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query("UPDATE tickets SET status = 'cancelled' WHERE id = $1", [tickets[0].id]);

        const stripeSpy = mockStripeRefund();

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(409);
        expect(stripeSpy).not.toHaveBeenCalled();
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

        const stripeSpy = mockStripeRefund().mockRejectedValue(new Error("Stripe maas"));

        const response = await request(app).post(`/api/tickets/${tickets[0].id}/cancel`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(202);

        await expect(ticketService.refund(tickets[0].id)).rejects.toThrow("Stripe maas");

        expect(stripeSpy).toHaveBeenCalled();

        const ticketResult = await pool.query("SELECT status FROM tickets WHERE id = $1", [tickets[0].id]);
        expect(ticketResult.rows[0].status).toBe("active");

        const ticketTypeResult = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(ticketTypeResult.rows[0].sold).toBe(1);
    });

    it("tühistab samaaegsete refund-tööde korral pileti ainult ühe korra", async () => {
        const {ticketType, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        mockStripeRefund().mockImplementation(async () => {
            await new Promise((resolve) => setTimeout(resolve, 50));
            return {id: "re_test"} as never;
        });

        await Promise.all([ticketService.refund(tickets[0].id), ticketService.refund(tickets[0].id)]);

        const ticketResult = await pool.query("SELECT status FROM tickets WHERE id = $1", [tickets[0].id]);
        expect(ticketResult.rows[0].status).toBe("cancelled");

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(0);
    });

    it("ei tee Stripe'i refund'i, kui pilet on juba tühistatud", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query("UPDATE tickets SET status = 'cancelled' WHERE id = $1", [tickets[0].id]);

        const stripeSpy = mockStripeRefund();

        await expect(ticketService.refund(tickets[0].id)).resolves.toBeUndefined();

        expect(stripeSpy).not.toHaveBeenCalled();
    });
});

describe("/api/tickets/:id/qr", () => {
    beforeEach(() => {
        mockStripeCheckout();
    });

    it("tagastab 401, kui kasutaja ei ole sisse logitud", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const response = await request(app).get(`/api/tickets/${tickets[0].id}/qr`);

        expect(response.status).toBe(401);
    });

    it("tagastab omaniku aktiivsele piletile SVG QR-koodi", async () => {
        const {buyer, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const response = await request(app).get(`/api/tickets/${tickets[0].id}/qr`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("image/svg+xml");
        expect(response.body.toString("utf8")).toMatch(/^<svg/);
    });

    it("tagastab 404, kui kasutaja proovib vaadata teise kasutaja pileti QR-koodi", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        const otherBuyer = await loginAs("attendee");

        const response = await request(app).get(`/api/tickets/${tickets[0].id}/qr`).set("Cookie", otherBuyer.cookie);

        expect(response.status).toBe(404);
    });

    it("lubab adminil vaadata teise kasutaja pileti QR-koodi", async () => {
        const {tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });
        const admin = await loginAs("admin");

        const response = await request(app).get(`/api/tickets/${tickets[0].id}/qr`).set("Cookie", admin.cookie);

        expect(response.status).toBe(200);
        expect(response.headers["content-type"]).toContain("image/svg+xml");
        expect(response.body.toString("utf8")).toMatch(/^<svg/);
    });

    it("tagastab 409, kui pilet on tühistatud", async () => {
        const {buyer, tickets} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await pool.query("UPDATE tickets SET status = 'cancelled' WHERE id = $1", [tickets[0].id]);

        const response = await request(app).get(`/api/tickets/${tickets[0].id}/qr`).set("Cookie", buyer.cookie);

        expect(response.status).toBe(409);
    });
});
