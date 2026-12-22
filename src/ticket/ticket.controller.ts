import type {RequestHandler} from "express";
import type {TicketService} from "./ticket.service.js";
import z from "zod";
import {StatusCode} from "../shared/http/status-codes.js";

export const ticketIdParams = z.object({id: z.uuid()});

export class TicketController {
    constructor(private readonly service: TicketService) {}

    cancel: RequestHandler = async (req, res) => {
        const {id} = ticketIdParams.parse(req.params);
        await this.service.cancel(id, req.user!);
        res.status(StatusCode.ACCEPTED).end();
    };

    qr: RequestHandler = async (req, res) => {
        const {id} = ticketIdParams.parse(req.params);
        const svg = await this.service.qrSvg(id, req.user!);
        res.type("image/svg+xml").send(svg);
    };
}
