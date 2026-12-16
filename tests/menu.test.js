import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LEVELS } from "../src/progress.js";

test("the experience lands on Home and waits for an explicit Start Journey click", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const game = await readFile(new URL("../src/game.js", import.meta.url), "utf8");
  const tracker = await readFile(new URL("../src/tracker.js", import.meta.url), "utf8");

  assert.ok(html.indexOf('<aside id="journeyRail"') < html.indexOf('<main id="app">'));
  assert.ok(html.indexOf('id="intro"') < html.indexOf('id="game"'));
  assert.ok(html.includes('id="menuTrack"'));
  assert.ok(html.includes('id="startButton"'));
  assert.ok(html.includes('id="resumeButton"'));
  assert.ok(html.includes('>Start Journey <span aria-hidden="true">▶</span>'));
  assert.ok(!html.includes('id="levelMenu"'));
  assert.equal((html.match(/data-level="/g) || []).length, 0);
  assert.match(tracker, /LEVELS\.map\(\(level, index\) =>/);
  assert.match(tracker, /journey-state/);
  assert.deepEqual(LEVELS.map(level => level.game),
    ["Skyway", "Orbit Match", "Power Grid", "Echo Chamber", "Pulse Arena"]);
  assert.match(game, /\$\("startButton"\)\.addEventListener\("click", beginGame\)/);
  assert.doesNotMatch(game, /if \(completed < LEVELS\.length \|\| pendingStory\(\)\) beginGame\(\);/);
  const homeMenu = game.slice(game.indexOf("function refreshMenu()"), game.indexOf("\nfunction importEngine()"));
  assert.match(homeMenu, /activeJourneyLevel = 0;/);
  assert.match(homeMenu, /updateTracks\(completed,viewedPages,false,activeJourneyLevel/);
  assert.match(homeMenu, /activeJourneyLevel = 0;/);
  assert.match(homeMenu, /resumeButton/);
  assert.match(homeMenu, /const pending = pendingStory\(\)/);

});

test("Level 1 requires entering the Beginning pavilion to start Skyway", async () => {
  const game = await readFile(new URL("../src/game.js", import.meta.url), "utf8");
  assert.match(game, /const PAVILION_ENTRY_RANGE = 2\.15/);
  assert.match(game, /group\.localToWorld\(new THREE\.Vector3\(0, 0, 0\)\)/);
  assert.match(game, /item\.type === "chapter" \? PAVILION_ENTRY_RANGE : INTERACTION_RANGE/);
  assert.match(game, /if\(completed===0\) startSkywayRun\(\)/);
  assert.match(game, /Walk forward \(W \/ ↑\) into the Beginning pavilion, then press E or use Interact to start Skyway/);
});
