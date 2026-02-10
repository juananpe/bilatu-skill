#!/usr/bin/env node
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('https://www.ehu.eus/bilatu/buscar/bilatu.php?lang=es', { waitUntil: 'networkidle' });
  await page.fill('input[name="abi_ize"]', 'Pereira Varela');
  await Promise.all([
    page.click('input[name="bidali"][type="submit"]'),
    page.waitForLoadState('networkidle')
  ]);
  const link = await page.$('a[href*="seekuser.php"]');
  if (!link) { console.log('No results'); await browser.close(); return; }
  await Promise.all([link.click(), page.waitForLoadState('networkidle')]);
  const text = await page.textContent('body');
  console.log(text);
  await browser.close();
})();
