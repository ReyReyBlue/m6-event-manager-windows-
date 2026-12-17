import {sql} from "drizzle-orm";
import {check, integer, pgTable, uuid, varchar} from "drizzle-orm/pg-core";
import {timestamps} from "../columns.helpers.js";
import {eventSchema} from "./event.schema.js";

export const ticketTypeSchema = pgTable(
    "ticket_types",
    {
        id: uuid().defaultRandom().primaryKey(),
        eventId: uuid()
            .references(() => eventSchema.id, {onDelete: "cascade"})
            .notNull(),
        name: varchar({length: 100}).notNull(),
        priceCents: integer().notNull(),
        capacity: integer().notNull(),
        sold: integer().notNull().default(0),
        ...timestamps,
    },
    (table) => [
        check("ticket_types_price_check", sql`${table.priceCents} >= 0`),
        check("ticket_types_capacity_check", sql`${table.capacity} > 0`),
        check("ticket_types_sold_check", sql`${table.sold} >= 0 AND ${table.sold} <= ${table.capacity}`),
    ],
);

export type TicketType = typeof ticketTypeSchema.$inferSelect;
export type CreateTicketType = typeof ticketTypeSchema.$inferInsert;
