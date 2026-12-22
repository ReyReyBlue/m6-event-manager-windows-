import {asc, eq} from "drizzle-orm";
import type {Role} from "../auth/roles.js";
import type {Database} from "../db/index.js";
import {user} from "../db/schema/auth.js";
import type {Pagination} from "../shared/validation/pagination.js";

export type User = typeof user.$inferSelect;

export class UserRepository {
    constructor(private readonly db: Database) {}

    async findAll({limit, offset}: Pagination): Promise<User[]> {
        return this.db.select().from(user).orderBy(asc(user.createdAt), asc(user.id)).limit(limit).offset(offset);
    }

    async findByEmail(email: string): Promise<User | undefined> {
        const [found] = await this.db.select().from(user).where(eq(user.email, email));
        return found;
    }

    async updateRole(id: string, role: Role): Promise<User | undefined> {
        const [updated] = await this.db.update(user).set({role}).where(eq(user.id, id)).returning();
        return updated;
    }
}
