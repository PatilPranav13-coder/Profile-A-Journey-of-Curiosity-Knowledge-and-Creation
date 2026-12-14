let THREE;
const THREE_MODULE_URL = "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
import { chapters, projects } from "./content.js";
import {
  LEVELS, STAR_COUNT, BUILD_STEPS, INNER_OBSTACLES, advance,
  parseProgressPayload, normaliseProgress, canOpenChapter, canEnterTrainingGround
} from "./progress.js?v=4";
import { createSky, createStars, detailPavilion, dressExplorer } from "./scenery.js";
import { shouldRunRenderLoop } from "./runtime.js";
import { getTrustedProjectUrl } from "./security.js";
import { getNearbyCells, distanceToCellBounds } from "./streaming.js";

const $ = (id) => document.getElementById(id);
// Keep the old free-exploration save intact. Visits are not task completions.
const SAVE_KEY = "pranav-experience-levels-v1";
const WORLD_RADIUS = 37;
const INTERACTION_RANGE = 5.5;
const PLAYER_SPEED = 7;
const PLAYER_BODY_RADIUS = 0.34;

let scene, camera, renderer, clock, player, playerRig, leftLeg, rightLeg, leftArm, rightArm;
let shotRaycaster, moveVector, cameraTarget, clockStep;
let sharedBoxGeometry;
let cylinderGeometryCache = new Map();
let instanceDummy;
let environmentReady = false;
let trainingArenaCreated = false;
let trainingArenaRoot = null;
const worldChunks = new Map();
const LANDMARK_CHUNK_SIZE = 24;
const LANDMARK_LOAD_RADIUS = 30;
const LANDMARK_UNLOAD_RADIUS = 42;
const PAVILION_LOAD_RADIUS = 32;
const PAVILION_UNLOAD_RADIUS = 44;
const STREAM_UPDATE_DISTANCE = 4;
let lastStreamPosition = null;
let startupPromise = null;
let startupStartedAt = 0;
let loadingTicker = 0;
let engineLoadMs = 0;
let worldBuildMs = 0;
let markerObjects = [], interactive = [], keys = Object.create(null);
let completed = 0, stars = 0, starObjects = [], sky;
let yaw = 0, pitch = 0.2;
let currentStory = null, rewardMode = false, taskSession = 0;
let dragging = false, lastPointer = { x: 0, y: 0 }, rafId = 0, toastTimer = 0;
let started = false;
let trainingMode = false;
let clearedObstacles = new Set();
let roamingObstacles = [];
let trainingCoverMeshes = [];
let trainingCoverBounds = [];
let shotCooldown = 0;
let pointerStart = null;
let pointerDragged = false;
function initialiseThreeRuntime(module) {
  THREE = module;
  shotRaycaster = new THREE.Raycaster();
  moveVector = new THREE.Vector3();
  cameraTarget = new THREE.Vector3();
  clockStep = new THREE.Clock();
  sharedBoxGeometry = new THREE.BoxGeometry(1, 1, 1);
  cylinderGeometryCache = new Map();
  instanceDummy = new THREE.Object3D();
}

function readSavedProgress() {
  try {
    return parseProgressPayload(localStorage.getItem(SAVE_KEY)) || normaliseProgress(null);
  } catch {
    return normaliseProgress(null);
  }
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      tasks: LEVELS.slice(0, completed).map(level => level.id),
      clearedObstacles: [...clearedObstacles], stars
    }));
  } catch {
    showToast("Your progress will last for this session.");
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
  const mesh = addMesh(parent, sharedBoxGeometry, mat, [x, y, z]);
  mesh.scale.set(width, height, depth);
  return mesh;
}

function getCylinderGeometry(topRadius, bottomRadius, height, segments) {
  const key = [topRadius, bottomRadius, height, segments].join(":");
  let geometry = cylinderGeometryCache.get(key);
  if (!geometry) {
    geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments);
    cylinderGeometryCache.set(key, geometry);
  }
  return geometry;
}

function cylinder(parent, x, y, z, topRadius, bottomRadius, height, mat, segments = 24) {
  return addMesh(parent, getCylinderGeometry(topRadius, bottomRadius, height, segments), mat, [x, y, z]);
}

function setInstanceTransform(mesh, index, x, y, z, sx, sy, sz, rotationY = 0) {
  instanceDummy.position.set(x, y, z);
  instanceDummy.rotation.set(0, rotationY, 0);
  instanceDummy.scale.set(sx, sy, sz);
  instanceDummy.updateMatrix();
  mesh.setMatrixAt(index, instanceDummy.matrix);
}

function makeLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(22,39,51,.9)";
  context.beginPath();
  if (context.roundRect) context.roundRect(6, 9, 372, 78, 11);
  else context.rect(6, 9, 372, 78);
  context.fill();
  context.fillStyle = "#e8e6dc";
  context.font = "700 22px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text.toUpperCase(), 192, 48, 345);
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
  scene.fog = new THREE.Fog(0xf7e6ca, 36, 105);

  camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 180);
  const lowPowerDevice = (navigator.hardwareConcurrency || 4) <= 4 || innerWidth < 700;
  renderer = new THREE.WebGLRenderer({
    antialias: !lowPowerDevice,
    alpha: false,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: false
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPowerDevice ? 1 : 1.25));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !lowPowerDevice;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  sky = createSky(THREE, scene);
  starObjects = createStars(THREE, scene, STAR_COUNT);
  $("scene").appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "Three-dimensional exploration world. Use W A S D to move and E to interact.");
  renderer.domElement.setAttribute("role", "img");

  scene.add(new THREE.HemisphereLight(0xf5f2e7, 0x7c8e7f, 1.85));
  const sun = new THREE.DirectionalLight(0xffe7c4, 2.1);
  sun.position.set(-25, 45, 18);
  if (!lowPowerDevice) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {left:-34, right:34, top:34, bottom:-34, near:.5, far:120});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .035;
    sun.shadow.bias = -.0004;
  }
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc2d7df, 0.72);
  fill.position.set(30, 20, -30);
  scene.add(fill);

  const ground = material(0x9bb385);
  addMesh(scene, new THREE.PlaneGeometry(220, 220), ground, [0, -0.18, 0], null, [-Math.PI / 2, 0, 0]);

  const floor = material(0x8eaf83);
  addMesh(scene, new THREE.CircleGeometry(59, 96), floor, [0, -0.08, 0], null, [-Math.PI / 2, 0, 0]);
  const plaza = material(0xe2dfd1);
  addMesh(scene, new THREE.CircleGeometry(13.5, 96), plaza, [0, -0.03, 0], null, [-Math.PI / 2, 0, 0]);

  const darkStone = material(0xbab696);
  const paleStone = material(0xe9e4d6);
  const gold = material(0xb79b6b, 0.48, 0.25);
  const water = new THREE.MeshStandardMaterial({ color: 0x399ba0, roughness: 0.2, metalness: 0.35 });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.13, 8, 100), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.03;
  scene.add(ring);

  for (const {position:[x,,z]} of chapters) {
    const angle = Math.atan2(x,z);
    const path = box(scene, Math.sin(angle)*17.4, .015, Math.cos(angle)*17.4, 3.2, .08, 12, paleStone);
    path.rotation.y = angle;
    for (const offset of [-1.52,1.52]) {
      const trim = box(scene,path.position.x+offset*Math.cos(angle), .06,
        path.position.z-offset*Math.sin(angle), .065,.02,12, gold);
      trim.rotation.y = angle;
    }
  }
  for (let radius = 8; radius <= 32; radius += 4) {
    const line = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.044, 6, 120), darkStone);
    line.rotation.x = Math.PI / 2;
    line.position.y = radius < 13 ? -.035 : -.072;
    scene.add(line);
  }

  createArchiveMonument(gold, paleStone, water);
  createTrainingGate(gold, paleStone);
  createPlayer();
  scene.traverse(obj => { if (obj.isMesh && obj !== sky) obj.receiveShadow = true; });
  player.traverse(obj => { if (obj.isMesh && !obj.material.transparent) obj.castShadow = true; });

  camera.position.set(0, 5.5, 8.5);
  camera.lookAt(0, 1.2, 0);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearKeys();
      stopRenderLoop();
    } else {
      startRenderLoop();
    }
  });
}

function createTrainingGate(gold, stone) {
  const gate = new THREE.Group();
  gate.name = 'strength-gate';
  gate.position.set(3.5, 0, 7.4);
  scene.add(gate);
  box(gate, -1.15, 1.65, 0, 0.28, 3.3, 0.38, stone);
  box(gate, 1.15, 1.65, 0, 0.28, 3.3, 0.38, stone);
  box(gate, 0, 3.25, 0, 2.6, 0.28, 0.38, gold);
  const portal = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.065, 10, 48),
    new THREE.MeshStandardMaterial({
      color: 0x91a99b, emissive: 0x55796d, emissiveIntensity: 0.65,
      metalness: 0.3, roughness: 0.35
    })
  );
  portal.position.set(0, 1.55, 0.12);
  gate.add(portal);
  const label = makeLabel("LEVEL 05 · INNER STRENGTH");
  label.scale.set(5.2, 1.3, 1);
  label.position.set(0, 4.05, 0);
  gate.add(label);
  interactive.push({
    type: "mission", id: "inner-strength",
    position: new THREE.Vector3(3.5, 0, 9.3),
    object: portal, group: gate
  });
}

function createTrainingArena() {
  if (trainingArenaCreated) return;
  trainingArenaRoot = new THREE.Group();
  trainingArenaRoot.name = "Level 05 · streamed training arena";
  scene.add(trainingArenaRoot);

  const arenaFloor = material(0x53645f, 0.94);
  addMesh(trainingArenaRoot, new THREE.CircleGeometry(26, 96), arenaFloor, [70, -0.12, 0], null, [-Math.PI / 2, 0, 0]);
  addMesh(trainingArenaRoot, new THREE.CircleGeometry(21.5, 96), material(0x78877b), [70, -0.07, 0], null, [-Math.PI / 2, 0, 0]);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(25.8, 0.28, 8, 120), material(0xb9a16f, 0.52, 0.24));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(70, 0.06, 0);
  trainingArenaRoot.add(ring);

  const concrete = material(0x9aa69d);
  const darkConcrete = material(0x45565a);
  const gold = material(0xb69b6b, 0.5, 0.25);
  const cover = [
    [-9, -7, 4.8, 1.5, 1.2], [8, -9, 4.2, 1.5, 1.2],
    [-13, 4, 3.8, 1.4, 1.4], [12, 6, 4.4, 1.4, 1.4],
    [-5, 12, 5.2, 1.5, 1.2], [5, 14, 4.6, 1.5, 1.2],
    [-16, -10, 3.4, 1.7, 1.1], [16, -2, 3.4, 1.7, 1.1],
    [0, -15, 6.5, 1.5, 1.1]
  ];
  cover.forEach(([x, z, width, height, depth], index) => {
    trainingCoverMeshes.push(box(trainingArenaRoot, 70 + x, height / 2, z, width, height, depth, index % 2 ? darkConcrete : concrete));
    trainingCoverMeshes.push(box(trainingArenaRoot, 70 + x, height + 0.06, z, width + 0.12, 0.12, depth + 0.12, gold));
    trainingCoverBounds.push({ x: 70 + x, z, halfWidth: width / 2 + 0.06, halfDepth: depth / 2 + 0.06 });
  });

  const tower = material(0x35484e);
  for (const [x, z] of [[-22, -20], [22, -20], [-22, 20], [22, 20]]) {
    trainingCoverMeshes.push(box(trainingArenaRoot, 70 + x, 2.6, z, 1.6, 5.2, 1.6, tower));
    trainingCoverMeshes.push(box(trainingArenaRoot, 70 + x, 5.35, z, 2.2, 0.2, 2.2, gold));
    trainingCoverBounds.push({ x: 70 + x, z, halfWidth: 1.1, halfDepth: 1.1 });
  }

  INNER_OBSTACLES.forEach((obstacle, index) => {
    if (clearedObstacles.has(obstacle.id)) return;
    const angle = index * 2.399963229728653;
    const radius = 8 + (index % 4) * 3.25;
    const start = new THREE.Vector3(70 + Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    roamingObstacles.push(createRoamingObstacle(obstacle, index, start, trainingArenaRoot));
  });
  const sign = makeLabel("THE INNER STRENGTH TRAINING GROUND");
  sign.scale.set(12, 1.9, 1);
  sign.position.set(70, 7.6, -23);
  trainingArenaRoot.add(sign);
  trainingArenaCreated = true;
}

function createRoamingObstacle(obstacle, index, start, parent = scene) {
  const group = new THREE.Group();
  group.position.copy(start);
  parent.add(group);
  const colors = [0x444b60, 0x555064, 0x465b62, 0x5c554c, 0x4a5354];
  const bodyMaterial = material(colors[index % colors.length], 0.9, 0.02);
  const headMaterial = material(0x283940, 0.95, 0);
  const body = addMesh(group, new THREE.CapsuleGeometry(0.42, 0.62, 4, 8), bodyMaterial, [0, 1.03, 0]);
  body.scale.set(1, 1.12, 0.72);
  const head = addMesh(group, new THREE.SphereGeometry(0.28, 14, 10), headMaterial, [0, 1.93, 0]);
  const leftArmNpc = addMesh(group, new THREE.CapsuleGeometry(0.1, 0.44, 3, 6), bodyMaterial, [-0.48, 1.0, 0]);
  const rightArmNpc = addMesh(group, new THREE.CapsuleGeometry(0.1, 0.44, 3, 6), bodyMaterial, [0.48, 1.0, 0]);
  leftArmNpc.rotation.z = -0.18;
  rightArmNpc.rotation.z = 0.18;
  addMesh(group, new THREE.TorusGeometry(0.52, 0.045, 6, 24), material(0x9b8061), [0, 0.1, 0], null, [Math.PI / 2, 0, 0]);
  const label = makeLabel(obstacle.name);
  label.scale.set(4.8, 1.2, 1);
  label.position.set(0, 2.95, 0);
  group.add(label);
  return {
    id: obstacle.id, name: obstacle.name, group,
    hitMeshes: [body, head, leftArmNpc, rightArmNpc],
    baseAngle: Math.atan2(start.z, start.x - 70),
    orbitRadius: start.distanceTo(new THREE.Vector3(70, 0, 0)),
    speed: 0.18 + (index % 5) * 0.035,
    phase: index * 1.37
  };
}

function disposeObjectTree(root) {
  if (!root) return;
  const sharedGeometries = new Set([sharedBoxGeometry, ...cylinderGeometryCache.values()]);
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((object) => {
    if (object.geometry && !sharedGeometries.has(object.geometry)) geometries.add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : (object.material ? [object.material] : []);
    list.forEach((entry) => {
      materials.add(entry);
      if (entry.map) textures.add(entry.map);
    });
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((entry) => entry.dispose());
}

function disposeTrainingArena() {
  if (!trainingArenaRoot) return;
  scene.remove(trainingArenaRoot);
  disposeObjectTree(trainingArenaRoot);
  trainingArenaRoot = null;
  trainingArenaCreated = false;
  trainingCoverMeshes = [];
  trainingCoverBounds = [];
  roamingObstacles = [];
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
  const label = makeLabel("04 · THE ARCHIVE");
  label.name = "archive-label";
  label.position.set(0, 2.5, 4.55);
  scene.add(label);

  interactive.push({
    type: "archive",
    id: "archive",
    position: new THREE.Vector3(0, 0, 5.35),
    object: plaque
  });
}

function createPavilion(chapter, index, parent = scene) {
  const [x, , z] = chapter.position;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = Math.atan2(-x, -z);
  parent.add(group);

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
  detailPavilion(THREE, group, index, {box, cylinder, material, addMesh});
  group.traverse(obj => {
    if (obj.isMesh) obj.castShadow = obj.receiveShadow = true;
  });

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
  label.position.set(0, 6.35, 0);
  group.add(label);



  group.updateMatrixWorld(true);
  const interactionPosition = group.localToWorld(new THREE.Vector3(0, 0, 2.65));
  const marker = { chapter, group, beacon, portal, label };
  const interaction = {
    type: "chapter",
    id: chapter.id,
    position: new THREE.Vector3(interactionPosition.x, 0, interactionPosition.z),
    center: new THREE.Vector3(x, 0, z),
    group,
    object: beacon,
    chapter
  };
  markerObjects.push(marker);
  interactive.push(interaction);
  return { marker, interaction };
}

function createLandmarkChunk(chunkX, chunkZ, parent) {
  const inChunk = (x, z) =>
    Math.floor(x / LANDMARK_CHUNK_SIZE) === chunkX &&
    Math.floor(z / LANDMARK_CHUNK_SIZE) === chunkZ;
  let hasContent = false;

  const buildingColors = [0xd29c70, 0xcca889, 0xeab982, 0x96b3ab, 0x93abaa];
  const buildingData = [];
  for (let i = 0; i < 24; i += 1) {
    const angle = i / 24 * Math.PI * 2;
    const radius = 43 + (i % 3) * 3;
    const height = 4 + (i % 5) * 1.55;
    const width = 4 + (i % 3) * 0.8;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    if (inChunk(x, z)) {
      buildingData.push({ x, z, height, width, rotation: angle + Math.PI, palette: i % buildingColors.length });
    }
  }

  if (buildingData.length) {
    hasContent = true;
    buildingColors.forEach((hex, paletteIndex) => {
      const items = buildingData.filter(item => item.palette === paletteIndex);
      if (!items.length) return;
      const mesh = new THREE.InstancedMesh(sharedBoxGeometry, material(hex), items.length);
      items.forEach((item, index) => {
        setInstanceTransform(mesh, index, item.x, item.height / 2 - 0.15, item.z,
          item.width, item.height, item.width, item.rotation);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      parent.add(mesh);
    });

    const roofMesh = new THREE.InstancedMesh(sharedBoxGeometry, material(0x59665f), buildingData.length);
    buildingData.forEach((item, index) => {
      setInstanceTransform(roofMesh, index, item.x, item.height + 0.02, item.z,
        item.width + 0.12, 0.15, item.width + 0.12, item.rotation);
    });
    roofMesh.instanceMatrix.needsUpdate = true;
    roofMesh.computeBoundingSphere();
    parent.add(roofMesh);

    const windows = [];
    buildingData.forEach((item) => {
      for (let y = 1.4; y < item.height - 1; y += 1.55) {
        for (let k = -1; k <= 1; k += 1) {
          const a = item.rotation, depth = item.width/2 + .025;
          windows.push({ x: item.x + Math.cos(a)*k + Math.sin(a)*depth, y,
            z: item.z - Math.sin(a)*k + Math.cos(a)*depth, rotation: a });
        }
      }
    });
    if (windows.length) {
      const windowMesh = new THREE.InstancedMesh(sharedBoxGeometry, material(0x375c69, 0.4, 0.15), windows.length);
      windows.forEach((item, index) => {
        setInstanceTransform(windowMesh, index, item.x, item.y, item.z, 0.32, 0.46, 0.035, item.rotation);
      });
      windowMesh.instanceMatrix.needsUpdate = true;
      windowMesh.computeBoundingSphere();
      parent.add(windowMesh);
    }
  }

  const treePositions = [];
  for (let i = 0; i < 24; i += 1) {
    const angle = i / 24 * Math.PI * 2;
    const radius = 16 + (i % 2) * 0.8;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    if (!inChunk(x,z)) continue;
    const onPath = chapters.some(({position:[cx,,cz]}) =>
      Math.hypot(x-cx*radius/25,z-cz*radius/25) < 2.3);
    if (!onPath) treePositions.push({ x, z });
  }
  if (treePositions.length) {
    hasContent = true;
    const trunkMesh = new THREE.InstancedMesh(
      getCylinderGeometry(0.16, 0.22, 1.7, 8), material(0x8b7863), treePositions.length
    );
    const foliageMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.1, 1), material(0xffffff), treePositions.length*3
    );
    treePositions.forEach((item, index) => {
      setInstanceTransform(trunkMesh, index, item.x, 0.85, item.z, 1, 1, 1);
      for (let j=0;j<3;j++) {
        const k = index*3+j;
        setInstanceTransform(foliageMesh, k, item.x+(j-1)*.6, j===1 ? 3 : 2,
          item.z+Math.sin(j*4)*.35, .86, j===1 ? 1.35 : .92, .86, item.x);
        foliageMesh.setColorAt(k,new THREE.Color([0x347764,0x7aa94e,0x53946a][j]));
      }
      foliageMesh.castShadow = true;
      trunkMesh.castShadow = true;
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    foliageMesh.instanceMatrix.needsUpdate = true;
    trunkMesh.computeBoundingSphere();
    foliageMesh.computeBoundingSphere();
    parent.add(trunkMesh, foliageMesh);
  }

  const columnPositions = [];
  for (let i = 0; i < 32; i += 1) {
    const angle = i / 32 * Math.PI * 2;
    const x = Math.sin(angle) * 36;
    const z = Math.cos(angle) * 36;
    if (inChunk(x, z)) columnPositions.push({ x, z });
  }
  if (columnPositions.length) {
    hasContent = true;
    const columnMesh = new THREE.InstancedMesh(
      getCylinderGeometry(0.22, 0.22, 2, 12), material(0xaab4a7), columnPositions.length
    );
    const capMesh = new THREE.InstancedMesh(
      getCylinderGeometry(0.38, 0.38, 0.14, 12), material(0xb79b6b, 0.48, 0.25), columnPositions.length
    );
    columnPositions.forEach((item, index) => {
      setInstanceTransform(columnMesh, index, item.x, 1, item.z, 1, 1, 1);
      setInstanceTransform(capMesh, index, item.x, 2.06, item.z, 1, 1, 1);
    });
    columnMesh.instanceMatrix.needsUpdate = true;
    capMesh.instanceMatrix.needsUpdate = true;
    columnMesh.computeBoundingSphere();
    capMesh.computeBoundingSphere();
    parent.add(columnMesh, capMesh);
  }

  return hasContent;
}

function unloadWorldChunk(id) {
  const chunk = worldChunks.get(id);
  if (!chunk) return;
  scene.remove(chunk.root);
  if (chunk.marker) {
    const markerIndex = markerObjects.indexOf(chunk.marker);
    if (markerIndex >= 0) markerObjects.splice(markerIndex, 1);
  }
  if (chunk.interaction) {
    const interactionIndex = interactive.indexOf(chunk.interaction);
    if (interactionIndex >= 0) interactive.splice(interactionIndex, 1);
  }
  disposeObjectTree(chunk.root);
  worldChunks.delete(id);
}

function loadPavilionChunk(chapter, index) {
  const id = "chapter:" + chapter.id;
  if (worldChunks.has(id)) return;
  const root = new THREE.Group();
  root.name = "Streamed chapter: " + chapter.name;
  scene.add(root);
  try {
    const refs = createPavilion(chapter, index, root);
    worldChunks.set(id, { root, ...refs });
  } catch (error) {
    scene.remove(root);
    disposeObjectTree(root);
    throw error;
  }
}

function loadLandmarkChunk(chunkX, chunkZ) {
  const id = "landmark:" + chunkX + ":" + chunkZ;
  if (worldChunks.has(id)) return;
  const root = new THREE.Group();
  root.name = "Streamed environment cell " + chunkX + "," + chunkZ;
  try {
    if (!createLandmarkChunk(chunkX, chunkZ, root)) return;
    scene.add(root);
    worldChunks.set(id, { root, chunkX, chunkZ });
  } catch (error) {
    disposeObjectTree(root);
    throw error;
  }
}

function syncWorldChunks(force = false) {
  if (!environmentReady || !player) return;
  if (!force && lastStreamPosition &&
      player.position.distanceToSquared(lastStreamPosition) < STREAM_UPDATE_DISTANCE * STREAM_UPDATE_DISTANCE) return;
  if (!lastStreamPosition) lastStreamPosition = new THREE.Vector3();
  lastStreamPosition.copy(player.position);

  // The Level 05 arena is a separate streamed region; clear city-only chunks when entering it.
  if (trainingMode) {
    for (const id of worldChunks.keys()) unloadWorldChunk(id);
    window.__PRANAV_STREAMING__ = { activeChunks: 0, loadedPavilions: 0, loadedLandmarkCells: 0, region: "level-05" };
    return;
  }

  for (const [id, chunk] of [...worldChunks.entries()]) {
    if (id.startsWith("chapter:")) {
      const chapterId = id.slice("chapter:".length);
      const chapter = chapters.find(item => item.id === chapterId);
      if (!chapter) {
        unloadWorldChunk(id);
        continue;
      }
      const distance = Math.hypot(chapter.position[0] - player.position.x, chapter.position[2] - player.position.z);
      if (distance > PAVILION_UNLOAD_RADIUS) unloadWorldChunk(id);
    } else if (id.startsWith("landmark:")) {
      if (distanceToCellBounds(player.position, chunk.chunkX, chunk.chunkZ, LANDMARK_CHUNK_SIZE) > LANDMARK_UNLOAD_RADIUS) {
        unloadWorldChunk(id);
      }
    }
  }

  chapters.forEach((chapter, index) => {
    const distance = Math.hypot(chapter.position[0] - player.position.x, chapter.position[2] - player.position.z);
    if (distance <= PAVILION_LOAD_RADIUS) loadPavilionChunk(chapter, index);
  });

  getNearbyCells(player.position, LANDMARK_LOAD_RADIUS, LANDMARK_CHUNK_SIZE)
    .forEach(({ x, z }) => loadLandmarkChunk(x, z));

  let loadedPavilions = 0;
  let loadedLandmarkCells = 0;
  for (const id of worldChunks.keys()) {
    if (id.startsWith("chapter:")) loadedPavilions += 1;
    else if (id.startsWith("landmark:")) loadedLandmarkCells += 1;
  }
  window.__PRANAV_STREAMING__ = {
    activeChunks: worldChunks.size,
    loadedPavilions,
    loadedLandmarkCells,
    loadRadius: PAVILION_LOAD_RADIUS,
    unloadRadius: PAVILION_UNLOAD_RADIUS,
    region: "city"
  };
}
function createPlayer() {
  player = new THREE.Group();
  playerRig = new THREE.Group();
  player.add(playerRig);
  scene.add(player);

  const shirt = material(0xb32d3a);
  const skin = material(0xb97d59);
  const pants = material(0x38424b);
  const shoes = material(0x202c34);

  const torso = addMesh(playerRig, new THREE.CapsuleGeometry(0.39, 0.64, 4, 8), shirt, [0, 1.25, 0]);
  torso.scale.set(0.85, 1, 0.55);
  addMesh(playerRig, new THREE.SphereGeometry(0.28, 16, 12), skin, [0, 2.02, 0]);
  dressExplorer(THREE, playerRig, {box, material, addMesh});

  leftArm = new THREE.Group();
  rightArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.62, 0);
  rightArm.position.set(0.39, 1.62, 0);
  playerRig.add(leftArm, rightArm);
  for (const [arm, direction] of [[leftArm, -1], [rightArm, 1]]) {
    addMesh(arm, new THREE.CapsuleGeometry(.106,.18,4,10), shirt, [0,-.13,0]);
    addMesh(arm, new THREE.CapsuleGeometry(.078,.32,4,10), skin, [direction*.015,-.49,.02]);
    addMesh(arm, new THREE.SphereGeometry(0.105, 10, 8), skin, [0, -0.72, 0]);
  }

  leftLeg = new THREE.Group();
  rightLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.78, 0);
  rightLeg.position.set(0.18, 0.78, 0);
  playerRig.add(leftLeg, rightLeg);
  for (const [leg, x] of [[leftLeg, -0.18], [rightLeg, 0.18]]) {
    addMesh(leg, new THREE.CylinderGeometry(0.12, 0.14, 0.65, 10), pants, [0, -0.32, 0]);
    addMesh(leg, new THREE.BoxGeometry(.25,.14,.42), shoes, [0,-.64,.06]);
    box(leg,0,-.704,.067,.262,.052,.432, material(0xf7e8cd));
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
  const lowPowerDevice = (navigator.hardwareConcurrency || 4) <= 4 || innerWidth < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPowerDevice ? 1 : 1.25));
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

let lastMissionHudState = null;
function updateMissionHud() {
  if (!$("missionHud")) return;
  const stateKey = (trainingMode ? "active:" : "inactive:") + clearedObstacles.size;
  if (stateKey === lastMissionHudState) return;
  lastMissionHudState = stateKey;
  const count = clearedObstacles.size;
  $("missionCount").textContent = count + " / " + INNER_OBSTACLES.length + " OBSTACLES CLEARED";
  const percent = Math.round(count / INNER_OBSTACLES.length * 100);
  $("missionProgressBar").setAttribute("data-progress", String(Math.round(percent / 5) * 5));
  $("missionRemaining").textContent = count === INNER_OBSTACLES.length
    ? "ALL OBSTACLES CLEARED · LEVEL 05 UNLOCKED"
    : (INNER_OBSTACLES.length - count) + " INNER OBSTACLES REMAIN";
  $("missionHud").hidden = !trainingMode;
  $("shootButton").hidden = !trainingMode;
  $("missionExitButton").hidden = !trainingMode;
  const questCard = document.querySelector(".quest-card");
  const controlsNote = document.querySelector(".controls-note");
  if (questCard) questCard.hidden = trainingMode;
  if (controlsNote) controlsNote.hidden = trainingMode;
  const crosshair = document.querySelector(".crosshair");
  if (crosshair) crosshair.classList.toggle("mission-crosshair", trainingMode);
}

function enterTrainingGround() {
  if (trainingMode || !started || anyPanelOpen()) return;
  if (!canEnterTrainingGround(completed)) {
    showToast("Complete the Archive reflection before entering Level 05.");
    return;
  }
  if (!trainingArenaCreated) {
    showToast("PREPARING LEVEL 05 · BUILDING THE TRAINING GROUND");
    createTrainingArena();
  }
  trainingMode = true;
  syncWorldChunks(true);
  shotCooldown = 0;
  pointerStart = null;
  pointerDragged = false;
  dragging = false;
  clearKeys();
  player.position.set(70, 0, 22);
  player.rotation.y = Math.PI;
  yaw = Math.PI;
  pitch = 0.12;
  camera.position.set(70, 4, 31);
  cameraTarget.set(70, 1.4, -2);
  scene.fog.near = 90;
  scene.fog.far = 180;
  $("locationName").textContent = "LEVEL 05 · INNER STRENGTH";
  updateMissionHud();
  showToast("LEVEL 05 · FIND THE TWENTY INNER OBSTACLES");
}

function leaveTrainingGround() {
  if (!trainingMode) return;
  trainingMode = false;
  disposeTrainingArena();
  shotCooldown = 0;
  pointerStart = null;
  pointerDragged = false;
  dragging = false;
  clearKeys();
  player.position.set(0, 0, 12.5);
  player.rotation.y = 0;
  yaw = 0;
  pitch = 0.2;
  syncWorldChunks(true);
  scene.fog.near = 48;
  scene.fog.far = 112;
  $("locationName").textContent = "THE CITY OF CURIOSITY";
  updateMissionHud();
  updateProgress();
  showToast("RETURNED TO THE CITY OF CURIOSITY");
}

function updateRoamingObstacles(delta, time) {
  roamingObstacles.forEach((npc) => {
    const angle = time * npc.speed + npc.baseAngle;
    const sway = Math.sin(time * 1.1 + npc.phase) * 2.15;
    const drift = Math.cos(time * 0.77 + npc.phase) * 1.5;
    const radius = Math.max(6, npc.orbitRadius + sway);
    npc.group.position.x = 70 + Math.cos(angle) * radius + drift;
    npc.group.position.z = Math.sin(angle) * (radius * 0.72) + Math.sin(time * 0.54 + npc.phase) * 1.2;
    npc.group.rotation.y = Math.atan2(70 - npc.group.position.x, -npc.group.position.z) + Math.sin(time + npc.phase) * 0.25;
    npc.group.position.y = 0.05 + Math.sin(time * 2 + npc.phase) * 0.1;
  });
}

function shootAtCrosshair(point = new THREE.Vector2(0, 0)) {
  if (!trainingMode || !started || anyPanelOpen() || shotCooldown > 0) return;
  shotCooldown = 0.22;
  shotRaycaster.near = 0.1;
  shotRaycaster.far = 40;
  shotRaycaster.setFromCamera(point, camera);
  const hitMeshes = [...trainingCoverMeshes, ...roamingObstacles.flatMap((npc) => npc.hitMeshes)];
  const hits = shotRaycaster.intersectObjects(hitMeshes, false);
  const origin = camera.position.clone();
  const destination = hits.length
    ? hits[0].point.clone()
    : origin.clone().add(shotRaycaster.ray.direction.clone().multiplyScalar(34));
  const beamGeometry = new THREE.BufferGeometry().setFromPoints([origin, destination]);
  const beam = new THREE.Line(beamGeometry, new THREE.LineBasicMaterial({ color: 0xb8e6d4, transparent: true, opacity: 0.9 }));
  scene.add(beam);
  window.setTimeout(() => {
    scene.remove(beam);
    beam.geometry.dispose();
    beam.material.dispose();
  }, 95);

  if (!hits.length) {
    showToast("MISSED · KEEP YOUR AIM STEADY");
    return;
  }
  const target = roamingObstacles.find((npc) => npc.hitMeshes.includes(hits[0].object));
  if (!target) {
    showToast("COVER BLOCKED · FIND A CLEAR LINE OF SIGHT");
    return;
  }
  clearedObstacles.add(target.id);
  target.group.removeFromParent();
  disposeObjectTree(target.group);
  roamingObstacles = roamingObstacles.filter((npc) => npc.id !== target.id);
  if (clearedObstacles.size === INNER_OBSTACLES.length) {
    completeTrainingMission();
    return;
  }
  saveProgress();
  updateMissionHud();
  showToast("OBSTACLE OVERCOME · " + target.name.toUpperCase());
}

function completeTrainingMission() {
  if (!started || !trainingMode || clearedObstacles.size !== INNER_OBSTACLES.length) return;
  trainingMode = false;
  disposeTrainingArena();
  scene.fog.near = 48;
  scene.fog.far = 112;
  player.position.set(0, 0, 12.5);
  player.rotation.y = 0;
  yaw = 0;
  pitch = 0.2;
  syncWorldChunks(true);
  updateMissionHud();
  finishLevel("strength", clearedObstacles.size);
}

function levelNumber(index) {
  return String(index + 1).padStart(2, "0");
}

function updateProgress() {
  const next = LEVELS[completed];
  if (environmentReady) {
    scene.getObjectByName("archive-label").visible = completed === 3;
    scene.getObjectByName("strength-gate").visible = completed === 4;
  }
  $("questTitle").textContent = next ? "Level " + levelNumber(completed) + " · " + next.name : "Journey complete";
  $("questDescription").textContent = next
    ? next.instruction + (completed === 0 ? "  " + stars + " / 3 collected." : "")
    : "All seven stories are yours. Revisit them in the journal.";
  $("progressBar").setAttribute("data-progress", String(completed * 20));
  $("progressText").textContent = completed + " / 5 LEVELS";
  $("progressPercent").textContent = completed * 20 + "%";
  $("guideButton").textContent = next ? "Return to level path" : "Read all stories";
  starObjects.forEach((star,i) => { star.visible = completed === 0 && i >= stars; });
}

// Put the player at the approach, facing the task. The challenge itself is never skipped.
function approachLevel() {
  if (trainingMode) return;
  clearKeys();
  $("interactButton").hidden = true;
  $("nearbyHint").hidden = true;
  const goal = LEVELS[completed]?.location;
  const chapter = chapters.find(c => c.id === goal);
  if (chapter) {
    const [x,,z] = chapter.position;
    player.position.set(x/2,0,z/2);
    yaw = Math.atan2(x,z);
  } else {
    player.position.set(goal === "inner-strength" ? 3.5 : 0,0,goal === "inner-strength" ? 18 : 12.5);
    yaw = goal ? Math.PI : 0;
  }
  player.rotation.y = yaw;
  pitch = .2;
  camera.position.set(player.position.x - Math.sin(yaw)*8,4.4,player.position.z - Math.cos(yaw)*8);
  syncWorldChunks(true);
  updateProgress();
}

function finishLevel(task, result) {
  const next = advance(completed, task, result);
  if (next === completed) return false;
  const level = LEVELS[completed];
  completed = next;
  taskSession++;
  $("puzzlePanel").hidden = true;
  saveProgress();
  updateProgress();
  openChapter(level.chapters[0], true);
  return true;
}

function collectStar() {
  const star = starObjects[stars];
  if (completed !== 0 || !star || trainingMode) return;
  if (Math.hypot(player.position.x - star.position.x, player.position.z - star.position.z) > 1.25) return;
  star.visible = false;
  stars++;
  if (finishLevel("trail", stars)) return;
  updateProgress();
  saveProgress();
  showToast(stars + " / 3 STARS · KEEP GOING");
}

function nextStory() {
  const level = LEVELS.find(l => l.chapters.includes(currentStory));
  return rewardMode && level?.chapters[level.chapters.indexOf(currentStory) + 1];
}

function continueStory() {
  const next = nextStory();
  if (next) return openChapter(next, true);
  const guide = rewardMode && completed < LEVELS.length;
  closePanels();
  if (guide) {
    approachLevel();
    showToast("LEVEL " + levelNumber(completed) + " · WALK FORWARD TO BEGIN");
  }
}

function shuffled(items) {
  const cards = [...items];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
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

function openChapter(id, reward = false) {
  const chapter = chapters.find(entry => entry.id === id);
  if (!chapter || !canOpenChapter(id, completed)) return;
  clearKeys();
  currentStory = id;
  rewardMode = reward;
  const index = LEVELS.findIndex(level => level.chapters.includes(id));
  $("panelIndex").textContent = "LEVEL " + levelNumber(index) + (reward ? " CLEARED" : " · JOURNAL");
  $("continueButton").textContent = nextStory() ? "Next story →" :
    (reward && completed < LEVELS.length ? "Start level " + levelNumber(completed) + " →" : "Continue exploring");
  $("panelCategory").textContent = chapter.category;
  $("panelTitle").textContent = chapter.title;
  $("panelFootnote").textContent = chapter.footnote || "A CHAPTER IN AN ONGOING JOURNEY";

  const body = $("panelBody");
  body.replaceChildren();
  if (id === "beginning") {
    body.appendChild(document.querySelector(".intro-nav .portrait").cloneNode(false));
  }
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
  $("storyPanel").querySelector(".panel-card").scrollTop = 0;
  stopRenderLoop();
  $("storyPanel").querySelector(".panel-close").focus();
}

function openTask() {
  if (!started || trainingMode || anyPanelOpen() || completed < 1 || completed > 3) return;
  const task = LEVELS[completed];
  if (closestInteraction()?.id !== task.location) return;
  clearKeys();
  stopRenderLoop();
  const session = ++taskSession;
  const options = $("taskOptions"), hint = $("puzzleFeedback");
  $("puzzlePanel").hidden = false;
  $("taskIndex").textContent = "LEVEL " + levelNumber(completed) + " / 05";
  $("taskName").textContent = task.name;
  options.replaceChildren();
  options.classList.toggle("memory-grid", task.id === "memory");
  hint.textContent = "";
  const option = (text, action) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "puzzle-option";
    button.textContent = text;
    button.addEventListener("click", () => {
      if (session === taskSession && !button.disabled) action(button);
    });
    options.append(button);
  };
  if (task.id === "memory") {
    $("puzzleTitle").textContent = "Find the pairs";
    $("taskIntro").textContent = "Turn over two cards at a time. Match all three pairs to unlock two stories.";
    let first = null, pairs = 0, busy = false;
    const cards = shuffled(["Orbit", "Logic", "Code", "Orbit", "Logic", "Code"]);
    cards.forEach((word, i) => {
      const back = "Card " + (i+1);
      option(back, button => {
        if (busy || first?.button === button) return;
        button.textContent = word;
        button.classList.add("flipped");
        if (!first) {
          first = {button, back, word};
          return;
        }
        const previous = first;
        first = null;
        if (previous.word === word) {
          previous.button.disabled = button.disabled = true;
          pairs++;
          hint.textContent = pairs + " of 3 pairs matched";
          finishLevel("memory", pairs);
        } else {
          busy = true;
          hint.textContent = "Try a different pair.";
          window.setTimeout(() => {
            if (session !== taskSession) return;
            previous.button.textContent = previous.back;
            button.textContent = back;
            previous.button.classList.remove("flipped");
            button.classList.remove("flipped");
            busy = false;
          }, 720);
        }
      });
    });
  } else if (task.id === "build") {
    $("puzzleTitle").textContent = "From problem to prototype";
    $("taskIntro").textContent = "Choose the four steps in order, from the initial question to the first test.";
    let step = 0;
    shuffled(BUILD_STEPS).forEach(label => option(label, button => {
      if (BUILD_STEPS[step] !== label) {
        hint.textContent = ["Start with a problem.", "Make a plan before building.", "Create something to test."][step];
        return;
      }
      button.disabled = true;
      button.textContent = (++step) + ". " + label;
      hint.textContent = step + " of 4 steps complete";
      finishLevel("build", step);
    }));
  } else {
    $("puzzleTitle").textContent = "What should never be traded for success?";
    $("taskIntro").textContent = "Look beyond what is gained. Which principle should guide every project?";
    for (const [key,label] of [["recognition","Recognition and reputation"],["speed","Speed and convenience"],["integrity","Ethics and empathy"]]) {
      option(label, () => {
        if (!finishLevel("reflection", key)) hint.textContent = "Think about the people your choices affect. Try again.";
      });
    }
  }
  options.firstElementChild.focus();
}

function openJournal() {
  if (!started || anyPanelOpen()) return;
  clearKeys();
  const content = $("journalContent");
  content.replaceChildren();
  LEVELS.forEach((level,i) => {
    const row = document.createElement("div");
    row.className = "journal-row";
    const name = document.createElement("span");
    name.textContent = levelNumber(i) + " · " + level.name;
    const state = document.createElement("strong");
    state.textContent = i < completed ? "CLEARED" : i > completed ? "LOCKED" : "CURRENT";
    row.append(name,state);
    content.append(row);
    if (i < completed && !trainingMode) {
      for (const id of level.chapters) {
        const read = document.createElement("button");
        read.className = "journal-story";
        read.textContent = chapters.find(c => c.id === id).name + " →";
        read.addEventListener("click", () => {
          $("journalPanel").hidden = true;
          openChapter(id);
        });
        content.append(read);
      }
    }
  });
  const note = document.createElement("p");
  note.className = "journal-note";
  note.textContent = trainingMode ? "Return to the plaza to read unlocked stories." : "Complete each task to read its stories and unlock the next level.";
  content.append(note);
  $("journalPanel").hidden = false;
  stopRenderLoop();
  $("journalPanel").querySelector(".panel-close").focus();
}

function closePanels() {
  const wasOpen = anyPanelOpen();
  taskSession++;
  rewardMode = false;
  for (const id of ["storyPanel","puzzlePanel","journalPanel"]) $(id).hidden = true;
  if (wasOpen) clearKeys();
  if (started) {
    renderer.domElement.focus({preventScroll:true});
    startRenderLoop();
  }
}

function closestInteraction() {
  if (trainingMode) return null;
  let best = null, nearest = INTERACTION_RANGE;
  const goal = LEVELS[completed]?.location;
  for (const item of interactive) {
    const current = item.id === goal && completed > 0;
    if (!current && !canOpenChapter(item.id, completed)) continue;
    const distance = player.position.distanceTo(item.position);
    if (distance >= INTERACTION_RANGE) continue;
    if (current) return item;
    if (distance < nearest) {
      nearest = distance;
      best = item;
    }
  }
  return best;
}

function interact() {
  if (!started || anyPanelOpen() || trainingMode) return;
  const item = closestInteraction();
  if (!item) {
    showToast(completed === 0 ? "FOLLOW THE GOLD STARS" : "USE THE LEVEL PATH BUTTON TO FIND YOUR NEXT TASK");
    return;
  }
  if (item.type === "mission") enterTrainingGround();
  else if (item.id === LEVELS[completed]?.location) openTask();
  else openChapter(item.id);
}

function resolveCollisions(position) {
  if (trainingMode) {
    for (const cover of trainingCoverBounds) {
      const dx = position.x - cover.x;
      const dz = position.z - cover.z;
      const overlapX = cover.halfWidth + PLAYER_BODY_RADIUS - Math.abs(dx);
      const overlapZ = cover.halfDepth + PLAYER_BODY_RADIUS - Math.abs(dz);
      if (overlapX > 0 && overlapZ > 0) {
        if (overlapX < overlapZ) position.x += (dx < 0 ? -1 : 1) * overlapX;
        else position.z += (dz < 0 ? -1 : 1) * overlapZ;
      }
    }
    const dx = position.x - 70;
    const dz = position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 23) {
      const scale = 23 / distance;
      position.x = 70 + dx * scale;
      position.z = dz * scale;
    }
    return position;
  }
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
  const side = (keys.KeyA || keys.ArrowLeft ? 1 : 0) -
    (keys.KeyD || keys.ArrowRight ? 1 : 0);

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
      if (!trainingMode) syncWorldChunks();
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

  collectStar();
  if (anyPanelOpen()) return;
  const nearest = closestInteraction();
  const goal = LEVELS[completed]?.location;
  const current = nearest && nearest.id === goal;
  $("interactButton").hidden = !nearest;
  $("nearbyHint").hidden = !nearest;
  if (nearest) {
    $("interactLabel").textContent = current ? (nearest.type === "mission" ? "ENTER TRAINING GROUND" : "START TASK") : "READ AGAIN";
    const hint = current ? LEVELS[completed].name : nearest.chapter.name;
    if ($("nearbyText").textContent !== hint) $("nearbyText").textContent = hint;
  }
  const location = trainingMode ? "INNER STRENGTH" :
    nearest ? $("nearbyText").textContent : "THE CITY OF CURIOSITY";
  if ($("locationName").textContent !== location) $("locationName").textContent = location;
  for (const marker of markerObjects) {
    const active = goal === marker.chapter.id;
    const unlocked = canOpenChapter(marker.chapter.id, completed);
    marker.beacon.visible = active;
    marker.beacon.rotation.y += delta * 1.9;
    marker.portal.material.emissiveIntensity = active ? 1.4 : unlocked ? .48 : .03;
    marker.label.visible = active || (unlocked && player.position.distanceTo(marker.group.position) > 7);
    marker.label.material.opacity = active ? 1 : .68;
  }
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
  if (trainingMode) {
    cameraTarget.set(
      player.position.x + Math.sin(yaw) * 24,
      player.position.y + .9 - pitch*5,
      player.position.z + Math.cos(yaw) * 24
    );
  } else {
    cameraTarget.set(player.position.x, player.position.y + 2.4, player.position.z);
  }
  camera.lookAt(cameraTarget);
  sky.position.copy(camera.position);
}

function renderLoopCanRun() {
  return shouldRunRenderLoop({
    started,
    rendererReady: Boolean(renderer),
    documentHidden: document.hidden,
    panelOpen: anyPanelOpen()
  });
}

function stopRenderLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

function startRenderLoop() {
  if (!renderLoopCanRun() || rafId) return;
  clockStep.start();
  rafId = requestAnimationFrame(animate);
}

function animate(now = 0) {
  rafId = 0;
  if (!renderLoopCanRun()) return;
  rafId = requestAnimationFrame(animate);

  const delta = Math.min(clockStep.getDelta(), 0.085);
  updatePlayer(delta);
  updateCamera(delta);
  shotCooldown = Math.max(0, shotCooldown - delta);
  if (trainingMode) {
    updateRoamingObstacles(delta, now * 0.001);
    updateMissionHud();
  }

  const time = now * 0.001;
  markerObjects.forEach((marker, index) => {
    marker.beacon.position.y = 5.25 + Math.sin(time * 1.5 + index) * 0.12;
  });
  starObjects.forEach((star,i) => {
    if (!star.visible) return;
    star.position.y = 1.15 + .13*Math.sin(time*2.6+i);
    star.rotation.y = .52*Math.sin(time*1.7+i);
    star.rotation.z = .14*Math.sin(time*1.15+i);
  });
  renderer.render(scene, camera);
}

function setStartButtonLabel(label) {
  const button = $("startButton");
  const textNode = button.firstChild;
  if (textNode && textNode.nodeType === Node.TEXT_NODE) {
    textNode.nodeValue = label + " ";
  }
}

async function beginGame() {
  if (startupPromise) return startupPromise;

  startupPromise = (async () => {
    const startupAt = performance.now();
    startupStartedAt = startupAt;
    $("startButton").disabled = true;
    setStartButtonLabel("Preparing your world…");
    $("errorMessage").hidden = true;
    setLoadingStage("Preparing your world", "Loading the 3D engine only when you enter.", 8);
    $("loading").hidden = false;

    loadingTicker = window.setInterval(() => {
      const elapsed = performance.now() - startupStartedAt;
      $("loadingElapsed").textContent = (elapsed / 1000).toFixed(1) + "s";
      if (elapsed > 10000) {
        $("loadingDetail").textContent = "Taking longer than the 10-second target on this device or connection. The world is still loading.";
      }
    }, 200);

    try {
      if (!environmentReady) {
        setLoadingStage("Loading the 3D engine", "Downloading the graphics engine from the pinned CDN.", 18);
        const engineStartedAt = performance.now();
        const threeModule = await import(THREE_MODULE_URL);
        engineLoadMs = Math.round(performance.now() - engineStartedAt);
        initialiseThreeRuntime(threeModule);
        setLoadingStage("Building the city", "Creating the plaza, chapter pavilions and character.", 54);

        // Give the browser a paint opportunity so loading feedback is visible before scene creation.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const worldBuildStartedAt = performance.now();
        createEnvironment();
        worldBuildMs = Math.round(performance.now() - worldBuildStartedAt);
        environmentReady = true;
        bindControls();
        updateProgress();
        updateMissionHud();
      }

      setLoadingStage("Almost ready", "Opening your world…", 94);
      await new Promise(resolve => requestAnimationFrame(resolve));

      approachLevel();
      started = true;
      $("intro").hidden = true;
      $("game").hidden = false;
      $("loading").hidden = true;
      clearKeys();
      updateProgress();
      updateMissionHud();
      startRenderLoop();

      const elapsed = performance.now() - startupAt;
      window.__PRANAV_STARTUP__ = {
        elapsedMs: Math.round(elapsed),
        engineLoadMs,
        worldBuildMs,
        targetMs: 10000,
        metTarget: elapsed <= 10000
      };
      console.info("[Pranav Experience] interactive startup:", window.__PRANAV_STARTUP__);

      showToast(completed < 5 ? "LEVEL " + levelNumber(completed) + " · " + LEVELS[completed].name.toUpperCase() : "ALL FIVE LEVELS COMPLETE");
    } catch (error) {
      showBootError(error);
    } finally {
      window.clearInterval(loadingTicker);
      loadingTicker = 0;
      startupPromise = null;
      $("startButton").disabled = false;
      setStartButtonLabel(started ? "Enter the experience" : "Try again");
    }
  })();

  return startupPromise;
}

function returnHome() {

  started = false;
  stopRenderLoop();
  trainingMode = false;
  disposeTrainingArena();
  for (const id of worldChunks.keys()) unloadWorldChunk(id);
  lastStreamPosition = null;
  scene.fog.near = 48;
  scene.fog.far = 112;
  shotCooldown = 0;
  pointerStart = null;
  pointerDragged = false;
  dragging = false;
  closePanels();
  updateMissionHud();
  $("missionHud").hidden = true;
  $("shootButton").hidden = true;
  $("missionExitButton").hidden = true;
  clearKeys();
  $("game").hidden = true;
  $("intro").hidden = false;
  $("interactButton").hidden = true;
  $("nearbyHint").hidden = true;
}

function setMovementKey(code, down) {
  if (!started || anyPanelOpen()) return;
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

    if (event.code === "KeyJ" && !event.repeat && started &&
        !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (!$("journalPanel").hidden) closePanels();
      else if (!anyPanelOpen()) openJournal();
      return;
    }
    if (event.code === "KeyE" && !event.repeat) {
      event.preventDefault();
      interact();
    }
    if ((event.code === "Space" || event.code === "Enter") && !event.repeat && trainingMode && !anyPanelOpen()) {
      event.preventDefault();
      shootAtCrosshair();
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
    pointerDragged = false;
    pointerStart = { x: event.clientX, y: event.clientY };
    lastPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging || anyPanelOpen()) return;
    const dx = event.clientX - lastPointer.x;
    const dy = event.clientY - lastPointer.y;
    if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) pointerDragged = true;
    lastPointer = { x: event.clientX, y: event.clientY };
    yaw -= dx * 0.0045;
    pitch = THREE.MathUtils.clamp(pitch - dy * 0.0028, -0.28, 0.72);
  });
  const stopDrag = () => { dragging = false; };
  canvas.addEventListener("pointerup", () => {
    if (trainingMode && pointerStart && !pointerDragged) {
      shootAtCrosshair(new THREE.Vector2(pointerStart.x/innerWidth*2-1, 1-pointerStart.y/innerHeight*2));
    }
    pointerStart = null;
    stopDrag();
  });
  const cancelDrag = () => {
    pointerStart = null;
    stopDrag();
  };
  canvas.addEventListener("pointercancel", cancelDrag);
  canvas.addEventListener("lostpointercapture", cancelDrag);

  $("homeButton").addEventListener("click", (event) => {
    event.preventDefault();
    returnHome();
  });
  $("interactButton").addEventListener("click", interact);
  $("guideButton").addEventListener("click", () => {
    if (anyPanelOpen() || trainingMode || !started) return;
    if (completed === LEVELS.length) openJournal();
    else approachLevel();
  });
  $("journalButton").addEventListener("click", openJournal);
  $("shootButton").addEventListener("click", () => shootAtCrosshair());
  $("missionExitButton").addEventListener("click", leaveTrainingGround);
  $("continueButton").addEventListener("click", continueStory);

  document.querySelectorAll("[data-close]").forEach((element) => {
    element.addEventListener("click", closePanels);
  });
  document.querySelectorAll("[data-move]").forEach((button) => {
    const code = {
      forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD"
    }[button.dataset.move];

    // A held move can open a story under the finger. Suppress the synthetic
    // tap on release so it can't dismiss the reward or activate its buttons.
    button.addEventListener("touchstart", event => event.preventDefault(), { passive: false });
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


function setLoadingStage(title, detail, progress) {
  $("loadingTitle").textContent = title;
  $("loadingDetail").textContent = detail;
  const safeProgress = Math.max(0, Math.min(100, Math.round(progress / 5) * 5));
  $("loadingProgress").setAttribute("data-progress", String(safeProgress));
  $("loadingMeter").setAttribute("aria-valuenow", String(safeProgress));
  $("loadingPercent").textContent = safeProgress + "%";
}

function showBootError(error) {
  stopRenderLoop();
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
  completed = saved.completed;
  stars = saved.stars;
  clearedObstacles = saved.clearedObstacles || new Set();
  trainingMode = false;

  // This click handler is the only path that downloads Three.js or creates WebGL.
  $("startButton").addEventListener("click", beginGame);
  updateProgress();
  setLoadingStage("Preparing your world", "The 3D engine will load when you enter.", 0);
}

boot();
