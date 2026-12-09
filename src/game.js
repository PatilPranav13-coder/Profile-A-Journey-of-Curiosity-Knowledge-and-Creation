import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
import { chapters, projects } from "./content.js";
import {
  DISCOVERY_GOAL,
  parseProgressPayload,
  getJourneyStatus,
  canOpenChapter
} from "./progress.js";
import { getTrustedProjectUrl } from "./security.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "pranav-experience-progress-v2";
const LEGACY_SAVE_KEY = "pranav-experience-progress-v1";
const WORLD_RADIUS = 37;
const INTERACTION_RANGE = 5.5;
const PLAYER_SPEED = 7;
const PLAYER_BODY_RADIUS = 0.34;

let scene, camera, renderer, clock, player, playerRig, leftLeg, rightLeg, leftArm, rightArm;
let markerObjects = [], interactive = [], keys = Object.create(null), discovered = new Set();
let puzzleSolved = false, activeInteractable = null, yaw = 0, pitch = 0.2;
let dragging = false, lastPointer = { x: 0, y: 0 }, rafId = 0, toastTimer = 0;
let started = false, solvingPuzzle = false;

const moveVector = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
const clockStep = new THREE.Clock();

function readSavedProgress() {
  const empty = { discovered: new Set(), puzzleSolved: false };
  try {
    const current = localStorage.getItem(SAVE_KEY);
    const usingLegacyKey = current === null;
    const raw = usingLegacyKey ? localStorage.getItem(LEGACY_SAVE_KEY) : current;
    if (raw === null) return empty;

    const progress = parseProgressPayload(raw);
    if (usingLegacyKey && progress) {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        discovered: [...progress.discovered],
        puzzleSolved: progress.puzzleSolved,
        version: 2
      }));
      localStorage.removeItem(LEGACY_SAVE_KEY);
    }
    return progress || empty;
  } catch (error) {
    console.warn("Saved progress is unavailable. Starting a session-only journey.", error);
    return empty;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      discovered: [...discovered],
      puzzleSolved,
      version: 2
    }));
  } catch (error) {
    showToast("Progress is available for this session, but browser storage is unavailable.");
    console.warn("Could not save game progress.", error);
  }
}

function clearKeys() {
  keys = Object.create(null);
  if (leftLeg) {
    leftLeg.rotation.x = 0;
    rightLeg.rotation.x = 0;
    leftArm.rotation.x = 0;
    rightArm.rotation.x = 0;
  }
}

function anyPanelOpen() {
  return !$("storyPanel").hidden || !$("puzzlePanel").hidden || !$("journalPanel").hidden;
}

function material(hex, roughness = 0.8, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness, metalness });
}

function addMesh(parent, geometry, mat, position, scale = null, rotation = null) {
  const mesh = new THREE.Mesh(geometry, mat);
  if (position) mesh.position.set(...position);
  if (scale) mesh.scale.set(...scale);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

function box(parent, x, y, z, width, height, depth, mat) {
  return addMesh(parent, new THREE.BoxGeometry(width, height, depth), mat, [x, y, z]);
}

function cylinder(parent, x, y, z, topRadius, bottomRadius, height, mat, segments = 24) {
  return addMesh(parent, new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments), mat, [x, y, z]);
}

function makeLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(22,39,51,.9)";
  context.beginPath();
  context.roundRect(8, 12, 496, 104, 13);
  context.fill();
  context.fillStyle = "#e8e6dc";
  context.font = "700 29px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text.toUpperCase(), 256, 64, 460);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false
  }));
  sprite.scale.set(7.8, 1.95, 1);
  return sprite;
}

function createEnvironment() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd9e0d7);
  scene.fog = new THREE.Fog(0xd9e0d7, 48, 112);

  camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 180);
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.35 : 1.65));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;
  $("scene").appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "Three-dimensional exploration world. Use W A S D to move and E to interact.");
  renderer.domElement.setAttribute("role", "img");

  scene.add(new THREE.HemisphereLight(0xf5f2e7, 0x7c8e7f, 1.85));
  const sun = new THREE.DirectionalLight(0xffe7c4, 2.1);
  sun.position.set(-25, 45, 18);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc2d7df, 0.72);
  fill.position.set(30, 20, -30);
  scene.add(fill);

  const ground = material(0xd4d6c9);
  addMesh(scene, new THREE.PlaneGeometry(180, 180), ground, [0, -0.18, 0], null, [-Math.PI / 2, 0, 0]);

  const floor = material(0xbfc8bc);
  addMesh(scene, new THREE.CircleGeometry(39, 96), floor, [0, -0.08, 0], null, [-Math.PI / 2, 0, 0]);
  const plaza = material(0xe2dfd1);
  addMesh(scene, new THREE.CircleGeometry(13.5, 96), plaza, [0, -0.03, 0], null, [-Math.PI / 2, 0, 0]);

  const darkStone = material(0xaab4a7);
  const paleStone = material(0xe9e4d6);
  const gold = material(0xb79b6b, 0.48, 0.25);
  const water = new THREE.MeshStandardMaterial({ color: 0x91b5b3, roughness: 0.2, metalness: 0.35 });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.13, 8, 100), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.03;
  scene.add(ring);

  for (let i = 0; i < 6; i += 1) {
    const angle = i * Math.PI / 3;
    const path = box(scene, Math.sin(angle) * 19, 0.015, Math.cos(angle) * 19, 3.2, 0.08, 21, paleStone);
    path.rotation.y = angle;
  }
  for (let radius = 8; radius <= 32; radius += 4) {
    const line = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.025, 4, 120), darkStone);
    line.rotation.x = Math.PI / 2;
    line.position.y = 0.015;
    scene.add(line);
  }

  createArchiveMonument(gold, paleStone, water);
  chapters.forEach((chapter, index) => createPavilion(chapter, index));
  createLandmarks(paleStone, darkStone, gold);
  createPlayer();

  camera.position.set(0, 5.5, 8.5);
  camera.lookAt(0, 1.2, 0);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearKeys();
  });
}

function createArchiveMonument(gold, stone, water) {
  const base = material(0x9da99e);
  cylinder(scene, 0, 0.08, 0, 3.35, 3.35, 0.22, base);
  cylinder(scene, 0, 0.22, 0, 2.9, 2.9, 0.12, water);
  cylinder(scene, 0, 0.55, 0, 0.38, 0.55, 0.68, gold);
  cylinder(scene, 0, 1.1, 0, 0.28, 0.28, 0.46, stone);
  cylinder(scene, 0, 1.38, 0, 0.43, 0.43, 0.12, gold);

  const orbMaterial = material(0xd4c49f, 0.35, 0.42);
  orbMaterial.emissive = new THREE.Color(0x6b5739);
  orbMaterial.emissiveIntensity = 0.12;
  addMesh(scene, new THREE.IcosahedronGeometry(0.68, 1), orbMaterial, [0, 2.2, 0]);

  const markerMaterial = new THREE.MeshStandardMaterial({
    color: 0xc5a675,
    emissive: 0x866b3e,
    emissiveIntensity: 0.6,
    metalness: 0.3,
    roughness: 0.35
  });
  const marker = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.075, 10, 48), markerMaterial);
  marker.rotation.x = Math.PI / 2;
  marker.position.set(0, 0.1, 4.35);
  scene.add(marker);
  const pedestal = box(scene, 0, 0.85, 4.35, 1.05, 1.7, 0.62, stone);
  pedestal.rotation.y = 0;
  // Put the bronze plaque on the side facing the approaching player.
  const plaque = box(scene, 0, 1.0, 4.70, 0.72, 0.55, 0.08, gold);
  const label = makeLabel("THE ARCHIVE");
  label.position.set(0, 2.5, 4.55);
  scene.add(label);

  interactive.push({
    type: "archive",
    id: "archive",
    position: new THREE.Vector3(0, 0, 5.35),
    object: plaque
  });
}

function createPavilion(chapter, index) {
  const [x, , z] = chapter.position;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-x, -z);
  scene.add(group);

  const stone = material(index % 2 ? 0xe7e2d5 : 0xded9cb);
  const shadow = material(0x8c9a8c);
  const accent = material(chapter.color, 0.42, 0.22);
  const dark = material(0x334a52);

  cylinder(group, 0, 0.15, 0, 4.15, 4.15, 0.3, shadow, 48);
  cylinder(group, 0, 0.34, 0, 3.65, 3.65, 0.12, stone, 48);
  // Leave a real doorway in the front wall so the pavilion can be entered.
  box(group, -2.23, 1.5, 0, 0.24, 2.25, 3.2, stone);
  box(group, 2.23, 1.5, 0, 0.24, 2.25, 3.2, stone);
  box(group, 0, 1.5, -1.48, 4.7, 2.25, 0.24, stone);
  box(group, -1.55, 1.5, 1.48, 1.6, 2.25, 0.24, stone);
  box(group, 1.55, 1.5, 1.48, 1.6, 2.25, 0.24, stone);
  box(group, 0, 2.55, 1.48, 1.5, 0.3, 0.24, accent);

  for (const xPos of [-0.82, 0.82]) {
    cylinder(group, xPos, 1.35, 1.62, 0.13, 0.13, 1.95, accent, 12);
    cylinder(group, xPos, 2.35, 1.62, 0.21, 0.21, 0.14, accent, 12);
  }

  box(group, 0, 2.67, 0, 5.05, 0.2, 3.5, accent);
  const roofGeometry = index === 2 || index === 4
    ? new THREE.ConeGeometry(3.1, 1.7, 4)
    : new THREE.ConeGeometry(3.0, 1.05, 4);
  const roof = addMesh(group, roofGeometry, shadow, [0, 3.35, 0]);
  roof.rotation.y = Math.PI / 4;

  const portalMaterial = new THREE.MeshStandardMaterial({
    color: chapter.color,
    emissive: chapter.color,
    emissiveIntensity: 0.32,
    roughness: 0.35,
    metalness: 0.2
  });
  const portal = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.075, 12, 64), portalMaterial);
  portal.position.set(0, 1.4, 1.82);
  group.add(portal);

  const beacon = addMesh(group, new THREE.OctahedronGeometry(0.35), portalMaterial, [0, 3.9, 0]);
  beacon.userData.chapterId = chapter.id;

  const label = makeLabel(chapter.name);
  label.position.set(0, 5.35, 0);
  group.add(label);

  const light = new THREE.PointLight(chapter.color, chapter.locked && !puzzleSolved ? 0.35 : 0.9, 9, 2);
  light.position.set(0, 2, 2.6);
  group.add(light);

  const interactionPosition = group.localToWorld(new THREE.Vector3(0, 0, 2.65));
  markerObjects.push({ chapter, group, beacon, portal, light });
  interactive.push({
    type: "chapter",
    id: chapter.id,
    position: new THREE.Vector3(interactionPosition.x, 0, interactionPosition.z),
    center: new THREE.Vector3(x, 0, z),
    group,
    object: beacon,
    chapter
  });
}

function createLandmarks(stone, dark, gold) {
  const buildingColors = [0xc0c8bc, 0xb8c1b8, 0xd0c6b2, 0x9eafa6, 0xc4c8bd];
  const windowMaterial = material(0x839d99, 0.4, 0.15);
  const roofMaterial = dark;

  for (let i = 0; i < 24; i += 1) {
    const angle = i / 24 * Math.PI * 2;
    const radius = 43 + (i % 3) * 3;
    const height = 5 + (i % 5) * 1.9;
    const width = 4 + (i % 3) * 0.8;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    const building = box(scene, x, height / 2 - 0.15, z, width, height, width, material(buildingColors[i % buildingColors.length]));
    building.rotation.y = angle * 0.4;
    const roof = box(scene, x, height + 0.02, z, width + 0.12, 0.15, width + 0.12, roofMaterial);
    roof.rotation.y = angle * 0.4;

    for (let y = 1.4; y < height - 1; y += 1.55) {
      for (let k = -1; k <= 1; k += 1) {
        const window = box(scene, x + k * 1.05, y, z + 0.01, 0.32, 0.46, 0.035, windowMaterial);
        window.rotation.y = angle * 0.4;
      }
    }
  }

  const trunkMaterial = material(0x8b7863);
  const foliageA = material(0x819787);
  const foliageB = material(0x9aaa91);
  for (let i = 0; i < 24; i += 1) {
    const angle = i / 24 * Math.PI * 2;
    const radius = 16 + (i % 2) * 0.8;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    cylinder(scene, x, 0.85, z, 0.16, 0.22, 1.7, trunkMaterial, 8);
    const crown = addMesh(scene, new THREE.IcosahedronGeometry(1.1, 1), i % 2 ? foliageA : foliageB, [x, 2.2, z]);
    crown.scale.set(1.05, 1.2, 1);
  }

  for (let i = 0; i < 32; i += 1) {
    const angle = i / 32 * Math.PI * 2;
    const x = Math.sin(angle) * 36;
    const z = Math.cos(angle) * 36;
    cylinder(scene, x, 1, z, 0.22, 0.22, 2, stone, 12);
    cylinder(scene, x, 2.06, z, 0.38, 0.38, 0.14, gold, 12);
  }
}

function createPlayer() {
  player = new THREE.Group();
  playerRig = new THREE.Group();
  player.add(playerRig);
  scene.add(player);

  const shirt = material(0x738c7d);
  const skin = material(0xc99f7d);
  const pants = material(0x38424b);
  const shoes = material(0x202c34);

  const torso = addMesh(playerRig, new THREE.CapsuleGeometry(0.39, 0.64, 4, 8), shirt, [0, 1.25, 0]);
  torso.scale.set(0.85, 1, 0.55);
  addMesh(playerRig, new THREE.SphereGeometry(0.28, 16, 12), skin, [0, 2.02, 0]);
  addMesh(playerRig, new THREE.CylinderGeometry(0.2, 0.22, 0.18, 12), material(0x304654), [0, 2.25, 0]);

  leftArm = new THREE.Group();
  rightArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.62, 0);
  rightArm.position.set(0.39, 1.62, 0);
  playerRig.add(leftArm, rightArm);
  for (const [arm, direction] of [[leftArm, -1], [rightArm, 1]]) {
    addMesh(arm, new THREE.CylinderGeometry(0.085, 0.11, 0.72, 10), shirt, [0, -0.34, 0], null, [0, 0, direction * -0.1]);
    addMesh(arm, new THREE.SphereGeometry(0.105, 10, 8), skin, [0, -0.72, 0]);
  }

  leftLeg = new THREE.Group();
  rightLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.78, 0);
  rightLeg.position.set(0.18, 0.78, 0);
  playerRig.add(leftLeg, rightLeg);
  for (const [leg, x] of [[leftLeg, -0.18], [rightLeg, 0.18]]) {
    addMesh(leg, new THREE.CylinderGeometry(0.12, 0.14, 0.65, 10), pants, [0, -0.32, 0]);
    addMesh(leg, new THREE.BoxGeometry(0.25, 0.12, 0.42), shoes, [0, -0.66, 0.06]);
  }

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.018, 6, 40), material(0xd6bb8b));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.03;
  player.add(halo);
}

function onResize() {
  if (!camera || !renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.35 : 1.65));
}

function showToast(message) {
  const element = $("discoveryToast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    element.hidden = true;
  }, 2800);
}

function updateProgress() {
  const status = getJourneyStatus(discovered, puzzleSolved);
  const percent = Math.round(status.totalDiscovered / status.totalChapters * 100);
  const visualPercent = Math.min(100, Math.max(0, Math.round(percent / 5) * 5));
  $("progressBar").setAttribute("data-progress", String(visualPercent));
  $("progressText").textContent = status.totalDiscovered + " / " + status.totalChapters + " CHAPTERS";
  $("progressPercent").textContent = percent + "%";

  if (status.isComplete) {
    $("questTitle").textContent = "A journey, still unfolding";
    $("questDescription").textContent = "You have explored every chapter. The next one belongs to the future.";
  } else if (status.futureUnlocked && !discovered.has("future")) {
    $("questTitle").textContent = "The final chapter is open";
    $("questDescription").textContent = "Find The Future pavilion and discover the vision ahead.";
  } else if (status.futureUnlocked && !status.isComplete) {
    const remaining = Math.max(0, status.totalChapters - status.totalDiscovered);
    $("questTitle").textContent = "Keep exploring";
    $("questDescription").textContent = "The Future is part of the journey, not its end. Discover " + remaining + " remaining chapter(s) to complete the story.";
  } else if (status.canOpenArchivePuzzle) {
    $("questTitle").textContent = "Return to the central archive";
    $("questDescription").textContent = "You have found enough chapters. Visit the monument at the centre and reflect on the principle that guides this journey.";
  } else {
    $("questTitle").textContent = "A curious beginning";
    $("questDescription").textContent = "Discover " + DISCOVERY_GOAL + " of the six open chapters to reveal the Archive challenge.";
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function createProjectCards(container) {
  const grid = document.createElement("div");
  grid.className = "project-grid";

  projects.forEach((project) => {
    const card = document.createElement("article");
    card.className = "project-card";

    const kind = document.createElement("div");
    kind.className = "project-kind";
    kind.textContent = project.kind;

    const title = document.createElement("h3");
    title.textContent = project.name;

    const status = document.createElement("div");
    status.className = "project-status";
    status.textContent = project.status;

    const description = document.createElement("p");
    description.textContent = project.description;

    const action = document.createElement(project.access === "private" ? "span" : "a");
    if (project.access === "private") {
      action.className = "project-private";
      action.textContent = "Private repository";
      action.title = "This project repository is not publicly accessible.";
    } else {
      const safeUrl = getTrustedProjectUrl(project.url);
      if (safeUrl) {
        action.href = safeUrl;
        action.target = "_blank";
        action.rel = "noopener noreferrer";
        action.referrerPolicy = "no-referrer";
        action.textContent = "Explore repository ↗";
      } else {
        action.className = "project-link-unavailable";
        action.textContent = "Repository link unavailable";
      }
    }

    card.append(kind, title, status, description, action);
    grid.appendChild(card);
  });

  container.appendChild(grid);
}

function appendList(container, headingText, items) {
  const heading = document.createElement("h3");
  heading.textContent = headingText;
  const list = document.createElement("ul");
  items.forEach((item) => {
    const entry = document.createElement("li");
    entry.textContent = item;
    list.appendChild(entry);
  });
  container.append(heading, list);
}

function openChapter(id) {
  const chapter = chapters.find((entry) => entry.id === id);
  if (!chapter || !canOpenChapter(id, puzzleSolved)) {
    showToast("This chapter is still sealed. Complete the Archive reflection first.");
    return;
  }

  const wasDiscovered = discovered.has(id);
  discovered.add(id);
  if (!wasDiscovered) {
    saveProgress();
    showToast("DISCOVERED · " + chapter.name.toUpperCase());
  }

  updateProgress();
  clearKeys();

  $("panelIndex").textContent = "CHAPTER " + chapter.number + " / " + chapters.length;
  $("panelCategory").textContent = chapter.category;
  $("panelTitle").textContent = chapter.title;
  $("panelFootnote").textContent = chapter.footnote || "A CHAPTER IN AN ONGOING JOURNEY";

  const body = $("panelBody");
  body.replaceChildren();
  chapter.paragraphs.forEach((paragraph) => {
    const element = document.createElement("p");
    element.textContent = paragraph;
    body.appendChild(element);
  });

  if (id === "research") createProjectCards(body);

  if (id === "curiosity") {
    appendList(body, "THE FIELDS I KEEP EXPLORING", [
      "Artificial Intelligence and Large Language Models",
      "Robotics and automation",
      "Space research, aviation and aerospace",
      "Semiconductors and chip technology",
      "Advanced engineering",
      "Quantum computation",
      "Startups, business and entrepreneurship",
      "Research and scientific exploration",
      "Indian history, archaeology and heritage"
    ]);
  }

  if (id === "future") {
    appendList(body, "THE IDEAS THAT GUIDE THE NEXT CHAPTER", [
      "Build technology that solves meaningful problems.",
      "Contribute to research and innovation.",
      "Help India's scientific and technological progress.",
      "Pursue ambition without compromising ethics.",
      "Keep learning, stay grounded and remain empathetic."
    ]);
  }

  $("panelLinks").replaceChildren();
  $("storyPanel").hidden = false;
  $("storyPanel").querySelector(".panel-close").focus();
}

function clearPuzzleFeedback() {
  $("puzzleFeedback").textContent = "";
  $("puzzlePanel").querySelector(".panel-close").disabled = false;
  document.querySelectorAll(".puzzle-option").forEach((button) => {
    button.disabled = false;
  });
}

function openPuzzle() {
  const status = getJourneyStatus(discovered, puzzleSolved);
  if (!status.canOpenArchivePuzzle) {
    showToast("Discover " + DISCOVERY_GOAL + " chapters, then return to the central archive.");
    return;
  }
  clearKeys();
  clearPuzzleFeedback();
  $("puzzlePanel").hidden = false;
  $("puzzlePanel").querySelector(".panel-close").focus();
}

function answerPuzzle(answer) {
  if (solvingPuzzle || puzzleSolved) return;
  const feedback = $("puzzleFeedback");

  if (answer !== "integrity") {
    feedback.textContent = "Look beyond what is gained. Consider what should remain unchanged, whatever the outcome.";
    return;
  }

  solvingPuzzle = true;
  puzzleSolved = true;
  saveProgress();
  updateProgress();
  document.querySelectorAll(".puzzle-option").forEach((button) => {
    button.disabled = true;
  });
  $("puzzlePanel").querySelector(".panel-close").disabled = true;
  feedback.textContent = "Correct. Principles give achievement its meaning. The final chapter is now open.";

  window.setTimeout(() => {
    $("puzzlePanel").hidden = true;
    solvingPuzzle = false;
    showToast("NEW CHAPTER UNLOCKED · THE FUTURE");
    openChapter("future");
  }, 950);
}

function openJournal() {
  clearKeys();
  const content = $("journalContent");
  content.replaceChildren();

  chapters.forEach((chapter) => {
    const row = document.createElement("div");
    row.className = "journal-row";
    const name = document.createElement("span");
    name.textContent = chapter.number + " · " + chapter.name;
    const state = document.createElement("strong");
    state.textContent = discovered.has(chapter.id)
      ? "DISCOVERED"
      : (chapter.locked && !puzzleSolved ? "SEALED" : "UNDISCOVERED");
    row.append(name, state);
    content.appendChild(row);
  });

  const status = getJourneyStatus(discovered, puzzleSolved);
  const archive = document.createElement("div");
  archive.className = "journal-row";
  const archiveName = document.createElement("span");
  archiveName.textContent = "✦ · The Archive reflection";
  const archiveState = document.createElement("strong");
  archiveState.textContent = puzzleSolved ? "SOLVED" : (status.canOpenArchivePuzzle ? "READY" : "LOCKED");
  archive.append(archiveName, archiveState);
  content.appendChild(archive);

  const note = document.createElement("p");
  note.className = "journal-note";
  note.textContent = "Progress is stored in this browser. Clearing site data will reset the local journey.";
  content.appendChild(note);

  $("journalPanel").hidden = false;
  $("journalPanel").querySelector(".panel-close").focus();
}

function closePanels() {
  if (solvingPuzzle) return;
  const wasOpen = anyPanelOpen();
  $("storyPanel").hidden = true;
  $("puzzlePanel").hidden = true;
  $("journalPanel").hidden = true;
  if (wasOpen) clearKeys();
  if (started) renderer.domElement.focus({ preventScroll: true });
}

function closestInteraction() {
  let best = null;
  let bestDistance = INTERACTION_RANGE;

  for (const item of interactive) {
    if (item.type === "chapter" && !canOpenChapter(item.id, puzzleSolved)) continue;
    if (item.type === "archive" && puzzleSolved) continue;

    const distance = player.position.distanceTo(item.position);
    if (distance < bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}

function interact() {
  if (!started || anyPanelOpen()) return;
  const item = activeInteractable || closestInteraction();

  if (!item) {
    showToast("Move closer to a chapter entrance or the central archive.");
    return;
  }
  if (item.type === "chapter") {
    openChapter(item.id);
    return;
  }
  if (item.type === "archive") {
    if (!getJourneyStatus(discovered, puzzleSolved).canOpenArchivePuzzle) {
      const remaining = Math.max(0, DISCOVERY_GOAL -
        getJourneyStatus(discovered, puzzleSolved).nonFinalCount);
      showToast("The archive is quiet. Discover " + remaining + " more chapter(s), then return.");
      return;
    }
    openPuzzle();
  }
}

function resolveCollisions(position) {
  // Resolve against the actual pavilion wall segments in each pavilion's local space.
  for (const item of interactive) {
    if (item.type !== "chapter" || !item.group) continue;

    const rotation = item.group.rotation.y;
    const cosine = Math.cos(rotation);
    const sine = Math.sin(rotation);
    const worldX = position.x - item.center.x;
    const worldZ = position.z - item.center.z;
    let localX = worldX * cosine - worldZ * sine;
    let localZ = worldX * sine + worldZ * cosine;

    const walls = [
      { x: -2.23, z: 0, halfWidth: 0.12, halfDepth: 1.6 },
      { x: 2.23, z: 0, halfWidth: 0.12, halfDepth: 1.6 },
      { x: 0, z: -1.48, halfWidth: 2.35, halfDepth: 0.12 },
      { x: -1.55, z: 1.48, halfWidth: 0.8, halfDepth: 0.12 },
      { x: 1.55, z: 1.48, halfWidth: 0.8, halfDepth: 0.12 }
    ];

    for (const wall of walls) {
      const dx = localX - wall.x;
      const dz = localZ - wall.z;
      const overlapX = wall.halfWidth + PLAYER_BODY_RADIUS - Math.abs(dx);
      const overlapZ = wall.halfDepth + PLAYER_BODY_RADIUS - Math.abs(dz);
      if (overlapX <= 0 || overlapZ <= 0) continue;

      if (overlapX < overlapZ) {
        localX += (dx < 0 ? -1 : 1) * overlapX;
      } else {
        localZ += (dz < 0 ? -1 : 1) * overlapZ;
      }
    }

    position.x = item.center.x + localX * cosine + localZ * sine;
    position.z = item.center.z - localX * sine + localZ * cosine;
  }

  // The archive pedestal is a solid object, with its usable interaction point in front.
  const archiveHalfWidth = 0.525 + PLAYER_BODY_RADIUS;
  const archiveHalfDepth = 0.31 + PLAYER_BODY_RADIUS;
  const archiveDx = position.x;
  const archiveDz = position.z - 4.35;
  const archiveOverlapX = archiveHalfWidth - Math.abs(archiveDx);
  const archiveOverlapZ = archiveHalfDepth - Math.abs(archiveDz);
  if (archiveOverlapX > 0 && archiveOverlapZ > 0) {
    if (archiveOverlapX < archiveOverlapZ) {
      position.x += (archiveDx < 0 ? -1 : 1) * archiveOverlapX;
    } else {
      position.z += (archiveDz < 0 ? -1 : 1) * archiveOverlapZ;
    }
  }

  // Keep the player outside the central reflecting pool, but not behind its archive plaque.
  const monumentDistance = Math.hypot(position.x, position.z);
  const minimumMonumentDistance = 3.45 + PLAYER_BODY_RADIUS;
  if (monumentDistance < minimumMonumentDistance && monumentDistance > 0.001) {
    const correction = minimumMonumentDistance / monumentDistance;
    position.x *= correction;
    position.z *= correction;
  }

  const worldDistance = Math.hypot(position.x, position.z);
  if (worldDistance > WORLD_RADIUS) {
    const correction = WORLD_RADIUS / worldDistance;
    position.x *= correction;
    position.z *= correction;
  }
  return position;
}

function updatePlayer(delta) {
  const forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) -
    (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const side = (keys.KeyD || keys.ArrowRight ? 1 : 0) -
    (keys.KeyA || keys.ArrowLeft ? 1 : 0);

  moveVector.set(side, 0, forward);
  const moving = moveVector.lengthSq() > 0;

  if (moving) {
    moveVector.normalize();
    const sine = Math.sin(yaw);
    const cosine = Math.cos(yaw);
    const dx = moveVector.x * cosine + moveVector.z * sine;
    const dz = -moveVector.x * sine + moveVector.z * cosine;

    const candidate = player.position.clone();
    candidate.x += dx * PLAYER_SPEED * delta;
    candidate.z += dz * PLAYER_SPEED * delta;
    resolveCollisions(candidate);

    const moved = candidate.distanceToSquared(player.position) > 0.000001;
    player.position.copy(candidate);
    if (moved) {
      player.rotation.y = Math.atan2(dx, dz);
      const walkPhase = performance.now() * 0.009;
      leftLeg.rotation.x = Math.sin(walkPhase) * 0.48;
      rightLeg.rotation.x = -Math.sin(walkPhase) * 0.48;
      leftArm.rotation.x = -Math.sin(walkPhase) * 0.28;
      rightArm.rotation.x = Math.sin(walkPhase) * 0.28;
      playerRig.position.y = Math.abs(Math.sin(walkPhase * 2)) * 0.045;
    }
  } else {
    leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, delta);
    rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, delta);
    leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0, 12, delta);
    rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0, 12, delta);
    playerRig.position.y = THREE.MathUtils.damp(playerRig.position.y, 0, 10, delta);
  }

  const nearest = closestInteraction();
  activeInteractable = nearest;
  const interactButton = $("interactButton");
  const puzzleButton = $("puzzleButton");
  interactButton.hidden = !nearest || nearest.type === "archive";
  puzzleButton.hidden = !nearest || nearest.type !== "archive" ||
    !getJourneyStatus(discovered, puzzleSolved).canOpenArchivePuzzle;

  if (nearest && nearest.type === "chapter") {
    $("interactLabel").textContent = discovered.has(nearest.id) ? "REVISIT CHAPTER" : "DISCOVER CHAPTER";
    $("nearbyText").textContent = nearest.chapter.name +
      (discovered.has(nearest.id) ? " · REVISIT" : " · DISCOVER");
    $("locationName").textContent = nearest.chapter.name.toUpperCase();
  } else if (nearest && nearest.type === "archive") {
    const ready = getJourneyStatus(discovered, puzzleSolved).canOpenArchivePuzzle;
    $("nearbyText").textContent = ready ? "OPEN THE ARCHIVE REFLECTION" : "THE ARCHIVE · RETURN AFTER EXPLORING";
    $("locationName").textContent = "THE CENTRAL ARCHIVE";
  } else {
    $("locationName").textContent = "THE CITY OF CURIOSITY";
  }

  $("nearbyHint").hidden = !nearest;
  markerObjects.forEach((marker) => {
    const active = nearest?.id === marker.chapter.id;
    marker.beacon.rotation.y += delta * (active ? 1.9 : 0.55);
    marker.beacon.scale.setScalar(active ? 1.22 : 1);
    marker.light.intensity = active ? 1.8 : 0.8;
  });
}

function updateCamera(delta) {
  const distance = innerWidth < 700 ? 8.2 : 9.2;
  const height = innerWidth < 700 ? 3.5 : 3.8;
  const desired = new THREE.Vector3(
    player.position.x - Math.sin(yaw) * distance,
    player.position.y + height + pitch * 3,
    player.position.z - Math.cos(yaw) * distance
  );
  camera.position.lerp(desired, 1 - Math.pow(0.001, delta));
  cameraTarget.set(player.position.x, player.position.y + 1.25, player.position.z);
  camera.lookAt(cameraTarget);
}

function animate(now = 0) {
  rafId = requestAnimationFrame(animate);
  if (!started || !renderer || anyPanelOpen()) return;

  const delta = Math.min(clockStep.getDelta(), 0.04);
  updatePlayer(delta);
  updateCamera(delta);

  const time = now * 0.001;
  markerObjects.forEach((marker, index) => {
    marker.beacon.position.y = 3.9 + Math.sin(time * 1.5 + index) * 0.12;
  });
  renderer.render(scene, camera);
}

function beginGame() {
  started = true;
  $("intro").hidden = true;
  $("game").hidden = false;
  clearKeys();
  player.position.set(0, 0, 12.5);
  player.rotation.y = 0;
  yaw = 0;
  pitch = 0.2;
  camera.position.set(0, 4, 3);
  updateProgress();
  clockStep.start();
  showToast("WELCOME TO PUNE · YOUR JOURNEY BEGINS");
  window.setTimeout(() => {
    if (started) showToast("Explore the chapter pavilions. Walk close and press E to discover.");
  }, 2500);
}

function returnHome() {
  // Do not unmount the world while the final puzzle transition is still resolving.
  if (solvingPuzzle) return;
  started = false;
  closePanels();
  clearKeys();
  $("game").hidden = true;
  $("intro").hidden = false;
  $("interactButton").hidden = true;
  $("puzzleButton").hidden = true;
}

function setMovementKey(code, down) {
  if (anyPanelOpen()) return;
  keys[code] = down;
}

function bindControls() {
  window.addEventListener("keydown", (event) => {
    const movementKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    if (movementKeys.includes(event.code)) {
      event.preventDefault();
      setMovementKey(event.code, true);
      return;
    }

    if (event.code === "KeyE" && !event.repeat) {
      event.preventDefault();
      interact();
    }
    if (event.code === "Escape") {
      event.preventDefault();
      closePanels();
    }
  });

  window.addEventListener("keyup", (event) => {
    keys[event.code] = false;
  });

  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (event) => {
    if (!started || anyPanelOpen()) return;
    dragging = true;
    lastPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging || anyPanelOpen()) return;
    const dx = event.clientX - lastPointer.x;
    const dy = event.clientY - lastPointer.y;
    lastPointer = { x: event.clientX, y: event.clientY };
    yaw -= dx * 0.0045;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0028, -0.28, 0.72);
  });
  const stopDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", stopDrag);
  canvas.addEventListener("pointercancel", stopDrag);
  canvas.addEventListener("lostpointercapture", stopDrag);

  $("startButton").addEventListener("click", beginGame);
  $("homeButton").addEventListener("click", (event) => {
    event.preventDefault();
    returnHome();
  });
  $("interactButton").addEventListener("click", interact);
  $("puzzleButton").addEventListener("click", openPuzzle);
  $("journalButton").addEventListener("click", openJournal);
  $("continueButton").addEventListener("click", closePanels);

  document.querySelectorAll("[data-close]").forEach((element) => {
    element.addEventListener("click", closePanels);
  });
  document.querySelectorAll(".puzzle-option").forEach((button) => {
    button.addEventListener("click", () => answerPuzzle(button.dataset.answer));
  });

  document.querySelectorAll("[data-move]").forEach((button) => {
    const code = {
      forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD"
    }[button.dataset.move];

    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      setMovementKey(code, true);
    });
    const release = () => setMovementKey(code, false);
    ["pointerup", "pointerleave", "pointercancel", "lostpointercapture"].forEach((type) => {
      button.addEventListener(type, release);
    });
  });
}

function showBootError(error) {
  console.error("The 3D world could not be started:", error);
  const loading = $("loading");
  if (loading) loading.hidden = true;
  const errorBox = $("errorMessage");
  errorBox.textContent = "The 3D world could not start. Check your internet connection, enable WebGL, then refresh the page. Details: " +
    (error?.message || "Unknown loading error");
  errorBox.hidden = false;
}

function boot() {
  const saved = readSavedProgress();
  discovered = saved.discovered;
  puzzleSolved = saved.puzzleSolved;

  try {
    createEnvironment();
    bindControls();
    updateProgress();
    animate();

    $("loading").classList.add("is-fading");
    window.setTimeout(() => $("loading")?.remove(), 450);
  } catch (error) {
    showBootError(error);
  }
}

boot();
