import {MemoryStore, rateLimit} from "express-rate-limit";
import {StatusCode} from "../http/status-codes.js";

const MINUTE = 60 * 1000;

const apiStore = new MemoryStore();
const orderStore = new MemoryStore();

export const apiLimiter = rateLimit({
    windowMs: MINUTE,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    store: apiStore,
    message: {error: "Liiga palju päringuid, proovi minuti pärast uuesti"},
    statusCode: StatusCode.TOO_MANY_REQUESTS,
});

export const orderLimiter = rateLimit({
    windowMs: MINUTE,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    store: orderStore,
    keyGenerator: (req) => req.user!.id,
    message: {error: "Liiga palju ostukatseid, proovi minuti pärast uuesti"},
    statusCode: StatusCode.TOO_MANY_REQUESTS,
});

export async function resetRateLimits(): Promise<void> {
    await apiStore.resetAll();
    await orderStore.resetAll();
}
