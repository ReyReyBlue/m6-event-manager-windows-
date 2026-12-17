import {Router} from "express";
import {requireAuth} from "../auth/require-auth.middleware.js";
import {db} from "../db/index.js";
import {eventService} from "../event/event.routes.js";
import {ticketTypeRepository} from "../ticket-type/ticket-type.routes.js";
import {OrderController} from "./order.controller.js";
import {OrderRepository} from "./order.repository.js";
import {OrderService} from "./order.service.js";

const orderRepository = new OrderRepository(db);
const orderService = new OrderService(db, orderRepository, ticketTypeRepository, eventService);
const orderController = new OrderController(orderService);

export const orderRouter = Router();

orderRouter.use(requireAuth);

orderRouter.post("/", orderController.create);
orderRouter.get("/me", orderController.findMine);
