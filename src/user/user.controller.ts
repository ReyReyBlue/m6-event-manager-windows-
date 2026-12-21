import type {RequestHandler} from "express";
import z from "zod";
import {StatusCode} from "../shared/http/status-codes.js";
import {changeRoleDto} from "./dto/change-role.dto.js";
import {toUserResponse} from "./dto/user-response.dto.js";
import type {UserService} from "./user.service.js";

export const userIdParams = z.object({id: z.uuid()});

export class UserController {
    constructor(private readonly service: UserService) {}

    findAll: RequestHandler = async (_req, res) => {
        const users = await this.service.findAll();
        res.json(users.map(toUserResponse));
    };

    changeRole: RequestHandler = async (req, res) => {
        const {id} = userIdParams.parse(req.params);
        const {role} = changeRoleDto.parse(req.body);
        const user = await this.service.changeRole(id, role, req.user!);
        res.status(StatusCode.OK).json(toUserResponse(user));
    };
}
