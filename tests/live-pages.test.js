import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const site = "https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/";
const run = process.env.GITHUB_REF === "refs/heads/audit/live-pages-pr-8" &&
  process.env.GITHUB_EVENT_NAME === "push";

test("Live GitHub Pages game starts, opens chapter one and restores progress", {
  skip: !run, timeout: 180000
}, async () => {
  // Keep the test dependency confined to the disposable runner.
  const dir = mkdtempSync(join(tmpdir(), "pages-check-"));
  execFileSync("npm", ["install", "--prefix", dir, "--no-audit", "--no-fund",
    "--ignore-scripts", "--no-save", "playwright-core@1.58.2"], { timeout: 45000 });
  const { chromium } = createRequire(join(dir, "check.cjs"))("playwright-core");
  const browser = await chromium.launch({
    channel: "chrome", args: ["--enable-unsafe-swiftshader"]
  });
  try {
    const page = await browser.newPage({ viewport: { width: 880, height: 600 }, deviceScaleFactor: 1.5 });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("requestfailed", req => console.log("Request failed", req.url(), req.failure()));
    page.on("console", msg => {
      if (msg.type() === "error") console.log("Browser error", msg.location().url, msg.text().slice(0, 400));
    });
    page.on("response", res => console.log(res.status(), res.url()));
    // A locator click may scroll even when the user cannot. Check the actual screen.
    async function startPoint(target) {
      const point = await target.locator("#startButton").evaluate(button => {
        const { left, top, right, bottom, width, height } = button.getBoundingClientRect();
        const x = left + width / 2, y = top + height / 2;
        const onScreen = left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
        return { x, y, bottom, visible: onScreen && button.contains(document.elementFromPoint(x, y)) };
      });
      assert.ok(point.visible, JSON.stringify({ viewport: target.viewportSize(), point }));
      return point;
    }
    async function enter() {
      const point = await startPoint(page);
      await page.mouse.click(point.x, point.y);
      await page.locator("#game:visible, #errorMessage:visible").first().waitFor();
      assert.equal(await page.locator("#errorMessage").isVisible(), false,
        await page.locator("#errorMessage").textContent());
      const canvas = page.locator("#scene canvas");
      await canvas.waitFor();
      assert.ok(await canvas.evaluate(c => {
        const gl = c.getContext("webgl2");
        return gl && !gl.isContextLost() && gl.drawingBufferWidth > 0;
      }));
      console.log("Interactive WebGL world", await page.locator("#progressText").innerText());
    }
    const network = await page.context().newCDPSession(page);
    await network.send("Network.enable");
    const icons = [];
    const missing = [];
    network.on("Network.responseReceived", ({ response }) => {
      const { url, status, mimeType } = response;
      if (url.includes("favicon")) {
        console.log("Favicon request", status, mimeType, url);
        icons.push({ url, status, mimeType });
      }
      if (status >= 400) missing.push(url);
    });
    const response = await page.goto(site);
    assert.equal(response.status(), 200);
    assert.equal(page.url(), site);
    assert.equal(await page.locator('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=2");
    assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content"), /three\.core\.js/);
    for (const [width, height] of [[1918,828], [1366,640], [844,390], [320,568], [1279,552]]) {
      await page.setViewportSize({ width, height });
      const { bottom } = await startPoint(page);
      console.log("Start button visible and clickable", width, height, bottom);
    }
    await enter();
    await page.keyboard.down("w");
    try {
      await page.locator("#nearbyText").filter({ hasText: "The Beginning" }).waitFor({ timeout: 50000 });
    } finally {
      await page.keyboard.up("w");
    }
    console.log("W reached", await page.locator("#nearbyText").innerText());
    await page.keyboard.press("e");
    await page.locator("#storyPanel").waitFor();
    const title = await page.locator("#panelTitle").innerText();
    assert.match(title, /Every journey begins somewhere/i);
    console.log("E opened", title);
    await page.keyboard.press("Escape");
    await page.locator("#storyPanel").waitFor({state: "hidden"});
    await page.keyboard.press("j");
    const journal = page.locator("#journalPanel");
    await journal.waitFor();
    const first = journal.locator(".journal-row").first();
    assert.equal(await first.locator("strong").innerText(), "DISCOVERED");
    console.log("J opened journal", await first.innerText());
    await page.keyboard.press("j");
    await journal.waitFor({state: "hidden"});
    await page.reload();
    await enter();
    await page.locator("#journalButton").click();
    await journal.waitFor();
    assert.equal(await first.locator("strong").innerText(), "DISCOVERED");
    console.log("Restored after reload", await first.innerText());
    const icon = new URL("favicon.svg", site).href;
    assert.equal(await page.locator('link[rel="icon"]').evaluate(el => el.href), icon);
    assert.ok(icons.some(r => r.url === icon && r.status === 200 && r.mimeType === "image/svg+xml"));
    assert.ok(!icons.some(r => r.url.endsWith("/favicon.ico")));
    assert.deepEqual(missing, []);
    console.log("Live favicon passed with no missing resources");
    // Load a fresh test save at the Archive checkpoint.
    await page.evaluate(() => localStorage.setItem("pranav-experience-progress-v2",
      JSON.stringify({ discovered: ["beginning","academy","curiosity","research"] })));
    await page.reload();
    await enter();
    await page.keyboard.down("s");
    try {
      await page.locator("#puzzleButton").waitFor();
    } finally {
      await page.keyboard.up("s");
    }
    await page.locator("#puzzleButton").click();
    await page.locator('[data-answer="integrity"]').click();
    await page.locator("#puzzlePanel").waitFor({state:"hidden"});
    await page.locator("#interactLabel").filter({hasText:"ENTER TRAINING GROUND"}).waitFor();
    console.log("Archive solved and world resumed");
    await page.close();

    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
    });
    phone.on("pageerror", e => errors.push(e.message));
    await phone.goto(site + "?v=2");
    const tap = await startPoint(phone);
    await phone.touchscreen.tap(tap.x, tap.y);
    await phone.locator("#scene canvas").waitFor();
    const forward = phone.locator('[data-move="forward"]');
    await forward.waitFor();
    const box = await forward.boundingBox();
    const cdp = await phone.context().newCDPSession(phone);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
    });
    try {
      await phone.locator("#nearbyText").filter({ hasText: "The Beginning" }).waitFor({ timeout: 40000 });
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await phone.locator("#interactButton").tap();
    await phone.locator("#storyPanel").waitFor();
    assert.equal(await phone.locator("#panelTitle").innerText(), title);
    console.log("Touch movement and chapter tap passed at 390x844", title);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
