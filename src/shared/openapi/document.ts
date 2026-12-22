import {OpenApiGeneratorV31} from "@asteasolutions/zod-to-openapi";
import {env} from "../../config/env.js";
import {registry} from "./registry.js";
import "../../order/order.openapi.js";
import "../../event/event.openapi.js";
import "../../ticket-type/ticket-type.openapi.js";
import "../../event-staff/event-staff.openapi.js";
import "../../ticket/ticket.openapi.js";
import "../../scan/scan.openapi.js";
import "../../user/user.openapi.js";
import "../../payment/payment.openapi.js";
import "../../auth/auth.openapi.js";

export const openApiDocument = new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
        title: "Event Manager API",
        version: "1.0.0",
        description: "Event Manager REST API documentation",
    },
    servers: [
        {
            url: env.BETTER_AUTH_URL,
        },
    ],
});
