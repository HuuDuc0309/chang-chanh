const pw = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright-core');
(async () => {
  const browser = await pw.chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
  const pwInput = page.locator('input[type=password]');
  if (await pwInput.count()) { await pwInput.fill('Cam@2026'); await page.getByRole('button', { name: 'Vào thôi' }).click(); await page.waitForTimeout(1200); }
  for (const [n, r] of [['desk-home','/'],['desk-study','/hoc-tap']]) {
    await page.goto('http://localhost:8080' + r, { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    console.log(n, o.sw, o.cw, o.sw > o.cw ? 'OVERFLOW' : 'ok');
    await page.screenshot({ path: n + '.png' });
  }
  await browser.close();
})();
