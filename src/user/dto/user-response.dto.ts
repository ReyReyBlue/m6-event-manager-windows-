import type {User} from "../user.repository.js";

export type UserResponseDto = Pick<User, "id" | "name" | "email" | "role" | "createdAt">;

export function toUserResponse(user: User): UserResponseDto {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
    };
}
