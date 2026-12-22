import {beforeEach, describe, expect, it, vi} from "vitest";
import {createEventDto} from "../../src/event/dto/create-event.dto.js";
import type {EventRepository} from "../../src/event/event.repository.js";
import {EventService} from "../../src/event/event.service.js";
import {ConflictError, ForbiddenError, NotFoundError} from "../../src/shared/errors/http.errors.js";
import {buildEvent, buildUser, eventBody} from "../helpers/factories.js";
import type {JobQueue} from "../../src/jobs/job.queue.js";
import type {Database} from "../../src/db/index.js";

function createService() {
    const repository = {
        findAll: vi.fn(),
        findAllByOrganizerId: vi.fn(),
        findAllPublished: vi.fn(),
        findById: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
    };

    const db = {
        transaction: vi.fn(async (callback: (tx: any) => Promise<any>) => callback("tx")),
    };

    const jobQueue = {
        eventCancelled: vi.fn(),
    };

    const service = new EventService(
        repository as unknown as EventRepository,
        db as unknown as Database,
        jobQueue as unknown as JobQueue,
    );

    return {service, repository, db, jobQueue};
}

describe("EventService", () => {
    let service: EventService;
    let repository: ReturnType<typeof createService>["repository"];
    let jobQueue: ReturnType<typeof createService>["jobQueue"];

    it("publish muudab mustandi avaldatuks", async () => {
        const owner = buildUser("organizer");
        const event = buildEvent({organizerId: owner.id, status: "draft"});

        repository.findById.mockResolvedValue(event);

        await service.publish(event.id, owner);

        expect(repository.update).toHaveBeenCalledWith(event.id, {status: "published"}, undefined);
    });

    it("cancel muudab ürituse tühistatuks ja lisab töö samas tehingus", async () => {
        const owner = buildUser("organizer");
        const event = buildEvent({organizerId: owner.id, status: "published"});

        repository.findById.mockResolvedValue(event);

        await service.cancel(event.id, owner);

        expect(repository.update).toHaveBeenCalledWith(event.id, {status: "cancelled"}, "tx");
        expect(jobQueue.eventCancelled).toHaveBeenCalledWith(event.id, "tx");
    });

    beforeEach(() => {
        ({service, repository, jobQueue} = createService());
        repository.update.mockResolvedValue(buildEvent());
    });

    it("findById viskab NotFoundError'i, kui üritust pole", async () => {
        repository.findById.mockResolvedValue(undefined);

        await expect(service.findById(crypto.randomUUID())).rejects.toThrow(NotFoundError);
    });

    it("findAll tagastab korraldajale ainult tema enda üritused", async () => {
        const organizer = buildUser("organizer");
        const pagination = {limit: 20, offset: 0};

        await service.findAll(organizer, pagination);

        expect(repository.findAllByOrganizerId).toHaveBeenCalledWith(organizer.id, pagination);
        expect(repository.findAll).not.toHaveBeenCalled();
    });

    it("update viskab ForbiddenError'i, kui üritus kuulub teisele korraldajale", async () => {
        repository.findById.mockResolvedValue(buildEvent());

        const dto = createEventDto.parse(eventBody());

        await expect(service.update(crypto.randomUUID(), dto, buildUser("organizer"))).rejects.toThrow(ForbiddenError);
        expect(repository.update).not.toHaveBeenCalled();
    });

    it("publish viskab ConflictError'i, kui üritus on juba avaldatud", async () => {
        const owner = buildUser("organizer");
        repository.findById.mockResolvedValue(buildEvent({organizerId: owner.id, status: "published"}));

        await expect(service.publish(crypto.randomUUID(), owner)).rejects.toThrow(ConflictError);
    });

    it("admin näeb kõiki üritusi", async () => {
        const admin = buildUser("admin");
        const pagination = {limit: 20, offset: 0};

        await service.findAll(admin, pagination);

        expect(repository.findAll).toHaveBeenCalledWith(pagination);
        expect(repository.findAllByOrganizerId).not.toHaveBeenCalled();
    });

    it("create edastab repository'le õige organizerId", async () => {
        const organizerId = crypto.randomUUID();
        const dto = createEventDto.parse(eventBody());
        const createdEvent = buildEvent({organizerId});

        repository.create.mockResolvedValue(createdEvent);

        await service.create(dto, organizerId);

        expect(repository.create).toHaveBeenCalledWith({
            ...dto,
            organizerId,
        });
    });

    it("update seab puuduva imageUrl väärtuseks null", async () => {
        const owner = buildUser("organizer");
        const event = buildEvent({organizerId: owner.id});

        repository.findById.mockResolvedValue(event);

        const body = eventBody();
        const {imageUrl: _imageUrl, ...bodyWithoutImage} = body;
        const dto = createEventDto.parse(bodyWithoutImage);

        await service.update(event.id, dto, owner);

        expect(repository.update).toHaveBeenCalledWith(event.id, expect.objectContaining({imageUrl: null}));
    });

    it("delete viskab ConflictError'i, kui üritus pole mustand", async () => {
        const owner = buildUser("organizer");
        const event = buildEvent({
            organizerId: owner.id,
            status: "published",
        });

        repository.findById.mockResolvedValue(event);

        await expect(service.delete(event.id, owner)).rejects.toThrow(ConflictError);

        expect(repository.delete).not.toHaveBeenCalled();
    });

    it("findPublishedById tagastab avaldatud ürituse", async () => {
        const event = buildEvent({status: "published"});

        repository.findById.mockResolvedValue(event);

        await expect(service.findPublishedById(event.id)).resolves.toEqual(event);
    });

    it("findPublishedById ei tagasta mustandis üritust", async () => {
        const event = buildEvent({status: "draft"});

        repository.findById.mockResolvedValue(event);

        await expect(service.findPublishedById(event.id)).rejects.toThrow(NotFoundError);
    });
});
