import type {TicketType} from "../../db/schema/ticket-type.schema.js";

export type PublicTicketTypeResponseDto = {
    id: string;
    name: string;
    priceCents: number;
    available: number;
};

export function toPublicTicketTypeResponse(ticketType: TicketType): PublicTicketTypeResponseDto {
    return {
        id: ticketType.id,
        name: ticketType.name,
        priceCents: ticketType.priceCents,
        available: ticketType.capacity - ticketType.sold,
    };
}
