import {describe, expect, it} from "vitest";
import {createEventDto} from "../../../src/event/dto/create-event.dto.js";
import {eventBody} from "../../helpers/factories.js";

function errorFields(body: Record<string, unknown>) {
    const result = createEventDto.safeParse(body);
    return result.error?.issues.map((issue) => issue.path.join("."));
}

describe("createEventDto", () => {
    it("lubab korrektse keha ja teisendab kuupäevad Date-objektideks", () => {
        expect(createEventDto.parse(eventBody()).startsAt).toBeInstanceOf(Date);
    });

    it("ei luba ajavööndita kuupäeva", () => {
        expect(errorFields(eventBody({startsAt: "2026-12-01T19:00:00"}))).toContain("startsAt");
    });

    it("annab endsAt välja vea, kui üritus lõpeb enne algust", () => {
        expect(errorFields(eventBody({endsAt: "2026-12-01T18:00:00+02:00"}))).toContain("endsAt");
    });

    it("lubab imageUrl puudumise", () => {
        const body = eventBody();
        const {imageUrl: _imageUrl, ...bodyWithoutImage} = body;

        expect(createEventDto.safeParse(bodyWithoutImage).success).toBe(true);
    });

    it("ei luba müügil lõppeda pärast ürituse lõppu", () => {
        expect(
            errorFields(
                eventBody({
                    salesEndAt: "2026-12-01T22:30:00+02:00",
                }),
            ),
        ).toContain("salesEndAt");
    });

    it("ei luba müügil lõppeda enne müügi algust", () => {
        expect(
            errorFields(
                eventBody({
                    salesEndAt: "2026-10-01T18:00:00+02:00",
                }),
            ),
        ).toContain("salesEndAt");
    });
});
