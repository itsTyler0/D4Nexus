import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({ resolve: { alias: { "@data": path.resolve("data"), "@": path.resolve("src") } }, test: { include: ["tests/**/*.test.ts"] } });
