import {afterAll, beforeAll, beforeEach} from "vitest";
import {pool} from "../src/db/index.js";
import {boss, startBoss} from "../src/jobs/boss.js";
import {resetRateLimits} from "../src/shared/security/rate-limit.middleware.js";

beforeAll(async () => {
    await startBoss();
});

beforeEach(async () => {
    await resetRateLimits();
    await pool.query("DELETE FROM pgboss.job");

    const {rows} = await pool.query<{tablename: string}>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    const tables = rows.map((row) => `"${row.tablename}"`).join(", ");

    await pool.query(`TRUNCATE TABLE ${tables} CASCADE`);
});

afterAll(async () => {
    await boss.stop();
    await pool.end();
});
