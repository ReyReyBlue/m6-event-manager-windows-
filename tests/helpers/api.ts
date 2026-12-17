import request from "supertest";
import app from "../../src/app.js";
import {loginAs} from "./auth.js";
import {eventBody, ticketTypeBody} from "./factories.js";

export async function createEventAsOrganizer(overrides: Record<string, unknown> = {}) {
    const organizer = await loginAs("organizer");
    const response = await request(app).post("/api/events").set("Cookie", organizer.cookie).send(eventBody(overrides));
    return {organizer, event: response.body};
}

export async function createPublishedEvent(overrides: Record<string, unknown> = {}) {
    const {organizer, event} = await createEventAsOrganizer(overrides);
    const response = await request(app).post(`/api/events/${event.id}/publish`).set("Cookie", organizer.cookie);
    return {organizer, event: response.body};
}

export async function createTicketType(eventId: string, cookie: string, overrides: Record<string, unknown> = {}) {
    const response = await request(app)
        .post(`/api/events/${eventId}/ticket-types`)
        .set("Cookie", cookie)
        .send(ticketTypeBody(overrides));

    return response.body;
}

export async function createOnSaleEvent(ticketTypes: Record<string, unknown>[] = []) {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const {organizer, event} = await createPublishedEvent({
        startsAt: tomorrow.toISOString(),
        endsAt: new Date(tomorrow.getTime() + 60 * 60 * 1000).toISOString(),
        salesStartAt: yesterday.toISOString(),
        salesEndAt: tomorrow.toISOString(),
    });

    const createdTicketTypes = [];

    for (const ticketType of ticketTypes) {
        createdTicketTypes.push(await createTicketType(event.id, organizer.cookie, ticketType));
    }

    return {organizer, event, ticketTypes: createdTicketTypes};
}
