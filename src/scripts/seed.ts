import {eq, like, sql} from "drizzle-orm";
import type {Role} from "../auth/roles.js";
import {env} from "../config/env.js";
import {db, pool} from "../db/index.js";
import {user} from "../db/schema/auth.js";
import {type CreateEvent, type EventStatusEnum, eventSchema} from "../db/schema/event.schema.js";
import {ticketTypeSchema} from "../db/schema/ticket-type.schema.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";

if (env.NODE_ENV === "production") {
    console.error("Seederit ei käivitata tootmises");
    process.exit(1);
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();

type Venue = Pick<CreateEvent, "locationName" | "address" | "city">;

const SAKU: Venue = {locationName: "Saku Suurhall", address: "Paldiski mnt 104b", city: "Tallinn"};
const VANEMUINE: Venue = {locationName: "Vanemuise Kontserdimaja", address: "Vanemuise 6", city: "Tartu"};
const KATEL: Venue = {locationName: "Kultuurikatel", address: "Põhja pst 27a", city: "Tallinn"};

async function createUser(name: string, email: string, role: Role) {
    const [created] = await db.insert(user).values({name, email, emailVerified: true, role}).returning();
    if (!created) throw new UnexpectedError("Kasutajat ei loodud");
    return created;
}

function buildEvent(
    title: string,
    status: EventStatusEnum,
    startsInDays: number,
    organizerId: string,
    venue: Venue,
    salesStartInDays = startsInDays - 30,
): CreateEvent {
    const startsAt = new Date(now + startsInDays * DAY);
    return {
        title,
        shortDescription: `${title}: ${venue.locationName}`,
        description: `${title} toimub kohas ${venue.locationName} (${venue.address}, ${venue.city}).`,
        imageUrl: `https://picsum.photos/seed/${encodeURIComponent(title)}/800/450`,
        ...venue,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 4 * HOUR),
        salesStartAt: new Date(now + salesStartInDays * DAY),
        salesEndAt: startsAt,
        status,
        organizerId,
    };
}

const realUserEmail = process.argv[2];

if (realUserEmail) {
    const [realUser] = await db.update(user).set({role: "admin"}).where(eq(user.email, realUserEmail)).returning();
    if (!realUser) {
        console.error(`Kasutajat ${realUserEmail} pole. Logi enne korra sisse.`);
        process.exit(1);
    }
    console.log(`${realUserEmail} on nüüd admin`);
}

await db.execute(sql`TRUNCATE TABLE ${eventSchema} CASCADE`);
await db.delete(user).where(like(user.email, "%@seed.test"));

const organizerA = await createUser("Kati Korraldaja", "organizer-a@seed.test", "organizer");
const organizerB = await createUser("Mart Korraldaja", "organizer-b@seed.test", "organizer");
await createUser("Siim Turvamees", "security@seed.test", "security");
await createUser("Anu Ostja", "attendee-a@seed.test", "attendee");
await createUser("Peeter Ostja", "attendee-b@seed.test", "attendee");
await createUser("Admin", "admin@seed.test", "admin");

const events = await db
    .insert(eventSchema)
    .values([
        buildEvent("Rokiõhtu", "published", 14, organizerA.id, SAKU),
        buildEvent("Jazzi õhtu", "published", 30, organizerB.id, VANEMUINE),
        buildEvent("Tehnoloogiakonverents", "published", 60, organizerA.id, KATEL, 7),
        buildEvent("Elektroonilise muusika öö", "published", 2 / 24, organizerB.id, KATEL),
        buildEvent("Suvefestival", "draft", 90, organizerA.id, SAKU),
        buildEvent("Tühistatud kontsert", "cancelled", 20, organizerB.id, VANEMUINE),
        buildEvent("Ooperigala", "completed", -30, organizerA.id, VANEMUINE),
    ])
    .returning();

const ticketTypes = await db
    .insert(ticketTypeSchema)
    .values(
        events.flatMap((event) => [
            {eventId: event.id, name: "Tavapilet", priceCents: 2500, capacity: 100},
            {eventId: event.id, name: "VIP", priceCents: 7500, capacity: 10},
        ]),
    )
    .returning();

console.log(`Valmis: 6 kasutajat, ${events.length} üritust, ${ticketTypes.length} piletitüüpi`);
await pool.end();
