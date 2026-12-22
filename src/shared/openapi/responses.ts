import type {ResponseConfig} from "@asteasolutions/zod-to-openapi";
import z from "zod";
import {registry} from "./registry.js";

export const errorSchema = z
    .strictObject({
        error: z.string(),
        details: z.record(z.string(), z.array(z.string()).optional()).optional(),
    })
    .meta({id: "Error"});

const ERROR_DESCRIPTIONS = {
    400: "Vigane päring (`details` ütleb, mis väljal mis viga)",
    401: "Pole sisse logitud",
    403: "Puudub õigus (vale roll või mitte sinu oma)",
    404: "Ei leitud",
    409: "Konflikt andmete praeguse olekuga (`error` ütleb põhjuse)",
    429: "Liiga palju päringuid",
} as const;

type ErrorCode = keyof typeof ERROR_DESCRIPTIONS;

export function json(schema: z.ZodType, description: string): ResponseConfig {
    return {description, content: {"application/json": {schema}}};
}

export function errors(...codes: ErrorCode[]): Record<number, ResponseConfig> {
    return Object.fromEntries(codes.map((code) => [code, json(errorSchema, ERROR_DESCRIPTIONS[code])]));
}

registry.registerComponent("securitySchemes", "cookieAuth", {
    type: "apiKey",
    in: "cookie",
    name: "better-auth.session_token",
});

registry.registerComponent("securitySchemes", "cookieAuth", {
    type: "apiKey",
    in: "cookie",
    name: "better-auth.session_token",
});

export const loggedIn = [{cookieAuth: []}];
