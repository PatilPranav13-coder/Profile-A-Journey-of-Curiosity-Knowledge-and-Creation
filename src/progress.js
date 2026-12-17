import {chapters} from "./content.js";
import {completedTrial, SECTIONS} from "./trials.js?v=10";
export const MAX_PROGRESS_PAYLOAD_LENGTH = 8192;
export const LEVELS = [
  { id: "trail", name: "The Beginning", game: "Skyway", location: "beginning", chapters: ["beginning"],
    instruction: "Run the extended Skyway and collect twenty stars across five sectors." },
  { id: "memory", name: "The Academy", game: "Orbit Match", location: "academy", chapters: ["academy", "curiosity"],
    instruction: "Visit the Academy and match two decks of celestial cards." },
  { id: "build", name: "Research & Innovation", game: "Power Grid", location: "research", chapters: ["research"],
    instruction: "Visit Research & Innovation and power two circuit boards." },
  { id: "reflection", name: "The Archive", game: "Echo Chamber", location: "archive", chapters: ["heritage", "values"],
    instruction: "At the pool, play three melodies and solve the inscription." },
  { id: "strength", name: "Inner Strength", game: "Pulse Arena", location: "inner-strength", chapters: ["future"],
    instruction: "Enter Pulse Arena and clear four waves of robots." }
];
export const STAR_COUNT = SECTIONS;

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
  if (!Number.isInteger(completed) || completed < 1 || completed > LEVELS.length) return false;
  return LEVELS.slice(0, completed).some(level => level.chapters.includes(id));
}

export function pageKey(id, index) {
  return id + "/" + index;
}

const storyPages = new Map(chapters.map(chapter=>[
  chapter.id, chapter.paragraphs.map((_,i)=>pageKey(chapter.id,i))
]));

// Only pages from earned chapters count. Reading cannot award a game.
export function readingProgress(completed, viewed) {
  let read=0;
  const levels=LEVELS.map(level=>{
    let seen=0, total=0;
    for (const id of level.chapters) {
      const keys=storyPages.get(id);
      total+=keys.length;
      if(!canOpenChapter(id,completed))continue;
      const count=keys.filter(key=>viewed.has(key)).length;
      seen+=count;
      if(count===keys.length)read++;
    }
    return {seen,total,finished:seen===total};
  });
  return {read,levels};
}

export function canEnterTrainingGround(completed) {
  return completed === 4;
}

// Only the current challenge can award its level. Repeating a task never advances twice.
export function advance(completed, task, result) {
  if (!LEVELS[completed] || LEVELS[completed].id !== task) return completed;
  const passed = task === "strength"
    ? result === INNER_OBSTACLE_IDS.length
    : completedTrial(task,result);
  return passed ? completed + 1 : completed;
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
  const storedPages=new Set(Array.isArray(saved?.viewedPages)?saved.viewedPages:[]);
  const viewedPages=new Set();
  for(const [id,keys] of storyPages){
    if(canOpenChapter(id,completed))for(const key of keys)if(storedPages.has(key))viewedPages.add(key);
  }
  return { completed, stars: completed ? STAR_COUNT : stars, clearedObstacles, viewedPages };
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
