import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAPTER_IDS,
  DISCOVERY_GOAL,
  TOTAL_CHAPTERS,
  normaliseProgress,
  getJourneyStatus,
  canOpenChapter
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

test("future stays locked until the archive puzzle is solved", () => {
  assert.equal(canOpenChapter("future", false), false);
  assert.equal(canOpenChapter("beginning", false), true);
  assert.equal(canOpenChapter("not-a-chapter", true), false);
  assert.equal(canOpenChapter("future", true), true);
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

test("completed save preserves final chapter and completion state", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research", "future"],
    puzzleSolved: true
  });
  assert.equal(progress.puzzleSolved, true);
  assert.equal(getJourneyStatus(progress.discovered, progress.puzzleSolved).isComplete, false);
  const allChapters = new Set(CHAPTER_IDS);
  assert.equal(getJourneyStatus(allChapters, true).isComplete, true);
});

test("unlocking the future is not the same as completing every chapter", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: true
  });
  const status = getJourneyStatus(progress.discovered, progress.puzzleSolved);
  assert.equal(status.futureUnlocked, true);
  assert.equal(status.isComplete, false);
});


test("legacy save key migration normalises old-version progress", () => {
  const legacySave = {
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: false
  };
  const migrated = normaliseProgress(legacySave);
  assert.deepEqual([...migrated.discovered], legacySave.discovered);
  assert.equal(migrated.puzzleSolved, false);
});
