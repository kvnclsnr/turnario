import { defineConfig } from '@playwright/test';

const PORT = 4173;
const DEV_PORT = 4174;

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results',
  fullyParallel: true,
  // Each one is a whole browser. More than this and they wait for each other, and timing tests fail.
  workers: 5,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['list']],
  // Every test gets its own browser context, so its data never mixes with real data.
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 360, height: 740 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    // A made up name that reaches this computer. Unlike localhost, the browser treats it like
    // a phone opening the app by IP over HTTP: it is not a secure context.
    launchOptions: { args: ['--host-resolver-rules=MAP turnario.test 127.0.0.1'] },
  },
  // The production build is served, because the service worker only exists there.
  webServer: [
    { command: `pnpm vite preview --host 127.0.0.1 --port ${PORT} --strictPort --bypass-lock`, port: PORT, reuseExistingServer: false },
    {
      command: `pnpm vite --host 127.0.0.1 --port ${DEV_PORT} --strictPort --bypass-lock`,
      port: DEV_PORT,
      env: { TURNARIO_CACHE_DIR: 'node_modules/.vite-e2e' },
      reuseExistingServer: false,
    },
  ],
});
