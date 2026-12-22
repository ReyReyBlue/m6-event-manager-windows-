import {z} from "zod";
import {registry} from "../shared/openapi/registry.js";
import {errors, loggedIn} from "../shared/openapi/responses.js";

const ticketIdParams = z.object({
    id: z.uuid(),
});

registry.registerPath({
    method: "post",
    path: "/api/tickets/{id}/cancel",
    tags: ["Tickets"],
    summary: "Cancel a ticket",
    description: "Schedules cancellation and refund of an active ticket before the event starts.",
    security: loggedIn,
    request: {
        params: ticketIdParams,
    },
    responses: {
        202: {
            description: "Ticket cancellation accepted",
        },
        ...errors(400, 401, 404, 409),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/tickets/{id}/qr",
    tags: ["Tickets"],
    summary: "Get ticket QR code",
    description: "Returns an SVG QR code for an active ticket.",
    security: loggedIn,
    request: {
        params: ticketIdParams,
    },
    responses: {
        200: {
            description: "Ticket QR code in SVG format",
            content: {
                "image/svg+xml": {
                    schema: {
                        type: "string",
                    },
                },
            },
        },
        ...errors(400, 401, 404, 409),
    },
});
