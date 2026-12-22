import {z} from "zod";
import {orderStatusEnum, ticketStatusEnum, type OrderWithTickets, type Ticket} from "../../db/schema/order.schema.js";

export const ticketResponseSchema = z
    .strictObject({
        id: z.string().uuid(),
        ticketTypeId: z.string().uuid(),
        priceCents: z.number().int().nonnegative(),
        code: z.string(),
        status: z.enum(ticketStatusEnum.enumValues),
    })
    .meta({id: "Ticket"});

export const orderResponseSchema = z
    .strictObject({
        id: z.string().uuid(),
        eventId: z.string().uuid(),
        status: z.enum(orderStatusEnum.enumValues),
        totalCents: z.number().int().nonnegative(),
        createdAt: z.string().datetime(),
        tickets: z.array(ticketResponseSchema),
    })
    .meta({id: "Order"});

export const checkoutResponseSchema = orderResponseSchema
    .extend({
        checkoutUrl: z.url(),
    })
    .meta({id: "Checkout"});
export type TicketResponseDto = z.infer<typeof ticketResponseSchema>;
export type OrderResponseDto = z.infer<typeof orderResponseSchema>;

export function toTicketResponse(ticket: Ticket): TicketResponseDto {
    return {
        id: ticket.id,
        ticketTypeId: ticket.ticketTypeId,
        priceCents: ticket.priceCents,
        code: ticket.code,
        status: ticket.status,
    };
}

export function toOrderResponse(order: OrderWithTickets): OrderResponseDto {
    return {
        id: order.id,
        eventId: order.eventId,
        status: order.status,
        totalCents: order.totalCents,
        createdAt: order.createdAt.toISOString(),
        tickets: order.tickets.map(toTicketResponse),
    };
}
