import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chapters } from "../src/content.js";
import { LEVELS, INNER_OBSTACLE_IDS, canOpenChapter, normaliseProgress,
  pageKey, parseProgressPayload, readingProgress } from "../src/progress.js";

const tasks = LEVELS.map(level => level.id);
const pages = chapters.flatMap(c => c.paragraphs.map((_, i) => pageKey(c.id, i)));

test("the global timeline lists every game level and is shared outside the game panels", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const tracker = await readFile(new URL("../src/tracker.js", import.meta.url), "utf8");
  assert.ok(html.indexOf('<aside id="journeyRail"') < html.indexOf('<main id="app">'));
  assert.ok(html.includes('id="menuTrack"'));
  assert.ok(!html.includes('id="storyTrack"'));
  assert.ok(!html.includes('id="journalTrack"'));
  assert.match(tracker, /LEVELS\.map\(\(level, index\) =>/);
  assert.match(tracker, /photo\.src = "\.\/pranav\.jpg"/);
  for (const [i, level] of LEVELS.entries()) {
    assert.ok(level.game, "Level " + (i + 1) + " must have a named game");
    assert.ok(level.chapters.length > 0, "Level " + (i + 1) + " must unlock at least one story");
  }
  assert.deepEqual(LEVELS.map(level => level.game),
    ["Skyway", "Orbit Match", "Power Grid", "Echo Chamber", "Pulse Arena"]);
});

test("invalid counts cannot open a chapter or advance reading progress", () => {
  for (const completed of [undefined, -1, 0, 1.2, "1", 6, NaN]) {
    assert.equal(canOpenChapter("beginning", completed), false);
    assert.equal(readingProgress(completed, new Set(pages)).read, 0);
  }
  assert.equal(normaliseProgress({viewedPages:pages}).completed, 0);
});

test("only pages from completed levels survive a save, including the final challenge", () => {
  for (const [i, count] of [0,1,3,4,6,7].entries()) {
    const saved = {tasks:tasks.slice(0,i), viewedPages:[...pages,"beginning/100","unknown/0",null],
      clearedObstacles:i===5 ? INNER_OBSTACLE_IDS : INNER_OBSTACLE_IDS.slice(0,19)};
    const p = parseProgressPayload(JSON.stringify(saved));
    assert.equal(p.completed,i);
    const {read, levels} = readingProgress(p.completed,p.viewedPages);
    assert.equal(read,count);
    assert.equal(p.viewedPages.size,levels.reduce((sum,l)=>sum+l.seen,0));
    assert.deepEqual(levels.map(l=>l.finished),LEVELS.map((_,j)=>j<i));
  }
});

test("previous wins stay unlocked and revisits never double-count a story", () => {
  const {completed,viewedPages} = normaliseProgress({tasks:tasks.slice(0,2)});
  assert.equal(completed,2);
  const progress = () => readingProgress(completed,viewedPages);
  assert.equal(progress().read,0);
  for (const i of [0,2,0]) viewedPages.add(pageKey("academy",i));
  assert.deepEqual(progress().levels[1],{seen:2,total:8,finished:false});
  assert.equal(progress().read,0);
  viewedPages.add(pageKey("academy",1));
  assert.equal(progress().read,1);
  for (const key of pages.filter(p=>p.startsWith("curiosity/"))) viewedPages.add(key);
  assert.equal(progress().read,2);
  assert.deepEqual(progress().levels[1],{seen:8,total:8,finished:true});
  assert.equal(canOpenChapter("research",completed),false);
});

test("the progression remains game first, then all stories assigned to that level", () => {
  assert.deepEqual(LEVELS.map(level => level.chapters), [
    ["beginning"],
    ["academy", "curiosity"],
    ["research"],
    ["heritage", "values"],
    ["future"]
  ]);
  for (const level of LEVELS) {
    for (const id of level.chapters) assert.ok(chapters.some(chapter => chapter.id === id));
  }
});

test("the game controller guards next-level launch until unlocked stories are read", async () => {
  const game = await readFile(new URL("../src/game.js", import.meta.url), "utf8");
  assert.match(game, /const unreadStory = pendingStory\(\);[\s\S]{0,160}openChapter\(unreadStory, true, false\)/);
  assert.match(game, /function readFromMenu\(index\)[\s\S]{0,260}if\(!started\)menuFocus=document\.activeElement;[\s\S]{0,120}openChapter\(level\.chapters\[0\]\)/);
});


test("the timeline updates each stop label without an undefined state reference", async () => {
  const tracker = await readFile(new URL("../src/tracker.js", import.meta.url), "utf8");
  assert.match(tracker, /steps\.forEach\(\(\{ step, pin, state \}, index\) =>/);
  assert.match(tracker, /state\.textContent = status/);
  assert.match(tracker, /Won · story unread/);
  assert.match(tracker, /Reading /);
  assert.match(tracker, /Skyway · .*\/3 sectors/);
});
