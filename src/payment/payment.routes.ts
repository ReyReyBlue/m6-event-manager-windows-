import express, {Router} from "express";
import {orderService} from "../order/order.routes.js";
import {PaymentController} from "./payment.controller.js";
import {PaymentGateway} from "./payment.gateway.js";
import {PaymentService} from "./payment.service.js";
import {stripe} from "./stripe.js";

const paymentGateway = new PaymentGateway(stripe);
const paymentService = new PaymentService(paymentGateway, orderService);
const paymentController = new PaymentController(paymentService);

export const paymentRouter = Router();

paymentRouter.post("/webhook", express.raw({type: "application/json"}), paymentController.webhook);
