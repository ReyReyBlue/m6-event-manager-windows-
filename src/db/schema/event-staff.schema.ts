import {pgTable, primaryKey, timestamp, uuid} from "drizzle-orm/pg-core";
import {user} from "./auth.js";
import {eventSchema} from "./event.schema.js";

export const eventStaffSchema = pgTable(
    "event_staff",
    {
        eventId: uuid()
            .references(() => eventSchema.id, {onDelete: "cascade"})
            .notNull(),
        userId: uuid()
            .references(() => user.id, {onDelete: "cascade"})
            .notNull(),
        createdAt: timestamp({withTimezone: true}).defaultNow().notNull(),
    },
    (table) => [primaryKey({columns: [table.eventId, table.userId]})],
);
