import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const site = "https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/";
const run = process.env.GITHUB_REF === "refs/heads/audit/five-levels" &&
  process.env.GITHUB_EVENT_NAME === "push";

test("Releasing a movement button must leave the reward open on touch screens", {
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
    const errors=[], title="Every journey begins somewhere.";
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
    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
    });
    phone.on("console",m=>console.log("From phone",m.text().slice(0,250)));
    await phone.addInitScript(()=>{
      for(const type of ["touchstart","touchend","pointerdown","pointerup","click","mousedown","mouseup","lostpointercapture"]){
        document.addEventListener(type,e=>console.log(type,e.target.id,e.target.className,e.target.dataset?.move,e.pointerId,e.pointerType,Math.round(e.clientX),Math.round(e.clientY),document.querySelector("#storyPanel")?.hidden),true);
      }
    });
    phone.on("pageerror", e => errors.push(e.message));
    await phone.route(site + "**", async route => {
      const path = new URL(route.request().url()).pathname.slice(new URL(site).pathname.length) || "index.html";
      const mime = {"js":"text/javascript","html":"text/html","css":"text/css","svg":"image/svg+xml"}[path.split(".").pop()];
      if (!mime || !/^(index\.html|styles\.css|favicon\.svg|src\/[a-z]+\.js)$/.test(path)) return route.abort();
      return route.fulfill({path,contentType:mime});
    });
    await phone.goto(site + "?v=4");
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
      await phone.locator("#storyPanel").waitFor({ timeout: 40000 });
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }

    await phone.waitForTimeout(600);
    console.log("Story state", await phone.locator("#storyPanel").isVisible(), await phone.locator("#progressText").innerText());
    await phone.locator("#storyPanel").waitFor({timeout:800});
    assert.equal(await phone.locator("#panelTitle").innerText(), title);
    console.log("Level one touch controls passed at 390x844", title);
    await phone.locator("#continueButton").tap();
    await phone.locator("#storyPanel").waitFor({state:"hidden"});
    assert.match(await phone.locator("#progressText").innerText(),/1 \/ 5/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
