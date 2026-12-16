/**
 * Keep a visitor's saved journey intact while they replay from Level 1.
 * Collections are copied so temporary replay progress cannot mutate a save.
 */
export function createJourneyReplay(saved) {
  if (!saved || !Number.isInteger(saved.completed) || saved.completed < 1) return null;
  const snapshot = {
    completed: saved.completed,
    stars: Number.isInteger(saved.stars) ? saved.stars : 0,
    clearedObstacles: [...(saved.clearedObstacles || [])],
    viewedPages: [...(saved.viewedPages || [])]
  };
  return {
    snapshot,
    active: {
      completed: 0,
      stars: 0,
      clearedObstacles: new Set(),
      viewedPages: new Set()
    }
  };
}

export function restoreJourneyReplay(session) {
  if (!session?.snapshot) return null;
  return {
    completed: session.snapshot.completed,
    stars: session.snapshot.stars,
    clearedObstacles: new Set(session.snapshot.clearedObstacles),
    viewedPages: new Set(session.snapshot.viewedPages)
  };
}
