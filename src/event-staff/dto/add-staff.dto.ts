import {z} from "zod";

export const addStaffDto = z.object({
    email: z.email(),
});
