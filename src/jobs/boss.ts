import {PgBoss} from "pg-boss";
import {env} from "../config/env.js";
import {QUEUES, RETRY_OPTIONS} from "./queues.js";
import {logger} from "../shared/logging/logger.js";

export const boss = new PgBoss(env.DATABASE_URL);
boss.on("error", (error) => {
    logger.error({err: error}, "pg-boss viga");
});

export async function startBoss(): Promise<void> {
    await boss.start();
    await boss.createQueue(QUEUES.refundTicket, RETRY_OPTIONS);
    await boss.createQueue(QUEUES.eventCancelled, RETRY_OPTIONS);
}
