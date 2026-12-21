import {describe, expect, it} from "vitest";
import {db, pool} from "../../src/db/index.js";
import {JobQueue} from "../../src/jobs/job.queue.js";
import {QUEUES} from "../../src/jobs/queues.js";

const jobQueue = new JobQueue((await import("../../src/jobs/boss.js")).boss);

describe("JobQueue", () => {
    it("salvestab töö, kui tehing õnnestub", async () => {
        const eventId = crypto.randomUUID();

        await db.transaction(async (tx) => {
            await jobQueue.eventCancelled(eventId, tx);
        });

        const {rows} = await pool.query<{count: string}>(
            "SELECT COUNT(*)::text AS count FROM pgboss.job WHERE name = $1",
            [QUEUES.eventCancelled],
        );

        expect(Number(rows[0]?.count)).toBe(1);
    });

    it("eemaldab töö, kui tehing ebaõnnestub", async () => {
        const eventId = crypto.randomUUID();

        await expect(
            db.transaction(async (tx) => {
                await jobQueue.eventCancelled(eventId, tx);
                throw new Error("Tehingu testitud katkestamine");
            }),
        ).rejects.toThrow("Tehingu testitud katkestamine");

        const {rows} = await pool.query<{count: string}>(
            "SELECT COUNT(*)::text AS count FROM pgboss.job WHERE name = $1",
            [QUEUES.eventCancelled],
        );

        expect(Number(rows[0]?.count)).toBe(0);
    });
});
