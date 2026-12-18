import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:5173'

export default defineConfig({
  testDir: './tests/responsive',
  outputDir: './test-results/responsive',
  // Primul test care atinge o zonă mare (contabilitatea, adminul) așteaptă ca serverul de
  // dezvoltare să-i compileze modulele; în suita completă, asta trecea de 15–30s și testul pica
  // deși singur trecea. Termenele acoperă compilarea la rece, nu o pagină lentă.
  timeout: 60_000,
  // Aserțiunile au propriul termen, separat de cel al testului. Cu patru browsere pe același
  // server de dezvoltare, 5s implicit nu ajung pentru montarea unei pagini plus animația
  // cifrelor — testele picau în paralel și treceau serial, ceea ce nu spune nimic despre cod.
  expect: { timeout: 30_000 },
  use: {
    baseURL,
    // Cookies acceptate dinainte: bannerul și butonul hărții au testele lor (`cookie-banner.spec.ts`),
    // iar restul nu le așteaptă.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(baseURL).origin,
          localStorage: [{ name: 'ridelance.cookies', value: JSON.stringify({ choice: 'all', version: 1, at: Date.now() }) }],
        },
      ],
    },
    trace: 'retain-on-failure',
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run dev -- --host 127.0.0.1',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: true,
        timeout: 120_000,
      },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
