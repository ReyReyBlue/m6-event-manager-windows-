import type {StaffMember} from "../event-staff.repository.js";

export type StaffResponseDto = {
    userId: string;
    name: string;
    email: string;
    addedAt: string;
};

export function toStaffResponse(member: StaffMember): StaffResponseDto {
    return {
        userId: member.userId,
        name: member.name,
        email: member.email,
        addedAt: member.addedAt.toISOString(),
    };
}
