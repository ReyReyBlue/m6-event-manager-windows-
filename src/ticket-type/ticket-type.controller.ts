import type {RequestHandler} from "express";
import z from "zod";
import {StatusCode} from "../shared/http/status-codes.js";
import {createTicketTypeDto} from "./dto/create-ticket-type.dto.js";
import {toTicketTypeResponse} from "./dto/ticket-type-response.dto.js";
import type {TicketTypeService} from "./ticket-type.service.js";
import {toPublicTicketTypeResponse} from "./dto/public-ticket-type-response.dto.js";

export const eventParams = z.object({eventId: z.uuid()});
export const ticketTypeParams = z.object({eventId: z.uuid(), id: z.uuid()});

export class TicketTypeController {
    constructor(private readonly service: TicketTypeService) {}

    findAll: RequestHandler = async (req, res) => {
        const {eventId} = eventParams.parse(req.params);
        const ticketTypes = await this.service.findAll(eventId, req.user!);
        res.json(ticketTypes.map(toTicketTypeResponse));
    };

    findAllPublished: RequestHandler = async (req, res) => {
        const {eventId} = eventParams.parse(req.params);
        const ticketTypes = await this.service.findAllPublished(eventId);
        res.json(ticketTypes.map(toPublicTicketTypeResponse));
    };

    create: RequestHandler = async (req, res) => {
        const {eventId} = eventParams.parse(req.params);
        const dto = createTicketTypeDto.parse(req.body);
        const ticketType = await this.service.create(eventId, dto, req.user!);
        res.status(StatusCode.CREATED).json(toTicketTypeResponse(ticketType));
    };

    update: RequestHandler = async (req, res) => {
        const {eventId, id} = ticketTypeParams.parse(req.params);
        const dto = createTicketTypeDto.parse(req.body);
        const ticketType = await this.service.update(eventId, id, dto, req.user!);
        res.json(toTicketTypeResponse(ticketType));
    };

    delete: RequestHandler = async (req, res) => {
        const {eventId, id} = ticketTypeParams.parse(req.params);
        await this.service.delete(eventId, id, req.user!);
        res.status(StatusCode.NO_CONTENT).end();
    };
}
