import {z} from "zod";
import type {TicketType} from "../../db/schema/ticket-type.schema.js";

export const publicTicketTypeResponseSchema = z
    .strictObject({
        id: z.string().uuid(),
        name: z.string(),
        priceCents: z.number().int().nonnegative(),
        available: z.number().int().nonnegative(),
    })
    .meta({id: "PublicTicketType"});

export type PublicTicketTypeResponseDto = z.infer<typeof publicTicketTypeResponseSchema>;

export function toPublicTicketTypeResponse(ticketType: TicketType): PublicTicketTypeResponseDto {
    return {
        id: ticketType.id,
        name: ticketType.name,
        priceCents: ticketType.priceCents,
        available: ticketType.capacity - ticketType.sold,
    };
}
