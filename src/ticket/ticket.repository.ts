import {and, eq, getTableColumns} from "drizzle-orm";
import type {Database, Transaction} from "../db/index.js";
import {eventSchema} from "../db/schema/event.schema.js";
import {orderSchema, type Ticket, ticketSchema} from "../db/schema/order.schema.js";
import {ticketTypeSchema} from "../db/schema/ticket-type.schema.js";

export type TicketDetails = Ticket & {
    userId: string;
    eventId: string;
    eventStartsAt: Date;
    stripePaymentIntentId: string | null;
    ticketTypeName: string;
};

export class TicketRepository {
    constructor(private readonly db: Database) {}

    async findActiveIdsByEventId(eventId: string): Promise<string[]> {
        const tickets = await this.db
            .select({id: ticketSchema.id})
            .from(ticketSchema)
            .innerJoin(orderSchema, eq(ticketSchema.orderId, orderSchema.id))
            .where(and(eq(orderSchema.eventId, eventId), eq(ticketSchema.status, "active")));
        return tickets.map((ticket) => ticket.id);
    }

    async findById(id: string): Promise<TicketDetails | undefined> {
        const [ticket] = await this.selectDetails().where(eq(ticketSchema.id, id));
        return ticket;
    }

    async findByCode(code: string): Promise<TicketDetails | undefined> {
        const [ticket] = await this.selectDetails().where(eq(ticketSchema.code, code));
        return ticket;
    }

    async markUsed(id: string, scannedBy: string): Promise<Ticket | undefined> {
        const [ticket] = await this.db
            .update(ticketSchema)
            .set({
                status: "used",
                usedAt: new Date(),
                scannedBy,
            })
            .where(and(eq(ticketSchema.id, id), eq(ticketSchema.status, "active")))
            .returning();

        return ticket;
    }

    async cancel(id: string, tx?: Transaction): Promise<Ticket | undefined> {
        const db = tx ?? this.db;
        const [ticket] = await db
            .update(ticketSchema)
            .set({status: "cancelled"})
            .where(and(eq(ticketSchema.id, id), eq(ticketSchema.status, "active")))
            .returning();
        return ticket;
    }

    private selectDetails() {
        return this.db
            .select({
                ...getTableColumns(ticketSchema),
                userId: orderSchema.userId,
                eventId: orderSchema.eventId,
                eventStartsAt: eventSchema.startsAt,
                stripePaymentIntentId: orderSchema.stripePaymentIntentId,
                ticketTypeName: ticketTypeSchema.name,
            })
            .from(ticketSchema)
            .innerJoin(orderSchema, eq(ticketSchema.orderId, orderSchema.id))
            .innerJoin(eventSchema, eq(orderSchema.eventId, eventSchema.id))
            .innerJoin(ticketTypeSchema, eq(ticketSchema.ticketTypeId, ticketTypeSchema.id));
    }
}
