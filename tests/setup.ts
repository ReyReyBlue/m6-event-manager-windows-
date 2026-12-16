import {afterAll, beforeEach} from "vitest";
import {pool} from "../src/db/index.js";

beforeEach(async () => {
    const {rows} = await pool.query<{tablename: string}>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    const tables = rows.map((row) => `"${row.tablename}"`).join(", ");

    await pool.query(`TRUNCATE TABLE ${tables} CASCADE`);
});

afterAll(async () => {
    await pool.end();
});
