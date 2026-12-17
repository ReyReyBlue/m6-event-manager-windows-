import type {AuthUser} from "../../src/auth/express.js";
import type {Event} from "../../src/db/schema/event.schema.js";
import type {Role} from "./auth.js";

export function eventBody(overrides: Record<string, unknown> = {}) {
    return {
        title: "Kontsert",
        description: "Pikk kirjeldus",
        shortDescription: "Lühike kirjeldus",
        imageUrl: "https://example.com/pilt.png",
        locationName: "Saku Suurhall",
        address: "Paldiski mnt 104b",
        city: "Tallinn",
        startsAt: "2026-12-01T19:00:00+02:00",
        endsAt: "2026-12-01T22:00:00+02:00",
        salesStartAt: "2026-11-01T10:00:00+02:00",
        salesEndAt: "2026-12-01T18:00:00+02:00",
        ...overrides,
    };
}

export function ticketTypeBody(overrides: Record<string, unknown> = {}) {
    return {
        name: "Tavapilet",
        priceCents: 2500,
        capacity: 100,
        ...overrides,
    };
}

export function buildEvent(overrides: Partial<Event> = {}): Event {
    return {
        id: crypto.randomUUID(),
        title: "Kontsert",
        description: "Pikk kirjeldus",
        shortDescription: "Lühike kirjeldus",
        imageUrl: null,
        locationName: "Saku Suurhall",
        address: "Paldiski mnt 104b",
        city: "Tallinn",
        startsAt: new Date("2026-12-01T17:00:00Z"),
        endsAt: new Date("2026-12-01T20:00:00Z"),
        salesStartAt: new Date("2026-11-01T08:00:00Z"),
        salesEndAt: new Date("2026-12-01T16:00:00Z"),
        status: "draft",
        organizerId: crypto.randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    };
}

export function buildUser(role: Role, overrides: Partial<AuthUser> = {}): AuthUser {
    return {
        id: crypto.randomUUID(),
        name: "Test Kasutaja",
        email: "test@test.ee",
        emailVerified: true,
        image: null,
        role,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    };
}

export function orderBody(eventId: string, items: {ticketTypeId: string; quantity: number}[]) {
    return {
        eventId,
        items,
    };
}
