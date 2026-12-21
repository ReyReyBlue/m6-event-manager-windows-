import request from "supertest";
import {beforeEach, describe, expect, it, vi} from "vitest";
import app from "../../src/app.js";
import {buyPaidTickets, createOnSaleEvent} from "../helpers/api.js";
import {pool} from "../../src/db/index.js";
import {loginAs} from "../helpers/auth.js";
import {orderBody} from "../helpers/factories.js";
import {mockStripeCheckout, mockStripeRefund, sendStripeWebhook} from "../helpers/stripe.js";
import {queuedJobs} from "../helpers/jobs.js";
import type {EventCancelledJob, RefundTicketJob} from "../../src/jobs/queues.js";
import {ticketService} from "../../src/ticket/ticket.routes.js";

beforeEach(() => {
    mockStripeCheckout();
});

describe("Ürituse tühistamine ja automaatsed tagasimaksed", () => {
    it("tühistab ürituse, lisab event-cancelled töö ja ei kutsu kohe Stripe'i", async () => {
        const {organizer, event} = await buyPaidTickets(2, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const stripeSpy = mockStripeRefund();

        const response = await request(app).post(`/api/events/${event.id}/cancel`).set("Cookie", organizer.cookie);

        expect(response.status).toBe(200);
        expect(response.body.status).toBe("cancelled");
        expect(stripeSpy).not.toHaveBeenCalled();

        const jobs = await queuedJobs<EventCancelledJob>("event-cancelled");
        expect(jobs).toContainEqual({eventId: event.id});
    });

    it("lisab iga aktiivse pileti kohta eraldi refund-ticket töö", async () => {
        const {event, tickets} = await buyPaidTickets(2, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        await ticketService.refundAllForEvent(event.id);

        const jobs = await queuedJobs<RefundTicketJob>("refund-ticket");

        for (const ticket of tickets) {
            expect(jobs).toContainEqual({ticketId: ticket.id});
        }
    });

    it("töötleb iga pileti tagasimakse eraldi", async () => {
        const {ticketType, tickets} = await buyPaidTickets(2, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const stripeSpy = mockStripeRefund();

        for (const ticket of tickets) {
            await ticketService.refund(ticket.id);
        }

        expect(stripeSpy).toHaveBeenCalledTimes(2);

        const ticketResult = await pool.query(
            "SELECT status FROM tickets WHERE order_id = (SELECT order_id FROM tickets WHERE id = $1)",
            [tickets[0].id],
        );

        expect(ticketResult.rows.every((row) => row.status === "cancelled")).toBe(true);

        const result = await pool.query("SELECT sold FROM ticket_types WHERE id = $1", [ticketType.id]);
        expect(result.rows[0].sold).toBe(0);
    });

    it("jätab ürituse avaldatuks, kui event-cancelled töö lisamine ebaõnnestub", async () => {
        const {organizer, event} = await buyPaidTickets(1, {
            name: "Tavapilet",
            priceCents: 2500,
            capacity: 10,
        });

        const {boss} = await import("../../src/jobs/boss.js");
        const sendSpy = vi.spyOn(boss, "send").mockRejectedValueOnce(new Error("Queue maas"));

        try {
            const response = await request(app).post(`/api/events/${event.id}/cancel`).set("Cookie", organizer.cookie);

            expect(response.status).toBe(500);

            const result = await pool.query("SELECT status FROM events WHERE id = $1", [event.id]);
            expect(result.rows[0].status).toBe("published");
        } finally {
            sendSpy.mockRestore();
        }
    });

    it("lisab hilinenud makse korral refund-tööd", async () => {
        const {organizer, event, ticketTypes} = await createOnSaleEvent([
            {
                name: "Tavapilet",
                priceCents: 2500,
                capacity: 10,
            },
        ]);

        const buyer = await loginAs("attendee");

        const orderResponse = await request(app)
            .post("/api/orders")
            .set("Cookie", buyer.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketTypes[0].id, quantity: 2}]));

        const orderId = orderResponse.body.id;

        const cancelResponse = await request(app)
            .post(`/api/events/${event.id}/cancel`)
            .set("Cookie", organizer.cookie);

        expect(cancelResponse.status).toBe(200);

        await sendStripeWebhook("checkout.session.completed", {
            client_reference_id: orderId,
            payment_status: "paid",
            payment_intent: "pi_late_test",
        });

        const ticketResult = await pool.query("SELECT id FROM tickets WHERE order_id = $1", [orderId]);
        const jobs = await queuedJobs<RefundTicketJob>("refund-ticket");

        for (const ticket of ticketResult.rows) {
            expect(jobs).toContainEqual({ticketId: ticket.id});
        }
    });
});
