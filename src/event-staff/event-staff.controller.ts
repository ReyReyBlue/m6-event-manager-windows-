import type {RequestHandler} from "express";
import z from "zod";
import {StatusCode} from "../shared/http/status-codes.js";
import {addStaffDto} from "./dto/add-staff.dto.js";
import {toStaffResponse} from "./dto/staff-response.dto.js";
import type {EventStaffService} from "./event-staff.service.js";

export const eventParams = z.object({
    eventId: z.uuid(),
});

export const staffParams = z.object({
    eventId: z.uuid(),
    userId: z.uuid(),
});

export class EventStaffController {
    constructor(private readonly service: EventStaffService) {}

    findAll: RequestHandler = async (req, res) => {
        const {eventId} = eventParams.parse(req.params);
        const members = await this.service.findAll(eventId, req.user!);
        res.json(members.map(toStaffResponse));
    };

    add: RequestHandler = async (req, res) => {
        const {eventId} = eventParams.parse(req.params);
        const {email} = addStaffDto.parse(req.body);
        const members = await this.service.add(eventId, email, req.user!);
        res.status(StatusCode.CREATED).json(members.map(toStaffResponse));
    };

    remove: RequestHandler = async (req, res) => {
        const {eventId, userId} = staffParams.parse(req.params);
        await this.service.remove(eventId, userId, req.user!);
        res.status(StatusCode.NO_CONTENT).end();
    };
}
