import {z} from "zod";
import type {ScanResult} from "../scan.service.js";

export const scanResponseSchema = z
    .strictObject({
        ticketId: z.string().uuid(),
        ticketType: z.string(),
        usedAt: z.string().datetime(),
    })
    .meta({id: "Scan"});

export type ScanResponseDto = z.infer<typeof scanResponseSchema>;

export function toScanResponse(result: ScanResult): ScanResponseDto {
    return {
        ticketId: result.ticketId,
        ticketType: result.ticketType,
        usedAt: result.usedAt.toISOString(),
    };
}
