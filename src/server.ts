import app from "./app.js";

import {env} from "./config/env.js";

import {pool} from "./db/index.js";
import {boss, startBoss} from "./jobs/boss.js";
import {logger} from "./shared/logging/logger.js";

await pool.query("SELECT 1");
await startBoss();

// ...
const server = app.listen(env.PORT, (error) => {
    if (error) throw error;
    logger.info({port: env.PORT}, "Server käivitatud");
});

let isShuttingDown = false;

async function shutdown(_signal: string) {
    if (isShuttingDown) return;
    logger.info({signal: _signal}, "Serveri sulgemine alustatud");
    isShuttingDown = true;

    setTimeout(() => process.exit(1), 8000).unref();

    await new Promise((resolve) => server.close(resolve));
    await boss.stop();
    await pool.end();

    logger.info("Server suletud");
    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
