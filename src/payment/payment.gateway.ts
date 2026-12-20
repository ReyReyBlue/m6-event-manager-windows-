import type Stripe from "stripe";
import {env} from "../config/env.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";

export type CheckoutItem = {
    name: string;
    priceCents: number;
    quantity: number;
};

const CHECKOUT_EXPIRES_IN_SECONDS = 30 * 60;

export class PaymentGateway {
    constructor(private readonly stripe: Stripe) {}

    async createCheckout(orderId: string, items: CheckoutItem[]): Promise<string> {
        const session = await this.stripe.checkout.sessions.create({
            mode: "payment",
            client_reference_id: orderId,
            line_items: items.map((item) => ({
                quantity: item.quantity,
                price_data: {
                    currency: "eur",
                    unit_amount: item.priceCents,
                    product_data: {name: item.name},
                },
            })),
            expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_EXPIRES_IN_SECONDS,
            success_url: `${env.FRONTEND_URL}/?payment=success`,
            cancel_url: `${env.FRONTEND_URL}/?payment=cancelled`,
        });

        if (!session.url) {
            throw new UnexpectedError("Stripe ei tagastanud makselehe aadressi");
        }

        return session.url;
    }

    async refund(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<void> {
        await this.stripe.refunds.create({payment_intent: paymentIntentId, amount: amountCents}, {idempotencyKey});
    }

    parseWebhookEvent(rawBody: Buffer, signature: string | undefined): Stripe.Event | undefined {
        if (!signature) {
            return undefined;
        }

        try {
            return this.stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
        } catch {
            return undefined;
        }
    }
}
