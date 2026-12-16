import {readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {defineConfig} from "vitest/config";

Object.assign(process.env, parseEnv(readFileSync(".env.test", "utf8")));

export default defineConfig({
    test: {
        include: ["tests/**/*.test.ts"],
        globalSetup: ["tests/global-setup.ts"],
        setupFiles: ["tests/setup.ts"],
        fileParallelism: false,
    },
});
