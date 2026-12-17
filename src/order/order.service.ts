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

export class OrderService {
    constructor(
        private readonly db: Database,
        private readonly orderRepository: OrderRepository,
        private readonly ticketTypeRepository: TicketTypeRepository,
        private readonly eventService: EventService,
    ) {}

    async create(dto: CreateOrderDto, user: AuthUser): Promise<OrderWithTickets> {
        const event = await this.eventService.findPublishedById(dto.eventId);
        this.assertSalesOpen(event);
        const ticketTypes = await this.findTicketTypes(dto);

        const order = await this.reserve(dto, user, ticketTypes);

        return this.markPaid(order.id);
    }

    async markPaid(orderId: string): Promise<OrderWithTickets> {
        const order = await this.db.transaction((tx) => this.orderRepository.markPaid(orderId, tx));

        if (!order) {
            throw new ConflictError("Tellimus ei ole enam makse ootel");
        }

        return order;
    }

    async findMine(user: AuthUser): Promise<OrderWithTickets[]> {
        return this.orderRepository.findAllByUserId(user.id);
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
