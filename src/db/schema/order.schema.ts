import {sql} from "drizzle-orm";
import {check, integer, pgEnum, pgTable, timestamp, uniqueIndex, uuid, varchar} from "drizzle-orm/pg-core";
import {timestamps} from "../columns.helpers.js";
import {user} from "./auth.js";
import {eventSchema} from "./event.schema.js";
import {ticketTypeSchema} from "./ticket-type.schema.js";

export const orderStatusEnum = pgEnum("order_status", ["pending", "paid", "expired"]);

export const orderSchema = pgTable(
    "orders",
    {
        id: uuid().defaultRandom().primaryKey(),
        userId: uuid()
            .references(() => user.id, {onDelete: "restrict"})
            .notNull(),
        eventId: uuid()
            .references(() => eventSchema.id, {onDelete: "restrict"})
            .notNull(),
        status: orderStatusEnum().notNull().default("pending"),
        totalCents: integer().notNull(),
        stripePaymentIntentId: varchar({length: 255}),
        ...timestamps,
    },
    (table) => [
        check("orders_total_check", sql`${table.totalCents} >= 0`),
        uniqueIndex("orders_one_pending_per_user_event")
            .on(table.userId, table.eventId)
            .where(sql`${table.status} = 'pending'`),
    ],
);

export const ticketStatusEnum = pgEnum("ticket_status", ["pending", "active", "cancelled", "used"]);

export const ticketSchema = pgTable("tickets", {
    id: uuid().defaultRandom().primaryKey(),
    orderId: uuid()
        .references(() => orderSchema.id, {onDelete: "restrict"})
        .notNull(),
    ticketTypeId: uuid()
        .references(() => ticketTypeSchema.id, {onDelete: "restrict"})
        .notNull(),
    priceCents: integer().notNull(),
    code: varchar({length: 64}).notNull().unique(),
    status: ticketStatusEnum().notNull().default("pending"),
    usedAt: timestamp({withTimezone: true}),
    scannedBy: uuid().references(() => user.id, {onDelete: "restrict"}),
    ...timestamps,
});

export type Order = typeof orderSchema.$inferSelect;
export type CreateOrder = typeof orderSchema.$inferInsert;
export type Ticket = typeof ticketSchema.$inferSelect;
export type CreateTicket = typeof ticketSchema.$inferInsert;

export type OrderWithTickets = Order & {tickets: Ticket[]};
