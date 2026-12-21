import {Router} from "express";
import {requireAuth, requireRole} from "../auth/require-auth.middleware.js";
import {db} from "../db/index.js";
import {eventService} from "../event/event.routes.js";
import {userRepository} from "../user/user.routes.js";
import {EventStaffController} from "./event-staff.controller.js";
import {EventStaffRepository} from "./event-staff.repository.js";
import {EventStaffService} from "./event-staff.service.js";

const eventStaffRepository = new EventStaffRepository(db);

export const eventStaffService = new EventStaffService(eventStaffRepository, eventService, userRepository);

const eventStaffController = new EventStaffController(eventStaffService);

export const eventStaffRouter = Router({mergeParams: true});

eventStaffRouter.use(requireAuth, requireRole("organizer"));

eventStaffRouter.get("/", eventStaffController.findAll);
eventStaffRouter.post("/", eventStaffController.add);
eventStaffRouter.delete("/:userId", eventStaffController.remove);
