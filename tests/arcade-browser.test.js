import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const site = "https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/";
const run = process.env.GITHUB_REF === "refs/heads/audit/night-arcade" &&
  process.env.GITHUB_EVENT_NAME === "push";

test("Play through every level on the graphics branch and verify all story gates", {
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
    await page.route(site+"**",route=>{
      const path = new URL(route.request().url()).pathname.slice(new URL(site).pathname.length) || "index.html";
      const mime={"js":"text/javascript","html":"text/html","css":"text/css","svg":"image/svg+xml","jpg":"image/jpeg"}[path.split(".").pop()];
      if(!mime || !/^(index\.html|pranav\.jpg|styles\.css|favicon\.svg|src\/[a-z]+\.js)$/.test(path))return route.abort();
      return route.fulfill({path,contentType:mime});
    });

    const snap=async label=>{
      const jpg = await page.screenshot({type:"jpeg",quality:48,scale:"css"});
      for(const part of jpg.toString('base64').match(/.{1,3100}/g)) console.log("FRAME_"+label+" "+part);
    };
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
    assert.equal(await $('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=7");
    await page.emulateMedia({colorScheme:"dark"});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="dark");
    await page.emulateMedia({colorScheme:"light"});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
    for (const [width,height] of [[1918,828],[1366,640],[844,390],[320,568],[820,540]]){
      await page.setViewportSize({width,height});
      const check=await page.evaluate(async()=>{
        const pic=document.querySelector(".intro-nav .portrait");
        await pic.decode();
        const ok=e=>{const r=e.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));};
        return [pic.naturalWidth,ok(pic),ok(document.querySelector("#startButton")),ok(document.querySelector(".intro-nav .theme-toggle"))];
      });
      console.log("Layout",width,height,check);
      assert.deepEqual(check,[1536,true,true,true]);
    }
    await $("#intro .theme-toggle").click();
    assert.equal(await $("html").getAttribute("data-theme"),"dark");
    await page.reload();
    assert.equal(await $("html").getAttribute("data-theme"),"dark");
    const button = await $("#startButton").boundingBox();
    assert.ok(button.y+button.height<560);
    await page.mouse.click(button.x+20,button.y+22);
    await $("#scene canvas").waitFor();
    await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(()=>typeof window.projectObstacles), "function");
    await snap("night");
    await $("#soundButton").click();
    assert.equal(await $("html").getAttribute("data-audio"),"on");
    await $(".toolbar .theme-toggle").click();
    assert.equal(await $("html").getAttribute("data-theme"),"light");
    await page.waitForTimeout(900);
    await snap("plaza");
    await $(".toolbar .theme-toggle").click();
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),0);
    await page.keyboard.press("Escape");
    await walk("#jumpButton.prompt");
    console.log("Level one high star");
    await page.keyboard.press("Space");
    await page.locator("#jumpButton:not(.prompt)").waitFor({timeout:4000});
    await walk("#storyPanel");
    await checkLevel(1);
    await page.waitForTimeout(400);
    await $(".page-tab").nth(1).click();
    assert.match(await $(".page-copy").innerText(),/SSRVM/);
    await $(".turn").last().click();
    assert.equal(await $(".page-count").innerText(),"PAGE 3 / 3");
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
    const edges=["east west","east west","south west","east south","east west","north west","north east","east west","east west"];
    await $(".circuit-grid").waitFor();
    for(const i of [1,2,3,4,5,6,7,8,0]){
      const tile=$(".circuit-grid button").nth(i);
      for(let j=0;j<4 && await tile.getAttribute("data-edges")!==edges[i];j++)await tile.click();
      assert.equal(await tile.getAttribute("data-edges"),edges[i]);
    }
    await checkLevel(3);
    await $(".projects-drawer summary").click();
    assert.ok(await $(".project-card").count()>=9);
    await next();
    await page.evaluate(()=>{
      window.sequence=[];
      new MutationObserver(records=>{
        for(const r of records) if(r.target.classList.contains("ringing"))window.sequence.push(r.target.textContent);
      }).observe(document.querySelector("#taskOptions"),{attributes:true,attributeFilter:["class"],subtree:true});
    });
    await $(".echo-play").click();
    await $("#puzzleFeedback").filter({hasText:"Your turn"}).waitFor();
    const seq=await page.evaluate(()=>window.sequence);
    assert.equal(seq.length,4);
    for(const symbol of seq)await $(".echo-grid button").filter({hasText:symbol}).first().click();
    await $(".reflection-grid button").filter({hasText:"blame"}).click();
    assert.equal(await $("#storyPanel").isVisible(),false);
    await $(".reflection-grid button").filter({hasText:"Explain"}).click();
    await checkLevel(4);
    await $("#continueButton").click();
    assert.match(await $("#panelTitle").innerText(),/way matters/i);
    await next();
    await $("#missionHud").waitFor({timeout:6000});
    await page.waitForTimeout(1000);
    await $("#pulseWarning").waitFor({timeout:12000});
    await snap("battle");
    let resumed=false;
    for (let i=0;i<160 && await $("#missionHud").isVisible();i++) {
      const left=await $("#missionCount").innerText();
      if(!resumed && parseInt(left)>=8){
        resumed=true;
        await page.reload();
        await $("#startButton").click();
        await $("#game").waitFor();
        await walk("#interactButton");
        await page.keyboard.press("e");
        await $("#missionHud").waitFor();
        assert.equal(await $("#missionCount").innerText(),left);
        console.log("Arena resume",left);
      }
      const points = await page.evaluate(()=>window.projectObstacles());
      const visible = points.filter(([x,y,z])=> x>10 && x<810 && y>90 && y<490 && z<1 && z>0);
      if (visible.length) {
        const [x,y] = visible[i%visible.length];
        await page.mouse.click(x,y);
      }
      if (i%10===0) console.log("Level 5 wave",await $("#wave").innerText(),await $("#missionCount").innerText(),points.length);
      await page.waitForTimeout(275);
    }
    await checkLevel(5);
    await $("#continueButton").click();
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),7);
    console.log("Live journey completed with seven readable stories");
    await $(".replay").last().click();
    await $("#missionHud").waitFor();
    await $("#missionExitButton").click();
    await $("#guideButton").click();
    assert.equal(await $(".journal-story").count(),7);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

