import { chapters } from "./content.js?v=13";
import { LEVELS, readingProgress } from "./progress.js?v=14";

function node(tag, className, text="") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// One persistent rail is shared by the opening screen, gameplay and story panels.
// The portrait marks the level currently being played or read, not simply the
// next unlocked level. This keeps it on Level 1 while the Level 1 story is shown.
function makeTrack(root, openLevel) {
  const path = node("div", "journey-path");
  const stops = node("div", "journey-stops");
  const steps = LEVELS.map((level, index) => {
    const step = node(openLevel ? "button" : "div", "journey-stop");
    if (openLevel) {
      step.type = "button";
      step.addEventListener("click", () => openLevel(index));
    }

    const pin = node("span", "journey-pin", String(index + 1));
    pin.setAttribute("aria-hidden", "true");

    const copy = node("span", "journey-copy");
    const state = node("span", "journey-state", "Locked");
    copy.append(
      node("span", "journey-label", "LEVEL " + (index + 1)),
      node("span", "journey-game", level.game || level.name),
      state
    );
    step.append(pin, copy);
    step.setAttribute("aria-label", "Level " + (index + 1) + ": " + level.name + ", game: " + (level.game || level.name));
    stops.append(step);
    return { step, pin, state };
  });

  const marker = node("span", "journey-marker");
  marker.setAttribute("aria-hidden", "true");

  const photo = node("img", "journey-face");
  photo.src = "./pranav.jpg";
  photo.alt = "";
  photo.width = photo.height = 40;

  const ns = "http://www.w3.org/2000/svg";
  const ring = document.createElementNS(ns, "svg");
  ring.setAttribute("viewBox", "0 0 44 44");
  const arc = document.createElementNS(ns, "circle");
  for (const [name, value] of Object.entries({
    cx: 22, cy: 22, r: 20, pathLength: 100, fill: "none",
    "stroke-width": 3, "stroke-dasharray": 100
  })) arc.setAttribute(name, String(value));
  ring.append(arc);
  marker.append(photo, ring, node("span", "journey-check", "✓"));

  path.append(stops, marker);
  root.replaceChildren(path);

  return (completed, progress, activeIndex = completed, taskProgress = null) => {
    const active = Math.max(0, Math.min(LEVELS.length - 1,
      Number.isInteger(activeIndex) ? activeIndex : Math.min(completed, LEVELS.length - 1)));

    root.style.setProperty("--active-index", String(active));
    root.dataset.completed = String(completed);
    root.dataset.active = String(active);

    steps.forEach(({ step, pin, state }, index) => {
      const won = index < completed;
      const isActive = index === active;
      const levelProgress = progress.levels[index] || {seen:0,total:0,finished:false};
      const read = levelProgress.finished === true;
      const seen = levelProgress.seen || 0;
      const total = levelProgress.total || 0;
      const sectors = Number.isInteger(taskProgress?.stars)
        ? Math.max(0,Math.min(3,taskProgress.stars)) : 0;
      const status = isActive
        ? (won ? (read ? "Story read" : seen ? "Reading " + seen + "/" + total + " pages" : "Story unlocked")
          : index === 0 && sectors ? "Skyway · " + sectors + "/3 sectors" : "Current game")
        : won ? (read ? "Complete · story read" : "Won · story unread")
          : index === completed ? "Next game" : "Locked";
      state.textContent = status;
      step.dataset.state = isActive ? (won ? "story" : "current")
        : won ? "won" : index === completed ? "next" : "locked";
      if (openLevel) step.disabled = !won;
      step.title = "Level " + (index + 1) + " · " + LEVELS[index].name + " · " + status;
      step.setAttribute("aria-label", step.title);
      if (isActive) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
      pin.textContent = won ? "✓" : String(index + 1);
    });

    const activeProgress = progress.levels[active];
    const ringProgress = active === 0 && active === completed && Number.isInteger(taskProgress?.stars)
      ? Math.max(0,Math.min(3,taskProgress.stars)) / 3
      : activeProgress && activeProgress.total ? activeProgress.seen / activeProgress.total : 0;
    arc.setAttribute("stroke-dashoffset", String(100 - 100 * ringProgress));
    root.setAttribute("aria-label",
      "Current position: Level " + (active + 1) + " of " + LEVELS.length +
      ". " + completed + " games completed. " + progress.read +
      " of " + chapters.length + " stories read. " + (steps[active]?.state.textContent || "")
    );
  };
}

export function makeTrackers(openLevel) {
  const rail = makeTrack(document.getElementById("menuTrack"), openLevel);

  return (completed, viewed, animate = false, activeIndex = completed, taskProgress = null) => {
    const progress = readingProgress(completed, viewed);
    rail(completed, progress, activeIndex, taskProgress);

    document.getElementById("menuProgress").textContent =
      completed + " / " + LEVELS.length + " levels complete";
    document.getElementById("readProgress").textContent =
      progress.read + " / " + chapters.length + " stories read";
    document.getElementById("journalProgress").textContent =
      completed + " of " + LEVELS.length + " levels complete";

    const journalButton = document.getElementById("journalButton");
    if (journalButton) {
      journalButton.title = "Journal · " + completed + " of " + LEVELS.length + " levels complete";
      journalButton.setAttribute("aria-label", "Open " + journalButton.title);
    }
    return progress;
  };
}
