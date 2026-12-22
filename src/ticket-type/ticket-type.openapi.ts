import {z} from "zod";
import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {createTicketTypeDto} from "./dto/create-ticket-type.dto.js";
import {publicTicketTypeResponseSchema} from "./dto/public-ticket-type-response.dto.js";
import {ticketTypeResponseSchema} from "./dto/ticket-type-response.dto.js";

const eventParams = z.object({
    eventId: z.string().uuid(),
});

const ticketTypeParams = z.object({
    eventId: z.string().uuid(),
    id: z.string().uuid(),
});

registry.registerPath({
    method: "get",
    path: "/api/public/events/{eventId}/ticket-types",
    tags: ["Public Ticket Types"],
    summary: "List published event ticket types",
    request: {
        params: eventParams,
    },
    responses: {
        200: json(publicTicketTypeResponseSchema.array(), "Public ticket types"),
        ...errors(400, 404),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/events/{eventId}/ticket-types",
    tags: ["Ticket Types"],
    summary: "List event ticket types",
    security: loggedIn,
    request: {
        params: eventParams,
    },
    responses: {
        200: json(ticketTypeResponseSchema.array(), "Event ticket types"),
        ...errors(400, 401, 403, 404),
    },
});

registry.registerPath({
    method: "post",
    path: "/api/events/{eventId}/ticket-types",
    tags: ["Ticket Types"],
    summary: "Create a ticket type",
    security: loggedIn,
    request: {
        params: eventParams,
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: createTicketTypeDto,
                },
            },
        },
    },
    responses: {
        201: json(ticketTypeResponseSchema, "Created ticket type"),
        ...errors(400, 401, 403, 404, 409),
    },
});

registry.registerPath({
    method: "put",
    path: "/api/events/{eventId}/ticket-types/{id}",
    tags: ["Ticket Types"],
    summary: "Update a ticket type",
    security: loggedIn,
    request: {
        params: ticketTypeParams,
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: createTicketTypeDto,
                },
            },
        },
    },
    responses: {
        200: json(ticketTypeResponseSchema, "Updated ticket type"),
        ...errors(400, 401, 403, 404, 409),
    },
});

registry.registerPath({
    method: "delete",
    path: "/api/events/{eventId}/ticket-types/{id}",
    tags: ["Ticket Types"],
    summary: "Delete a ticket type",
    security: loggedIn,
    request: {
        params: ticketTypeParams,
    },
    responses: {
        204: {description: "Ticket type deleted"},
        ...errors(400, 401, 403, 404, 409),
    },
});
