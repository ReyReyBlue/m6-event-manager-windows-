import {asc, eq} from "drizzle-orm";
import type {Database, Transaction} from "../db/index.js";
import {type CreateEvent, type Event, eventSchema} from "../db/schema/event.schema.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";

export class EventRepository {
    constructor(private readonly db: Database) {}

    async findAll(): Promise<Event[]> {
        return this.db.select().from(eventSchema).orderBy(asc(eventSchema.startsAt), asc(eventSchema.id));
    }

    async findAllPublished(): Promise<Event[]> {
        return this.db
            .select()
            .from(eventSchema)
            .where(eq(eventSchema.status, "published"))
            .orderBy(asc(eventSchema.startsAt), asc(eventSchema.id));
    }

    async findAllByOrganizerId(organizerId: string): Promise<Event[]> {
        return this.db
            .select()
            .from(eventSchema)
            .where(eq(eventSchema.organizerId, organizerId))
            .orderBy(asc(eventSchema.startsAt), asc(eventSchema.id));
    }

    async findById(id: string): Promise<Event | undefined> {
        const [event] = await this.db.select().from(eventSchema).where(eq(eventSchema.id, id));
        return event;
    }

    async create(event: CreateEvent): Promise<Event> {
        const [createdEvent] = await this.db.insert(eventSchema).values(event).returning();

        if (!createdEvent) {
            throw new UnexpectedError("INSERT ei tagastanud üritust");
        }

        return createdEvent;
    }

    async update(id: string, event: Partial<CreateEvent>, tx?: Transaction): Promise<Event | undefined> {
        const db = tx ?? this.db;
        const [updatedEvent] = await db.update(eventSchema).set(event).where(eq(eventSchema.id, id)).returning();

        return updatedEvent;
    }

    async delete(id: string): Promise<void> {
        await this.db.delete(eventSchema).where(eq(eventSchema.id, id));
    }
}
