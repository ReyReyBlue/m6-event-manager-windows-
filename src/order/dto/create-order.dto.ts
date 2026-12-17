import z from "zod";

export const createOrderDto = z.object({
    eventId: z.uuid(),
    items: z
        .array(
            z.object({
                ticketTypeId: z.uuid(),
                quantity: z.int().min(1).max(10),
            }),
        )
        .min(1)
        .refine((items) => new Set(items.map((item) => item.ticketTypeId)).size === items.length, {
            message: "Sama piletitüüp on korvis mitu korda",
        }),
});

export type CreateOrderDto = z.infer<typeof createOrderDto>;
