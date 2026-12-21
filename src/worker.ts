import type {Job} from "pg-boss";
import {pool} from "./db/index.js";
import {boss, startBoss} from "./jobs/boss.js";
import {QUEUES, type EventCancelledJob, type RefundTicketJob} from "./jobs/queues.js";
import {ticketService} from "./ticket/ticket.routes.js";

await startBoss();

await boss.work<RefundTicketJob>(QUEUES.refundTicket, async (jobs: Job<RefundTicketJob>[]) => {
    for (const job of jobs) {
        await ticketService.refund(job.data.ticketId);
    }
});

await boss.work<EventCancelledJob>(QUEUES.eventCancelled, async (jobs) => {
    for (const job of jobs) {
        await ticketService.refundAllForEvent(job.data.eventId);
    }
});

// oxlint-disable-next-line no-console -- asendub logijaga (#44)
console.log("Worker running");

let isShuttingDown = false;

async function shutdown() {
    if (isShuttingDown) return;
    isShuttingDown = true;

    setTimeout(() => process.exit(1), 35000).unref();

    await boss.stop();
    await pool.end();
    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
