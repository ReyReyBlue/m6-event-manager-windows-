import type {Job} from "pg-boss";
import {pool} from "./db/index.js";
import {boss, startBoss} from "./jobs/boss.js";
import {QUEUES, type EventCancelledJob, type RefundTicketJob} from "./jobs/queues.js";
import {ticketService} from "./ticket/ticket.routes.js";
import {logger} from "./shared/logging/logger.js";

await startBoss();

await boss.work<RefundTicketJob>(QUEUES.refundTicket, async (jobs: Job<RefundTicketJob>[]) => {
    for (const job of jobs) {
        const jobLogger = logger.child({
            module: "worker",
            queue: QUEUES.refundTicket,
            jobId: job.id,
            retryCount: job.retryCount,
        });

        jobLogger.info("Taustatöö alustati");

        try {
            await ticketService.refund(job.data.ticketId);
            jobLogger.info("Taustatöö lõpetati");
        } catch (error) {
            jobLogger.error({err: error}, "Taustatöö ebaõnnestus");
            throw error;
        }
    }
});

await boss.work<EventCancelledJob>(QUEUES.eventCancelled, async (jobs) => {
    for (const job of jobs) {
        const jobLogger = logger.child({
            module: "worker",
            queue: QUEUES.eventCancelled,
            jobId: job.id,
            retryCount: job.retryCount,
        });

        jobLogger.info("Taustatöö alustati");

        try {
            await ticketService.refundAllForEvent(job.data.eventId);
            jobLogger.info("Taustatöö lõpetati");
        } catch (error) {
            jobLogger.error({err: error}, "Taustatöö ebaõnnestus");
            throw error;
        }
    }
});

logger.info({module: "worker"}, "Worker käivitatud");

let isShuttingDown = false;

async function shutdown() {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info("Worker sulgemine alustatud");

    setTimeout(() => process.exit(1), 35000).unref();

    await boss.stop();
    await pool.end();

    logger.info("Worker suletud");
    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
