import type Stripe from "stripe";
import type {OrderService} from "../order/order.service.js";
import {BadRequestError} from "../shared/errors/http.errors.js";
import type {PaymentGateway} from "./payment.gateway.js";
import {logger} from "../shared/logging/logger.js";

export class PaymentService {
    constructor(
        private readonly paymentGateway: PaymentGateway,
        private readonly orderService: OrderService,
    ) {}

    async handleWebhook(rawBody: Buffer, signature: string | undefined): Promise<void> {
        const event = this.paymentGateway.parseWebhookEvent(rawBody, signature);

        if (!event) {
            logger.child({module: "payment"}).warn("Vigane Stripe'i allkiri");
            throw new BadRequestError("Vigane Stripe'i allkiri");
        }

        switch (event.type) {
            case "checkout.session.completed":
                if (event.data.object.payment_status === "paid") {
                    await this.markPaid(event.data.object);
                }
                break;

            case "checkout.session.async_payment_succeeded":
                await this.markPaid(event.data.object);
                break;
            case "checkout.session.expired":
            case "checkout.session.async_payment_failed":
                await this.expire(event.data.object.client_reference_id);
                break;
        }
    }

    private async markPaid(session: Stripe.Checkout.Session): Promise<void> {
        if (session.client_reference_id && typeof session.payment_intent === "string") {
            await this.orderService.markPaid(session.client_reference_id, session.payment_intent);
        }
    }
    private async expire(orderId: string | null): Promise<void> {
        if (orderId) {
            await this.orderService.expire(orderId);
        }
    }
}
