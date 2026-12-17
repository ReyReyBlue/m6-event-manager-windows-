import {Router} from "express";
import {requireAuth, requireRole} from "../auth/require-auth.middleware.js";
import {db} from "../db/index.js";
import {eventService} from "../event/event.routes.js";
import {TicketTypeController} from "./ticket-type.controller.js";
import {TicketTypeRepository} from "./ticket-type.repository.js";
import {TicketTypeService} from "./ticket-type.service.js";

export const ticketTypeRepository = new TicketTypeRepository(db);
const ticketTypeService = new TicketTypeService(ticketTypeRepository, eventService);
const ticketTypeController = new TicketTypeController(ticketTypeService);

export const ticketTypeRouter = Router({mergeParams: true});

ticketTypeRouter.use(requireAuth, requireRole("organizer"));

ticketTypeRouter.get("/", ticketTypeController.findAll);
ticketTypeRouter.post("/", ticketTypeController.create);
ticketTypeRouter.put("/:id", ticketTypeController.update);
ticketTypeRouter.delete("/:id", ticketTypeController.delete);

export const publicTicketTypeRouter = Router({mergeParams: true});

publicTicketTypeRouter.get("/", ticketTypeController.findAllPublished);
