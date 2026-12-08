export const CHAPTER_IDS = Object.freeze([
  "beginning", "academy", "curiosity", "research", "heritage", "values", "future"
]);
export const FINAL_CHAPTER_ID = "future";
export const DISCOVERY_GOAL = 4;
export const TOTAL_CHAPTERS = CHAPTER_IDS.length;

export function normaliseProgress(saved) {
  const allowed = new Set(CHAPTER_IDS);
  const rawIds = saved && Array.isArray(saved.discovered) ? saved.discovered : [];
  const discovered = new Set(rawIds.filter((id) => allowed.has(id)));
  const nonFinalCount = [...discovered].filter((id) => id !== FINAL_CHAPTER_ID).length;
  const puzzleSolved = Boolean(saved && saved.puzzleSolved) && nonFinalCount >= DISCOVERY_GOAL;

  if (!puzzleSolved) discovered.delete(FINAL_CHAPTER_ID);
  return { discovered, puzzleSolved };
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
    futureUnlocked: Boolean(puzzleSolved),
    isComplete: Boolean(puzzleSolved) && discovered.size === TOTAL_CHAPTERS
  };
}

export function canOpenChapter(chapterId, puzzleSolved) {
  return CHAPTER_IDS.includes(chapterId) &&
    (chapterId !== FINAL_CHAPTER_ID || Boolean(puzzleSolved));
}
