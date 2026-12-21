import {Router} from "express";
import {requireAuth, requireRole} from "../auth/require-auth.middleware.js";
import {db} from "../db/index.js";
import {boss} from "../jobs/boss.js";
import {JobQueue} from "../jobs/job.queue.js";
import {EventController} from "./event.controller.js";
import {EventRepository} from "./event.repository.js";
import {EventService} from "./event.service.js";

const eventRepository = new EventRepository(db);

export const eventService = new EventService(eventRepository, db, new JobQueue(boss));

const eventController = new EventController(eventService);

export const eventRouter = Router();

export const publicEventRouter = Router();

publicEventRouter.get("/", eventController.findAllPublished);
publicEventRouter.get("/:id", eventController.findPublishedById);

eventRouter.use(requireAuth, requireRole("organizer"));

eventRouter.get("/", eventController.findAll);
eventRouter.get("/:id", eventController.findById);
eventRouter.post("/", eventController.create);
eventRouter.put("/:id", eventController.update);
eventRouter.delete("/:id", eventController.delete);

eventRouter.post("/:id/publish", eventController.publish);
eventRouter.post("/:id/cancel", eventController.cancel);
