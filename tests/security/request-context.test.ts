import {describe, expect, it} from "vitest";
import {getRequestId, runWithRequestId} from "../../src/shared/logging/request-context.js";
import {pino} from "pino";

describe("Request context", () => {
    it("säilitab requestId väärtuse asünkroonse töö ajal", async () => {
        await runWithRequestId("minu-id", async () => {
            await Promise.resolve();

            expect(getRequestId()).toBe("minu-id");
        });
    });

    it("hoiab paralleelsete päringute requestId väärtused eraldi", async () => {
        const [first, second] = await Promise.all([
            runWithRequestId("päring-1", async () => {
                await Promise.resolve();
                return getRequestId();
            }),
            runWithRequestId("päring-2", async () => {
                await Promise.resolve();
                return getRequestId();
            }),
        ]);

        expect(first).toBe("päring-1");
        expect(second).toBe("päring-2");
    });

    it("ei säilita requestId väärtust väljaspool päringu konteksti", () => {
        expect(getRequestId()).toBeUndefined();
    });

    it("lisab teenuse logikirjele aktiivse päringu ID", async () => {
        const logLines: Record<string, unknown>[] = [];

        const testLogger = pino(
            {
                level: "info",
                mixin() {
                    const requestId = getRequestId();
                    return requestId ? {requestId} : {};
                },
            },
            {
                write(line: string) {
                    logLines.push(JSON.parse(line) as Record<string, unknown>);
                },
            },
        );

        await runWithRequestId("test-request-123", async () => {
            testLogger.child({module: "order"}).info("Tellimus loodud");
        });

        expect(logLines).toHaveLength(1);
        expect(logLines[0]?.requestId).toBe("test-request-123");
        expect(logLines[0]?.module).toBe("order");
    });
});
