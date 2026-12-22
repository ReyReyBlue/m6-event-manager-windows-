import {z} from "zod";
import type {AuthUser} from "../express.js";
import {ROLES} from "../roles.js";

export const meResponseSchema = z
    .strictObject({
        id: z.uuid(),
        name: z.string(),
        email: z.email(),
        image: z.string().nullable(),
        role: z.enum(ROLES).nullable(),
    })
    .meta({id: "Me"});

export type MeResponseDto = z.infer<typeof meResponseSchema>;

export function toMeResponse(user: AuthUser): MeResponseDto {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        role: user.role ?? null,
    };
}
