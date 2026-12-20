import {Router} from "express";
import {TicketController} from "./ticket.controller.js";
import {requireAuth} from "../auth/require-auth.middleware.js";
import {stripe} from "../payment/stripe.js";
import {PaymentGateway} from "../payment/payment.gateway.js";
import {ticketTypeRepository} from "../ticket-type/ticket-type.routes.js";
import {db} from "../db/index.js";
import {TicketService} from "./ticket.service.js";
import {TicketRepository} from "./ticket.repository.js";

const ticketRepository = new TicketRepository(db);
const ticketService = new TicketService(db, ticketRepository, ticketTypeRepository, new PaymentGateway(stripe));
const ticketController = new TicketController(ticketService);

export const ticketRouter = Router();

ticketRouter.use(requireAuth);

ticketRouter.post("/:id/cancel", ticketController.cancel);
