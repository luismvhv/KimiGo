import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4173/', trace: 'off', locale: 'es-ES' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI },
  projects: [{ name: 'android-chrome', use: { ...devices['Pixel 7'], locale: 'es-ES' } }],
});
