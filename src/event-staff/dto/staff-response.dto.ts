import {z} from "zod";
import type {StaffMember} from "../event-staff.repository.js";

export const staffResponseSchema = z
    .strictObject({
        userId: z.string().uuid(),
        name: z.string(),
        email: z.email(),
        addedAt: z.string().datetime(),
    })
    .meta({id: "Staff"});

export type StaffResponseDto = z.infer<typeof staffResponseSchema>;

export function toStaffResponse(member: StaffMember): StaffResponseDto {
    return {
        userId: member.userId,
        name: member.name,
        email: member.email,
        addedAt: member.addedAt.toISOString(),
    };
}
