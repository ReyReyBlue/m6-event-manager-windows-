import {eq, like, sql} from "drizzle-orm";
import type {Role} from "../auth/roles.js";
import {env} from "../config/env.js";
import {db, pool} from "../db/index.js";
import {user} from "../db/schema/auth.js";
import {type CreateEvent, type EventStatusEnum, eventSchema} from "../db/schema/event.schema.js";
import {type TicketType, ticketTypeSchema} from "../db/schema/ticket-type.schema.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";
import {type Ticket, orderSchema, ticketSchema} from "../db/schema/order.schema.js";
import {eventStaffSchema} from "../db/schema/event-staff.schema.js";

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

type SeedItem = {ticketType: TicketType; quantity: number};
type SeedOrderStatus = "pending" | "paid" | "expired";

async function createOrder(userId: string, eventId: string, items: SeedItem[], status: SeedOrderStatus) {
    const ticketStatus: Ticket["status"] =
        status === "paid" ? "active" : status === "pending" ? "pending" : "cancelled";

    const tickets = items.flatMap(({ticketType, quantity}) =>
        Array.from({length: quantity}, () => ({
            ticketTypeId: ticketType.id,
            priceCents: ticketType.priceCents,
            code: crypto.randomUUID(),
            status: ticketStatus,
        })),
    );

    const totalCents = tickets.reduce((sum, ticket) => sum + ticket.priceCents, 0);

    const stripePaymentIntentId = status === "paid" ? `pi_seed_${crypto.randomUUID()}` : null;
    const [order] = await db
        .insert(orderSchema)
        .values({userId, eventId, status, totalCents, stripePaymentIntentId})
        .returning();
    if (!order) throw new UnexpectedError("Tellimust ei loodud");

    const createdTickets = await db
        .insert(ticketSchema)
        .values(tickets.map((ticket) => ({...ticket, orderId: order.id})))
        .returning();

    if (status !== "expired") {
        for (const {ticketType, quantity} of items) {
            await db
                .update(ticketTypeSchema)
                .set({sold: sql`${ticketTypeSchema.sold} + ${quantity}`})
                .where(eq(ticketTypeSchema.id, ticketType.id));
        }
    }
    return createdTickets;
}

async function cancelTicket(ticket: Ticket) {
    await db.update(ticketSchema).set({status: "cancelled"}).where(eq(ticketSchema.id, ticket.id));

    await db
        .update(ticketTypeSchema)
        .set({sold: sql`${ticketTypeSchema.sold} - 1`})
        .where(eq(ticketTypeSchema.id, ticket.ticketTypeId));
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
const security = await createUser("Siim Turvamees", "security@seed.test", "security");
const attendeeA = await createUser("Anu Ostja", "attendee-a@seed.test", "attendee");
const attendeeB = await createUser("Peeter Ostja", "attendee-b@seed.test", "attendee");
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

function eventByTitle(title: string) {
    const event = events.find((candidate) => candidate.title === title);
    if (!event) throw new UnexpectedError(`Üritust "${title}" pole`);
    return event;
}

function typeOf(eventTitle: string, name: string): TicketType {
    const event = eventByTitle(eventTitle);
    const ticketType = ticketTypes.find((candidate) => candidate.eventId === event.id && candidate.name === name);
    if (!ticketType) throw new UnexpectedError(`Piletitüüpi "${name}" pole`);
    return ticketType;
}

const rock = eventByTitle("Rokiõhtu");
const jazz = eventByTitle("Jazzi õhtu");
const tonight = eventByTitle("Elektroonilise muusika öö");
const opera = eventByTitle("Ooperigala");
await db.insert(eventStaffSchema).values([
    {eventId: rock.id, userId: security.id},
    {eventId: tonight.id, userId: security.id},
]);

// Rokiõhtu VIP on välja müüdud (10/10)
await createOrder(attendeeA.id, rock.id, [{ticketType: typeOf("Rokiõhtu", "VIP"), quantity: 4}], "paid");
await createOrder(attendeeB.id, rock.id, [{ticketType: typeOf("Rokiõhtu", "VIP"), quantity: 6}], "paid");
await createOrder(attendeeA.id, rock.id, [{ticketType: typeOf("Rokiõhtu", "Tavapilet"), quantity: 2}], "paid");

// Täna õhtul: üks kasutatud ja üks aktiivne pilet skännimiseks (#40)
const tonightTickets = await createOrder(
    attendeeA.id,
    tonight.id,
    [{ticketType: typeOf("Elektroonilise muusika öö", "Tavapilet"), quantity: 2}],
    "paid",
);

const [usedTicket] = tonightTickets;

if (usedTicket) {
    await db
        .update(ticketSchema)
        .set({
            status: "used",
            usedAt: new Date(),
            scannedBy: security.id,
        })
        .where(eq(ticketSchema.id, usedTicket.id));
}

// Makse ootel ja aegunud tellimus
await createOrder(attendeeB.id, jazz.id, [{ticketType: typeOf("Jazzi õhtu", "Tavapilet"), quantity: 2}], "pending");
await createOrder(attendeeA.id, jazz.id, [{ticketType: typeOf("Jazzi õhtu", "VIP"), quantity: 1}], "expired");

// Möödunud üritus
await createOrder(attendeeA.id, opera.id, [{ticketType: typeOf("Ooperigala", "Tavapilet"), quantity: 2}], "paid");

// Ostja tühistab enda Rokiõhtu pileti – tagastatud raha
const cancelledTicketOrder = await createOrder(
    attendeeB.id,
    rock.id,
    [{ticketType: typeOf("Rokiõhtu", "Tavapilet"), quantity: 1}],
    "paid",
);

const [cancelledTicket] = cancelledTicketOrder;

if (cancelledTicket) {
    await cancelTicket(cancelledTicket);
}

// Üritus tühistatakse pärast piletite müüki – kõik piletid tagastatakse
const cancelledConcert = eventByTitle("Tühistatud kontsert");

const refundedTickets = await createOrder(
    attendeeA.id,
    cancelledConcert.id,
    [{ticketType: typeOf("Tühistatud kontsert", "Tavapilet"), quantity: 2}],
    "paid",
);

for (const ticket of refundedTickets) {
    await cancelTicket(ticket);
}

if (realUserEmail) {
    const [realUser] = await db.select().from(user).where(eq(user.email, realUserEmail));
    if (realUser) {
        await createOrder(realUser.id, rock.id, [{ticketType: typeOf("Rokiõhtu", "Tavapilet"), quantity: 2}], "paid");
        await createOrder(
            realUser.id,
            tonight.id,
            [{ticketType: typeOf("Elektroonilise muusika öö", "VIP"), quantity: 1}],
            "paid",
        );
    }
}

const mismatches = await db.execute<{name: string; sold: number; tickets: string}>(sql`
    SELECT
        tt.name,
        tt.sold,
        COUNT(t.id) FILTER (WHERE t.status IN ('pending', 'active', 'used')) AS tickets
    FROM ticket_types tt
    LEFT JOIN tickets t ON t.ticket_type_id = tt.id
    GROUP BY tt.id
    HAVING tt.sold <> COUNT(t.id) FILTER (WHERE t.status IN ('pending', 'active', 'used'))
`);

if (mismatches.rows.length > 0) {
    console.error("sold ei klapi piletitega:", mismatches.rows);
    process.exit(1);
}

console.log("\nSeederi andmed on loodud. Testimiseks kasuta järgmisi rolle:");

console.table([
    {roll: "admin", kes: realUserEmail ?? "admin@seed.test (sisse logida ei saa)"},
    {roll: "organizer", kes: "organizer-a@seed.test, organizer-b@seed.test"},
    {roll: "security", kes: "security@seed.test (Rokiõhtu, Elektroonilise muusika öö)"},
    {roll: "attendee", kes: "attendee-a@seed.test, attendee-b@seed.test"},
]);

console.log(`Valmis: 6 kasutajat, ${events.length} üritust, ${ticketTypes.length} piletitüüpi`);
await pool.end();
