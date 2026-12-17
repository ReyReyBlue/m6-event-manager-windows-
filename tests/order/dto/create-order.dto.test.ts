
import {describe, expect, it} from "vitest";
import {createOrderDto} from "../../../src/order/dto/create-order.dto.js";
import {orderBody} from "../../helpers/factories.js";

function errorFields(body: Record<string, unknown>) {
    const result = createOrderDto.safeParse(body);
    return result.error?.issues.map((issue) => issue.path.join("."));
}

describe("createOrderDto", () => {
    it("ei luba tühja ostukorvi", () => {
        expect(errorFields(orderBody(crypto.randomUUID(), []))).toContain("items");
    });

    it("ei luba kogust üle 10", () => {
        expect(
            errorFields(orderBody(crypto.randomUUID(), [{ticketTypeId: crypto.randomUUID(), quantity: 11}])),
        ).toContain("items.0.quantity");
    });

    it("ei luba sama piletitüüpi kaks korda", () => {
        const ticketTypeId = crypto.randomUUID();

        expect(
            errorFields(
                orderBody(crypto.randomUUID(), [
                    {ticketTypeId, quantity: 1},
                    {ticketTypeId, quantity: 2},
                ]),
            ),
        ).toContain("items");
    });
});
