import {PgBoss} from "pg-boss";
import {env} from "../config/env.js";
import {QUEUES, RETRY_OPTIONS} from "./queues.js";

export const boss = new PgBoss(env.DATABASE_URL);

export async function startBoss(): Promise<void> {
    await boss.start();
    await boss.createQueue(QUEUES.refundTicket, RETRY_OPTIONS);
    await boss.createQueue(QUEUES.eventCancelled, RETRY_OPTIONS);
}
