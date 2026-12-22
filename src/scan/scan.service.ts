import type {AuthUser} from "../auth/express.js";
import type {EventStaffService} from "../event-staff/event-staff.service.js";
import type {EventService} from "../event/event.service.js";
import {ConflictError, ForbiddenError, NotFoundError} from "../shared/errors/http.errors.js";
import type {TicketDetails, TicketRepository} from "../ticket/ticket.repository.js";
import type {ScanDto} from "./dto/scan.dto.js";
import type {Event} from "../db/schema/event.schema.js";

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
            throw new ForbiddenError("Sa ei ole selle ürituse turvamees");
        }

        this.assertScanOpen(await this.eventService.findById(dto.eventId));

        const ticket = await this.ticketRepository.findByCode(dto.code);

        if (!ticket) {
            throw new NotFoundError("Piletit ei leitud");
        }

        if (ticket.eventId !== dto.eventId) {
            throw new ConflictError("Pilet on teisele üritusele");
        }

        const used = await this.ticketRepository.markUsed(ticket.id, user.id);

        if (!used) {
            const current = await this.ticketRepository.findById(ticket.id);
            throw new ConflictError(this.reason(current ?? ticket));
        }

        return {ticketId: used.id, ticketType: ticket.ticketTypeName, usedAt: used.usedAt!};
    }

    private assertScanOpen(event: Event): void {
        const now = Date.now();
        const opensAt = event.startsAt.getTime() - SCAN_OPENS_BEFORE_START_MS;

        if (now < opensAt || now > event.endsAt.getTime()) {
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
