import type {RequestHandler} from "express";
import z from "zod";
import {StatusCode} from "../shared/http/status-codes.js";
import {createEventDto} from "./dto/create-event.dto.js";
import {toEventResponse} from "./dto/event-response.dto.js";
import type {EventService} from "./event.service.js";
import {toPublicEventResponse} from "./dto/public-event-response.dto.js";
import {paginationQuery} from "../shared/validation/pagination.js";

export const eventIdParams = z.object({id: z.uuid()});

export class EventController {
    constructor(private readonly service: EventService) {}

    findAll: RequestHandler = async (req, res) => {
        const pagination = paginationQuery.parse(req.query);
        const events = await this.service.findAll(req.user!, pagination);
        res.json(events.map(toEventResponse));
    };

    findById: RequestHandler = async (req, res) => {
        const {id} = eventIdParams.parse(req.params);
        const event = await this.service.findOwnedById(id, req.user!);
        res.json(toEventResponse(event));
    };

    findAllPublished: RequestHandler = async (req, res) => {
        const pagination = paginationQuery.parse(req.query);
        const events = await this.service.findAllPublished(pagination);
        res.json(events.map(toPublicEventResponse));
    };

    findPublishedById: RequestHandler = async (req, res) => {
        const {id} = eventIdParams.parse(req.params);
        const event = await this.service.findPublishedById(id);
        res.json(toPublicEventResponse(event));
    };

    create: RequestHandler = async (req, res) => {
        const dto = createEventDto.parse(req.body);
        const event = await this.service.create(dto, req.user!.id);
        res.status(StatusCode.CREATED).json(toEventResponse(event));
    };

    update: RequestHandler = async (req, res) => {
        const {id} = eventIdParams.parse(req.params);
        const dto = createEventDto.parse(req.body);
        const event = await this.service.update(id, dto, req.user!);
        res.json(toEventResponse(event));
    };

    delete: RequestHandler = async (req, res) => {
        const {id} = eventIdParams.parse(req.params);
        await this.service.delete(id, req.user!);
        res.status(StatusCode.NO_CONTENT).end();
    };

    publish: RequestHandler = async (req, res) => {
        const {id} = eventIdParams.parse(req.params);
        const event = await this.service.publish(id, req.user!);
        res.json(toEventResponse(event));
    };

    cancel: RequestHandler = async (req, res) => {
        const {id} = eventIdParams.parse(req.params);
        const event = await this.service.cancel(id, req.user!);
        res.json(toEventResponse(event));
    };
}
