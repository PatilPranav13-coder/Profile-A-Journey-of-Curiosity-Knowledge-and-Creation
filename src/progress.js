export const CHAPTER_IDS = Object.freeze([
  "beginning", "academy", "curiosity", "research", "heritage", "values", "future"
]);
export const FINAL_CHAPTER_ID = "future";
export const DISCOVERY_GOAL = 4;
export const TOTAL_CHAPTERS = CHAPTER_IDS.length;
export const MAX_PROGRESS_PAYLOAD_LENGTH = 8192;

export const INNER_OBSTACLES = Object.freeze([
  { id: "fear", name: "Fear" },
  { id: "lack-of-confidence", name: "Lack of Confidence" },
  { id: "self-doubt", name: "Self-Doubt" },
  { id: "procrastination", name: "Procrastination" },
  { id: "distraction", name: "Distraction" },
  { id: "overthinking", name: "Overthinking" },
  { id: "comparison", name: "Comparison" },
  { id: "perfectionism", name: "Perfectionism" },
  { id: "fear-of-failure", name: "Fear of Failure" },
  { id: "fear-of-judgement", name: "Fear of Judgement" },
  { id: "indecision", name: "Indecision" },
  { id: "negative-self-talk", name: "Negative Self-Talk" },
  { id: "inconsistency", name: "Inconsistency" },
  { id: "impatience", name: "Impatience" },
  { id: "comfort-zone", name: "Comfort Zone" },
  { id: "excuses", name: "Excuses" },
  { id: "giving-up", name: "Giving Up" },
  { id: "imposter-syndrome", name: "Imposter Syndrome" },
  { id: "lack-of-discipline", name: "Lack of Discipline" },
  { id: "people-pleasing", name: "People-Pleasing" }
]);
export const INNER_OBSTACLE_IDS = Object.freeze(INNER_OBSTACLES.map((item) => item.id));
const ALLOWED_CHAPTERS = new Set(CHAPTER_IDS);
const ALLOWED_OBSTACLES = new Set(INNER_OBSTACLE_IDS);

export function normaliseProgress(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    return {
      discovered: new Set(),
      puzzleSolved: false,
      clearedObstacles: new Set(),
      missionComplete: false
    };
  }

  const rawIds = Array.isArray(saved.discovered) ? saved.discovered.slice(0, 32) : [];
  const discovered = new Set(
    rawIds.filter((id) => typeof id === "string" && ALLOWED_CHAPTERS.has(id))
  );
  const nonFinalCount = [...discovered].filter((id) => id !== FINAL_CHAPTER_ID).length;
  const puzzleSolved = saved.puzzleSolved === true && nonFinalCount >= DISCOVERY_GOAL;
  // The training record is meaningful only after the Archive reflection prerequisite.
  const rawCleared = puzzleSolved && Array.isArray(saved.clearedObstacles)
    ? saved.clearedObstacles.slice(0, 64)
    : [];
  const clearedObstacles = new Set(
    rawCleared.filter((id) => typeof id === "string" && ALLOWED_OBSTACLES.has(id))
  );
  const missionComplete = puzzleSolved === true &&
    clearedObstacles.size === INNER_OBSTACLE_IDS.length;

  if (!missionComplete) discovered.delete(FINAL_CHAPTER_ID);
  return { discovered, puzzleSolved, clearedObstacles, missionComplete };
}

export function parseProgressPayload(raw) {
  if (typeof raw !== "string" || raw.length > MAX_PROGRESS_PAYLOAD_LENGTH) return null;
  try {
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return null;
    return normaliseProgress(saved);
  } catch {
    return null;
  }
}

export function getJourneyStatus(discovered, puzzleSolved, missionComplete = false) {
  const nonFinalCount = [...discovered].filter((id) => id !== FINAL_CHAPTER_ID).length;
  const finalChapterUnlocked = puzzleSolved === true && missionComplete === true;
  return {
    nonFinalCount,
    totalDiscovered: discovered.size,
    requiredDiscoveries: DISCOVERY_GOAL,
    totalChapters: TOTAL_CHAPTERS,
    canOpenArchivePuzzle: nonFinalCount >= DISCOVERY_GOAL && puzzleSolved !== true,
    missionComplete: finalChapterUnlocked,
    futureUnlocked: finalChapterUnlocked,
    isComplete: finalChapterUnlocked && discovered.size === TOTAL_CHAPTERS
  };
}

export function canOpenChapter(chapterId, puzzleSolved, missionComplete = false) {
  return ALLOWED_CHAPTERS.has(chapterId) &&
    (chapterId !== FINAL_CHAPTER_ID ||
      (puzzleSolved === true && missionComplete === true));
}

export function canEnterTrainingGround(puzzleSolved, missionComplete = false) {
  return puzzleSolved === true && missionComplete !== true;
}
