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

test("unlocking the final chapter is not equivalent to full completion", () => {
  const progress = normaliseProgress({
    discovered: ["beginning", "academy", "curiosity", "research"],
    puzzleSolved: true
  });
  const status = getJourneyStatus(progress.discovered, progress.puzzleSolved);
  assert.equal(status.futureUnlocked, true);
  assert.equal(status.isComplete, false);
});

test("all seven chapters are required for completion", () => {
  const all = normaliseProgress({ discovered: CHAPTER_IDS, puzzleSolved: true });
  assert.equal(getJourneyStatus(all.discovered, all.puzzleSolved).isComplete, true);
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
    puzzleSolved: true
  });
  assert.equal(progress.discovered.size, CHAPTER_IDS.length);
  assert.equal(progress.puzzleSolved, true);
});
