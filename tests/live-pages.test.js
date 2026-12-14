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

test("Live portrait loads at the start and after level one on desktop and touch", {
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
          image: img.currentSrc, pixels: [img.naturalWidth, img.naturalHeight]
        };
      });
      console.log("Portrait", parent, target.viewportSize(), info.width, info.pixels);
      assert.deepEqual(info.pixels,[1536,2046]);
      assert.ok(info.inFrame && info.topmost);
      assert.ok(info.width >= 40 && Math.abs(info.width - info.height) < 1);
      assert.equal(info.fit, "cover");
      assert.equal(info.image, new URL("pranav.jpg", site).href);
    }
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
    assert.equal(await page.locator('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=5");
    assert.equal(await page.locator('script[type=module]').getAttribute("src"), "./src/game.js?v=5.1");
    assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content"), /three\.core\.js/);
    for (const [width, height] of [[1918,828], [1366,640], [844,390], [320,568], [1279,552]]) {
      await page.setViewportSize({ width, height });
      await checkPortrait(page, "#intro");
      const { bottom } = await startPoint(page);
      console.log("Start button visible and clickable", width, height, bottom);
    }
    await enter();
    const walk = async selector => {
      await page.keyboard.down("w");
      try { await page.locator(selector).waitFor({timeout: 48000}); }
      finally { await page.keyboard.up("w"); }
    };
    await walk("#storyPanel");
    await checkPortrait(page, "#storyPanel");
    const title = await page.locator("#panelTitle").innerText();
    assert.match(title,/Every journey begins somewhere/i);
    console.log("Level one cleared",title);
    await page.locator("#continueButton").click();
    await walk("#interactButton");
    await page.keyboard.press("e");
    await page.locator(".memory-grid").waitFor();
    assert.equal(await page.locator(".memory-grid button").count(),6);
    await page.keyboard.press("Escape");
    await page.reload();
    await enter();
    await page.keyboard.press("j");
    assert.equal(await page.locator(".journal-story").count(),1);
    assert.equal(await page.locator(".journal-row").filter({hasText:"LOCKED"}).count(),3);
    console.log("Level two active after reload with three locked levels");
    const icon = new URL("favicon.svg", site).href;
    assert.equal(await page.locator('link[rel="icon"]').evaluate(el => el.href), icon);
    assert.ok(icons.some(r => r.url === icon && r.status === 200 && r.mimeType === "image/svg+xml"));
    assert.ok(!icons.some(r => r.url.endsWith("/favicon.ico")));
    assert.deepEqual(missing, []);
    console.log("Live favicon passed with no missing resources");
    await page.close();

    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
    });
    phone.on("pageerror", e => errors.push(e.message));
    await phone.goto(site + "?v=5");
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
      await phone.locator("#storyPanel").waitFor({ timeout: 40000 });
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }

    await phone.waitForTimeout(500);
    await phone.locator("#storyPanel").waitFor({timeout:1000});
    await checkPortrait(phone, "#storyPanel");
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


test("Play through every level on the public GitHub Pages URL and verify all story gates", {
  skip: !run, timeout: 230000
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
    const page = await browser.newPage({ viewport: { width: 820, height: 540 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", e => { errors.push(e.message); console.log("Error:",e.stack); });
    page.on("console", e => { if (e.type()==="error") console.log("Browser error",e.text().slice(0,500)); });
    // Observe the Three.js scene in this browser only. The page and scripts are
    // served directly from Pages. No routing, save edits or manual unlocks.
    await page.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail: scene }) => {
        if (!scene.isScene) return;
        const rendered = scene.onAfterRender;
        let view;
        scene.onAfterRender = function(renderer, current, camera, ...args) {
          view = camera;
          return rendered.call(this,renderer,current,camera,...args);
        };
        window.projectObstacles = () => {
          const points = [];
          scene.traverseVisible(m => {
            if (m.geometry?.type !== "CapsuleGeometry" || m.geometry.parameters.radius !== .42) return;
            const p = m.getWorldPosition(m.position.clone()).project(view);
            points.push([(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2,p.z]);
          });
          return points;
        };
      });
    });
    const $ = s => page.locator(s);
    const walk = async until => {
      await page.keyboard.down("w");
      try { await $(until).waitFor({timeout:47000}); }
      finally { await page.keyboard.up("w"); }
    };
    const checkLevel = async n => {
      await $("#storyPanel").waitFor({timeout:6000});
      const index = await $("#panelIndex").innerText();
      console.log("Level cleared",index,await $("#panelTitle").innerText());
      assert.match(index,new RegExp("LEVEL 0"+n+" CLEARED"));
    };
    const next = async () => {
      await $("#continueButton").click();
      await walk("#interactButton");
      console.log("Level at entrance",await $("#interactButton").innerText(),await $("#nearbyText").innerText());
      await page.keyboard.press("e");
    };
    const response = await page.goto(site);
    assert.equal(response.status(),200);
    assert.equal(page.url(),site);
    console.log("Live URL",page.url());
    assert.equal(await $('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=5");
    const button = await $("#startButton").boundingBox();
    assert.ok(button.y+button.height<560);
    await page.mouse.click(button.x+20,button.y+22);
    await $("#scene canvas").waitFor();
    await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(()=>typeof window.projectObstacles), "function");
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),0);
    await page.keyboard.press("Escape");
    await walk("#storyPanel");
    await checkLevel(1);
    await next();
    await $(".memory-grid").waitFor({timeout:5000});
    const cards = $(".memory-grid button");
    const words = new Map();
    for (let i=0;i<6;i++) {
      const card = cards.nth(i);
      if (await card.isDisabled()) continue;
      await card.click();
      const word = await card.textContent();
      if (!words.has(word)) words.set(word,[]);
      words.get(word).push(i);
      if (i%2) await page.waitForTimeout(825);
    }
    for (const indices of words.values()) {
      if (await $("#storyPanel").isVisible()) break;
      for (const i of indices) if (await cards.nth(i).isEnabled()) await cards.nth(i).click();
    }
    await checkLevel(2);
    await $("#continueButton").click();
    assert.match(await $("#panelTitle").innerText(),/instinct/i);
    await page.reload();
    await $("#startButton").click();
    await $("#game").waitFor();
    assert.match(await $("#progressText").innerText(),/2 \/ 5/);
    await walk("#interactButton");
    await page.keyboard.press("e");
    await $("#taskOptions button").filter({hasText:"Test the prototype"}).click();
    assert.equal(await $("#storyPanel").isVisible(),false);
    for (const text of ["Identify a problem","Sketch a solution","Build a prototype","Test the prototype"]) {
      await $("#taskOptions button").filter({hasText:text}).click();
    }
    await checkLevel(3);
    await next();
    await $("#taskOptions button").first().click();
    assert.equal(await $("#storyPanel").isVisible(),false);
    await $("#taskOptions button").filter({hasText:"Ethics"}).click();
    await checkLevel(4);
    await $("#continueButton").click();
    assert.match(await $("#panelTitle").innerText(),/way matters/i);
    await next();
    await $("#missionHud").waitFor({timeout:6000});
    await page.waitForTimeout(1000);
    for (let i=0;i<130 && await $("#missionHud").isVisible();i++) {
      const points = await page.evaluate(()=>window.projectObstacles());
      const visible = points.filter(([x,y,z])=> x>10 && x<810 && y>90 && y<490 && z<1 && z>0);
      if (visible.length) {
        const [x,y] = visible[i%visible.length];
        await page.mouse.click(x,y);
      }
      if (i%10===0) console.log("Level 5 remaining",points.length);
      await page.waitForTimeout(275);
    }
    await checkLevel(5);
    await $("#continueButton").click();
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),7);
    console.log("Live journey completed with seven readable stories");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
