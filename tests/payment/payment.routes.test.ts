import request from "supertest";
import {beforeEach, describe, expect, it} from "vitest";
import app from "../../src/app.js";
import {pool} from "../../src/db/index.js";
import {createOnSaleEvent} from "../helpers/api.js";
import {loginAs} from "../helpers/auth.js";
import {orderBody} from "../helpers/factories.js";
import {mockStripeCheckout, sendStripeWebhook} from "../helpers/stripe.js";

describe("/api/payments/webhook", () => {
    beforeEach(() => {
        mockStripeCheckout();
    });

    async function createPendingOrder() {
        const {event, ticketTypes} = await createOnSaleEvent([{name: "Tavapilet", priceCents: 2500, capacity: 10}]);
        const buyer = await loginAs("attendee");

        const response = await request(app)
            .post("/api/orders")
            .set("Cookie", buyer.cookie)
            .send(orderBody(event.id, [{ticketTypeId: ticketTypes[0].id, quantity: 1}]));

        return {orderId: response.body.id, buyer};
    }

    it("tagastab 400, kui Stripe'i allkiri puudub", async () => {
        const response = await request(app)
            .post("/api/payments/webhook")
            .set("Content-Type", "application/json")
            .send(JSON.stringify({type: "checkout.session.completed"}));

        expect(response.status).toBe(400);
    });

    it("tagastab 400 võltsitud allkirja korral ja tellimus jääb pending-olekusse", async () => {
        const {orderId} = await createPendingOrder();

        const response = await request(app)
            .post("/api/payments/webhook")
            .set("Content-Type", "application/json")
            .set("stripe-signature", "invalid-signature")
            .send(JSON.stringify({type: "checkout.session.completed"}));

        expect(response.status).toBe(400);

        const result = await pool.query("SELECT status FROM orders WHERE id = $1", [orderId]);
        expect(result.rows[0].status).toBe("pending");
    });

    it("märgib tellimuse paid-olekusse ja piletid active-olekusse", async () => {
        const {orderId} = await createPendingOrder();

        const response = await sendStripeWebhook("checkout.session.completed", {
            client_reference_id: orderId,
            payment_status: "paid",
            payment_intent: "pi_test",
        });

        expect(response.status).toBe(200);
        expect(response.body).toEqual({received: true});

        const result = await pool.query(
            `SELECT orders.status AS order_status, orders.stripe_payment_intent_id,
                    tickets.status AS ticket_status
             FROM orders
             JOIN tickets ON tickets.order_id = orders.id
             WHERE orders.id = $1`,
            [orderId],
        );

        expect(result.rows).toHaveLength(1);
        expect(result.rows[0]).toMatchObject({
            order_status: "paid",
            stripe_payment_intent_id: "pi_test",
            ticket_status: "active",
        });
    });

    it("töötleb sama sündmust kaks korda edukalt", async () => {
        const {orderId} = await createPendingOrder();
        const session = {
            client_reference_id: orderId,
            payment_status: "paid",
            payment_intent: "pi_test",
        };

        const firstResponse = await sendStripeWebhook("checkout.session.completed", session);
        const secondResponse = await sendStripeWebhook("checkout.session.completed", session);

        expect(firstResponse.status).toBe(200);
        expect(secondResponse.status).toBe(200);

        const result = await pool.query("SELECT status FROM orders WHERE id = $1", [orderId]);
        expect(result.rows[0].status).toBe("paid");
    });

    it("jätab tellimuse pending-olekusse, kui makse staatus on unpaid", async () => {
        const {orderId} = await createPendingOrder();

        const response = await sendStripeWebhook("checkout.session.completed", {
            client_reference_id: orderId,
            payment_status: "unpaid",
            payment_intent: "pi_test",
        });

        expect(response.status).toBe(200);

        const result = await pool.query("SELECT status FROM orders WHERE id = $1", [orderId]);
        expect(result.rows[0].status).toBe("pending");
    });

    it("vastab 200, kui saabub muu sündmus, ega muuda tellimust", async () => {
        const {orderId} = await createPendingOrder();

        const response = await sendStripeWebhook("checkout.session.expired", {
            client_reference_id: orderId,
            payment_status: "paid",
            payment_intent: "pi_test",
        });

        expect(response.status).toBe(200);
        expect(response.body).toEqual({received: true});

        const result = await pool.query("SELECT status FROM orders WHERE id = $1", [orderId]);
        expect(result.rows[0].status).toBe("pending");
    });
});
