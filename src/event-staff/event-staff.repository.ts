import {and, eq} from "drizzle-orm";
import type {Database} from "../db/index.js";
import {eventStaffSchema} from "../db/schema/event-staff.schema.js";
import {user} from "../db/schema/auth.js";

export type StaffMember = {
    userId: string;
    name: string;
    email: string;
    addedAt: Date;
};

export class EventStaffRepository {
    constructor(private readonly db: Database) {}

    async findAllByEventId(eventId: string): Promise<StaffMember[]> {
        return this.db
            .select({
                userId: user.id,
                name: user.name,
                email: user.email,
                addedAt: eventStaffSchema.createdAt,
            })
            .from(eventStaffSchema)
            .innerJoin(user, eq(eventStaffSchema.userId, user.id))
            .where(eq(eventStaffSchema.eventId, eventId));
    }

    async exists(eventId: string, userId: string): Promise<boolean> {
        const [row] = await this.db
            .select({userId: eventStaffSchema.userId})
            .from(eventStaffSchema)
            .where(and(eq(eventStaffSchema.eventId, eventId), eq(eventStaffSchema.userId, userId)));

        return row !== undefined;
    }

    async add(eventId: string, userId: string): Promise<boolean> {
        const rows = await this.db.insert(eventStaffSchema).values({eventId, userId}).onConflictDoNothing().returning();

        return rows.length > 0;
    }

    async remove(eventId: string, userId: string): Promise<boolean> {
        const rows = await this.db
            .delete(eventStaffSchema)
            .where(and(eq(eventStaffSchema.eventId, eventId), eq(eventStaffSchema.userId, userId)))
            .returning();

        return rows.length > 0;
    }
}
