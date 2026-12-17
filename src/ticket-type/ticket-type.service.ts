import type {AuthUser} from "../auth/express.js";
import type {Event} from "../db/schema/event.schema.js";
import type {TicketType} from "../db/schema/ticket-type.schema.js";
import type {EventService} from "../event/event.service.js";
import {ConflictError, NotFoundError} from "../shared/errors/http.errors.js";
import type {CreateTicketTypeDto} from "./dto/create-ticket-type.dto.js";
import type {TicketTypeRepository} from "./ticket-type.repository.js";

export class TicketTypeService {
    constructor(
        private readonly repository: TicketTypeRepository,
        private readonly eventService: EventService,
    ) {}

    async findAll(eventId: string, user: AuthUser): Promise<TicketType[]> {
        await this.eventService.findOwnedById(eventId, user);
        return this.repository.findAllByEventId(eventId);
    }

    async findAllPublished(eventId: string): Promise<TicketType[]> {
        await this.eventService.findPublishedById(eventId);
        return this.repository.findAllByEventId(eventId);
    }

    async create(eventId: string, ticketType: CreateTicketTypeDto, user: AuthUser): Promise<TicketType> {
        await this.findEditableEvent(eventId, user);
        return this.repository.create({...ticketType, eventId});
    }

    async update(eventId: string, id: string, ticketType: CreateTicketTypeDto, user: AuthUser): Promise<TicketType> {
        await this.findEditableEvent(eventId, user);
        const existing = await this.findById(eventId, id);

        if (ticketType.capacity < existing.sold) {
            throw new ConflictError(`Kogus ei saa olla väiksem kui müüdud piletite arv (${existing.sold})`);
        }

        const updated = await this.repository.update(id, ticketType);

        if (!updated) {
            throw new NotFoundError("Piletitüüpi ei leitud");
        }

        return updated;
    }

    async delete(eventId: string, id: string, user: AuthUser): Promise<void> {
        await this.findEditableEvent(eventId, user);
        const existing = await this.findById(eventId, id);

        if (existing.sold > 0) {
            throw new ConflictError("Piletitüüpi, millel on müüdud pileteid, ei saa kustutada");
        }

        await this.repository.delete(id);
    }

    private async findById(eventId: string, id: string): Promise<TicketType> {
        const ticketType = await this.repository.findById(eventId, id);

        if (!ticketType) {
            throw new NotFoundError("Piletitüüpi ei leitud");
        }

        return ticketType;
    }

    private async findEditableEvent(eventId: string, user: AuthUser): Promise<Event> {
        const event = await this.eventService.findOwnedById(eventId, user);

        if (event.status === "cancelled") {
            throw new ConflictError("Tühistatud ürituse piletitüüpe ei saa muuta");
        }

        return event;
    }
}
