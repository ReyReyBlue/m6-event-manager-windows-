import type {RequestHandler} from "express";
import type {TicketService} from "./ticket.service.js";
import {toTicketResponse} from "../order/dto/order-response.dto.js";
import z from "zod";

export const ticketIdParams = z.object({id: z.uuid()});

export class TicketController {
    constructor(private readonly service: TicketService) {}

    cancel: RequestHandler = async (req, res) => {
        const {id} = ticketIdParams.parse(req.params);
        const ticket = await this.service.cancel(id, req.user!);
        res.json(toTicketResponse(ticket));
    };
}
