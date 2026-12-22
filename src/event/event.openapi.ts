import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {paginationQuery} from "../shared/validation/pagination.js";
import {createEventDto} from "./dto/create-event.dto.js";
import {eventResponseSchema} from "./dto/event-response.dto.js";
import {publicEventResponseSchema} from "./dto/public-event-response.dto.js";

registry.registerPath({
    method: "get",
    path: "/api/public/events",
    tags: ["Public Events"],
    summary: "List published events",
    request: {
        query: paginationQuery,
    },
    responses: {
        200: json(publicEventResponseSchema.array(), "Published events"),
        ...errors(400),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/public/events/{id}",
    tags: ["Public Events"],
    summary: "Get a published event",
    request: {
        params: eventResponseSchema.pick({id: true}),
    },
    responses: {
        200: json(publicEventResponseSchema, "Published event"),
        ...errors(400, 404),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/events",
    tags: ["Events"],
    summary: "List organizer events",
    security: loggedIn,
    request: {
        query: paginationQuery,
    },
    responses: {
        200: json(eventResponseSchema.array(), "Organizer events"),
        ...errors(400, 401, 403),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/events/{id}",
    tags: ["Events"],
    summary: "Get an organizer event",
    security: loggedIn,
    request: {
        params: eventResponseSchema.pick({id: true}),
    },
    responses: {
        200: json(eventResponseSchema, "Event"),
        ...errors(400, 401, 403, 404),
    },
});

registry.registerPath({
    method: "post",
    path: "/api/events",
    tags: ["Events"],
    summary: "Create an event",
    security: loggedIn,
    request: {
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: createEventDto,
                },
            },
        },
    },
    responses: {
        201: json(eventResponseSchema, "Created event"),
        ...errors(400, 401, 403),
    },
});

registry.registerPath({
    method: "put",
    path: "/api/events/{id}",
    tags: ["Events"],
    summary: "Update an event",
    security: loggedIn,
    request: {
        params: eventResponseSchema.pick({id: true}),
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: createEventDto,
                },
            },
        },
    },
    responses: {
        200: json(eventResponseSchema, "Updated event"),
        ...errors(400, 401, 403, 404, 409),
    },
});

registry.registerPath({
    method: "delete",
    path: "/api/events/{id}",
    tags: ["Events"],
    summary: "Delete an event",
    security: loggedIn,
    request: {
        params: eventResponseSchema.pick({id: true}),
    },
    responses: {
        204: {description: "Event deleted"},
        ...errors(400, 401, 403, 404, 409),
    },
});

registry.registerPath({
    method: "post",
    path: "/api/events/{id}/publish",
    tags: ["Events"],
    summary: "Publish an event",
    security: loggedIn,
    request: {
        params: eventResponseSchema.pick({id: true}),
    },
    responses: {
        200: json(eventResponseSchema, "Published event"),
        ...errors(400, 401, 403, 404, 409),
    },
});

registry.registerPath({
    method: "post",
    path: "/api/events/{id}/cancel",
    tags: ["Events"],
    summary: "Cancel an event",
    security: loggedIn,
    request: {
        params: eventResponseSchema.pick({id: true}),
    },
    responses: {
        200: json(eventResponseSchema, "Cancelled event"),
        ...errors(400, 401, 403, 404, 409),
    },
});
