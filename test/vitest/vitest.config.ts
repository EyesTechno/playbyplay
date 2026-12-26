import { defineConfig } from "vitest/config";
import playbyplay from "../../src/vite.js";

const isTraced = process.env.WITHOUT_TRACE !== "1";

export default defineConfig({ plugins: isTraced ? [playbyplay()] : [] });
