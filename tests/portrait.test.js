import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const site = "https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/";
const run = process.env.GITHUB_REF === "refs/heads/audit/portrait-layout" &&
  process.env.GITHUB_EVENT_NAME === "push";

test("Portrait layout and gameplay with an image fixture at the uploaded aspect ratio", {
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
    async function checkPortrait(target, parent) {
      const photo = target.locator(parent + " .portrait");
      await photo.waitFor({state: "visible"});
      const info = await photo.evaluate(async img => {
        await img.decode();
        const r = img.getBoundingClientRect();
        return {
          inFrame: r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight,
          topmost: document.elementFromPoint(r.x + r.width/2, r.y + r.height/2) === img,
          width: r.width, height: r.height, fit: getComputedStyle(img).objectFit,
          image: img.src
        };
      });
      console.log("Portrait", parent, target.viewportSize(), info);
      assert.ok(info.inFrame && info.topmost);
      assert.ok(info.width >= 40 && Math.abs(info.width - info.height) < 1);
      assert.equal(info.fit, "cover");
      assert.equal(info.image, new URL("pranav.jpg", site).href);
    }
    // Test only the layout while the original image is pending.
    async function preview(target) {
      await target.route(site + "**", route => {
        const path = new URL(route.request().url()).pathname.slice(new URL(site).pathname.length) || "index.html";
        if (path === "pranav.jpg") {
          return route.fulfill({contentType:"image/svg+xml", body:'<svg xmlns="http://www.w3.org/2000/svg" width="1369" height="1824"><rect width="1369" height="1824" fill="#678"/></svg>'});
        }
        const mime = {"js":"text/javascript", "html":"text/html", "css":"text/css", "svg":"image/svg+xml"}[path.split(".").pop()];
        if (!mime || !/^(index\.html|styles\.css|favicon\.svg|src\/[a-z]+\.js)$/.test(path)) return route.abort();
        return route.fulfill({path,contentType:mime});
      });
    }
    await preview(page);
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
    assert.equal(await page.locator('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=3");
    assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content"), /three\.core\.js/);
    for (const [width, height] of [[1918,828], [1366,640], [844,390], [320,568], [1279,552]]) {
      await page.setViewportSize({ width, height });
      await checkPortrait(page, "#intro");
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
    await checkPortrait(page, "#storyPanel");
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
    await page.close();

    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
    });
    phone.on("pageerror", e => errors.push(e.message));
    await preview(phone);
    await phone.goto(site + "?v=3");
    await checkPortrait(phone, "#intro");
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
    await checkPortrait(phone, "#storyPanel");
    assert.equal(await phone.locator("#panelTitle").innerText(), title);
    console.log("Touch movement and chapter tap passed at 390x844", title);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
