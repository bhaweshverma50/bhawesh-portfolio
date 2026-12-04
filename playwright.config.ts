import { defineConfig, devices } from '@playwright/test';

// E2E smoke tests run against the production build served by `vite preview`.
export default defineConfig({
  testDir: './src/e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'on-first-retry',
  },
  // Chromium runs as system Chrome (the bundled one is not installed); WebKit and
  // Firefox are Playwright's own: `npx playwright install webkit firefox`.
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    timeout: 120_000,
    reuseExistingServer: true,
  },
});
