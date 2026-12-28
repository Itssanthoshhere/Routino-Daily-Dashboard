import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/mobile",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  timeout: 45_000,
  globalTimeout: 10 * 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3198",
    storageState: { cookies: [], origins: [] },
    serviceWorkers: "block",
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "iphone-15-safari", use: { ...devices["iPhone 15"] } },
    {
      name: "iphone-15-home-screen-size",
      use: { ...devices["iPhone 15"], viewport: { width: 393, height: 852 } },
    },
    {
      name: "ipad-pro-portrait",
      use: {
        browserName: "webkit",
        viewport: { width: 1024, height: 1366 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
    {
      name: "ipad-pro-landscape",
      use: {
        browserName: "webkit",
        viewport: { width: 1366, height: 1024 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
    {
      name: "small-phone",
      use: {
        browserName: "chromium",
        viewport: { width: 320, height: 568 },
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3198",
    url: "http://127.0.0.1:3198",
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      // Tests use route mocks only. Empty values prevent .env.local production storage reuse.
      DATABASE_URL: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      KV_REST_API_URL: "",
      KV_REST_API_TOKEN: "",
      BLOB_READ_WRITE_TOKEN: "",
      // A fresh anonymous browser plus isolated test secrets prevent account reuse.
      AUTH_SECRET: "synthetic-layout-test-secret-not-for-deployment",
      NEXTAUTH_SECRET: "synthetic-layout-test-secret-not-for-deployment",
      AUTH_URL: "http://127.0.0.1:3198",
      NEXTAUTH_URL: "http://127.0.0.1:3198",
    },
  },
});
