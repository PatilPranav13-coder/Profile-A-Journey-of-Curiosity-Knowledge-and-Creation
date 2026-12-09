export const CHAPTER_IDS = Object.freeze([
  "beginning", "academy", "curiosity", "research", "heritage", "values", "future"
]);
export const FINAL_CHAPTER_ID = "future";
export const DISCOVERY_GOAL = 4;
export const TOTAL_CHAPTERS = CHAPTER_IDS.length;
export const MAX_PROGRESS_PAYLOAD_LENGTH = 4096;

const ALLOWED_CHAPTERS = new Set(CHAPTER_IDS);

export function normaliseProgress(saved) {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    return { discovered: new Set(), puzzleSolved: false };
  }

  const rawIds = Array.isArray(saved.discovered) ? saved.discovered.slice(0, 32) : [];
  const discovered = new Set(
    rawIds.filter((id) => typeof id === "string" && ALLOWED_CHAPTERS.has(id))
  );
  const nonFinalCount = [...discovered].filter((id) => id !== FINAL_CHAPTER_ID).length;
  const puzzleSolved = saved.puzzleSolved === true && nonFinalCount >= DISCOVERY_GOAL;

  if (!puzzleSolved) discovered.delete(FINAL_CHAPTER_ID);
  return { discovered, puzzleSolved };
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

export function getJourneyStatus(discovered, puzzleSolved) {
  const nonFinalCount = [...discovered].filter((id) => id !== FINAL_CHAPTER_ID).length;
  const futureDiscovered = discovered.has(FINAL_CHAPTER_ID);
  return {
    nonFinalCount,
    totalDiscovered: discovered.size,
    requiredDiscoveries: DISCOVERY_GOAL,
    totalChapters: TOTAL_CHAPTERS,
    canOpenArchivePuzzle: nonFinalCount >= DISCOVERY_GOAL && !puzzleSolved,
    futureUnlocked: puzzleSolved === true,
    isComplete: puzzleSolved === true && discovered.size === TOTAL_CHAPTERS
  };
}

export function canOpenChapter(chapterId, puzzleSolved) {
  return ALLOWED_CHAPTERS.has(chapterId) &&
    (chapterId !== FINAL_CHAPTER_ID || puzzleSolved === true);
}
