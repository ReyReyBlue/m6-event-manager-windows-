import type {AuthUser} from "../auth/express.js";
import type {EventStaffService} from "../event-staff/event-staff.service.js";
import type {EventService} from "../event/event.service.js";
import {ConflictError, ForbiddenError, NotFoundError} from "../shared/errors/http.errors.js";
import type {TicketDetails, TicketRepository} from "../ticket/ticket.repository.js";
import type {ScanDto} from "./dto/scan.dto.js";
import type {Event} from "../db/schema/event.schema.js";
import {logger} from "../shared/logging/logger.js";

export type ScanResult = {
    ticketId: string;
    ticketType: string;
    usedAt: Date;
};

const SCAN_OPENS_BEFORE_START_MS = 2 * 60 * 60 * 1000;

export class ScanService {
    constructor(
        private readonly ticketRepository: TicketRepository,
        private readonly eventStaffService: EventStaffService,
        private readonly eventService: EventService,
    ) {}

    async scan(dto: ScanDto, user: AuthUser): Promise<ScanResult> {
        if (!(await this.eventStaffService.isStaff(dto.eventId, user))) {
            logger.child({module: "scan"}).warn(
                {
                    eventId: dto.eventId,
                    scannedBy: user.id,
                    reason: "Kasutaja ei ole ürituse turvamees",
                },
                "Pileti skannimine tagasi lükatud",
            );

            throw new ForbiddenError("Sa ei ole selle ürituse turvamees");
        }

        this.assertScanOpen(await this.eventService.findById(dto.eventId), user);

        const ticket = await this.ticketRepository.findByCode(dto.code);

        if (!ticket) {
            logger.child({module: "scan"}).warn(
                {
                    eventId: dto.eventId,
                    scannedBy: user.id,
                    reason: "Piletit ei leitud",
                },
                "Pileti skannimine tagasi lükatud",
            );

            throw new NotFoundError("Piletit ei leitud");
        }

        if (ticket.eventId !== dto.eventId) {
            logger.child({module: "scan"}).warn(
                {
                    eventId: dto.eventId,
                    scannedBy: user.id,
                    reason: "Pilet on teisele üritusele",
                },
                "Pileti skannimine tagasi lükatud",
            );
            throw new ConflictError("Pilet on teisele üritusele");
        }

        const used = await this.ticketRepository.markUsed(ticket.id, user.id);

        if (!used) {
            const current = await this.ticketRepository.findById(ticket.id);
            const reason = this.reason(current ?? ticket);

            logger.child({module: "scan"}).warn(
                {
                    ticketId: ticket.id,
                    eventId: dto.eventId,
                    scannedBy: user.id,
                    reason,
                },
                "Pileti skannimine tagasi lükatud",
            );

            throw new ConflictError(reason);
        }

        logger.child({module: "scan"}).info(
            {
                ticketId: used.id,
                eventId: dto.eventId,
                scannedBy: user.id,
            },
            "Pilet skanniti edukalt",
        );

        return {ticketId: used.id, ticketType: ticket.ticketTypeName, usedAt: used.usedAt!};
    }

    private assertScanOpen(event: Event, user: AuthUser): void {
        const now = Date.now();
        const opensAt = event.startsAt.getTime() - SCAN_OPENS_BEFORE_START_MS;

        if (now < opensAt || now > event.endsAt.getTime()) {
            logger.child({module: "scan"}).warn(
                {
                    eventId: event.id,
                    scannedBy: user.id,
                    reason: "Skännimine ei ole lubatud ajavahemikus",
                },
                "Pileti skannimine tagasi lükatud",
            );

            throw new ConflictError("Skännimine ei ole praegu avatud");
        }
    }

    private reason(ticket: TicketDetails): string {
        switch (ticket.status) {
            case "used": {
                const time = ticket.usedAt?.toLocaleTimeString("et-EE", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Europe/Tallinn",
                });
                return `Pilet on juba kasutatud (${time})`;
            }
            case "cancelled":
                return "Pilet on tühistatud";
            case "pending":
                return "Pilet ei ole makstud";
            default:
                return "Piletit ei saa kasutada";
        }
    }
}
