import {migrate} from "drizzle-orm/node-postgres/migrator";
import {env} from "../src/config/env.js";
import {db, pool} from "../src/db/index.js";

export default async function setup() {
    const databaseName = new URL(env.DATABASE_URL).pathname.slice(1);

    if (env.NODE_ENV !== "test" || !databaseName.endsWith("_test")) {
        stop(`Testid ei jookse andmebaasi "${databaseName}" peal. Kontrolli .env.test faili.`);
    }

    try {
        await pool.query("SELECT 1");
    } catch {
        stop("Testandmebaas ei vasta. Käivita: docker compose up -d postgres-test");
    }

    await migrate(db, {migrationsFolder: "migrations"});
    await pool.end();
}

function stop(message: string): never {
    console.error(`\n${message}\n`);
    process.exit(1);
}
