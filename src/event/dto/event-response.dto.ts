import {z} from "zod";
import type {Event} from "../../db/schema/event.schema.js";
import {statusEnum} from "../../db/schema/event.schema.js";

export const eventResponseSchema = z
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
        organizerId: z.string().uuid(),
        status: z.enum(statusEnum.enumValues),
        createdAt: z.string().datetime(),
        updatedAt: z.string().datetime(),
    })
    .meta({id: "Event"});

export type EventResponseDto = z.infer<typeof eventResponseSchema>;

export function toEventResponse(event: Event): EventResponseDto {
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
        organizerId: event.organizerId,
        status: event.status,
        createdAt: event.createdAt.toISOString(),
        updatedAt: event.updatedAt.toISOString(),
    };
}
