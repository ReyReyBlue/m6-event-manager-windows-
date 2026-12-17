import z from "zod";
import {isoDateTime} from "../../shared/validation/iso-date-time.helper.js";

export const createEventDto = z
    .object({
        title: z.string().min(1).max(255),
        description: z.string().min(1),
        shortDescription: z.string().min(1).max(500),
        imageUrl: z.url().max(500).optional(),
        locationName: z.string().min(1).max(255),
        address: z.string().min(1).max(255),
        city: z.string().min(1).max(100),
        startsAt: isoDateTime,
        endsAt: isoDateTime,
        salesStartAt: isoDateTime,
        salesEndAt: isoDateTime,
    })
    .refine((dto) => dto.endsAt > dto.startsAt, {
        message: "Üritus peab lõppema pärast algust",
        path: ["endsAt"],
    })
    .refine((dto) => dto.salesEndAt <= dto.endsAt, {
        message: "Müük ei saa kesta kauem kui üritus",
        path: ["salesEndAt"],
    })
    .refine((dto) => dto.salesStartAt < dto.salesEndAt, {
        message: "Müük peab lõppema pärast algust",
        path: ["salesEndAt"],
    });

export type CreateEventDto = z.infer<typeof createEventDto>;
