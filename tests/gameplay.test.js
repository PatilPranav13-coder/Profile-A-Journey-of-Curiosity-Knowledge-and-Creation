import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("the next puzzle cannot open while any unlocked story chapter is unread", async () => {
  const game = await read("../src/game.js");
  const task = game.slice(game.indexOf("function openTask()"), game.indexOf("\nfunction openJournal("));
  assert.match(task, /const unreadStory = pendingStory\(\);[\s\S]{0,140}openChapter\(unreadStory, true, false\)/);
});

test("the Level 05 gate also enforces the outstanding story checkpoint", async () => {
  const game = await read("../src/game.js");
  const mission = game.slice(game.indexOf("function enterTrainingGround()"), game.indexOf("\nfunction exitArena("));
  assert.match(mission, /const unreadStory = pendingStory\(\);[\s\S]{0,140}openChapter\(unreadStory, true, false\)/);
  assert.match(mission, /canEnterTrainingGround\(completed\)/);
});

test("Skyway's End practice control returns to the menu and releases its run", async () => {
  const game = await read("../src/game.js");
  const skyway = await read("../src/skyway.js");
  assert.match(game, /\$\("endRun"\)\.addEventListener\("click",returnHome\)/);
  assert.match(game, /function returnHome\(\)[\s\S]{0,140}stopRun\(\)/);
  assert.match(skyway, /start\.dataset\.run=active\?"pause":"start"/);
});

test("the changed game modules use fresh cache keys together", async () => {
  const html = await read("../index.html");
  const game = await read("../src/game.js");
  const tracker = await read("../src/tracker.js");
  const skyway = await read("../src/skyway.js");
  const challenges = await read("../src/challenges.js");
  const progress = await read("../src/progress.js");
  assert.match(html, /src\/game\.js\?v=13/);
  assert.match(game, /tracker\.js\?v=13/);
  assert.match(game, /challenges\.js\?v=10/);
  assert.match(game, /skyway\.js\?v=10/);
  assert.match(tracker, /progress\.js\?v=13/);
  assert.match(skyway, /trials\.js\?v=9/);
  assert.match(challenges, /trials\.js\?v=9/);
  assert.match(progress, /trials\.js\?v=9/);
});


test("the 3D journey enters each active pavilion before launching its challenge", async () => {
  const game = await read("../src/game.js");
  const interaction = game.slice(game.indexOf("function interact()"), game.indexOf("\nfunction resolveCollisions("));
  const play = game.slice(game.indexOf("function playCurrent()"), game.indexOf("\nfunction startPractice("));
  assert.match(game, /const PAVILION_ENTRY_RANGE = 2\.15/);
  assert.match(interaction, /if\(completed===0\) startSkywayRun\(\)/);
  assert.match(interaction, /else openTask\(\)/);
  assert.match(play, /approachLevel\(\)/);
  assert.match(play, /if \(lite\)\s*\{[\s\S]*?openTask\(\)/);
  assert.match(game, /function openChapter\(id, reward=false, justCleared=false\)[\s\S]{0,180}!canOpenChapter\(id,earned\(\)\)/);
});
