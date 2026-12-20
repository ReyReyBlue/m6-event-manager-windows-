import type Stripe from "stripe";
import {vi} from "vitest";
import {env} from "../../src/config/env.js";
import app from "../../src/app.js";
import {stripe} from "../../src/payment/stripe.js";
import request from "supertest";

export const CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test";

export function mockStripeCheckout() {
    return vi
        .spyOn(stripe.checkout.sessions, "create")
        .mockResolvedValue({url: CHECKOUT_URL} as unknown as Stripe.Response<Stripe.Checkout.Session>);
}

export function mockStripeRefund() {
    return vi
        .spyOn(stripe.refunds, "create")
        .mockResolvedValue({id: "re_test"} as unknown as Stripe.Response<Stripe.Refund>);
}

export function sendStripeWebhook(
    type: string,
    session: {client_reference_id: string; payment_status?: string; payment_intent?: string},
) {
    const payload = JSON.stringify({
        id: "evt_test",
        object: "event",
        type,
        data: {object: {object: "checkout.session", payment_status: "paid", payment_intent: "pi_test", ...session}},
    });
    const signature = stripe.webhooks.generateTestHeaderString({payload, secret: env.STRIPE_WEBHOOK_SECRET});

    return request(app)
        .post("/api/payments/webhook")
        .set("Content-Type", "application/json")
        .set("stripe-signature", signature)
        .send(payload);
}
