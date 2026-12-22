import type {IncomingMessage} from "node:http";
import {pinoHttp} from "pino-http";
import {logger} from "./logger.js";
import type {RequestHandler} from "express";
import {runWithRequestId} from "./request-context.js";

const fullUrl = (req: IncomingMessage) => (req as {originalUrl?: string}).originalUrl ?? req.url;

export const requestLogger = pinoHttp({
    logger,
    genReqId: (req, res) => {
        const incoming = req.headers["x-request-id"];
        const id = typeof incoming === "string" && incoming.length <= 100 ? incoming : crypto.randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
    },
    autoLogging: {ignore: (req) => !fullUrl(req)?.startsWith("/api")},
    customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
    },
    customSuccessMessage: (req, res) => `${req.method} ${fullUrl(req)} ${res.statusCode}`,
    customErrorMessage: (req, res) => `${req.method} ${fullUrl(req)} ${res.statusCode}`,
    customProps: (req) => ({userId: (req as {user?: {id: string}}).user?.id}),
    serializers: {
        req: (req) => ({id: req.id}),
        res: (res) => ({statusCode: res.statusCode}),
    },
});

export const requestContextMiddleware: RequestHandler = (req, _res, next) => {
    const requestId = (req as typeof req & {id?: string}).id;

    if (!requestId) {
        next();
        return;
    }

    runWithRequestId(requestId, next);
};
