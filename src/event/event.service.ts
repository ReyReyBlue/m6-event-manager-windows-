
import type {AuthUser} from "../auth/express.js";
import type {Event, EventStatusEnum} from "../db/schema/event.schema.js";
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

    async findAllPublished(): Promise<Event[]> {
        return this.repository.findAllPublished();
    }

    async findPublishedById(id: string): Promise<Event> {
        const event = await this.findById(id);

        if (event.status !== "published") {
            throw new NotFoundError("Üritust ei leitud");
        }

        return event;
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
        await this.findOwnedById(id, user);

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
    async publish(id: string, user: AuthUser): Promise<Event> {
        return this.changeStatus(id, user, "draft", "published");
    }

    async cancel(id: string, user: AuthUser): Promise<Event> {
        return this.changeStatus(id, user, "published", "cancelled");
    }

    private async changeStatus(
        id: string,
        user: AuthUser,
        from: EventStatusEnum,
        to: EventStatusEnum,
    ): Promise<Event> {
        const event = await this.findOwnedById(id, user);

        if (event.status !== from) {
            throw new ConflictError(`Üritust olekus "${event.status}" ei saa muuta olekusse "${to}"`);
        }

        const updated = await this.repository.update(id, {status: to});

        if (!updated) {
            throw new NotFoundError("Üritust ei leitud");
        }

        return updated;
    }
}
