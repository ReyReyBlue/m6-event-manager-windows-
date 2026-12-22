import {Router} from "express";
import {randomBytes} from "node:crypto";
import {apiReference} from "@scalar/express-api-reference";
import {openApiDocument} from "./document.js";
import type {RequestHandler} from "express";

export const docsRouter = Router();

docsRouter.get("/openapi.json", (_req, res) => {
    res.json(openApiDocument);
});

docsRouter.use("/docs", (req, res, next) => {
    const nonce = randomBytes(32).toString("base64");

    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader(
        "Content-Security-Policy",
        [
            "default-src 'self'",
            "base-uri 'self'",
            "object-src 'none'",
            "frame-ancestors 'self'",
            `script-src 'self' 'nonce-${nonce}' https://cdn.jsdelivr.net`,
            "style-src 'self' https: 'unsafe-inline'",
            "img-src 'self' data: https:",
            "font-src 'self' https: data:",
            "connect-src 'self' https://cdn.jsdelivr.net",
        ].join("; "),
    );

    const scalarHandler = apiReference({
        url: "/api/openapi.json",
        nonce,
    }) as unknown as RequestHandler;

    scalarHandler(req, res, next);
});
