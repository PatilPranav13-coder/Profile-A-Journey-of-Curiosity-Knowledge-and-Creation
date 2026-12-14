export const MAX_PROGRESS_PAYLOAD_LENGTH = 8192;
export const LEVELS = [
  { id: "trail", name: "A curious beginning", location: "beginning", chapters: ["beginning"],
    instruction: "Walk through all three gold stars on the path to The Beginning." },
  { id: "memory", name: "The Academy", location: "academy", chapters: ["academy", "curiosity"],
    instruction: "Visit the Academy and match three pairs of study cards." },
  { id: "build", name: "Research & Innovation", location: "research", chapters: ["research"],
    instruction: "Visit Research & Innovation and put a project together in four steps." },
  { id: "reflection", name: "The Archive", location: "archive", chapters: ["heritage", "values"],
    instruction: "Visit the central pool and answer the question on its bronze plaque." },
  { id: "strength", name: "Inner Strength", location: "inner-strength", chapters: ["future"],
    instruction: "Enter the training ground and tag all twenty inner obstacles." }
];
export const BUILD_STEPS = ["Identify a problem", "Sketch a solution", "Build a prototype", "Test the prototype"];
export const STAR_COUNT = 3;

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

export function canOpenChapter(id, completed) {
  return LEVELS.slice(0, completed).some(level => level.chapters.includes(id));
}

export function canEnterTrainingGround(completed) {
  return completed === 4;
}

// Only the current challenge can award its level. Repeating a task never advances twice.
export function advance(completed, task, result) {
  if (!LEVELS[completed] || LEVELS[completed].id !== task) return completed;
  const passed = {
    trail: () => result === STAR_COUNT,
    memory: () => result === 3,
    build: () => result === BUILD_STEPS.length,
    reflection: () => result === "integrity",
    strength: () => result === INNER_OBSTACLE_IDS.length
  };
  return passed[task]() ? completed + 1 : completed;
}

export function normaliseProgress(saved) {
  const tasks = Array.isArray(saved?.tasks) ? saved.tasks : [];
  let completed = 0;
  while (completed < LEVELS.length && tasks[completed] === LEVELS[completed].id) completed++;
  const targets = completed >= 4 && Array.isArray(saved?.clearedObstacles)
    ? saved.clearedObstacles.slice(0, 64) : [];
  const clearedObstacles = new Set(targets.filter(id => INNER_OBSTACLE_IDS.includes(id)));
  if (completed >= 4) completed = clearedObstacles.size === INNER_OBSTACLE_IDS.length ? 5 : 4;
  const stars = Number.isInteger(saved?.stars) && saved.stars >= 0 && saved.stars < STAR_COUNT ? saved.stars : 0;
  return { completed, stars: completed ? STAR_COUNT : stars, clearedObstacles };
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
