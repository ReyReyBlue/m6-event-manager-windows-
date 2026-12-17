import type {OrderWithTickets, Ticket} from "../../db/schema/order.schema.js";

export type TicketResponseDto = {
    id: string;
    ticketTypeId: string;
    priceCents: number;
    code: string;
    status: Ticket["status"];
};

export type OrderResponseDto = {
    id: string;
    eventId: string;
    status: OrderWithTickets["status"];
    totalCents: number;
    createdAt: string;
    tickets: TicketResponseDto[];
};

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
