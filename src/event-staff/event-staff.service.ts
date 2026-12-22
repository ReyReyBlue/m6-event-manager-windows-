import type {AuthUser} from "../auth/express.js";
import type {EventService} from "../event/event.service.js";
import type {UserRepository} from "../user/user.repository.js";
import {ConflictError, NotFoundError} from "../shared/errors/http.errors.js";
import type {EventStaffRepository, StaffMember} from "./event-staff.repository.js";
import {logger} from "../shared/logging/logger.js";

export class EventStaffService {
    constructor(
        private readonly repository: EventStaffRepository,
        private readonly eventService: EventService,
        private readonly userRepository: UserRepository,
    ) {}

    async findAll(eventId: string, user: AuthUser): Promise<StaffMember[]> {
        await this.eventService.findOwnedById(eventId, user);
        return this.repository.findAllByEventId(eventId);
    }

    async add(eventId: string, email: string, user: AuthUser): Promise<StaffMember[]> {
        await this.eventService.findOwnedById(eventId, user);
        const member = await this.userRepository.findByEmail(email);

        if (!member) {
            throw new NotFoundError("Kasutajat ei leitud");
        }

        if (member.role !== "security") {
            throw new ConflictError("Kasutaja ei ole turvamees (roll security)");
        }

        if (!(await this.repository.add(eventId, member.id))) {
            throw new ConflictError("Turvamees on juba sellel üritusel");
        }

        logger.child({module: "event-staff"}).info(
            {
                eventId,
                staffUserId: member.id,
                changedBy: user.id,
            },
            "Turvamees lisati üritusele",
        );

        return this.repository.findAllByEventId(eventId);
    }

    async remove(eventId: string, userId: string, user: AuthUser): Promise<void> {
        await this.eventService.findOwnedById(eventId, user);

        if (!(await this.repository.remove(eventId, userId))) {
            throw new NotFoundError("Seda turvameest sellel üritusel pole");
        }

        logger.child({module: "event-staff"}).info(
            {
                eventId,
                staffUserId: userId,
                changedBy: user.id,
            },
            "Turvamees eemaldati üritusest",
        );
    }

    async isStaff(eventId: string, user: AuthUser): Promise<boolean> {
        return user.role === "admin" || (user.role === "security" && (await this.repository.exists(eventId, user.id)));
    }
}
