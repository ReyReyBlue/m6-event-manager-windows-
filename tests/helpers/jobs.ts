import {pool} from "../../src/db/index.js";

export async function queuedJobs<T>(queue: string): Promise<T[]> {
    const {rows} = await pool.query<{data: T}>("SELECT data FROM pgboss.job WHERE name = $1", [queue]);
    return rows.map((row) => row.data);
}
