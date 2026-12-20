import type {AuthUser} from "../auth/express.js";
import type {Database} from "../db/index.js";
import type {Ticket} from "../db/schema/order.schema.js";
import type {PaymentGateway} from "../payment/payment.gateway.js";
import {ConflictError, NotFoundError} from "../shared/errors/http.errors.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";
import type {TicketTypeRepository} from "../ticket-type/ticket-type.repository.js";
import type {TicketDetails, TicketRepository} from "./ticket.repository.js";

export class TicketService {
    constructor(
        private readonly db: Database,
        private readonly ticketRepository: TicketRepository,
        private readonly ticketTypeRepository: TicketTypeRepository,
        private readonly paymentGateway: PaymentGateway,
    ) {}

    async cancel(id: string, user: AuthUser): Promise<Ticket> {
        const ticket = await this.findOwnedById(id, user);

        if (ticket.status !== "active") {
            throw new ConflictError("Tühistada saab ainult kehtivat piletit");
        }

        if (new Date() >= ticket.eventStartsAt) {
            throw new ConflictError("Üritus on juba alanud, piletit ei saa tühistada");
        }

        if (!ticket.stripePaymentIntentId) {
            throw new UnexpectedError("Makstud tellimusel puudub Stripe'i makse id");
        }

        await this.paymentGateway.refund(ticket.stripePaymentIntentId, ticket.priceCents, `refund-${ticket.id}`);

        const cancelled = await this.db.transaction(async (tx) => {
            const cancelled = await this.ticketRepository.cancel(ticket.id, tx);

            if (cancelled) {
                await this.ticketTypeRepository.release(ticket.eventId, ticket.ticketTypeId, 1, tx);
            }

            return cancelled;
        });

        if (!cancelled) {
            throw new ConflictError("Pilet on juba tühistatud");
        }

        return cancelled;
    }

    private async findOwnedById(id: string, user: AuthUser): Promise<TicketDetails> {
        const ticket = await this.ticketRepository.findById(id);

        if (!ticket || (user.role !== "admin" && ticket.userId !== user.id)) {
            throw new NotFoundError("Piletit ei leitud");
        }

        return ticket;
    }
}
