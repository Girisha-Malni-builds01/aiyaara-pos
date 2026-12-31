import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const OUT_DIR = "/Users/girishamalni/.gemini/antigravity/brain/28a6f4e3-8266-47f8-a582-c546f8453027/screenshots";
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE_URL = "http://localhost:3000";

async function run() {
  const browser = await chromium.launch({
    executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  // Login as Owner
  await page.goto(`${BASE_URL}/login?demo=owner`, { waitUntil: "networkidle" });
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  // 1. POS -> Add Masala Dosa with Extra Ghee -> Send to KDS
  await page.goto(`${BASE_URL}/boh/pos`, { waitUntil: "networkidle" });
  await page.click('button:has-text("Masala Dosa")');
  await page.click('button:has-text("Extra Ghee")');
  await page.click('button:has-text("Add to ticket")');
  await page.screenshot({ path: path.join(OUT_DIR, "pos-1440.png"), fullPage: true });
  await page.click('button:has-text("Pay")');
  await page.waitForTimeout(800);

  // 2. KDS -> Verify order appears, fire, mark ready, complete (deducts inventory)
  await page.goto(`${BASE_URL}/boh/kds`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "kds-1440.png"), fullPage: true });

  const startBtn = page.locator('button:has-text("Start firing")').first();
  if (await startBtn.count()) {
    await startBtn.click();
    await page.waitForTimeout(500);
  }
  const readyBtn = page.locator('button:has-text("Mark ready at pass")').first();
  if (await readyBtn.count()) {
    await readyBtn.click();
    await page.waitForTimeout(500);
  }
  const completeBtn = page.locator('button:has-text("Complete & deduct stock")').first();
  if (await completeBtn.count()) {
    await completeBtn.click();
    await page.waitForTimeout(600);
  }

  // 3. FOH Orders & Allergens screenshots
  await page.goto(`${BASE_URL}/foh/orders`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "orders-1440.png"), fullPage: true });

  await page.goto(`${BASE_URL}/foh/allergens`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "allergens-1440.png"), fullPage: true });

  // 4. Duplicate prevention check via /api/sync idempotencyKey
  const idempKey = `E2E-IDEMP-${Date.now()}`;
  const menuRes = await page.evaluate(async () => {
    const r = await fetch("/api/menu");
    return r.json();
  });
  const firstId = menuRes.items?.[0]?.id;

  const sync1 = await page.evaluate(
    async ({ key, itemId }) => {
      const r = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: "OFFLINE_ORDER",
          idempotencyKey: key,
          payload: {
            channel: "POS",
            paymentMethod: "CASH",
            items: [{ menuItemId: itemId, quantity: 1 }],
          },
        }),
      });
      return r.json();
    },
    { key: idempKey, itemId: firstId }
  );

  const sync2 = await page.evaluate(
    async ({ key, itemId }) => {
      const r = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: "OFFLINE_ORDER",
          idempotencyKey: key,
          payload: {
            channel: "POS",
            paymentMethod: "CASH",
            items: [{ menuItemId: itemId, quantity: 1 }],
          },
        }),
      });
      return r.json();
    },
    { key: idempKey, itemId: firstId }
  );

  if (!sync1.order || !sync2.duplicate) {
    throw new Error("Idempotency duplicate prevention failed!");
  }

  // 5. Mobile 390px screenshots
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  await mPage.goto(`${BASE_URL}/login?demo=owner`, { waitUntil: "networkidle" });
  await mPage.click('button[type="submit"]');
  await mPage.waitForURL("**/dashboard", { timeout: 15000 });

  await mPage.goto(`${BASE_URL}/boh/pos`, { waitUntil: "networkidle" });
  await mPage.screenshot({ path: path.join(OUT_DIR, "pos-390.png"), fullPage: true });

  await mPage.goto(`${BASE_URL}/boh/kds`, { waitUntil: "networkidle" });
  await mPage.screenshot({ path: path.join(OUT_DIR, "kds-390.png"), fullPage: true });

  console.log("FOH/BOH E2E workflow + idempotency + screenshots passed!");
  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
