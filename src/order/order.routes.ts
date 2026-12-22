import {Router} from "express";
import {requireAuth} from "../auth/require-auth.middleware.js";
import {db} from "../db/index.js";
import {eventService} from "../event/event.routes.js";
import {boss} from "../jobs/boss.js";
import {JobQueue} from "../jobs/job.queue.js";
import {ticketTypeRepository} from "../ticket-type/ticket-type.routes.js";
import {OrderController} from "./order.controller.js";
import {OrderRepository} from "./order.repository.js";
import {OrderService} from "./order.service.js";
import {PaymentGateway} from "../payment/payment.gateway.js";
import {stripe} from "../payment/stripe.js";
import {orderLimiter} from "../shared/security/rate-limit.middleware.js";

const orderRepository = new OrderRepository(db);
const paymentGateway = new PaymentGateway(stripe);
export const orderService = new OrderService(
    db,
    orderRepository,
    ticketTypeRepository,
    eventService,
    paymentGateway,
    new JobQueue(boss),
);
const orderController = new OrderController(orderService);

export const orderRouter = Router();

orderRouter.use(requireAuth);

orderRouter.post("/", orderLimiter, orderController.create);
orderRouter.get("/me", orderController.findMine);
