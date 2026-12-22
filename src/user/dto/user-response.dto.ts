import {z} from "zod";
import {ROLES} from "../../auth/roles.js";
import type {User} from "../user.repository.js";

export const userResponseSchema = z
    .strictObject({
        id: z.string().uuid(),
        name: z.string(),
        email: z.email(),
        role: z.enum(ROLES).nullable(),
        createdAt: z.string().datetime(),
    })
    .meta({id: "User"});

export type UserResponseDto = z.infer<typeof userResponseSchema>;

export function toUserResponse(user: User): UserResponseDto {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
    };
}
