import {z} from "zod";
import {registry} from "../shared/openapi/registry.js";
import {errors, json} from "../shared/openapi/responses.js";

const webhookResponseSchema = z
    .strictObject({
        received: z.literal(true),
    })
    .meta({id: "WebhookResponse"});

registry.registerPath({
    method: "post",
    path: "/api/payments/webhook",
    tags: ["Payments"],
    summary: "Stripe payment webhook",
    description:
        "Receives Stripe payment events and updates the corresponding order. The request must include a valid Stripe signature.",
    request: {
        headers: z.object({
            "stripe-signature": z.string(),
        }),
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: z.unknown(),
                },
            },
        },
    },
    responses: {
        200: json(webhookResponseSchema, "Webhook received"),
        ...errors(400),
    },
});
