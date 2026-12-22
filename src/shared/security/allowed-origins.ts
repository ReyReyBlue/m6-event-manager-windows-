import {env} from "../../config/env.js";

export const allowedOrigins = [...new Set([env.BETTER_AUTH_URL, env.FRONTEND_URL])];
