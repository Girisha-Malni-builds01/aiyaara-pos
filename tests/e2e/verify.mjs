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

  // 1. Desktop 1440px Landing + Performance + Accessibility checks
  const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktopCtx.newPage();

  const t0 = Date.now();
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  const loadMs = Date.now() - t0;

  // Wait briefly for lazy Three.js mount
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT_DIR, "landing-1440.png"), fullPage: true });

  const a11yInfo = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const ariaLabel = h1?.getAttribute("aria-label") || "";
    const hiddenSpans = h1 ? h1.querySelectorAll('span[aria-hidden="true"]').length : 0;
    const canvasCount = document.querySelectorAll("canvas").length;
    return { ariaLabel, hiddenSpans, canvasCount };
  });

  // Measure frame rate over ~1s
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        function tick() {
          frames += 1;
          if (performance.now() - start >= 1000) {
            resolve(frames);
          } else {
            requestAnimationFrame(tick);
          }
        }
        requestAnimationFrame(tick);
      })
  );

  // 2. Reduced-motion & WebGL fallback check
  const reducedCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const rPage = await reducedCtx.newPage();
  await rPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await rPage.waitForTimeout(300);
  const reducedCanvasCount = await rPage.evaluate(() => document.querySelectorAll("canvas").length);

  // 3. JavaScript-disabled text availability check
  const noJsCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    javaScriptEnabled: false,
  });
  const noJsPage = await noJsCtx.newPage();
  await noJsPage.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  const noJsHeadline = await noJsPage.textContent("h1");

  // 4. Public Booking & Online Ordering screenshots (1440px)
  await page.goto(`${BASE_URL}/book/crispy-dosa`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "booking-1440.png"), fullPage: true });

  await page.goto(`${BASE_URL}/order/crispy-dosa`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "order-1440.png"), fullPage: true });

  // 5. Login as Owner & verify Floor Plan, Loyalty, AI Assistant
  await page.goto(`${BASE_URL}/login?demo=owner`, { waitUntil: "networkidle" });
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(OUT_DIR, "dashboard-1440.png"), fullPage: true });

  await page.goto(`${BASE_URL}/engagement/floor-plan`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT_DIR, "floor-plan-1440.png"), fullPage: true });

  await page.goto(`${BASE_URL}/ai`, { waitUntil: "networkidle" });
  await page.click('button:has-text("What were today\'s sales?")');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, "ai-1440.png"), fullPage: true });

  // 6. Mobile 390px screenshots
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();

  await mPage.goto(BASE_URL, { waitUntil: "networkidle" });
  await mPage.waitForTimeout(400);
  await mPage.screenshot({ path: path.join(OUT_DIR, "landing-390.png"), fullPage: true });

  await mPage.goto(`${BASE_URL}/order/crispy-dosa`, { waitUntil: "networkidle" });
  await mPage.screenshot({ path: path.join(OUT_DIR, "order-390.png"), fullPage: true });

  await mPage.goto(`${BASE_URL}/login?demo=owner`, { waitUntil: "networkidle" });
  await mPage.click('button[type="submit"]');
  await mPage.waitForURL("**/dashboard", { timeout: 15000 });
  await mPage.waitForLoadState("networkidle");
  await mPage.screenshot({ path: path.join(OUT_DIR, "dashboard-390.png"), fullPage: true });

  console.log(
    JSON.stringify(
      {
        landingLoadMs: loadMs,
        fps,
        a11yInfo,
        reducedCanvasCount,
        noJsTextPresent: Boolean(noJsHeadline && noJsHeadline.includes("Every order")),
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
