export const QUEUES = {
    refundTicket: "refund-ticket",
    eventCancelled: "event-cancelled",
} as const;

export type RefundTicketJob = {ticketId: string};
export type EventCancelledJob = {eventId: string};

export const RETRY_OPTIONS = {
    retryLimit: 5,
    retryDelay: 10,
    retryBackoff: true,
};
