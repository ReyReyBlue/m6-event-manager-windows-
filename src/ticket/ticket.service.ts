import type {AuthUser} from "../auth/express.js";
import type {Database} from "../db/index.js";
import type {JobQueue} from "../jobs/job.queue.js";
import type {PaymentGateway} from "../payment/payment.gateway.js";
import {ConflictError, NotFoundError} from "../shared/errors/http.errors.js";
import {UnexpectedError} from "../shared/errors/unexpected.error.js";
import type {TicketTypeRepository} from "../ticket-type/ticket-type.repository.js";
import type {TicketDetails, TicketRepository} from "./ticket.repository.js";
import QRCode from "qrcode";
import {logger} from "../shared/logging/logger.js";

export class TicketService {
    constructor(
        private readonly db: Database,
        private readonly ticketRepository: TicketRepository,
        private readonly ticketTypeRepository: TicketTypeRepository,
        private readonly paymentGateway: PaymentGateway,
        private readonly jobQueue: JobQueue,
    ) {}

    async cancel(id: string, user: AuthUser): Promise<void> {
        const ticket = await this.findOwnedById(id, user);

        if (ticket.status !== "active") {
            throw new ConflictError("Tühistada saab ainult kehtivat piletit");
        }

        if (new Date() >= ticket.eventStartsAt) {
            throw new ConflictError("Üritus on juba alanud, piletit ei saa tühistada");
        }

        await this.jobQueue.refundTicket(ticket.id);
        logger.child({module: "ticket"}).info({ticketId: ticket.id}, "Pileti tagasimakse lisati järjekorda");
    }

    async qrSvg(id: string, user: AuthUser): Promise<string> {
        const ticket = await this.findOwnedById(id, user);

        if (ticket.status !== "active") {
            throw new ConflictError("QR-kood on ainult kehtival piletil");
        }

        return QRCode.toString(ticket.code, {type: "svg"});
    }

    async refund(ticketId: string): Promise<void> {
        const ticket = await this.ticketRepository.findById(ticketId);

        if (!ticket || ticket.status !== "active") {
            return;
        }

        if (!ticket.stripePaymentIntentId) {
            throw new UnexpectedError("Makstud tellimusel puudub Stripe'i makse id");
        }

        await this.paymentGateway.refund(ticket.stripePaymentIntentId, ticket.priceCents, `refund-${ticket.id}`);
        logger.child({module: "ticket"}).info(
            {
                ticketId: ticket.id,
                amountCents: ticket.priceCents,
            },
            "Pileti tagasimakse Stripe'is lõpetatud",
        );

        await this.db.transaction(async (tx) => {
            const cancelled = await this.ticketRepository.cancel(ticket.id, tx);

            if (cancelled) {
                await this.ticketTypeRepository.release(ticket.eventId, ticket.ticketTypeId, 1, tx);
            }
        });
    }

    async refundAllForEvent(eventId: string): Promise<void> {
        const ticketIds = await this.ticketRepository.findActiveIdsByEventId(eventId);

        for (const ticketId of ticketIds) {
            await this.jobQueue.refundTicket(ticketId);
        }
    }

    private async findOwnedById(id: string, user: AuthUser): Promise<TicketDetails> {
        const ticket = await this.ticketRepository.findById(id);

        if (!ticket || (user.role !== "admin" && ticket.userId !== user.id)) {
            throw new NotFoundError("Piletit ei leitud");
        }

        return ticket;
    }
}
