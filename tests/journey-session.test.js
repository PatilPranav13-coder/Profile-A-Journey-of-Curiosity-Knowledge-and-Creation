import test from "node:test";
import assert from "node:assert/strict";
import { createJourneyReplay, restoreJourneyReplay } from "../src/journey-session.js";

test("replaying from Level 1 never mutates saved progress", () => {
  const saved = {
    completed: 3,
    stars: 3,
    clearedObstacles: new Set(["fear", "doubt"]),
    viewedPages: new Set(["beginning/0", "academy/0"])
  };
  const replay = createJourneyReplay(saved);
  assert.ok(replay);
  assert.equal(replay.active.completed, 0);
  assert.equal(replay.active.stars, 0);
  assert.equal(replay.active.clearedObstacles.size, 0);
  assert.equal(replay.active.viewedPages.size, 0);

  replay.active.completed = 2;
  replay.active.viewedPages.add("research/0");
  replay.active.clearedObstacles.add("procrastination");

  assert.equal(saved.completed, 3);
  assert.equal(saved.stars, 3);
  assert.deepEqual([...saved.clearedObstacles], ["fear", "doubt"]);
  assert.deepEqual([...saved.viewedPages], ["beginning/0", "academy/0"]);

  const restored = restoreJourneyReplay(replay);
  assert.equal(restored.completed, 3);
  assert.equal(restored.stars, 3);
  assert.deepEqual([...restored.clearedObstacles], ["fear", "doubt"]);
  assert.deepEqual([...restored.viewedPages], ["beginning/0", "academy/0"]);
});

test("a new visitor with no completed level does not need a replay snapshot", () => {
  assert.equal(createJourneyReplay({completed:0,stars:0}), null);
});

test("restoring a missing replay is safe", () => {
  assert.equal(restoreJourneyReplay(null), null);
});
