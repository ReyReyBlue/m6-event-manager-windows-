import {Router} from "express";
import {requireAuth, requireRole} from "../auth/require-auth.middleware.js";
import {db} from "../db/index.js";
import {EventController} from "./event.controller.js";
import {EventRepository} from "./event.repository.js";
import {EventService} from "./event.service.js";

const eventRepository = new EventRepository(db);
const eventService = new EventService(eventRepository);
const eventController = new EventController(eventService);

export const eventRouter = Router();

eventRouter.use(requireAuth, requireRole("organizer"));

eventRouter.get("/", eventController.findAll);
eventRouter.get("/:id", eventController.findById);
eventRouter.post("/", eventController.create);
eventRouter.put("/:id", eventController.update);
eventRouter.delete("/:id", eventController.delete);

eventRouter.post("/:id/publish", eventController.publish);
eventRouter.post("/:id/cancel", eventController.cancel);