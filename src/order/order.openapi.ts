import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {paginationQuery} from "../shared/validation/pagination.js";
import {createOrderDto} from "./dto/create-order.dto.js";
import {checkoutResponseSchema, orderResponseSchema} from "./dto/order-response.dto.js";

registry.registerPath({
    method: "post",
    path: "/api/orders",
    tags: ["Orders"],
    summary: "Create an order",
    description: "Creates an order and returns its checkout URL.",
    security: loggedIn,
    request: {
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: createOrderDto,
                },
            },
        },
    },
    responses: {
        201: json(checkoutResponseSchema, "Order created"),
        ...errors(400, 401, 409, 429),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/orders/me",
    tags: ["Orders"],
    summary: "Get my orders",
    description: "Returns the authenticated user's orders.",
    security: loggedIn,
    request: {
        query: paginationQuery,
    },
    responses: {
        200: json(orderResponseSchema.array(), "List of the user's orders"),
        ...errors(400, 401),
    },
});
