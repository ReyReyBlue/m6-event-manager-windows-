import type {RequestHandler} from "express";
import type {PaymentService} from "./payment.service.js";

export class PaymentController {
    constructor(private readonly service: PaymentService) {}

    webhook: RequestHandler = async (req, res) => {
        await this.service.handleWebhook(req.body, req.header("stripe-signature"));
        res.json({received: true});
    };
}
