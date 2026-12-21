import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
 testDir:'./tests', forbidOnly:!!process.env.CI,workers:1,fullyParallel:false,retries:0,
 reporter:[['list'],['html',{open:'never',outputFolder:'playwright-report'}],['junit',{outputFile:'junit.xml'}]],
 use:{baseURL:'https://testing.mtuci.tech',trace:process.env.CI?'off':'retain-on-failure',
 screenshot:process.env.CI?'off':'only-on-failure',video:process.env.CI?'off':'retain-on-failure',
 launchOptions:process.env.LAB_PROXY?{proxy:{server:process.env.LAB_PROXY},args:['--disable-features=PostQuantumKeyAgreement']}:{}},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}}]
});
