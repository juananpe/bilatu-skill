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
  const content = await page.content();
  console.log(content.slice(0, 20000));
  await browser.close();
})();
