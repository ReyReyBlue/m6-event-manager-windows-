import {describe, expect, it} from "vitest";
import {env} from "../src/config/env.js";
import {db} from "../src/db/index.js";
import {eventSchema} from "../src/db/schema/event.schema.js";

describe("testikeskkond", () => {
    it("kasutab testandmebaasi", () => {
        expect(env.NODE_ENV).toBe("test");
        expect(env.DATABASE_URL).toContain("/app_test");
    });

    it("migratsioonid on tehtud ja tabelid on tühjad", async () => {
        const events = await db.select().from(eventSchema);
        expect(events).toEqual([]);
    });
});
