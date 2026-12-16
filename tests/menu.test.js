import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LEVELS } from "../src/progress.js";

test("the opening experience starts the first available game with a persistent all-level rail", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const game = await readFile(new URL("../src/game.js", import.meta.url), "utf8");
  const tracker = await readFile(new URL("../src/tracker.js", import.meta.url), "utf8");

  assert.ok(html.indexOf('<aside id="journeyRail"') < html.indexOf('<main id="app">'));
  assert.ok(html.includes('id="menuTrack"'));
  assert.ok(html.includes('id="startButton"'));
  assert.ok(html.includes('Start Level 1'));
  assert.ok(!html.includes('id="levelMenu"'));
  assert.equal((html.match(/data-level="/g) || []).length, 0);

  assert.match(tracker, /LEVELS\.map\(\(level, index\) =>/);
  assert.deepEqual(LEVELS.map(level => level.game),
    ["Skyway", "Orbit Match", "Power Grid", "Echo Chamber", "Pulse Arena"]);

  assert.match(game, /if \(completed < LEVELS\.length \|\| pendingStory\(\)\) beginGame\(\);/);
});
