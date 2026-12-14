const pw = require('C:/Users/Admin/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright-core');
(async () => {
  const browser = await pw.chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
  const p = page.locator('input[type=password]');
  if (await p.count()) { await p.fill('Cam@2026'); await page.getByRole('button', { name: 'Vào thôi' }).click(); await page.waitForTimeout(1000); }
  const count = async () => {
    await page.locator('.chat-fab').click();
    await page.waitForTimeout(1200);
    const users = await page.locator('.msg.user').count();
    const bots = await page.locator('.chat-bot-row .msg.bot').count();
    return { users, bots };
  };
  const before = await count();
  console.log('after login:', JSON.stringify(before));
  await page.screenshot({ path: 'chat-persist.png' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const after = await count();
  console.log('after reload:', JSON.stringify(after));
  await browser.close();
})();
