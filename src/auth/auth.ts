import {betterAuth} from "better-auth";
import {drizzleAdapter} from "@better-auth/drizzle-adapter";
import {db} from "../db/index.js";
import {env} from "../config/env.js";
import * as schema from "../db/schema/auth.js";
import {ROLES} from "./roles.js";
import {testUtils} from "better-auth/plugins";
import {allowedOrigins} from "../shared/security/allowed-origins.js";

export const auth = betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: allowedOrigins,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {provider: "pg", schema}),
    plugins: env.NODE_ENV === "test" ? [testUtils()] : [],

    socialProviders: {
        google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
        github: {
            clientId: env.GITHUB_CLIENT_ID,
            clientSecret: env.GITHUB_CLIENT_SECRET,
        },
    },

    advanced: {
        database: {
            generateId: "uuid",
        },
    },
    user: {
        additionalFields: {
            role: {
                type: [...ROLES],
                required: false,
                defaultValue: "attendee",
                input: false,
            },
        },
    },
});
