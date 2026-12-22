import type {ScanResult} from "../scan.service.js";

export function toScanResponse(result: ScanResult) {
    return {
        ticketId: result.ticketId,
        ticketType: result.ticketType,
        usedAt: result.usedAt.toISOString(),
    };
}
