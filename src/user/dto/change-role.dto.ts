import {z} from "zod";
import {ROLES} from "../../auth/roles.js";

export const changeRoleDto = z.object({
    role: z.enum(ROLES),
});
