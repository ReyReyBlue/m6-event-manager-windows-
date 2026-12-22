import {expect} from "vitest";
import {z} from "zod";
import {registry} from "../../src/shared/openapi/registry.js";

export function expectMatchesContract(
    response: {
        status: number;
        body: unknown;
    },
    method: string,
    path: string,
) {
    const routeDefinition = registry.definitions.find(
        (definition) =>
            definition.type === "route" &&
            definition.route.method.toLowerCase() === method.toLowerCase() &&
            definition.route.path === path,
    );

    expect(routeDefinition, `OpenAPI route missing: ${method} ${path}`).toBeDefined();

    if (!routeDefinition || routeDefinition.type !== "route") {
        return;
    }

    const documentedResponse = routeDefinition.route.responses[String(response.status)];

    expect(
        documentedResponse,
        `Response status ${response.status} is not documented for ${method} ${path}`,
    ).toBeDefined();

    if (!documentedResponse || !("content" in documentedResponse)) {
        return;
    }

    const jsonContent = documentedResponse.content?.["application/json"];

    expect(jsonContent, `JSON response schema missing for ${method} ${path}`).toBeDefined();

    if (!jsonContent || !("schema" in jsonContent)) {
        return;
    }

    const schema = jsonContent.schema;

    expect(schema instanceof z.ZodType, `Response schema is not a Zod schema for ${method} ${path}`).toBe(true);

    if (!(schema instanceof z.ZodType)) {
        return;
    }

    const result = schema.safeParse(response.body);

    expect(
        result.success,
        `Response body does not match OpenAPI schema for ${method} ${path}: ${
            result.success ? "" : z.prettifyError(result.error)
        }`,
    ).toBe(true);
}
