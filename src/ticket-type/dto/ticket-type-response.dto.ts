import type {TicketType} from "../../db/schema/ticket-type.schema.js";

export type TicketTypeResponseDto = {
    id: string;
    eventId: string;
    name: string;
    priceCents: number;
    capacity: number;
    sold: number;
    createdAt: string;
    updatedAt: string;
};

export function toTicketTypeResponse(ticketType: TicketType): TicketTypeResponseDto {
    return {
        id: ticketType.id,
        eventId: ticketType.eventId,
        name: ticketType.name,
        priceCents: ticketType.priceCents,
        capacity: ticketType.capacity,
        sold: ticketType.sold,
        createdAt: ticketType.createdAt.toISOString(),
        updatedAt: ticketType.updatedAt.toISOString(),
    };
}
