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

  const consoleErrors = [];
  const pageErrors = [];

  // 1. Landing Page Visual, Typography & Grid Audit (1440px)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(450);

  const landingAudit = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll("h1, p, a, button, span"));
    const sizes = new Map();
    const families = new Map();
    const weights = new Map();
    for (const el of els) {
      const s = getComputedStyle(el);
      sizes.set(s.fontSize, (sizes.get(s.fontSize) || 0) + 1);
      families.set(s.fontFamily.split(",")[0].replace(/['"]/g, ""), (families.get(s.fontFamily.split(",")[0].replace(/['"]/g, "")) || 0) + 1);
      weights.set(s.fontWeight, (weights.get(s.fontWeight) || 0) + 1);
    }

    // Off-grid check for .aiyaara-grid > *
    const container = document.querySelector(".aiyaara-container");
    const rect = container.getBoundingClientRect();
    const margin = 72;
    const gap = 24;
    const cols = 12;
    const innerW = rect.width - margin * 2;
    const colW = (innerW - gap * (cols - 1)) / cols;
    const edges = [];
    for (let i = 0; i < cols; i++) {
      const l = rect.left + margin + i * (colW + gap);
      edges.push(l, l + colW);
    }
    const offGrid = [];
    document.querySelectorAll(".aiyaara-grid > *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const ld = Math.min(...edges.map((e) => Math.abs(r.left - e)));
      const rd = Math.min(...edges.map((e) => Math.abs(r.right - e)));
      if (ld > 2 || rd > 2) offGrid.push({ tag: el.tagName, ld: Math.round(ld), rd: Math.round(rd) });
    });

    return {
      fontSizes: Object.fromEntries(sizes),
      fontFamilies: Object.fromEntries(families),
      fontWeights: Object.fromEntries(weights),
      offGrid,
    };
  });

  // 10px blur check screenshot
  await page.evaluate(() => {
    document.body.style.filter = "blur(10px)";
  });
  await page.screenshot({ path: path.join(OUT_DIR, "landing-blur10-1440.png") });
  await page.evaluate(() => {
    document.body.style.filter = "";
  });

  // 2. Customer Online Ordering Workflow
  await page.goto(`${BASE_URL}/order/crispy-dosa`, { waitUntil: "networkidle" });
  await page.locator('button:has-text("Add to order")').first().click();
  await page.fill("#co-name", "Audit Diner");
  await page.fill("#co-phone", "+44 7700 900888");
  await page.click('button:has-text("Pay")');
  await page.waitForSelector('text=Order WEB-', { timeout: 10000 });
  const webOrderHeading = await page.textContent("h1");

  // 3. Reservation & Double-Booking Prevention Workflow
  await page.goto(`${BASE_URL}/book/crispy-dosa`, { waitUntil: "networkidle" });
  const availBtn = page.locator("button:not([disabled])").filter({ hasText: "seats" }).first();
  await availBtn.click();
  await page.waitForSelector("#bk-name", { timeout: 10000 });
  await page.fill("#bk-name", "Audit Reservation");
  await page.fill("#bk-phone", "+44 7700 900777");
  await page.click('button:has-text("Confirm reservation")');
  await page.waitForSelector('text=Table reserved', { timeout: 10000 });

  // Attempt double-booking on same slot via API -> must return 409
  const doubleBookStatus = await page.evaluate(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const avail = await fetch(`/api/public/reservations?slug=crispy-dosa&date=${today}&time=19:00&partySize=2`).then((r) => r.json());
    const bookedTable = avail.floors[0].tables.find((t) => t.isBookedForSlot);
    if (!bookedTable) return 0;
    const res = await fetch("/api/public/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "HOLD",
        slug: "crispy-dosa",
        locationId: avail.activeLocation.id,
        tableId: bookedTable.id,
        reservedAt: new Date(`${today}T19:00:00`).toISOString(),
        partySize: 2,
      }),
    });
    return res.status;
  });

  // 4. Owner Login + Offline POS Queue + Refresh Persistence + Reconnect Sync
  await page.goto(`${BASE_URL}/login?demo=owner`, { waitUntil: "networkidle" });
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.goto(`${BASE_URL}/boh/pos`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);

  // Simulate offline
  await ctx.setOffline(true);
  await page.selectOption("#pos-pay", "CASH");
  await page.click('button:has-text("Drumstick Sambar Bowl")');
  await page.click('button:has-text("Pay")');
  await page.waitForSelector('text=Offline: Order & Cash record queued', { timeout: 5000 });

  // Verify persistence in IndexedDB after page refresh (while offline -> reconnect)
  await ctx.setOffline(false);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  const pendingAfterSync = await page.evaluate(async () => {
    return new Promise((resolve) => {
      const req = indexedDB.open("aiyaara-offline-v2");
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction("syncQueue", "readonly");
        const store = tx.objectStore("syncQueue");
        const getAll = store.getAll();
        getAll.onsuccess = () => resolve(getAll.result);
      };
    });
  });

  // 5. RBAC Audit across OWNER, MANAGER, STAFF
  const ownerStaffStatus = await page.evaluate(async () => (await fetch("/api/staff")).status);

  const mgrCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const mgrPage = await mgrCtx.newPage();
  await mgrPage.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await mgrPage.fill('input[name="email"]', "manager@crispydosa.co.uk");
  await mgrPage.fill('input[name="password"]', "AiyaaraDemo2026!");
  await mgrPage.click('button[type="submit"]');
  await mgrPage.waitForURL("**/dashboard", { timeout: 15000 });
  const mgrStaffApi = await mgrPage.evaluate(async () => (await fetch("/api/staff")).status);
  const mgrAiApi = await mgrPage.evaluate(async () =>
    (await fetch("/api/ai/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "What were today's sales?" }),
    })).status
  );

  const staffCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const staffPage = await staffCtx.newPage();
  await staffPage.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await staffPage.fill('input[name="email"]', "staff@crispydosa.co.uk");
  await staffPage.fill('input[name="password"]', "AiyaaraDemo2026!");
  await staffPage.click('button[type="submit"]');
  await staffPage.waitForURL("**/dashboard", { timeout: 15000 });
  const staffAiApi = await staffPage.evaluate(async () =>
    (await fetch("/api/ai/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "What were today's sales?" }),
    })).status
  );
  await staffPage.goto(`${BASE_URL}/settings/staff`, { waitUntil: "networkidle" });
  const staffRedirected = staffPage.url().includes("/dashboard");

  console.log(
    JSON.stringify(
      {
        consoleErrors,
        pageErrors,
        landingAudit,
        webOrderHeading: webOrderHeading?.trim(),
        doubleBookStatus,
        offlineQueueRecords: pendingAfterSync.length,
        offlineQueueStatuses: pendingAfterSync.map((r) => r.status),
        rbac: {
          ownerStaffApi: ownerStaffStatus,
          managerStaffApi: mgrStaffApi,
          managerAiApi: mgrAiApi,
          staffAiApi,
          staffSettingsRedirected: staffRedirected,
        },
      },
      null,
      2
    )
  );

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
