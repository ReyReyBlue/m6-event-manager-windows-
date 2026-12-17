import {and, eq} from "drizzle-orm";
import type {Database, Transaction} from "../db/index.js";
import {
    type CreateOrder,
    type CreateTicket,
    type OrderWithTickets,
    orderSchema,
    ticketSchema,
} from "../db/schema/order.schema.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";

export class OrderRepository {
    constructor(private readonly db: Database) {}

    async create(
        order: CreateOrder,
        tickets: Omit<CreateTicket, "orderId">[],
        tx?: Transaction,
    ): Promise<OrderWithTickets> {
        const db = tx ?? this.db;

        const [createdOrder] = await db.insert(orderSchema).values(order).returning();

        if (!createdOrder) {
            throw new UnexpectedError("INSERT ei tagastanud tellimust");
        }

        const createdTickets = await db
            .insert(ticketSchema)
            .values(tickets.map((ticket) => ({...ticket, orderId: createdOrder.id})))
            .returning();

        return {...createdOrder, tickets: createdTickets};
    }

    async markPaid(id: string, tx?: Transaction): Promise<OrderWithTickets | undefined> {
        const db = tx ?? this.db;

        const [order] = await db
            .update(orderSchema)
            .set({status: "paid"})
            .where(and(eq(orderSchema.id, id), eq(orderSchema.status, "pending")))
            .returning();

        if (!order) {
            return undefined;
        }

        const tickets = await db
            .update(ticketSchema)
            .set({status: "active"})
            .where(eq(ticketSchema.orderId, id))
            .returning();

        return {...order, tickets};
    }
}
