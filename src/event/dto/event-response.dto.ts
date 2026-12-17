import type {Event, EventStatusEnum} from "../../db/schema/event.schema.js";

export type EventResponseDto = {
    id: string;
    title: string;
    description: string;
    shortDescription: string;
    imageUrl: string | null;
    locationName: string;
    address: string;
    city: string;
    startsAt: string;
    endsAt: string;
    salesStartAt: string;
    salesEndAt: string;
    organizerId: string;
    status: EventStatusEnum;
    createdAt: string;
    updatedAt: string;
};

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
