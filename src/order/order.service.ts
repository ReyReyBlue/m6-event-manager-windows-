import type {AuthUser} from "../auth/express.js";
import type {Database} from "../db/index.js";
import type {Event} from "../db/schema/event.schema.js";
import type {CreateTicket, OrderWithTickets} from "../db/schema/order.schema.js";
import type {TicketType} from "../db/schema/ticket-type.schema.js";
import type {EventService} from "../event/event.service.js";
import {ConflictError, NotFoundError} from "../shared/errors/http.errors.js";
import type {TicketTypeRepository} from "../ticket-type/ticket-type.repository.js";
import type {CreateOrderDto} from "./dto/create-order.dto.js";
import type {OrderRepository} from "./order.repository.js";
import type {CheckoutItem} from "../payment/payment.gateway.js";
import {PaymentGateway} from "../payment/payment.gateway.js";
import type {JobQueue} from "../jobs/job.queue.js";
import type {Pagination} from "../shared/validation/pagination.js";
import {logger} from "../shared/logging/logger.js";

export class OrderService {
    constructor(
        private readonly db: Database,
        private readonly orderRepository: OrderRepository,
        private readonly ticketTypeRepository: TicketTypeRepository,
        private readonly eventService: EventService,
        private readonly paymentGateway: PaymentGateway,
        private readonly jobQueue: JobQueue,
    ) {}

    async create(dto: CreateOrderDto, user: AuthUser): Promise<{order: OrderWithTickets; checkoutUrl: string}> {
        const event = await this.eventService.findPublishedById(dto.eventId);
        this.assertSalesOpen(event);

        if (await this.orderRepository.hasPending(user.id, dto.eventId)) {
            throw new ConflictError("Sul on selle ürituse kohta juba makse ootel tellimus");
        }

        const ticketTypes = await this.findTicketTypes(dto);

        const order = await this.reserve(dto, user, ticketTypes);

        logger.child({module: "order"}).info(
            {
                orderId: order.id,
                userId: user.id,
                totalCents: order.totalCents,
            },
            "Tellimus loodud",
        );

        const checkoutUrl = await this.startCheckout(order, ticketTypes);

        return {order, checkoutUrl};
    }

    async findMine(user: AuthUser, pagination: Pagination): Promise<OrderWithTickets[]> {
        return this.orderRepository.findAllByUserId(user.id, pagination);
    }

    async markPaid(orderId: string, stripePaymentIntentId: string): Promise<void> {
        await this.db.transaction(async (tx) => {
            const order = await this.orderRepository.markPaid(orderId, stripePaymentIntentId, tx);

            if (!order) {
                return;
            }

            logger.child({module: "order"}).info({orderId: order.id}, "Tellimus tasutud");

            const event = await this.eventService.findById(order.eventId);

            if (event.status === "cancelled") {
                logger.child({module: "order"}).warn({orderId: order.id}, "Makse laekus tühistatud ürituse eest");
                for (const ticket of order.tickets) {
                    await this.jobQueue.refundTicket(ticket.id, tx);
                }
            }
        });
    }

    async expire(orderId: string): Promise<void> {
        await this.db.transaction(async (tx) => {
            const order = await this.orderRepository.markExpired(orderId, tx);

            if (!order) {
                return;
            }

            logger.child({module: "order"}).info({orderId: order.id}, "Tellimus aegus");

            const quantities = new Map<string, number>();
            for (const ticket of order.tickets) {
                quantities.set(ticket.ticketTypeId, (quantities.get(ticket.ticketTypeId) ?? 0) + 1);
            }

            for (const ticketTypeId of [...quantities.keys()].sort()) {
                await this.ticketTypeRepository.release(order.eventId, ticketTypeId, quantities.get(ticketTypeId)!, tx);
            }
        });
    }

    private async startCheckout(order: OrderWithTickets, ticketTypes: Map<string, TicketType>): Promise<string> {
        const items: CheckoutItem[] = [...ticketTypes.values()].map((ticketType) => {
            const tickets = order.tickets.filter((ticket) => ticket.ticketTypeId === ticketType.id);
            return {name: ticketType.name, priceCents: tickets[0]!.priceCents, quantity: tickets.length};
        });

        try {
            return await this.paymentGateway.createCheckout(order.id, items);
        } catch (error) {
            logger.child({module: "order"}).error({orderId: order.id, err: error}, "Checkout'i loomine ebaõnnestus");

            await this.expire(order.id);
            throw error;
        }
    }

    private async reserve(
        dto: CreateOrderDto,
        user: AuthUser,
        ticketTypes: Map<string, TicketType>,
    ): Promise<OrderWithTickets> {
        // Sorteerime alati sama ID-järjekorra järgi, et vältida deadlock'i.
        const items = [...dto.items].sort((a, b) => a.ticketTypeId.localeCompare(b.ticketTypeId));

        return this.db.transaction(async (tx) => {
            const tickets: Omit<CreateTicket, "orderId">[] = [];

            for (const item of items) {
                const reserved = await this.ticketTypeRepository.reserve(
                    dto.eventId,
                    item.ticketTypeId,
                    item.quantity,
                    tx,
                );

                if (!reserved) {
                    const name = ticketTypes.get(item.ticketTypeId)?.name;
                    throw new ConflictError(`Piletitüüpi "${name}" ei ole piisavalt alles`);
                }

                for (let i = 0; i < item.quantity; i++) {
                    tickets.push({
                        ticketTypeId: reserved.id,
                        priceCents: reserved.priceCents,
                        code: crypto.randomUUID(),
                    });
                }
            }

            const totalCents = tickets.reduce((sum, ticket) => sum + ticket.priceCents, 0);

            return this.orderRepository.create({userId: user.id, eventId: dto.eventId, totalCents}, tickets, tx);
        });
    }

    private assertSalesOpen(event: Event): void {
        const now = new Date();

        if (now < event.salesStartAt || now > event.salesEndAt) {
            throw new ConflictError("Piletimüük ei ole praegu avatud");
        }
    }

    private async findTicketTypes(dto: CreateOrderDto): Promise<Map<string, TicketType>> {
        const ticketTypes = new Map<string, TicketType>();

        for (const item of dto.items) {
            const ticketType = await this.ticketTypeRepository.findById(dto.eventId, item.ticketTypeId);

            if (!ticketType) {
                throw new NotFoundError("Piletitüüpi ei leitud");
            }

            ticketTypes.set(ticketType.id, ticketType);
        }

        return ticketTypes;
    }
}
