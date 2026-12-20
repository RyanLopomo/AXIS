import { defineConfig } from '@playwright/test';
export default defineConfig({testDir:'./tests/commerce-browser',workers:1,reporter:[['list'],['json',{outputFile:'../.cache/axis-commerce-recovery-20261204/e2e-report.json'}]],
  use:{baseURL:'http://127.0.0.1:3418',channel:process.env.CI?undefined:(process.env.PLAYWRIGHT_CHANNEL||'chrome'),headless:true,reducedMotion:'reduce',screenshot:'only-on-failure',trace:'retain-on-failure'},
});
