import { defineConfig, devices } from '@playwright/test';
export default defineConfig({testDir:'./tests/compatibility',workers:1,reporter:[['list'],['json',{outputFile:'../.cache/axis-commerce-recovery-20261204/compatibility.json'}]],
  use:{baseURL:'http://127.0.0.1:3418',headless:true,reducedMotion:'reduce'},projects:[
    {name:'Chrome',use:{browserName:'chromium',channel:'chrome'}},
    {name:'Edge',use:{browserName:'chromium',channel:'msedge'}},
    {name:'Firefox',use:{browserName:'firefox'}},
    {name:'WebKit',use:{browserName:'webkit'}},
    {name:'Android emulado',use:{...devices['Pixel 7'],browserName:'chromium',channel:'chrome'}},
    {name:'iOS emulado',use:{...devices['iPhone 13'],browserName:'webkit'}},
  ]});
