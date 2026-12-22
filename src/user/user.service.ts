import type {AuthUser} from "../auth/express.js";
import type {Role} from "../auth/roles.js";
import {ConflictError, NotFoundError} from "../shared/errors/http.errors.js";
import type {Pagination} from "../shared/validation/pagination.js";
import type {User, UserRepository} from "./user.repository.js";
import {logger} from "../shared/logging/logger.js";

export class UserService {
    constructor(private readonly repository: UserRepository) {}

    async findAll(pagination: Pagination): Promise<User[]> {
        return this.repository.findAll(pagination);
    }

    async changeRole(id: string, role: Role, currentUser: AuthUser): Promise<User> {
        if (id === currentUser.id) {
            throw new ConflictError("Oma rolli ei saa muuta");
        }

        const updated = await this.repository.updateRole(id, role);

        if (!updated) {
            throw new NotFoundError("Kasutajat ei leitud");
        }

        logger.child({module: "user"}).info(
            {
                userId: updated.id,
                role: updated.role,
                changedBy: currentUser.id,
            },
            "Kasutaja roll muudetud",
        );

        return updated;
    }
}
