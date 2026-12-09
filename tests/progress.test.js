import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAPTER_IDS,
  DISCOVERY_GOAL,
  TOTAL_CHAPTERS,
  MAX_PROGRESS_PAYLOAD_LENGTH,
  normaliseProgress,
  parseProgressPayload,
  getJourneyStatus,
  canOpenChapter,
  canEnterTrainingGround,
  INNER_OBSTACLES,
  INNER_OBSTACLE_IDS
} from "../src/progress.js";

test("chapter catalogue has seven unique chapters", () => {
  assert.equal(TOTAL_CHAPTERS, 7);
  assert.equal(new Set(CHAPTER_IDS).size, CHAPTER_IDS.length);
});

test("saved progress ignores unknown and invalid chapter IDs", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "unknown", null, 42, "heritage"],
    puzzleSolved: false
  });
  assert.deepEqual([...progress.discovered], ["beginning", "heritage"]);
  assert.equal(progress.puzzleSolved, false);
});

test("puzzle flag must be an actual boolean", () => {
  for (const value of ["true", 1, {}, [], "yes"]) {
    const progress = normaliseProgress({
      discovered: ["beginning", "academy", "curiosity", "research", "future"],
      puzzleSolved: value
    });
    assert.equal(progress.puzzleSolved, false);
    assert.equal(progress.discovered.has("future"), false);
  }
});

test("future stays locked until all twenty mission obstacles are cleared", () => {
  assert.equal(canOpenChapter("future", false), false);
  assert.equal(canOpenChapter("beginning", false), true);
  assert.equal(canOpenChapter("not-a-chapter", true), false);
  assert.equal(canOpenChapter("future", true), false);
  assert.equal(canOpenChapter("future", false, true), false);
  assert.equal(canOpenChapter("future", true, true), true);
});

test("puzzle unlocks only after four non-final discoveries", () => {
  const early = new Set(["beginning", "academy", "curiosity"]);
  const ready = new Set(["beginning", "academy", "curiosity", "heritage"]);
  assert.equal(getJourneyStatus(early, false).canOpenArchivePuzzle, false);
  assert.equal(getJourneyStatus(ready, false).canOpenArchivePuzzle, true);
  assert.equal(DISCOVERY_GOAL, 4);
});

test("stale save data cannot unlock the future before the discovery goal", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "future"],
    puzzleSolved: true
  });
  assert.equal(progress.puzzleSolved, false);
  assert.equal(progress.discovered.has("future"), false);
});

test("unlocking Level 05 is not equivalent to full story completion", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: true,
    clearedObstacles: INNER_OBSTACLE_IDS
  });
  const status = getJourneyStatus(progress.discovered, progress.puzzleSolved, progress.missionComplete);
  assert.equal(status.futureUnlocked, true);
  assert.equal(status.isComplete, false);
});

test("all seven chapters and the mission are required for full completion", () => {
  const all = normaliseProgress({
    discovered: CHAPTER_IDS,
    puzzleSolved: true,
    clearedObstacles: INNER_OBSTACLE_IDS
  });
  assert.equal(getJourneyStatus(all.discovered, all.puzzleSolved, all.missionComplete).isComplete, true);
});

test("malformed, oversized and non-object save payloads are rejected", () => {
  assert.equal(parseProgressPayload("{broken"), null);
  assert.equal(parseProgressPayload("[]"), null);
  assert.equal(parseProgressPayload("null"), null);
  assert.equal(parseProgressPayload("x".repeat(MAX_PROGRESS_PAYLOAD_LENGTH + 1)), null);
});

test("payload parser filters unknown IDs and rejects truthy puzzle flags", () => {
  const parsed = parseProgressPayload(JSON.stringify({
    discovered: ["beginning", "future", "unknown", 42],
    puzzleSolved: "true"
  }));
  assert.deepEqual([...parsed.discovered], ["beginning"]);
  assert.equal(parsed.puzzleSolved, false);
});

test("saved discovery arrays are bounded and deduplicated", () => {
  const progress = normaliseProgress({
    discovered: [...CHAPTER_IDS, ...CHAPTER_IDS, "not-known"],
    puzzleSolved: true,
    clearedObstacles: INNER_OBSTACLE_IDS
  });
  assert.equal(progress.discovered.size, CHAPTER_IDS.length);
  assert.equal(progress.puzzleSolved, true);
  assert.equal(progress.missionComplete, true);
});


test("Level 05 mission defines twenty unique inner obstacles", () => {
  assert.equal(INNER_OBSTACLES.length, 20);
  assert.equal(new Set(INNER_OBSTACLE_IDS).size, 20);
  assert.equal(new Set(INNER_OBSTACLES.map((item) => item.name)).size, 20);
});

test("19 obstacles keep My Future Ambitions locked and 20 unlock it", () => {
  const nineteen = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: true,
    clearedObstacles: INNER_OBSTACLE_IDS.slice(0, 19)
  });
  assert.equal(nineteen.missionComplete, false);
  assert.equal(canOpenChapter("future", false, nineteen.missionComplete), false);

  const twenty = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: true,
    clearedObstacles: [...INNER_OBSTACLE_IDS, "unexpected-target"]
  });
  assert.equal(twenty.clearedObstacles.size, 20);
  assert.equal(twenty.missionComplete, true);
  assert.equal(canOpenChapter("future", true, twenty.missionComplete), true);
  assert.equal(canOpenChapter("future", true, false), false);
  assert.equal(canOpenChapter("future", false, true), false);
  assert.equal(getJourneyStatus(twenty.discovered, true, twenty.missionComplete).futureUnlocked, true);
  assert.equal(getJourneyStatus(twenty.discovered, false, true).futureUnlocked, false);
});

test("mission progress rejects unknown target IDs and malformed values", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    clearedObstacles: ["fear", "made-up-target", 4, null],
    puzzleSolved: true
  });
  assert.deepEqual([...progress.clearedObstacles], ["fear"]);
  assert.equal(progress.missionComplete, false);
});

test("archive puzzle alone cannot unlock Level 05", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research", "future"],
    puzzleSolved: true,
    clearedObstacles: INNER_OBSTACLE_IDS.slice(0, 19)
  });
  assert.equal(progress.puzzleSolved, true);
  assert.equal(progress.missionComplete, false);
  assert.equal(progress.discovered.has("future"), false);
  assert.equal(canOpenChapter("future", true, false), false);
});


test("Level 05 training ground requires the Archive reflection", () => {
  assert.equal(canEnterTrainingGround(false, false), false);
  assert.equal(canEnterTrainingGround("true", false), false);
  assert.equal(canEnterTrainingGround(true, false), true);
  assert.equal(canEnterTrainingGround(true, true), false);
});

test("Archive reflection alone cannot clear or unlock the training mission", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: true,
    clearedObstacles: INNER_OBSTACLE_IDS.slice(0, 19)
  });
  assert.equal(progress.puzzleSolved, true);
  assert.equal(progress.missionComplete, false);
  assert.equal(canEnterTrainingGround(progress.puzzleSolved, progress.missionComplete), true);
  assert.equal(canOpenChapter("future", progress.puzzleSolved, progress.missionComplete), false);
});


test("cleared obstacle records are ignored until the Archive reflection is solved", () => {
  const tampered = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: false,
    clearedObstacles: INNER_OBSTACLE_IDS
  });
  assert.equal(tampered.clearedObstacles.size, 0);
  assert.equal(tampered.missionComplete, false);
  assert.equal(canEnterTrainingGround(tampered.puzzleSolved, tampered.missionComplete), false);
  assert.equal(canOpenChapter("future", tampered.puzzleSolved, tampered.missionComplete), false);
});


test("malformed non-object progress has a complete empty state shape", () => {
  const progress = normaliseProgress(null);
  assert.deepEqual([...progress.discovered], []);
  assert.deepEqual([...progress.clearedObstacles], []);
  assert.equal(progress.puzzleSolved, false);
  assert.equal(progress.missionComplete, false);
});
