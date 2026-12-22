import {z} from "zod";
import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {addStaffDto} from "./dto/add-staff.dto.js";
import {staffResponseSchema} from "./dto/staff-response.dto.js";

const eventParams = z.object({
    eventId: z.uuid(),
});

const staffParams = z.object({
    eventId: z.uuid(),
    userId: z.uuid(),
});

registry.registerPath({
    method: "get",
    path: "/api/events/{eventId}/staff",
    tags: ["Event Staff"],
    summary: "List event staff",
    description: "Returns the security staff members assigned to an event.",
    security: loggedIn,
    request: {
        params: eventParams,
    },
    responses: {
        200: json(staffResponseSchema.array(), "Event staff members"),
        ...errors(400, 401, 403, 404),
    },
});

registry.registerPath({
    method: "post",
    path: "/api/events/{eventId}/staff",
    tags: ["Event Staff"],
    summary: "Add event staff member",
    description: "Adds a security user to the event and returns the updated staff list.",
    security: loggedIn,
    request: {
        params: eventParams,
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: addStaffDto,
                },
            },
        },
    },
    responses: {
        201: json(staffResponseSchema.array(), "Updated event staff list"),
        ...errors(400, 401, 403, 404, 409),
    },
});

registry.registerPath({
    method: "delete",
    path: "/api/events/{eventId}/staff/{userId}",
    tags: ["Event Staff"],
    summary: "Remove event staff member",
    description: "Removes a security staff member from the event.",
    security: loggedIn,
    request: {
        params: staffParams,
    },
    responses: {
        204: {
            description: "Staff member removed",
        },
        ...errors(400, 401, 403, 404),
    },
});
