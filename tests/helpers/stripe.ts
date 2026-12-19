import type Stripe from "stripe";
import {vi} from "vitest";
import {stripe} from "../../src/payment/stripe.js";

export const CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test";

export function mockStripeCheckout() {
    return vi
        .spyOn(stripe.checkout.sessions, "create")
        .mockResolvedValue({url: CHECKOUT_URL} as unknown as Stripe.Response<Stripe.Checkout.Session>);
}
