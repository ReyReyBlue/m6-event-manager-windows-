
import type {AuthUser} from "../auth/express.js";
import type {Event} from "../db/schema/event.schema.js";
import {ConflictError, ForbiddenError, NotFoundError} from "../shared/errors/http.errors.js";
import type {CreateEventDto} from "./dto/create-event.dto.js";
import type {EventRepository} from "./event.repository.js";

export class EventService {
    constructor(private readonly repository: EventRepository) {}

    async findAll(user: AuthUser): Promise<Event[]> {
        if (user.role === "admin") {
            return this.repository.findAll();
        }

        return this.repository.findAllByOrganizerId(user.id);
    }

    async findById(id: string): Promise<Event> {
        const event = await this.repository.findById(id);

        if (!event) {
            throw new NotFoundError("Üritust ei leitud");
        }

        return event;
    }

    async findOwnedById(id: string, user: AuthUser): Promise<Event> {
        const event = await this.findById(id);

        if (user.role !== "admin" && event.organizerId !== user.id) {
            throw new ForbiddenError("See ei ole sinu üritus");
        }

        return event;
    }

    async create(event: CreateEventDto, organizerId: string): Promise<Event> {
        return this.repository.create({...event, organizerId});
    }
        async update(id: string, dto: CreateEventDto, user: AuthUser): Promise<Event> {
        const event = await this.findOwnedById(id, user);

        const updatedEvent = await this.repository.update(id, {
            ...dto,
            imageUrl: dto.imageUrl ?? null,
        });

        if (!updatedEvent) {
            throw new NotFoundError("Üritust ei leitud");
        }

        return updatedEvent;
    }

    async delete(id: string, user: AuthUser): Promise<void> {
        const event = await this.findOwnedById(id, user);

        if (event.status !== "draft") {
            throw new ConflictError("Ainult mustandis üritust saab kustutada");
        }

        await this.repository.delete(id);
    }
}
