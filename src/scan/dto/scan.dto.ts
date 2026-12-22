import {z} from "zod";

export const scanDto = z.object({
    eventId: z.uuid(),
    code: z.string().min(1).max(64),
});

export type ScanDto = z.infer<typeof scanDto>;
