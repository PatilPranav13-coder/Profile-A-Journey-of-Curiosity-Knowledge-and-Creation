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
  assert.match(html, /src\/game\.js\?v=15/);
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



test("Start Journey always begins at Level 1 and saved progress has a separate resume action", async () => {
  const game = await read("../src/game.js");
  const home = game.slice(game.indexOf("function refreshMenu()"), game.indexOf("\nasync function importEngine()"));
  const start = game.slice(game.indexOf("async function beginGame(event)"), game.indexOf("\nfunction showBootError("));
  assert.match(home, /const pending = pendingStory\(\)/);
  assert.match(home, /activeJourneyLevel = 0;/);
  assert.match(home, /setStartButtonLabel\("Start Journey"\)/);
  assert.match(home, /cityButton"\)\.hidden = completed === 0/);
  assert.match(start, /source === \$\("startButton"\)/);
  assert.match(start, /window\.confirm\([\s\S]*?Start a new journey from Level 1/);
  assert.match(start, /completed = 0;[\s\S]*?stars = 0;[\s\S]*?clearedObstacles\.clear\(\);[\s\S]*?viewedPages\.clear\(\);[\s\S]*?saveProgress\(\)/);
  assert.match(start, /const resumeStory = pendingStory\(\)/);
});

test("winning a level offers a button naming the next level's game", async () => {
  const game = await read("../src/game.js");
  assert.match(game, /openChapter\(level\.chapters\[0\], !replay, !replay\)/);
  assert.match(game, /Start Level \+"\+\(completed\+1\)\+\": \+"\+gameNames\[completed\]/);
  assert.match(game, /if \(guide\) playCurrent\(\)/);
});
