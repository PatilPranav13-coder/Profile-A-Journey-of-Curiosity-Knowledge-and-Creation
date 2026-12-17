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
  assert.match(html, /src\/game\.js\?v=18/);
  assert.match(game, /tracker\.js\?v=13/);
  assert.match(game, /journey-session\.js\?v=1/);
  assert.match(game, /finale\.js\?v=1/);
  assert.match(game, /challenges\.js\?v=10/);
  assert.match(game, /skyway\.js\?v=11/);
  assert.match(tracker, /progress\.js\?v=14/);
  assert.match(skyway, /trials\.js\?v=10/);
  assert.match(challenges, /trials\.js\?v=9/);
  assert.match(progress, /trials\.js\?v=10/);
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




test("Start Journey replays Level 1 without resetting saved progress", async () => {
  const game = await read("../src/game.js");
  const home = game.slice(game.indexOf("function refreshMenu()"), game.indexOf("\nasync function importEngine()"));
  const start = game.slice(game.indexOf("async function beginGame(event)"), game.indexOf("\nfunction returnHome()"));
  assert.match(game, /createJourneyReplay/);
  assert.match(game, /restoreJourneyReplay/);
  assert.match(game, /if\(practice \|\| journeyReplay\)return/);
  assert.match(home, /setStartButtonLabel\(completed===0 && stars>0 \? "Resume Skyway" : "Start Journey"\)/);
  assert.match(home, /resumeButton/);
  assert.doesNotMatch(start, /window\.confirm/);
  assert.doesNotMatch(start, /viewedPages\.clear\(\)|clearedObstacles\.clear\(\)|localStorage\.removeItem/);
  assert.match(start, /isNewJourney && completed>0 && !beginReplayJourney\(\)/);
  assert.match(start, /const resumeStory = isNewJourney \? null : pendingStory\(\)/);
});

test("a saved journey has a separate Continue action, and Explore City remains available", async () => {
  const html = await read("../index.html");
  const game = await read("../src/game.js");
  assert.match(html, /id="resumeButton"/);
  assert.match(html, /id="cityButton" class="city-link" hidden>Explore city/);
  assert.match(game, /\$\("resumeButton"\)\.addEventListener\("click", beginGame\)/);
  assert.match(game, /isCity && !lite/);
  assert.match(game, /else if \(requestedLevel!==null && requestedLevel<completed\) startPractice\(requestedLevel\)/);
});


test("the final cleared story reveals the résumé finale only after every unlocked story is read", async () => {
  const game = await read("../src/game.js");
  const html = await read("../index.html");
  const continuation = game.slice(game.indexOf("function continueStory()"), game.indexOf("\nfunction createProjectCards("));
  assert.match(continuation, /rewardMode && completed === LEVELS\.length && pendingStory\(\) === null/);
  assert.match(continuation, /if \(finaleUnlocked\)\s*\{\s*showFinale\(\)/);
  assert.match(game, /"View your resume & celebrate →"/);
  assert.match(game, /\$\("finaleHomeButton"\)\.addEventListener\("click", returnHome\)/);
  assert.match(game, /function returnHome\(\)[\s\S]{0,40}hideFinale\(\)/);
  assert.match(html, /id="finalePanel"/);
  assert.match(html, /Congratulations,/);
  assert.match(html, /you have explored/);
  assert.match(html, /Pranav Patil/);
  assert.match(html, /src="\.\/pranav\.jpg"/);
  for (const section of ["PROFILE","EDUCATION","SELECTED RESEARCH","AI &amp; SOFTWARE","DATA &amp; PRODUCTIVITY","COMPETITIONS &amp; ACTIVITIES","TEACHING &amp; ENTREPRENEURIAL EXPERIENCE","TECHNICAL &amp; RESEARCH SKILLS"]) {
    assert.ok(html.includes(section), "Missing résumé section: " + section);
  }
  assert.match(html, /finaleHomeButton/);
});

test("winning a level offers a button naming the next level's game", async () => {
  const game = await read("../src/game.js");
  assert.match(game, /openChapter\(level\.chapters\[0\], !replay, !replay\)/);
  assert.match(game, /"Start Level "\+\(completed\+1\)\+": "\+gameNames\[completed\]/);
  assert.match(game, /if \(guide\) playCurrent\(\)/);
});
