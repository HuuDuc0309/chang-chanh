const pw = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright-core');
(async () => {
  const browser = await pw.chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
  const p = page.locator('input[type=password]');
  if (await p.count()) { await p.fill('Cam@2026'); await page.getByRole('button', { name: 'Vào thôi' }).click(); await page.waitForTimeout(1200); }
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  await page.goto('http://localhost:8080/nhat-ky/' + today, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const ta = document.querySelector('textarea.hand');
    if (!ta) return null;
    const cs = getComputedStyle(ta);
    return { font: cs.fontFamily, size: cs.fontSize, loaded: document.fonts.check('20px Mali', 'ệữậắằặễỗỡựửợthuởkhỏequýkểcửahứasẽnhữngđãgiữtrườngchẳngyêunước') };
  });
  console.log(JSON.stringify(info));
  await page.screenshot({ path: 'diary-new.png', fullPage: true });
  await browser.close();
})();
