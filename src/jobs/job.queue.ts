import type {PgBoss} from "pg-boss";
import {QUEUES, type RefundTicketJob} from "./queues.js";

export class JobQueue {
    constructor(private readonly boss: PgBoss) {}

    async refundTicket(ticketId: string): Promise<void> {
        const data: RefundTicketJob = {ticketId};
        await this.boss.send(QUEUES.refundTicket, data);
    }
}
