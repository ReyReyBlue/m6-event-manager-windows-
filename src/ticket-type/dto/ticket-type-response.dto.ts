import {z} from "zod";
import type {TicketType} from "../../db/schema/ticket-type.schema.js";

export const ticketTypeResponseSchema = z
    .strictObject({
        id: z.string().uuid(),
        eventId: z.string().uuid(),
        name: z.string(),
        priceCents: z.number().int().nonnegative(),
        capacity: z.number().int().positive(),
        sold: z.number().int().nonnegative(),
        createdAt: z.string().datetime(),
        updatedAt: z.string().datetime(),
    })
    .meta({id: "TicketType"});

export type TicketTypeResponseDto = z.infer<typeof ticketTypeResponseSchema>;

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
