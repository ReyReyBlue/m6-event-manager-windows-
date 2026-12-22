import {z} from "zod";
import {registry} from "../shared/openapi/registry.js";
import {errors, json, loggedIn} from "../shared/openapi/responses.js";
import {meResponseSchema} from "./dto/me-response.dto.js";

const socialSignInDto = z.object({
    provider: z.enum(["google", "github"]),
    callbackURL: z.string().optional(),
});

const socialSignInResponseSchema = z
    .object({
        url: z.string().nullable(),
        redirect: z.boolean(),
    })
    .meta({id: "SocialSignInResponse"});

const signOutResponseSchema = z
    .object({
        success: z.literal(true),
    })
    .meta({id: "SignOutResponse"});

registry.registerPath({
    method: "post",
    path: "/api/auth/sign-in/social",
    tags: ["Authentication"],
    summary: "Sign in with a social provider",
    description: "Starts OAuth sign-in using Google or GitHub.",
    request: {
        body: {
            required: true,
            content: {
                "application/json": {
                    schema: socialSignInDto,
                },
            },
        },
    },
    responses: {
        200: json(socialSignInResponseSchema, "OAuth sign-in URL"),
        ...errors(400),
    },
});

registry.registerPath({
    method: "post",
    path: "/api/auth/sign-out",
    tags: ["Authentication"],
    summary: "Sign out",
    description: "Ends the current authenticated session.",
    security: loggedIn,
    responses: {
        200: json(signOutResponseSchema, "Signed out successfully"),
        ...errors(401),
    },
});

registry.registerPath({
    method: "get",
    path: "/api/me",
    tags: ["Authentication"],
    summary: "Get current user",
    description: "Returns the currently authenticated user's profile.",
    security: loggedIn,
    responses: {
        200: json(meResponseSchema, "Current user"),
        ...errors(401),
    },
});
