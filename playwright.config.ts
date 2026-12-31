import { defineConfig, devices } from '@playwright/test';

const PORT = 4273;
// LIVE_URL=https://samsam19191.github.io/trois-fois-rien/ runs the tests against the published game instead of a local build.
const LIVE = process.env.LIVE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [['list']],
  use: {
    baseURL: LIVE ?? `http://localhost:${PORT}/trois-fois-rien/`,
    timezoneId: 'Europe/Paris',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
  },
  webServer: LIVE
    ? undefined
    : {
        command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}/trois-fois-rien/`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
  projects: [
    // Sizes of the Home Screen app: the full screen minus the notch and the home bar.
    { name: 'iphone-petit', use: { ...devices['iPhone SE (3rd gen)'], viewport: { width: 375, height: 647 } }, grep: /@tailles/ },
    { name: 'iphone', use: { ...devices['iPhone 15 Pro'], viewport: { width: 393, height: 760 } }, grepInvert: /@pwa/ },
    { name: 'iphone-max', use: { ...devices['iPhone 17 Pro Max'], viewport: { width: 440, height: 860 } }, grep: /@tailles/ },
    // Playwright only controls service workers in Chromium, so offline use and updates are checked there.
    { name: 'pwa', use: { ...devices['Pixel 7'], serviceWorkers: 'allow' }, grep: /@pwa/ },
  ],
});
