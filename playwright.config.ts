import { defineConfig, devices } from "@playwright/test";

// The suite runs against the production build: `npm run build` first.
const PORT = Number(process.env.PORT ?? 3210);
// BASE_URL=https://… runs the same suite against a deployed copy.
const BASE = process.env.BASE_URL;
const gl = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

export default defineConfig({
  testDir: "tests",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: [["list"]],
  use: { baseURL: BASE ?? `http://localhost:${PORT}`, launchOptions: { args: gl }, proxy: BASE && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined },
  webServer: BASE ? undefined : { command: `npm run start -- -p ${PORT}`, port: PORT, reuseExistingServer: true, timeout: 30_000 },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 720 } }, testIgnore: /phone/ },
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /phone|layout/ },
  ],
});
