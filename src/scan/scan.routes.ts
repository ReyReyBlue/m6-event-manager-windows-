import {Router} from "express";
import {requireAuth, requireRole} from "../auth/require-auth.middleware.js";
import {eventStaffService} from "../event-staff/event-staff.routes.js";
import {eventService} from "../event/event.routes.js";
import {ticketRepository} from "../ticket/ticket.routes.js";
import {ScanController} from "./scan.controller.js";
import {ScanService} from "./scan.service.js";

const scanService = new ScanService(ticketRepository, eventStaffService, eventService);
const scanController = new ScanController(scanService);

export const scanRouter = Router();

scanRouter.use(requireAuth, requireRole("security"));
scanRouter.post("/", scanController.scan);
