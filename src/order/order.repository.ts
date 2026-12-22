import {and, asc, desc, eq, inArray} from "drizzle-orm";
import type {Database, Transaction} from "../db/index.js";
import {
    type CreateOrder,
    type CreateTicket,
    type OrderWithTickets,
    type Ticket,
    orderSchema,
    ticketSchema,
} from "../db/schema/order.schema.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";
import type {Pagination} from "../shared/validation/pagination.js";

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

    async findAllByUserId(userId: string, {limit, offset}: Pagination): Promise<OrderWithTickets[]> {
        const orders = await this.db
            .select()
            .from(orderSchema)
            .where(eq(orderSchema.userId, userId))
            .orderBy(desc(orderSchema.createdAt), asc(orderSchema.id))
            .limit(limit)
            .offset(offset);

        if (orders.length === 0) {
            return [];
        }

        const tickets = await this.db
            .select()
            .from(ticketSchema)
            .where(
                inArray(
                    ticketSchema.orderId,
                    orders.map((order) => order.id),
                ),
            );

        return orders.map((order) => ({
            ...order,
            tickets: tickets.filter((ticket) => ticket.orderId === order.id),
        }));
    }

    async markPaid(id: string, stripePaymentIntentId: string, tx?: Transaction): Promise<OrderWithTickets | undefined> {
        return this.finishPending(id, {status: "paid", stripePaymentIntentId}, "active", tx);
    }

    async markExpired(id: string, tx?: Transaction): Promise<OrderWithTickets | undefined> {
        return this.finishPending(id, {status: "expired"}, "cancelled", tx);
    }

    private async finishPending(
        id: string,
        changes: Pick<CreateOrder, "status" | "stripePaymentIntentId">,
        ticketStatus: Ticket["status"],
        tx?: Transaction,
    ): Promise<OrderWithTickets | undefined> {
        const db = tx ?? this.db;

        const [order] = await db
            .update(orderSchema)
            .set(changes)
            .where(and(eq(orderSchema.id, id), eq(orderSchema.status, "pending")))
            .returning();

        if (!order) {
            return undefined;
        }

        const tickets = await db
            .update(ticketSchema)
            .set({status: ticketStatus})
            .where(eq(ticketSchema.orderId, id))
            .returning();

        return {...order, tickets};
    }

    async hasPending(userId: string, eventId: string): Promise<boolean> {
        const [order] = await this.db
            .select({id: orderSchema.id})
            .from(orderSchema)
            .where(
                and(
                    eq(orderSchema.userId, userId),
                    eq(orderSchema.eventId, eventId),
                    eq(orderSchema.status, "pending"),
                ),
            )
            .limit(1);
        return order !== undefined;
    }
}
