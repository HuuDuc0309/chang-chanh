const pw = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright-core');
(async () => {
  const browser = await pw.chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  for (const W of [390, 320]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
    const pwInput = page.locator('input[type=password]');
    if (await pwInput.count()) { await pwInput.fill('Cam@2026'); await page.getByRole('button', { name: 'Vào thôi' }).click(); await page.waitForTimeout(1500); }
    const routes = [['home','/'],['plan','/ngay-mai'],['goals','/muc-tieu'],['study','/hoc-tap'],['habits','/thoi-quen'],['diary','/nhat-ky'],['tickets','/phieu'],['settings','/cai-dat']];
    for (const [name, r] of routes) {
      await page.goto('http://localhost:8080' + r, { waitUntil: 'networkidle' });
      await page.waitForTimeout(700);
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      console.log(W, name, o.sw, o.cw, o.sw > o.cw ? 'OVERFLOW!' : 'ok');
      if (W === 390) await page.screenshot({ path: name + '.png', fullPage: true });
    }
    if (W === 390) {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
      await page.goto('http://localhost:8080/nhat-ky/' + today, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: 'diary-edit.png', fullPage: true });
      await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
      await page.waitForTimeout(500);
      const fab = page.locator('.chat-fab');
      if (await fab.count()) { await fab.click(); await page.waitForTimeout(500); await page.screenshot({ path: 'chat.png' }); }
    } else {
      await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
      await page.screenshot({ path: 'home-320.png', fullPage: false });
    }
    await ctx.close();
  }
  await browser.close();
})();
