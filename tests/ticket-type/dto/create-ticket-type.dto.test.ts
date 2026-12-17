import {describe, expect, it} from "vitest";
import {createTicketTypeDto} from "../../../src/ticket-type/dto/create-ticket-type.dto.js";
import {ticketTypeBody} from "../../helpers/factories.js";

function errorFields(body: Record<string, unknown>) {
    const result = createTicketTypeDto.safeParse(body);
    return result.error?.issues.map((issue) => issue.path.join("."));
}

describe("createTicketTypeDto", () => {
    it("ei luba komakohaga hinda", () => {
        expect(errorFields(ticketTypeBody({priceCents: 25.5}))).toContain("priceCents");
    });

    it("ei luba negatiivset hinda", () => {
        expect(errorFields(ticketTypeBody({priceCents: -1}))).toContain("priceCents");
    });

    it("ei luba kogust 0", () => {
        expect(errorFields(ticketTypeBody({capacity: 0}))).toContain("capacity");
    });
});
