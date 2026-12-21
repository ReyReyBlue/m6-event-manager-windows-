export const QUEUES = {
    refundTicket: "refund-ticket",
} as const;

export type RefundTicketJob = {ticketId: string};

export const RETRY_OPTIONS = {
    retryLimit: 5,
    retryDelay: 10,
    retryBackoff: true,
};
