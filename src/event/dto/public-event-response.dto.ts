import {z} from "zod";
import type {Event} from "../../db/schema/event.schema.js";

export const publicEventResponseSchema = z
    .strictObject({
        id: z.string().uuid(),
        title: z.string(),
        description: z.string(),
        shortDescription: z.string(),
        imageUrl: z.string().nullable(),
        locationName: z.string(),
        address: z.string(),
        city: z.string(),
        startsAt: z.string().datetime(),
        endsAt: z.string().datetime(),
        salesStartAt: z.string().datetime(),
        salesEndAt: z.string().datetime(),
    })
    .meta({id: "PublicEvent"});

export type PublicEventResponseDto = z.infer<typeof publicEventResponseSchema>;

export function toPublicEventResponse(event: Event): PublicEventResponseDto {
    return {
        id: event.id,
        title: event.title,
        description: event.description,
        shortDescription: event.shortDescription,
        imageUrl: event.imageUrl,
        locationName: event.locationName,
        address: event.address,
        city: event.city,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt.toISOString(),
        salesStartAt: event.salesStartAt.toISOString(),
        salesEndAt: event.salesEndAt.toISOString(),
    };
}
