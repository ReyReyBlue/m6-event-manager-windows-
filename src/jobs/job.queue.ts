import {fromDrizzle, type PgBoss} from "pg-boss";
import {sql} from "drizzle-orm";
import type {Transaction} from "../db/index.js";
import {QUEUES, type EventCancelledJob, type RefundTicketJob} from "./queues.js";

export class JobQueue {
    constructor(private readonly boss: PgBoss) {}

    async eventCancelled(eventId: string, tx: Transaction): Promise<void> {
        const data: EventCancelledJob = {eventId};
        await this.boss.send(QUEUES.eventCancelled, data, {db: fromDrizzle(tx, sql)});
    }

    async refundTicket(ticketId: string, tx?: Transaction): Promise<void> {
        const data: RefundTicketJob = {ticketId};
        await this.boss.send(QUEUES.refundTicket, data, tx ? {db: fromDrizzle(tx, sql)} : {});
    }
}
