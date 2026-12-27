import path from "node:path";
import { defineConfig } from "@playwright/test";

const PORT = 8097;

/** Plays the exported site on the real game server: run pnpm build first. */
export default defineConfig({
  testDir: "e2e",
  timeout: 180_000,
  fullyParallel: true,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  reporter: "list",
  // The Chrome that is already there, on your computer as on GitHub's.
  use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", screenshot: "only-on-failure" },
  webServer: {
    command: "go run ./cmd/server",
    cwd: "../server",
    env: { PORT: String(PORT), STATIC_DIR: path.join(import.meta.dirname, "out"), DATA_DIR: "" },
    url: `http://localhost:${PORT}/healthz`,
    stdout: "ignore",
  },
});
