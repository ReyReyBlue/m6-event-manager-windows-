import z from "zod";

export const createTicketTypeDto = z.object({
    name: z.string().min(1).max(100),
    priceCents: z.int().min(0),
    capacity: z.int().positive(),
});

export type CreateTicketTypeDto = z.infer<typeof createTicketTypeDto>;
