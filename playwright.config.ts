import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: { ...devices['Pixel 7'], baseURL: 'http://localhost:8000' },
  webServer: { command: 'npm run dev', url: 'http://localhost:8000', reuseExistingServer: true },
});
