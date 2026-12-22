import type {RequestHandler} from "express";
import {StatusCode} from "../shared/http/status-codes.js";
import {createOrderDto} from "./dto/create-order.dto.js";
import {toOrderResponse} from "./dto/order-response.dto.js";
import type {OrderService} from "./order.service.js";
import {paginationQuery} from "../shared/validation/pagination.js";

export class OrderController {
    constructor(private readonly service: OrderService) {}

    create: RequestHandler = async (req, res) => {
        const dto = createOrderDto.parse(req.body);
        const {order, checkoutUrl} = await this.service.create(dto, req.user!);
        res.status(StatusCode.CREATED).json({...toOrderResponse(order), checkoutUrl});
    };

    findMine: RequestHandler = async (req, res) => {
        const pagination = paginationQuery.parse(req.query);
        const orders = await this.service.findMine(req.user!, pagination);
        res.json(orders.map(toOrderResponse));
    };
}
