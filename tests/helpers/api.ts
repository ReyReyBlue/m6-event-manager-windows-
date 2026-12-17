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
