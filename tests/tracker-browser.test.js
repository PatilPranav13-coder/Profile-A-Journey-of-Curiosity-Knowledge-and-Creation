import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";

const site = "https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/";
const run = process.env.GITHUB_REF === "refs/heads/audit/progress-desktop" &&
  process.env.GITHUB_EVENT_NAME === "push";

test("Play through every level on the public GitHub Pages URL and verify all story gates", {
  skip: !run, timeout: 265000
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
        if (!scene.isScene || window.projectObstacles) return;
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
    const finishPages=async()=>{
      await page.waitForTimeout(350);
      for(let i=0;i<9 && /Next page/i.test(await $("#continueButton").innerText());i++){
        await $("#continueButton").click();
      }
    };
    const checkLevel = async n => {
      await $("#storyPanel").waitFor({timeout:6000});
      const index = await $("#panelIndex").innerText();
      console.log("Level cleared",index,await $("#panelTitle").innerText());
      assert.match(index,new RegExp("Level "+n+" .*Cleared","i"));
      assert.equal(await $("#storyTrack").getAttribute("data-completed"),String(n));
      assert.equal(await $("#menuTrack button:enabled").count(),n);
      assert.equal(await $("#menuTrack button:disabled").count(),5-n);
      await page.waitForTimeout(860);
      const pos=await $("#storyTrack").evaluate((el,n)=>{
        const center=e=>{const r=e.getBoundingClientRect();return r.left+r.width/2};
        return [center(el.querySelector(".journey-marker")),center(el.querySelectorAll(".journey-pin")[n]),el.querySelector("img").naturalWidth];
      },n);
      assert.ok(Math.abs(pos[0]-pos[1])<1.5 && pos[2]>0,"photo at new level "+n+" "+pos);
      const motion=await page.evaluate(()=>window.markerSteps.slice(-2));
      console.log("Tracker motion at",n,JSON.stringify(motion),await $("#storyProgress").innerText());
      assert.deepEqual(motion.map(m=>m[0]),["transitionstart","transitionend"]);
      assert.ok(motion[1][1]>motion[0][1]+6,"Marker travelled forward");
      assert.equal(await $("#journalButton").getAttribute("aria-label"),"Open Journal · "+n+" of 5 levels complete");
    };
    const next = async () => {
      await finishPages(); await $("#continueButton").click();
      await page.waitForSelector("#puzzlePanel:visible, #missionHud:visible",{timeout:6000});
      console.log("Menu continued directly to the next game");
    };
    await page.addInitScript(()=>{
      window.markerSteps=[];
      for (const e of ["transitionstart","transitionend","transitioncancel"])document.addEventListener(e,event=>{
        if(event.target.matches("#storyTrack .journey-marker") && event.propertyName==="left")
          window.markerSteps.push([e,event.target.getBoundingClientRect().x]);
      });
    });
    const response = await page.goto(site);
    assert.equal(response.status(),200);
    assert.equal(page.url(),site);
    console.log("Live URL",page.url());
    assert.equal(await $('link[rel="stylesheet"]').getAttribute("href"), "./styles.css?v=10");
    await $("#menuTrack button").first().waitFor();
    assert.equal(await $("#menuTrack button:disabled").count(),5);
    assert.equal(await $("#storyPanel").isVisible(),false);
    assert.equal(await $("#panelBody").textContent(),"");
    await page.emulateMedia({colorScheme:"dark"});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="dark");
    await page.emulateMedia({colorScheme:"light"});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
    for (const [width,height] of [[1918,828],[1366,640],[844,390],[320,568],[820,540]]){
      await page.setViewportSize({width,height});
      const check=await page.evaluate(async()=>{
        const pic=Array.from(document.querySelectorAll("#intro .portrait")).find(p=>p.offsetWidth);
        await pic.decode();
        const ok=e=>{const r=e.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));};
        return [pic.naturalWidth,ok(pic),ok(document.querySelector("#startButton")),ok(document.querySelector(".intro-nav .theme-toggle"))];
      });
      console.log("Layout",width,height,check);
      assert.deepEqual(check,[1536,true,true,true]);
    }
    const favicon=await page.request.get(site+"favicon.svg");
    assert.equal(favicon.status(),200);
    assert.equal(await $(".level-tile").count(),5);
    assert.equal(await $(".level-tile:enabled").count(),1);
    assert.equal(await $(".level-tile:disabled").count(),4);
    console.log("Menu five games present",await $(".tile-body strong").allInnerTexts());
    await $("#intro .theme-toggle").click();
    assert.equal(await $("html").getAttribute("data-theme"),"dark");
    await page.reload();
    assert.equal(await $("html").getAttribute("data-theme"),"dark");
    await page.waitForFunction(()=>document.querySelector(".level-tile").getAttribute("aria-current")==="true");
    const button = await $("#startButton").boundingBox();
    assert.ok(button.y+button.height<560);
    await page.mouse.click(button.x+20,button.y+22);
    await $("#scene canvas").waitFor();
    assert.ok(!(await $("#game.lite").count()));
    await page.waitForTimeout(1600);
    assert.equal(await page.evaluate(()=>typeof window.projectObstacles), "function");
    await $("#soundButton").click();
    assert.equal(await $("html").getAttribute("data-audio"),"on");
    await $(".toolbar .theme-toggle").click();
    assert.equal(await $("html").getAttribute("data-theme"),"light");
    await $(".toolbar .theme-toggle").click();
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),0);
    await page.keyboard.press("Escape");
    const press=async loc=>loc.click({timeout:5500});
    const input=async key=>page.keyboard.press(key);
    await $("#runHud").waitFor({timeout:4000});
    
    assert.ok(await $("#runPace").getAttribute("aria-label"));
    assert.ok(await page.evaluate(()=>performance.getEntriesByType("resource").some(r=>r.name.includes("/src/skyway.js?v=9"))));
    assert.equal((await page.request.get(site+"favicon.svg")).status(),200);
    console.log("Live game menu assets, game HUD and favicon confirmed");
    await input("w");
    for(let i=0;i<12;i++){
      await page.waitForFunction(i=>document.getElementById("runHud").dataset.gate===String(i),i,{timeout:20000});
      const cue=await $("#runCue").innerText();
      const lane=Number(await $("#runHud").getAttribute("data-lane"));
      const target=cue.includes("LEFT")?-1:cue.includes("RIGHT")?1:0;
      console.log("Sky gate",i,cue,lane);
      for(let d=0;d<Math.abs(target-lane);d++)await input(target>lane?"d":"a");
      if(cue.includes("HIGH")||cue.includes("JUMP")){
        await page.waitForFunction(()=>document.getElementById("runCue").textContent.includes("JUMP NOW"),null,{timeout:18000});
        await input("Space");
      }
    }
    await $("#storyPanel").waitFor({timeout:10000});
    await checkLevel(1);
    await page.waitForTimeout(400);
    await $(".page-tab").nth(1).click();
    assert.match(await $(".page-copy").innerText(),/SSRVM/);
    await $(".turn").last().click();
    assert.equal(await $(".page-count").innerText(),"PAGE 3 / 3");
    await next();
    const tiles=$("#taskOptions button");
    for(const r of [1,2]){
      await $('#taskOptions[data-mode=cards][data-round="'+r+'"]').waitFor({timeout:4800});
      await press($("#taskAction"));
      const words=await tiles.evaluateAll(ns=>ns.map(n=>n.getAttribute("aria-label").split(", ")[1]));
      assert.equal(new Set(words).size,r*3);
      await page.waitForTimeout(450);

      await page.waitForFunction(()=>!document.querySelector('#taskOptions [data-state=up]'),null,{timeout:4600});
      for(const w of new Set(words)){
        for(let k=0;k<words.length;k++)if(words[k]===w)await press(tiles.nth(k));
      }
      console.log("Trial deck",r,words);
    }
    await checkLevel(2);
    await finishPages(); await $("#continueButton").click();
    assert.match(await $("#panelTitle").innerText(),/instinct/i);
    await finishPages();
    assert.equal(await $("#storyTrack circle").getAttribute("stroke-dashoffset"),"0");
    await page.reload();
    await $("#startButton").click();
    await $("#game").waitFor();
    assert.match(await $("#progressText").innerText(),/2 \/ 5/);
    await $('#taskOptions[data-mode=circuit]').waitFor({timeout:5500});
    await $("#puzzleHome").click();
    assert.equal(await $(".level-tile:enabled").count(),3);
    assert.equal(await $(".level-tile:disabled").count(),2);
    await $('[data-level="1"]').click();
    await $('#taskOptions[data-mode=cards]').waitFor({timeout:5500});
    await $("#puzzleHome").click();
    assert.equal(await $("#menuProgress").innerText(),"2 / 5 levels complete");
    assert.equal(await $("#readProgress").innerText(),"3 / 7 stories read");
    await $("#cityButton").click();
    await $("#guideButton").click();
    console.log("Menu replay, save protection and city shortcut passed");
    const goals=[[10,10,12,6,10,9,3,10,10],[14,10,10,12,5,6,10,9,5,3,12,4,3,10,11,11]];
    for(const r of [1,2]){
      await $('#taskOptions[data-mode=circuit][data-round="'+r+'"]').waitFor({timeout:4800});
      const edges=goals[r-1];
      if(r===2){
        const fixed=await $("#taskOptions button:disabled").evaluateAll(els=>els.map(b=>getComputedStyle(b).backgroundColor));
        assert.deepEqual(fixed,["rgba(0, 0, 0, 0)","rgba(0, 0, 0, 0)"]);
        console.log("Trial locked tracks visible");
        await press($("#taskAction"));
      }
      for(let i=0;i<edges.length;i++){
        const tile=tiles.nth(i);
        for(let j=0;j<4 && Number(await tile.getAttribute("data-mask"))!==edges[i];j++)await press(tile);
        assert.equal(Number(await tile.getAttribute("data-mask")),edges[i]);

      }
      console.log("Trial circuit",r);
    }
    await checkLevel(3);
    await $(".projects-drawer summary").click();
    assert.ok(await $(".project-card").count()>=9);
    await next();
    for(const r of [1,2,3]){
      await $('#taskOptions[data-mode=echo][data-round="'+r+'"]').waitFor({timeout:4600});
      await page.evaluate(()=>{
        window.sequence=[];
        window.obs?.disconnect();
        window.obs=new MutationObserver(records=>{
          for(const x of records)if(x.target.dataset.state==="lit")window.sequence.push(x.target.textContent);
        });
        window.obs.observe(document.querySelector("#taskOptions"),{attributes:true,attributeFilter:["data-state"],subtree:true});
      });
      await press($("#taskAction"));

      await $("#taskOptions[data-phase=input]").waitFor({timeout:8500});
      const seq=await page.evaluate(()=>window.sequence);
      console.log("Trial echo",r,seq);
      assert.equal(seq.length,r+2);
      if(r===3)seq.reverse();
      for(const symbol of seq)await press(tiles.filter({hasText:symbol}).first());
    }
    await press(tiles.filter({hasText:"blame"}));
    assert.equal(await $("#storyPanel").isVisible(),false);
    await press(tiles.filter({hasText:"Explain"}));
    await checkLevel(4);
    await finishPages(); await $("#continueButton").click();
    assert.match(await $("#panelTitle").innerText(),/way matters/i);
    await next();
    await $("#missionHud").waitFor({timeout:6000});
    await page.waitForTimeout(1000);
    await page.mouse.move(215,292);
    await page.mouse.down({button:"right"});
    await page.mouse.move(625,292,{steps:4});
    await page.mouse.up({button:"right"});
    await $("#turnLeft").waitFor({timeout:7000});
    await $("#turnLeft").click();
    await $("#resetView").click();
    console.log("Arena edge control and reset view passed");
    await $("#pulseWarning").waitFor({timeout:15000});
    console.log("Arena warning cue appeared");
    for (let i=0;i<130 && await $("#missionHud").isVisible();i++) {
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
    await finishPages(); await $("#continueButton").click();
    await page.keyboard.press("j");
    assert.equal(await $(".journal-story").count(),7);
    console.log("Live journey completed with seven readable stories");
    await $(".replay").last().click();
    await $("#missionHud").waitFor();
    await $("#missionExitButton").click();
    await $("#guideButton").click();
    assert.equal(await $(".journal-story").count(),7);
    await $("#journalPanel .panel-close").click();
    await $("#homeButton").click();
    assert.equal(await $(".level-tile:enabled").count(),5);
    assert.equal(await $("#menuProgress").innerText(),"5 / 5 levels complete");
    assert.equal(await $("#readProgress").innerText(),"7 / 7 stories read");
    await $("#menuTrack button").first().click();
    assert.match(await $("#panelIndex").innerText(),/Level 1 .*The Beginning/i);
    await $("#storyPanel .panel-close").click();
    await page.reload();
    await page.waitForSelector("#menuTrack[data-completed='5']");
    assert.equal(await $("#readProgress").innerText(),"7 / 7 stories read");
    console.log("Tracker saved 5 wins, 7 stories and all five replays available");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
});

