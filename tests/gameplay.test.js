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

test("Play through every level and verify all story gates", {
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
    await page.route(site + "**", async route => {
      const path = new URL(route.request().url()).pathname.slice(new URL(site).pathname.length) || "index.html";
      const mime = {"js":"text/javascript","html":"text/html","css":"text/css","svg":"image/svg+xml"}[path.split(".").pop()];
      if (path === "src/game.js") {
        const {readFileSync} = await import("node:fs");
        // Report projected coordinates only. All game interactions use real pointer or key events.
        const body = readFileSync(path,"utf8") + `
          window.projectObstacles = () => roamingObstacles.map(n => {
            const p = n.hitMeshes[0].getWorldPosition(new THREE.Vector3()).project(camera);
            return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2,p.z];
          });
        `;
        return route.fulfill({body,contentType:mime});
      }
      if (!mime || !/^(index\.html|styles\.css|favicon\.svg|src\/[a-z]+\.js)$/.test(path)) return route.abort();
      return route.fulfill({path,contentType:mime});
    });
    const $ = s => page.locator(s);
    const snap = async label => {
      const jpg = await page.screenshot({type:"jpeg",quality:56,scale:"css"});
      for (const part of jpg.toString('base64').match(/.{1,3100}/g)) console.log("FRAME_"+label+" "+part);
    };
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
    await page.goto(site);
    const button = await $("#startButton").boundingBox();
    assert.ok(button.y+button.height<560);
    await page.mouse.click(button.x+20,button.y+22);
    await $("#scene canvas").waitFor();
    await page.waitForTimeout(1600);
    await snap("start");
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),0);
    await page.keyboard.press("Escape");
    await walk("#storyPanel");
    await checkLevel(1);
    await next();
    await $(".memory-grid").waitFor({timeout:5000});
    await snap("cards");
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
    await snap("arena");
    for (let i=0;i<100 && await $("#missionHud").isVisible();i++) {
      const points = await page.evaluate(()=>window.projectObstacles());
      const visible = points.filter(([x,y,z])=> x>10 && x<890 && y>90 && y<490 && z<1 && z>0);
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
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
