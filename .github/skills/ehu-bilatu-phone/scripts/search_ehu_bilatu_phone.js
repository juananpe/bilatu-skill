#!/usr/bin/env node
// Script: search_ehu_bilatu_phone.js
// Usage: node search_ehu_bilatu_phone.js "Pereira Varela"

const { chromium } = require('playwright');

function normalizePhone(s) {
  if (!s) return null;
  // Extract a number-like substring, then normalize
  const m = s.match(/[+\d][\d\s\-()\/]{6,}\d/);
  if (!m) return null;
  return m[0].replace(/[^+\d]/g, '');
}

function getField(lines, label) {
  const idx = lines.findIndex(l => new RegExp(label, 'i').test(l));
  if (idx === -1) return null;
  const line = lines[idx];
  const after = line.split(':').slice(1).join(':').trim();
  if (after) return after;
  for (let i = idx + 1; i < lines.length; i++) {
    if (lines[i]) return lines[i];
  }
  return null;
}

async function searchName(name) {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.goto('https://www.ehu.eus/bilatu/buscar/bilatu.php?lang=es', { waitUntil: 'networkidle' });

    // Fill forms (try multiple fields for robustness)
    const fullName = name.trim();
    // Try 'Apellidos/ Nombre' first
    if (await page.$('input[name="abi_ize"]')) {
      await page.fill('input[name="abi_ize"]', fullName);
    } else {
      const parts = fullName.split(/\s+/);
      if (parts.length > 1 && await page.$('input[name="abi1"]') && await page.$('input[name="abi2"]')) {
        await page.fill('input[name="abi1"]', parts[0]);
        await page.fill('input[name="abi2"]', parts.slice(1).join(' '));
      } else if (await page.$('input[name="ize"]')) {
        await page.fill('input[name="ize"]', fullName);
      } else {
        // fallback: try filling whatever input exists
        const anyInput = await page.$('input[type="text"]');
        if (anyInput) await anyInput.fill(fullName);
      }
    }

    // Submit
    if (await page.$('input[name="bidali"][type="submit"]')) {
      await Promise.all([
        page.click('input[name="bidali"][type="submit"]'),
        page.waitForLoadState('networkidle')
      ]);
    } else {
      await page.keyboard.press('Enter');
      await page.waitForLoadState('networkidle');
    }

    // Look for result link
    const resultLink = await page.$('a[href*="seekuser.php"]');
    if (!resultLink) {
      await browser.close();
      return { found: false };
    }

    await Promise.all([resultLink.click(), page.waitForLoadState('networkidle')]);

    // Extract textual info
    const text = await page.textContent('body');
    const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);

    // Attempt to find name, phone and email lines (robust predicates)
    const nameLine = lines.find(l => /PEREIRA/i.test(l) && /VARELA/i.test(l)) || lines.find(l => /PEREIRA/i.test(l)) || lines.find(Boolean) || null;

    // First try labelled lines, then fallback to global text regex matches
    const phoneLine = lines.find(l => /tel|tlf|telefono|tfno/i) || lines.find(l => /[+\d][\d \-()\/]{6,}\d/);
    const phoneTextMatches = text.match(/\d[\d \-()\/]{6,}\d/g) || [];

    let telefono = null;
    if (phoneLine) {
      const digits = (phoneLine.match(/[+\d]/g) || []).join('');
      if (digits.length >= 7) telefono = digits;
    }
    if (!telefono && phoneTextMatches.length > 0) {
      const digits = (phoneTextMatches[0].match(/[+\d]/g) || []).join('');
      if (digits.length >= 7) telefono = digits;
    }

    // Search for email globally in the page text (more robust)
    const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const correo = emailMatch ? emailMatch[0] : null;

    const departamento = getField(lines, 'Departamento') || null;
    const campus = getField(lines, 'Campus') || null;

    await browser.close();

    return {
      found: true,
      nombre: nameLine || null,
      departamento: departamento,
      campus: campus,
      telefono: telefono,
      correo_electronico: correo || null
    };
  } catch (err) {
    if (browser) await browser.close();
    // Return structured error instead of throwing to make automation more robust
    return { found: false, error: err && err.message ? err.message : String(err) };
  }
}

if (require.main === module) {
  const name = process.argv.slice(2).join(' ');
  if (!name) {
    console.error('Uso: node search_ehu_bilatu_phone.js "Pereira Varela"');
    process.exit(1);
  }
  (async () => {
    try {
      const res = await searchName(name);
      console.log(JSON.stringify(res, null, 2));
    } catch (e) {
      console.error('Error:', e.message);
      process.exit(1);
    }
  })();
}
