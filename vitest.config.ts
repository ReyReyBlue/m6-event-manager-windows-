import {existsSync, readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {defineConfig} from "vitest/config";

if (existsSync(".env.test")) {
    Object.assign(process.env, parseEnv(readFileSync(".env.test", "utf8")));
}

export default defineConfig({
    test: {
        include: ["tests/**/*.test.ts"],
        globalSetup: ["tests/global-setup.ts"],
        setupFiles: ["tests/setup.ts"],
        fileParallelism: false,
        coverage: {
            provider: "v8",
            include: ["src/**/*.ts"],
            exclude: ["src/server.ts", "src/worker.ts", "src/scripts/**"],
            reporter: ["text", "html"],
            thresholds: {
                statements: 89,
                branches: 81,
                functions: 85,
                lines: 89,
            },
        },
    },
});
