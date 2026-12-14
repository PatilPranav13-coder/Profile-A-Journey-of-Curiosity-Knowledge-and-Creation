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

test("Play through every level on the release candidate and verify all story gates", {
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
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
    const errors = [];
    page.on("pageerror", e => { errors.push(e.message); console.log("Error:",e.stack); });
    page.on("console", e => { if (e.type()==="error") console.log("Browser error",e.text().slice(0,500)); });
    await page.route(site+"**",route=>{
      const path = new URL(route.request().url()).pathname.slice(new URL(site).pathname.length) || "index.html";
      const mime={"js":"text/javascript","html":"text/html","css":"text/css","svg":"image/svg+xml","jpg":"image/jpeg"}[path.split(".").pop()];
      if(!mime || !/^(index\.html|pranav\.jpg|styles\.css|favicon\.svg|src\/[a-z]+\.js)$/.test(path))return route.abort();
      return route.fulfill({path,contentType:mime});
    });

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
    const snap=async label=>{
      const jpg = await page.screenshot({type:"jpeg",quality:48,scale:"css"});
      for(const part of jpg.toString('base64').match(/.{1,3100}/g)) console.log("FRAME_"+label+" "+part);
    };
    const walk=async until=>{
      const b=await $('[data-move="forward"]').boundingBox();
      const cdp=await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
      try{await $(until).waitFor({timeout:35000});}
      finally{await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await cdp.detach();}
    };
    const checkLevel = async n => {
      await $("#storyPanel").waitFor({timeout:6000});
      const index = await $("#panelIndex").innerText();
      console.log("Level cleared",index,await $("#panelTitle").innerText());
      assert.match(index,new RegExp("LEVEL 0"+n+" CLEARED"));
    };
    const next = async () => {
      await $("#continueButton").tap();
      await walk("#interactButton");
      console.log("Level at entrance",await $("#interactButton").innerText(),await $("#nearbyText").innerText());
      await $("#interactButton").tap();
    };
    const response = await page.goto(site);
    assert.equal(response.status(),200);
    assert.equal(page.url(),site);
    console.log("Live URL",page.url());
    assert.equal(await $('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=7");
    await $("#intro .theme-toggle").tap();
    assert.equal(await $("html").getAttribute("data-theme"),"dark");
    await page.reload();
    assert.equal(await $("html").getAttribute("data-theme"),"dark");
    const button = await $("#startButton").boundingBox();
    assert.ok(button.y+button.height<844);
    await $("#startButton").tap();
    await $("#scene canvas").waitFor();
    await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(()=>typeof window.projectObstacles), "function");
    await snap("mobile");
    await $(".toolbar .theme-toggle").tap();
    assert.equal(await $("html").getAttribute("data-theme"),"light");
    await $(".toolbar .theme-toggle").tap();
    await $("#journalButton").tap();
    assert.equal(await $(".journal-story").count(),0);
    await $("#journalPanel .panel-close").tap();
    await walk("#jumpButton.prompt");
    console.log("Level one high star");
    await $("#jumpButton").tap();
    await page.locator("#jumpButton:not(.prompt)").waitFor({timeout:4000});
    await walk("#storyPanel");
    await checkLevel(1);
    await page.waitForTimeout(400);
    assert.ok(await $("#storyPanel .portrait").isVisible());
    await $(".page-tab").nth(1).tap();
    assert.match(await $(".page-copy").innerText(),/SSRVM/);
    await $(".turn").last().tap();
    assert.equal(await $(".page-count").innerText(),"PAGE 3 / 3");
    await next();
    await $(".memory-grid").waitFor({timeout:5000});
    const cards = $(".memory-grid button");
    const words = new Map();
    for (let i=0;i<6;i++) {
      const card = cards.nth(i);
      if (await card.isDisabled()) continue;
      await card.tap();
      const word = await card.textContent();
      if (!words.has(word)) words.set(word,[]);
      words.get(word).push(i);
      if (i%2) await page.waitForTimeout(825);
    }
    for (const indices of words.values()) {
      if (await $("#storyPanel").isVisible()) break;
      for (const i of indices) if (await cards.nth(i).isEnabled()) await cards.nth(i).tap();
    }
    await checkLevel(2);
    await $("#continueButton").tap();
    assert.match(await $("#panelTitle").innerText(),/instinct/i);
    await page.reload();
    await $("#startButton").tap();
    await $("#game").waitFor();
    assert.match(await $("#progressText").innerText(),/2 \/ 5/);
    await walk("#interactButton");
    await $("#interactButton").tap();
    await page.waitForTimeout(480);

    const edges=["east west","east west","south west","east south","east west","north west","north east","east west","east west"];
    await $(".circuit-grid").waitFor();
    for(const i of [1,2,3,4,5,6,7,8,0]){
      const tile=$(".circuit-grid button").nth(i);
      for(let j=0;j<4 && await tile.getAttribute("data-edges")!==edges[i];j++)await tile.tap();
      assert.equal(await tile.getAttribute("data-edges"),edges[i]);
    }
    await checkLevel(3);
    await $(".projects-drawer summary").tap();
    assert.ok(await $(".project-card").count()>=9);
    await next();
    await page.evaluate(()=>{
      window.sequence=[];
      new MutationObserver(records=>{
        for(const r of records) if(r.target.classList.contains("ringing"))window.sequence.push(r.target.textContent);
      }).observe(document.querySelector("#taskOptions"),{attributes:true,attributeFilter:["class"],subtree:true});
    });
    await $(".echo-play").tap();
    await $("#puzzleFeedback").filter({hasText:"Your turn"}).waitFor();
    const seq=await page.evaluate(()=>window.sequence);
    assert.equal(seq.length,4);
    for(const symbol of seq)await $(".echo-grid button").filter({hasText:symbol}).first().tap();
    await $(".reflection-grid button").filter({hasText:"blame"}).tap();
    assert.equal(await $("#storyPanel").isVisible(),false);
    await $(".reflection-grid button").filter({hasText:"Explain"}).tap();
    await checkLevel(4);
    await $("#continueButton").tap();
    assert.match(await $("#panelTitle").innerText(),/way matters/i);
    await next();
    await $("#missionHud").waitFor({timeout:6000});
    await page.waitForTimeout(1000);
    await $("#pulseWarning").waitFor({timeout:11000});
    await snap("arena");
    await page.waitForFunction(()=>document.querySelector("#shield").textContent.includes("♡"),null,{timeout:14000});
    console.log("Arena lost a shield after a visible warning");
    let captured=false;
    for (let i=0;i<130 && await $("#missionHud").isVisible();i++) {
      if(!captured && (await $("#wave").innerText()).includes("4 / 4")){
        captured=true;
        await page.waitForTimeout(480);
        await snap("warden");
      }
      const points = await page.evaluate(()=>window.projectObstacles());
      const visible = points.filter(([x,y,z])=> x>10 && x<380 && y>225 && y<640 && z<1 && z>0);
      if (visible.length) {
        const [x,y] = visible[i%visible.length];
        await page.touchscreen.tap(x,y);
      }
      if (i%10===0) console.log("Level 5 wave",await $("#wave").innerText(),await $("#missionCount").innerText(),points.length);
      await page.waitForTimeout(275);
    }
    await checkLevel(5);
    await $("#continueButton").tap();
    await $("#journalButton").tap();
    assert.equal(await $(".journal-story").count(),7);
    console.log("Live journey completed with seven readable stories");
    await $(".replay").last().tap();
    await $("#missionHud").waitFor();
    await $("#missionExitButton").tap();
    await $("#guideButton").tap();
    assert.equal(await $(".journal-story").count(),7);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});
