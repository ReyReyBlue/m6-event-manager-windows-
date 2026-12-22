import {z} from "zod";
import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {paginationQuery} from "../shared/validation/pagination.js";
import {changeRoleDto} from "./dto/change-role.dto.js";
import {userResponseSchema} from "./dto/user-response.dto.js";

const userIdParams = z.object({
    id: z.uuid(),
});

registry.registerPath({
    method: "get",
    path: "/api/admin/users",
    tags: ["Users"],
    summary: "List users",
    description: "Returns a paginated list of users. Admin access required.",
    security: loggedIn,
    request: {
        query: paginationQuery,
    },
    responses: {
        200: json(userResponseSchema.array(), "Users"),
        ...errors(400, 401, 403),
    },
});

registry.registerPath({
    method: "patch",
    path: "/api/admin/users/{id}/role",
    tags: ["Users"],
    summary: "Change user role",
    description: "Changes a user's role. Administrators cannot change their own role.",
    security: loggedIn,
    request: {
        params: userIdParams,
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: changeRoleDto,
                },
            },
        },
    },
    responses: {
        200: json(userResponseSchema, "Updated user"),
        ...errors(400, 401, 403, 404, 409),
    },
});
