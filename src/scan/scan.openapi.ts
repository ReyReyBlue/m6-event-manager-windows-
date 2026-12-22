import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {scanDto} from "./dto/scan.dto.js";
import {scanResponseSchema} from "./dto/scan-response.dto.js";

registry.registerPath({
    method: "post",
    path: "/api/scan",
    tags: ["Scan"],
    summary: "Scan a ticket",
    description:
        "Validates a ticket for an event and marks it as used. Scanning is available from two hours before the event starts until the event ends. Only assigned security staff can scan tickets.",
    security: loggedIn,
    request: {
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: scanDto,
                },
            },
        },
    },
    responses: {
        200: json(scanResponseSchema, "Ticket successfully scanned"),
        ...errors(400, 401, 403, 404, 409),
    },
});
