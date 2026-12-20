import {and, eq, sql} from "drizzle-orm";
import type {Database, Transaction} from "../db/index.js";
import {type CreateTicketType, type TicketType, ticketTypeSchema} from "../db/schema/ticket-type.schema.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";
import {ticketSchema} from "../db/schema/order.schema.js";

export class TicketTypeRepository {
    constructor(private readonly db: Database) {}

    async findAllByEventId(eventId: string): Promise<TicketType[]> {
        return this.db.select().from(ticketTypeSchema).where(eq(ticketTypeSchema.eventId, eventId));
    }

    async findById(eventId: string, id: string): Promise<TicketType | undefined> {
        const [ticketType] = await this.db
            .select()
            .from(ticketTypeSchema)
            .where(and(eq(ticketTypeSchema.id, id), eq(ticketTypeSchema.eventId, eventId)));
        return ticketType;
    }

    async create(ticketType: CreateTicketType): Promise<TicketType> {
        const [created] = await this.db.insert(ticketTypeSchema).values(ticketType).returning();

        if (!created) {
            throw new UnexpectedError("INSERT ei tagastanud piletitüüpi");
        }

        return created;
    }

    async reserve(eventId: string, id: string, quantity: number, tx?: Transaction): Promise<TicketType | undefined> {
        const db = tx ?? this.db;
        const [ticketType] = await db
            .update(ticketTypeSchema)
            .set({sold: sql`${ticketTypeSchema.sold} + ${quantity}`})
            .where(
                and(
                    eq(ticketTypeSchema.id, id),
                    eq(ticketTypeSchema.eventId, eventId),
                    sql`${ticketTypeSchema.sold} + ${quantity} <= ${ticketTypeSchema.capacity}`,
                ),
            )
            .returning();
        return ticketType;
    }

    async release(eventId: string, id: string, quantity: number, tx?: Transaction): Promise<void> {
        const db = tx ?? this.db;
        await db
            .update(ticketTypeSchema)
            .set({sold: sql`${ticketTypeSchema.sold} - ${quantity}`})
            .where(and(eq(ticketTypeSchema.id, id), eq(ticketTypeSchema.eventId, eventId)));
    }

    async update(id: string, ticketType: Partial<CreateTicketType>): Promise<TicketType | undefined> {
        const [updated] = await this.db
            .update(ticketTypeSchema)
            .set(ticketType)
            .where(eq(ticketTypeSchema.id, id))
            .returning();
        return updated;
    }

    async hasTickets(id: string): Promise<boolean> {
        const [ticket] = await this.db
            .select({id: ticketSchema.id})
            .from(ticketSchema)
            .where(eq(ticketSchema.ticketTypeId, id))
            .limit(1);
        return ticket !== undefined;
    }

    async delete(id: string): Promise<void> {
        await this.db.delete(ticketTypeSchema).where(eq(ticketTypeSchema.id, id));
    }
}
