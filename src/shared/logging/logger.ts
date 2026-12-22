import {pino} from "pino";
import {env} from "../../config/env.js";
import {getRequestId} from "./request-context.js";

export const logger = pino({
    level: env.LOG_LEVEL,
    mixin() {
        const requestId = getRequestId();
        return requestId ? {requestId} : {};
    },
    redact: {
        paths: [
            "req.headers.cookie",
            "req.headers.authorization",
            'req.headers["stripe-signature"]',
            'res.headers["set-cookie"]',
        ],
        censor: "[peidetud]",
    },
    ...(env.NODE_ENV === "development" && {
        transport: {
            target: "pino-pretty",
            options: {colorize: true, singleLine: true, translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname"},
        },
    }),
});
