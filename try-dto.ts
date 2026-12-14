import {createEventDto} from "./src/event/dto/create-event.dto.js";

const result = createEventDto.safeParse({
    title: "Testüritus",
    description: "See on API testüritus.",
    shortDescription: "API test",
    locationName: "Kool",
    address: "Näidise tänav 1",
    city: "Tallinn",
    startsAt: "2027-05-10T12:00:00+02:00",
    endsAt: "2027-05-10T14:00:00+02:00",
    salesStartAt: "2027-05-01T10:00:00+02:00",
    salesEndAt: "2027-05-10T12:00:00+02:00",
});

console.log(result.success ? result.data : result.error.issues);