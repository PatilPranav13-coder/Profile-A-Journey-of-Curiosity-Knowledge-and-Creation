import { makeTrackers } from "./tracker.js?v=13";
import { drawCover } from "./covers.js?v=9";
import { configureSurfaces, finish, bevel } from "./surfaces.js?v=7";
import { promenade, nightGlow, poolDetails } from "./town.js?v=7";
import { showPages, postcard } from "./album.js?v=10";
import { mountTask, chime } from "./challenges.js?v=10";
import { skyRun } from "./skyway.js?v=10";
import { createArcade } from "./arcade.js?v=8";

let THREE,animatePool;
const THREE_MODULE_URL = "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
import { chapters, projects } from "./content.js?v=13";
import {
  LEVELS, STAR_COUNT, INNER_OBSTACLES, advance,
  parseProgressPayload, normaliseProgress, canOpenChapter, canEnterTrainingGround, pageKey
} from "./progress.js?v=13";
import { createSky, detailPavilion, dressExplorer } from "./scenery.js?v=7";
import { shouldRunRenderLoop } from "./runtime.js";
import { getTrustedProjectUrl, getTrustedProjectPageUrl } from "./security.js?v=13";
import { createJourneyReplay, restoreJourneyReplay } from "./journey-session.js?v=1";
import { startFinaleCelebration } from "./finale.js?v=1";
import { getNearbyCells, distanceToCellBounds } from "./streaming.js";

const $ = (id) => document.getElementById(id);
// Keep the old free-exploration save intact. Visits are not task completions.
const SAVE_KEY = "pranav-experience-levels-v1";
const WORLD_RADIUS = 37;
const INTERACTION_RANGE = 5.5;
const PAVILION_ENTRY_RANGE = 2.15;
const PLAYER_SPEED = 7;
const PLAYER_BODY_RADIUS = 0.34;

let scene, camera, renderer, clock, player, playerRig, leftLeg, rightLeg, leftArm, rightArm;
let shotRaycaster, moveVector, cameraTarget, clockStep;
let sharedBoxGeometry;
let cylinderGeometryCache = new Map();
let instanceDummy;
let environmentReady = false;
let lite = null;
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
let completed = 0, stars = 0, sky;
let viewedPages=new Set(), updateTracks, nextPage=null, menuFocus=null;
let activeJourneyLevel = 0;
const earned=()=>practice?.completed ?? completed;
const levelLabel=index=>"Level "+(index+1)+" · "+LEVELS[index].name;
let yaw = 0, pitch = 0.2;
let currentStory = null, rewardMode = false, taskSession = 0;
let dragging = false, lastPointer = { x: 0, y: 0 }, rafId = 0, toastTimer = 0;
let started = false;
let trainingMode = false;
let clearedObstacles = new Set();
let arcade=null,practice=null,journeyReplay=null,stopFinaleConfetti=null;
let firing=false, buttonFiring=false, aimPoint=null, centre;
let run=null, releaseTask=null;
let trainingCoverMeshes = [];
let trainingCoverBounds = [];

let pointerStart = null;
let pointerDragged = false;
function initialiseThreeRuntime(module) {
  THREE = module;
  shotRaycaster = new THREE.Raycaster();
  shotRaycaster.far = 40;
  centre=new THREE.Vector2();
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
  if(practice || journeyReplay)return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      tasks: LEVELS.slice(0, completed).map(level => level.id),
      clearedObstacles: [...clearedObstacles], stars, viewedPages:[...viewedPages]
    }));
  } catch {
    showToast("Your progress will last for this session.");
  }
}

function clearKeys() {
  run?.pause();
  firing=buttonFiring=dragging=false;
  pointerStart=aimPoint=null;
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

const systemTheme=matchMedia("(prefers-color-scheme: dark)");
const root=document.documentElement;
let selectedTheme="";
try {
  selectedTheme=localStorage.getItem("pranav-theme") || "";
  root.dataset.audio=localStorage.getItem("pranav-audio")==="on"?"on":"off";
} catch {root.dataset.audio="off";}

function paintTheme(){
  const dark=selectedTheme ? selectedTheme==="dark" : systemTheme.matches;
  root.dataset.theme=dark?"dark":"light";
  document.querySelector('meta[name="theme-color"]').content=dark?"#0b1524":"#f1eee6";
  document.querySelectorAll(".theme-toggle").forEach(b=>{
    b.setAttribute("aria-pressed",String(dark));
    b.setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode");
    b.title=b.getAttribute("aria-label");
    b.textContent=dark?"☀":"☾";
  });
  if(!sky)return;
  sky.material.uniforms.night.value=dark?1:0;
  scene.fog.color.setHex(trainingMode?(dark?0x553878:0x6888b2):(dark?0x25344e:0xffebd4));
  scene.getObjectByName("daylight").intensity=dark?.6:1.85;
  const sun=scene.getObjectByName("sun");
  sun.color.setHex(dark?0x88bcff:0xffe7c4);
  sun.intensity=dark?.82:2.1;
  scene.getObjectByName("fill").intensity=dark?.45:.72;
  scene.traverse(o=>{
    if(o.material?.userData.nightLight) o.material.emissiveIntensity=dark?o.material.userData.nightLight:.045;
    if(o.name==="ridge")o.material.color.setHex(dark?0x1a304b:o.userData.day);
  });
}
function settings(){
  systemTheme.addEventListener("change",paintTheme);
  document.querySelectorAll(".theme-toggle").forEach(b=>b.addEventListener("click",()=>{
    selectedTheme=root.dataset.theme==="dark"?"light":"dark";
    try {localStorage.setItem("pranav-theme",selectedTheme);}catch{}
    paintTheme();
  }));
  const sound=$("soundButton");
  function label(){
    const on=root.dataset.audio==="on";
    sound.textContent=on?"♪ On":"♪ Off";
    sound.setAttribute("aria-pressed",String(on));
  }
  sound.addEventListener("click",()=>{
    root.dataset.audio=root.dataset.audio==="on"?"off":"on";
    try{localStorage.setItem("pranav-audio",root.dataset.audio);}catch{}
    label();
    chime(430,850);
  });
  label();
  paintTheme();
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
  configureSurfaces(renderer,lowPowerDevice);
  sky = createSky(THREE, scene);
  $("scene").appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "Three-dimensional exploration world. Use W A S D to move and E to interact.");
  renderer.domElement.setAttribute("role", "img");

  const daylight=new THREE.HemisphereLight(0xf5f2e7, 0x7c8e7f, 1.85);
  daylight.name="daylight";
  scene.add(daylight);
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
  sun.name="sun";
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc2d7df, 0.72);
  fill.position.set(30, 20, -30);
  fill.name="fill";
  scene.add(fill);
  paintTheme();

  const ground = material(0x9bb385);
  addMesh(scene, new THREE.PlaneGeometry(220, 220), ground, [0, -0.18, 0], null, [-Math.PI / 2, 0, 0]);

  const floor = finish(THREE,material(0x94c584),"meadow",26,26,.018);
  addMesh(scene, new THREE.CircleGeometry(59, 96), floor, [0, -0.08, 0], null, [-Math.PI / 2, 0, 0]);
  const plaza = finish(THREE,material(0xe5d8bd,.68),"paving",8,8,.026);
  addMesh(scene, new THREE.CircleGeometry(13.5, 96), plaza, [0, -0.03, 0], null, [-Math.PI / 2, 0, 0]);

  const darkStone = material(0xbab696);
  const footpath=finish(THREE,material(0xffefd6,.75),"paving",1,4,.032);
  const paleStone = material(0xe9e4d6);
  const gold = material(0xb79b6b, 0.48, 0.25);
  const water = new THREE.MeshStandardMaterial({ color: 0x399ba0, roughness: 0.2, metalness: 0.35 });

  finish(THREE,water,"ripple",2,2,.018);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.13, 8, 100), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.03;
  scene.add(ring);

  for (const {position:[x,,z]} of chapters) {
    const angle = Math.atan2(x,z);
    const path = box(scene, Math.sin(angle)*17.4, .015, Math.cos(angle)*17.4, 3.2, .08, 12, footpath);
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

  promenade(THREE,scene,chapters);
  createArchiveMonument(gold, paleStone, water);
  animatePool=poolDetails(THREE,scene,{material,addMesh});
  createTrainingGate(gold, paleStone);
  createPlayer();
  scene.traverse(obj => { if (obj.isMesh && obj !== sky) obj.receiveShadow = true; });
  player.traverse(obj => { if (obj.isMesh && !obj.material.transparent) obj.castShadow = true; });

  camera.position.set(0, 5.5, 8.5);
  camera.lookAt(0, 1.2, 0);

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

  const arenaFloor=finish(THREE,material(0x4a6298,.54,.31),"deck",12,12,.017);
  addMesh(trainingArenaRoot, new THREE.CircleGeometry(26, 96), arenaFloor, [70, -0.12, 0], null, [-Math.PI / 2, 0, 0]);
  addMesh(trainingArenaRoot, new THREE.CircleGeometry(21.5, 96), finish(THREE,material(0x394978,.46,.3),"deck",10,10,.022), [70, -0.07, 0], null, [-Math.PI / 2, 0, 0]);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(25.8, 0.28, 8, 120), material(0xb9a16f, 0.52, 0.24));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(70, 0.06, 0);
  trainingArenaRoot.add(ring);

  const concrete = finish(THREE,material(0x9877cb,.53,.28),"guardrail");
  const darkConcrete = finish(THREE,material(0x5269a7,.49,.35),"guardrail");
  const gold = new THREE.MeshBasicMaterial({color:0xffb964});
  const cover = [
    [-9, -7, 4.8, 1.5, 1.2], [8, -9, 4.2, 1.5, 1.2],
    [-13, 4, 3.8, 1.4, 1.4], [12, 6, 4.4, 1.4, 1.4],
    [-7, 12, 4.4, 1.02, 1.2], [7, 13, 4.4, 1.02, 1.2],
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

  arcade=createArcade({
    THREE,root:trainingArenaRoot,camera,player,box,material,addMesh,dispose:disposeObjectTree,
    cover:trainingCoverMeshes,obstacles:INNER_OBSTACLES,cleared:clearedObstacles,
    ray:shotRaycaster,remove:botCleared,report:showToast,resetPosition:faceArena
  });
  trainingArenaCreated = true;
}

function disposeObjectTree(root) {
  if (!root) return;
  const sharedGeometries = new Set([sharedBoxGeometry, ...cylinderGeometryCache.values()]);
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((object) => {
    if (object.isInstancedMesh) object.dispose();
    if (!object.isSprite && object.geometry && !sharedGeometries.has(object.geometry)) geometries.add(object.geometry);
    const list = Array.isArray(object.material) ? object.material : (object.material ? [object.material] : []);
    list.forEach((entry) => {
      materials.add(entry);
      if (entry.map && !entry.map.userData.shared) textures.add(entry.map);
    });
  });
  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((entry) => entry.dispose());
}

function disposeTrainingArena() {
  if (!trainingArenaRoot) return;
  arcade?.dispose();
  arcade=null;
  scene.remove(trainingArenaRoot);
  disposeObjectTree(trainingArenaRoot);
  trainingArenaRoot = null;
  trainingArenaCreated = false;
  trainingCoverMeshes = [];
  trainingCoverBounds = [];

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

  const stone = finish(THREE,material(index % 2 ? 0xfff4db : 0xf6ebcf),"masonry",1,1,.019);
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
  const interactionPosition = group.localToWorld(new THREE.Vector3(0, 0, 0));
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
      const mesh = new THREE.InstancedMesh(sharedBoxGeometry, finish(THREE,material(hex),"masonry",2,2), items.length);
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
      const windowMesh = new THREE.InstancedMesh(sharedBoxGeometry, nightGlow(material(0x375c69, 0.4, 0.15),1.3), windows.length);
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
      getCylinderGeometry(0.16, 0.22, 1.7, 8), finish(THREE,material(0x97785b),"bark"), treePositions.length
    );
    const foliageMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.1, 1), finish(THREE,material(0xffffff),"leaf"), treePositions.length*7
    );
    treePositions.forEach((item, index) => {
      setInstanceTransform(trunkMesh, index, item.x, 0.85, item.z, 1, 1, 1);
      for(let j=0;j<7;j++) {
        const k=index*7+j, a=j*2.399+item.x;
        const r=j===6 ? .05 : .94-j*.061;
        const size=.78+Math.sin(j*7+item.x)*.17;
        setInstanceTransform(foliageMesh,k,item.x+r*Math.sin(a),1.9+j*.28,
          item.z+r*Math.cos(a),size,.86,size,a);
        foliageMesh.setColorAt(k,new THREE.Color([0x33856b,0x46864d,0x508146,0x659c4c,0x7fa753,
          0x87bb61,0xabc650][j]));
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

  const shirt = finish(THREE,material(0xe2374a),"fabric",3,2);
  const skin = material(0xb97d59);
  const pants = finish(THREE,material(0x415370),"fabric");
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
    addMesh(leg, bevel(THREE,.259,.163,.434,.068), shoes, [0,-.64,.06]);
    addMesh(leg,bevel(THREE,.265,.054,.439,.026),material(0xf7e8cd),[0,-.704,.067]);
  }

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.018, 6, 40), material(0xd6bb8b));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.03;
  player.add(halo);
}

function onResize() {
  if (!camera || !renderer) return;
  if(trainingMode)camera.fov=innerWidth<700?76:63;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
  const lowPowerDevice = (navigator.hardwareConcurrency || 4) <= 4 || innerWidth < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPowerDevice ? 1 : 1.25));
}

function showToast(message) {
  if(run)return;
  const element = $("discoveryToast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    element.hidden = true;
  }, 2800);
}

function updateMissionHud() {
  const count = clearedObstacles.size;
  $("missionCount").textContent=count+" / 20";
  $("missionProgressBar").setAttribute("data-progress", String(count*5));
  for (const id of ["missionHud","shootButton","missionExitButton","resetView","combatBar"]) $(id).hidden=!trainingMode;
  for (const name of [".quest-card",".controls-note"]) document.querySelector(name).hidden=trainingMode;
  document.querySelector(".crosshair").classList.toggle("mission-crosshair",trainingMode);
  $("game").classList.toggle("arcade",trainingMode);
  if(trainingMode) {
    $("nearbyHint").hidden=true;
    $("interactButton").hidden=true;
  }
  if (player)player.visible=!trainingMode;
  // The mountain silhouettes cross the separate arena to the east of the city.
  scene?.children.forEach(o=>{if(o.name==="ridge"||o.name==="promenade")o.visible=!trainingMode;});
  if(sky)sky.material.uniforms.arena.value=trainingMode?1:0;
}

function faceArena(){
  player.position.set(70,0,21.5);
  yaw=Math.PI; pitch=.018;
  updateCamera(0);
}

function enterTrainingGround() {
  if (trainingMode || !started || anyPanelOpen()) return;
  const unreadStory = pendingStory();
  if (unreadStory) {
    openChapter(unreadStory, true, false);
    return;
  }
  if (!canEnterTrainingGround(completed)) {
    showToast("Complete the Archive reflection before entering Level 05.");
    return;
  }
  clearKeys();
  trainingMode=true;
  if(lite){
    arcade=lite.arena(INNER_OBSTACLES,clearedObstacles,botCleared);
    $("locationName").textContent=levelLabel(4)+" · 2D";
    updateMissionHud();
    arcade.tick(0);
    startRenderLoop();
    return;
  }
  camera.fov=innerWidth<700?76:63;
  camera.updateProjectionMatrix();
  faceArena();
  syncWorldChunks(true);
  paintTheme();
  scene.fog.near=25;
  scene.fog.far=73;
  createTrainingArena();
  updateMissionHud();
  $("locationName").textContent=levelLabel(4);
  arcade.tick(0,false);
  renderer.render(scene,camera);
}

function exitArena() {
  trainingMode=false;
  if(lite){arcade=null;clearKeys();updateMissionHud();return;}
  if(document.pointerLockElement===renderer.domElement) document.exitPointerLock();
  disposeTrainingArena();
  clearKeys();
  camera.fov=54;
  camera.updateProjectionMatrix();
  paintTheme();
  scene.fog.near=36;
  scene.fog.far=105;
  updateMissionHud();
}

function leaveTrainingGround() {
  if(!trainingMode)return;
  exitArena();
  restorePractice();
  approachLevel();
  if(!lite)showToast("RETURNED TO THE CITY");
}

function botCleared(id) {
  clearedObstacles.add(id);
  saveProgress();
  updateMissionHud();
  if(clearedObstacles.size!==INNER_OBSTACLES.length)return;
  exitArena();
  if(!lite){
    player.position.set(0,0,12.5);
    yaw=0; pitch=.2;
    syncWorldChunks(true);
  }
  finishLevel("strength",clearedObstacles.size);
}

function shootAtCrosshair(point=centre) {
  if(!lite && trainingMode && started && !anyPanelOpen())arcade?.fire(point);
}

// A replay temporarily runs the chosen challenge with its own task state.
// A launch always uses the current task or a temporary, already cleared one.
// The city still offers the same challenges at the appropriate landmarks.
function playCurrent(){
  if(!started || anyPanelOpen() || trainingMode)return;
  const unreadStory = pendingStory();
  if (unreadStory) {
    openChapter(unreadStory, true, false);
    return;
  }
  activeJourneyLevel = Math.min(completed, LEVELS.length - 1);
  if(completed===LEVELS.length){openJournal();return;}
  approachLevel();
  if (lite) {
    if(completed===4)enterTrainingGround();
    else if(completed>0)openTask();
  }
}

function startPractice(index){
  if(trainingMode || index<0 || index>=completed || practice || journeyReplay)return;
  practice={completed,stars,clearedObstacles};
  completed=index;stars=index?STAR_COUNT:0;
  clearedObstacles=new Set();
  closePanels();
  playCurrent();
}

function restorePractice(){
  if(!practice)return;
  ({completed,stars,clearedObstacles}=practice);
  practice=null;
  if(started)approachLevel();
}

function beginReplayJourney(){
  if(journeyReplay || completed<1)return false;
  journeyReplay=createJourneyReplay({completed,stars,clearedObstacles,viewedPages});
  if(!journeyReplay)return false;
  completed=journeyReplay.active.completed;
  stars=journeyReplay.active.stars;
  clearedObstacles=journeyReplay.active.clearedObstacles;
  viewedPages=journeyReplay.active.viewedPages;
  activeJourneyLevel=0;
  return true;
}

function restoreReplayJourney(){
  if(!journeyReplay)return false;
  const saved=restoreJourneyReplay(journeyReplay);
  if(saved){
    completed=saved.completed;
    stars=saved.stars;
    clearedObstacles=saved.clearedObstacles;
    viewedPages=saved.viewedPages;
  }
  journeyReplay=null;
  return Boolean(saved);
}

function updateProgress() {
  const next = LEVELS[completed];
  updateTracks(earned(),viewedPages,false,activeJourneyLevel,{stars});
  $("quitPractice").hidden=!practice;
  $("game").classList.toggle("practising",Boolean(practice));
  if (environmentReady && !lite) {
    scene.getObjectByName("archive-label").visible = completed === 3;
    scene.getObjectByName("strength-gate").visible = completed === 4;
  }
  $("questTitle").textContent = next ? levelLabel(completed) : "Journey complete";
  $("questDescription").textContent = next
    ? (lite ? "Select Play to open this challenge in 2D." :
      completed===0 ? "Walk forward (W / ↑) into the Beginning pavilion, then press E or use Interact to start Skyway." : next.instruction)
    : "All seven stories are yours. Revisit them in the journal.";
  $("progressBar").setAttribute("data-progress", String(completed * 20));
  $("progressText").textContent = completed + " / 5 LEVELS";
  $("progressPercent").textContent = completed * 20 + "%";
  $("guideButton").textContent = next
    ? (completed===0&&!lite ? "Return to the Beginning pavilion" : "Return to current pavilion")
    : "Read all stories";
}

function startSkywayRun() {
  if (!started || anyPanelOpen() || trainingMode || completed !== 0 || run) return;
  const unreadStory = pendingStory();
  if (unreadStory) {
    openChapter(unreadStory, true, false);
    return;
  }
  clearKeys();
  $("game").classList.add("running-course");
  $("runHud").hidden = false;
  $("locationName").textContent = levelLabel(0) + (lite ? " · 2D" : "");
  run = skyRun(THREE,renderer,{player,rig:playerRig,limbs:[leftLeg,rightLeg,leftArm,rightArm]},
    stars,bankSector,disposeObjectTree);
  updateProgress();
  startRenderLoop();
}

// Put the player outside the active pavilion. The task starts only after entering it.
function approachLevel() {
  if (trainingMode) return;
  activeJourneyLevel = Math.min(completed, LEVELS.length - 1);
  clearKeys();
  stopRun();
  if(completed===0){
    if(lite){startSkywayRun();return;}
    $("game").classList.remove("running-course");
    $("runHud").hidden = true;
    player.position.set(0,0,17.2);
    yaw=0; pitch=.2; player.rotation.y=yaw;
    camera.position.set(0,4.5,8);
    $("locationName").textContent=levelLabel(0)+" · THE BEGINNING PAVILION";
    syncWorldChunks(true);
    updateProgress();
    return;
  }
  $("interactButton").hidden = true;
  $("nearbyHint").hidden = true;
  if(lite){
    $("locationName").textContent="2D GAMES";
    lite.idle();
    updateProgress();
    return;
  }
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
  const clearedLevelIndex = completed;
  const next = advance(completed, task, result);
  if (next === completed) return false;
  const level = LEVELS[completed];
  completed = next;
  releasePuzzle();
  const replay=Boolean(practice);
  if (practice) restorePractice();
  else {
    activeJourneyLevel = clearedLevelIndex;
    saveProgress();
  }
  if (!replay && !lite && player) {
    const chapter = chapters.find(entry => entry.id === level.chapters[0]);
    if (chapter) {
      const [x,,z] = chapter.position;
      player.position.set(x,0,z);
      yaw = Math.atan2(-x,-z);
      pitch = .2;
      player.rotation.y = yaw;
      syncWorldChunks(true);
      updateCamera(0);
    }
  }
  updateProgress();
  chime(530,1450,.45);
  openChapter(level.chapters[0], !replay, !replay);
  return true;
}

function stopRun(){
  if(!run)return;
  run.dispose();
  run=null;
  if(!lite){
    scene.add(player);
    player.position.set(0,0,12.5);
    player.rotation.y=yaw=0;
    pitch=.2;
  }
  $("game").classList.remove("running-course");
  $("runHud").hidden=true;
}

function bankSector(section){
  stars=section;
  if(stars===STAR_COUNT){
    stopRun();
    if(!lite)syncWorldChunks(true);
    finishLevel("trail",stars);
  }else {
    saveProgress();
    updateTracks(earned(),viewedPages,false,activeJourneyLevel,{stars});
  }
}

function releasePuzzle(){
  taskSession++;
  releaseTask?.();
  releaseTask=null;
  $("game").classList.remove("puzzling");
  $("puzzlePanel").hidden=true;
}

function nextStory() {
  const level = LEVELS.find(l => l.chapters.includes(currentStory));
  return level?.chapters[level.chapters.indexOf(currentStory) + 1];
}

function showFinale() {
  stopRenderLoop();
  const panel=$("finalePanel");
  $("intro").inert=true;
  $("game").inert=true;
  panel.hidden=false;
  stopFinaleConfetti?.();
  stopFinaleConfetti=startFinaleCelebration($("finaleConfetti"));
  $("finaleHomeButton").focus({preventScroll:true});
}

function hideFinale() {
  $("finalePanel").hidden=true;
  $("intro").inert=false;
  $("game").inert=false;
  stopFinaleConfetti?.();
  stopFinaleConfetti=null;
}

function continueStory() {
  if($("storyPanel").hidden || nextPage?.())return;
  const next = nextStory();
  if (next) return openChapter(next, rewardMode);
  const finaleUnlocked = rewardMode && completed === LEVELS.length && pendingStory() === null;
  const guide = rewardMode && completed < LEVELS.length;
  closePanels();
  if (finaleUnlocked) {
    showFinale();
    return;
  }
  if (guide) playCurrent();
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
    const actions = document.createElement("div");
    actions.className = "project-actions";
    const repositoryUrl = project.access === "private" ? null : getTrustedProjectUrl(project.url);
    const liveUrl = getTrustedProjectPageUrl(project.demoUrl);
    const addExternalLink = (label, url) => {
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
      link.textContent = label;
      actions.append(link);
    };
    if (project.access === "private") {
      const privateLabel = document.createElement("span");
      privateLabel.className = "project-private";
      privateLabel.textContent = "Private repository";
      privateLabel.title = "This project repository is not publicly accessible.";
      actions.append(privateLabel);
    } else {
      if (liveUrl) addExternalLink("Open live project ↗", liveUrl);
      else if (repositoryUrl) addExternalLink("Project overview ↗", repositoryUrl + "/blob/main/README.md");
      if (repositoryUrl) addExternalLink("View repository ↗", repositoryUrl);
      else {
        const unavailable = document.createElement("span");
        unavailable.className = "project-link-unavailable";
        unavailable.textContent = "Repository link unavailable";
        actions.append(unavailable);
      }
    }
    card.append(kind, title, status, description, actions);
    grid.appendChild(card);
  });
  container.appendChild(grid);
}
// Menu, journal, rewards and city interactions all enter through this gate.
function openChapter(id, reward=false, justCleared=false) {
  const chapter=chapters.find(entry=>entry.id===id);
  if(!chapter || !canOpenChapter(id,earned()))return;
  clearKeys();
  currentStory=id;
  rewardMode=reward;
  const index=LEVELS.findIndex(level=>level.chapters.includes(id));
  const level=LEVELS[index];
  if (index >= 0) activeJourneyLevel = index;
  const panel=$("storyPanel");
  $("panelIndex").textContent=levelLabel(index)+(reward?" · Cleared":"");
  $("panelCategory").textContent=chapter.category;
  $("panelTitle").textContent=chapter.title;
  $("panelFootnote").textContent=chapter.footnote||"A CHAPTER IN AN ONGOING JOURNEY";
  $("panelLinks").replaceChildren();
  const body=$("panelBody");
  body.replaceChildren();
  panel.hidden=false;
  $("intro").inert=true;
  $("game").inert=true;
  stopRenderLoop();
  nextPage=showPages(body,chapter,createProjectCards,(page,total)=>{
    if(panel.hidden || currentStory!==id || !canOpenChapter(id,earned()))return;
    const key=pageKey(id,page);
    if(!viewedPages.has(key)){
      viewedPages.add(key);
      saveProgress();
    }
    const progress=updateTracks(earned(),viewedPages,justCleared,activeJourneyLevel,{stars});
    justCleared=false;
    const {seen,total:pages}=progress.levels[index];
    $("storyProgress").textContent=seen+" / "+pages+" pages viewed";
    const storyNumber=level.chapters.indexOf(id)+1;
    const chapterPosition=level.chapters.length>1?" · Story "+storyNumber+" of "+level.chapters.length:"";
    $("panelCategory").textContent=chapter.category+chapterPosition;
    $("continueButton").textContent=page+1<total?"Next page →":
      nextStory()?"Next story →":
      reward&&completed===LEVELS.length&&!pendingStory()?"View your resume & celebrate →":
      reward&&completed<LEVELS.length?"Start Level "+(completed+1)+": "+gameNames[completed]+" →":
      !started?"Back to games":"Continue exploring";
  });
  panel.querySelector(".panel-card").scrollTop=0;
  panel.querySelector(".panel-close").focus({preventScroll:true});
}

function readFromMenu(index){
  const level=LEVELS[index];
  if(startupPromise || anyPanelOpen() || trainingMode || !level ||
      !canOpenChapter(level.chapters[0],earned()))return;
  if(!started)menuFocus=document.activeElement;
  openChapter(level.chapters[0]);
}

function openTask() {
  if (!started || trainingMode || anyPanelOpen() || completed < 1 || completed > 3) return;
  const unreadStory = pendingStory();
  if (unreadStory) {
    openChapter(unreadStory, true, false);
    return;
  }
  const task = LEVELS[completed];
  clearKeys();
  stopRenderLoop();
  const session = ++taskSession;
  $("puzzlePanel").hidden=false;
  $("game").classList.add("puzzling");
  $("puzzlePanel").scrollTop=0;
  $("taskIndex").textContent="Level "+(completed+1);
  $("taskName").textContent=task.name;
  releaseTask=mountTask(task,()=>session===taskSession,finishLevel,{T:THREE,renderer,dispose:disposeObjectTree});
}

function openJournal() {
  if (!started || anyPanelOpen()) return;
  clearKeys();
  if(document.pointerLockElement===renderer.domElement)document.exitPointerLock();
  const content = $("journalContent");
  content.replaceChildren();
  LEVELS.forEach((level,i) => {
    const row = document.createElement("div");
    row.className = "journal-row";
    const name = document.createElement("span");
    name.textContent = levelLabel(i);
    const state = document.createElement("strong");
    state.textContent = i < earned() ? "CLEARED" : i > earned() ? "LOCKED" : "CURRENT";
    row.append(name,state);
    content.append(row);
    if (canOpenChapter(level.chapters[0],earned()) && !trainingMode) {
      if(!practice) {
        const replay=document.createElement("button");
        replay.className="replay";
        replay.textContent="↻ Replay";
        replay.addEventListener("click",()=>startPractice(i));
        row.append(replay);
      }
      for (const id of level.chapters) {
        const read = document.createElement("button");
        read.className = "journal-story";
        const entry=chapters.find(c=>c.id===id);
        const seen=entry.paragraphs.filter((_,page)=>viewedPages.has(pageKey(id,page))).length;
        read.textContent=entry.name+(seen===entry.paragraphs.length?" · Read":" · "+seen+"/"+entry.paragraphs.length+" pages")+" →";
        read.prepend(postcard(id));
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
  updateTracks(earned(),viewedPages,false,activeJourneyLevel,{stars});
  $("journalPanel").hidden = false;
  stopRenderLoop();
  $("journalPanel").querySelector(".panel-close").focus();
}

function closePanels() {
  const wasOpen = anyPanelOpen();
  releasePuzzle();
  rewardMode = false;
  nextPage=null;
  currentStory=null;
  $("intro").inert=false;
  $("game").inert=false;
  $("panelBody").replaceChildren();
  $("journalContent").replaceChildren();
  for (const id of ["storyPanel","puzzlePanel","journalPanel"]) $(id).hidden = true;
  if (wasOpen) clearKeys();
  if(menuFocus){
    menuFocus.focus({preventScroll:true});
    menuFocus=null;
  }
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
    const current = item.id === goal && completed < LEVELS.length;
    if (!current && !canOpenChapter(item.id, completed)) continue;
    const distance = player.position.distanceTo(item.position);
    const range = item.type === "chapter" ? PAVILION_ENTRY_RANGE : INTERACTION_RANGE;
    if (distance >= range) continue;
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
  else if (item.id === LEVELS[completed]?.location) {
    if(completed===0) startSkywayRun();
    else openTask();
  } else openChapter(item.id);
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
    }
  } else {
    leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 12, delta);
    rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 12, delta);
    leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0, 12, delta);
    rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0, 12, delta);
  }

  if(trainingMode) {playerRig.position.y=0;return;}
  playerRig.position.y=moving?Math.abs(Math.sin(performance.now()*.009))*.045:0;
  if (anyPanelOpen()) return;
  const nearest = closestInteraction();
  const goal = LEVELS[completed]?.location;
  const current = nearest && nearest.id === goal;
  $("interactButton").hidden = !nearest;
  $("nearbyHint").hidden = !nearest;
  if (nearest) {
    $("interactLabel").textContent = current
      ? (nearest.type === "mission" ? "ENTER TRAINING GROUND" : completed===0 ? "START SKYWAY" : "START TASK")
      : "READ AGAIN";
    const hint = current ? LEVELS[completed].name : nearest.chapter.name;
    if ($("nearbyText").textContent !== hint) $("nearbyText").textContent = hint;
  }
  const location = trainingMode ? levelLabel(4) :
    nearest ? $("nearbyText").textContent : "THE CITY OF CURIOSITY";
  if ($("locationName").textContent !== location) $("locationName").textContent = location;
  for (const marker of markerObjects) {
    const active = goal === marker.chapter.id;
    const unlocked = canOpenChapter(marker.chapter.id, completed);
    marker.beacon.visible = active;
    marker.beacon.rotation.y += delta * 1.9;
    marker.portal.material.emissiveIntensity = active ? 1.4 : unlocked ? .48 : .03;
    marker.label.visible = innerWidth>640 && player.position.distanceTo(marker.group.position)>9 && (active || unlocked);
    marker.label.material.opacity = active ? 1 : .68;
  }
}

function updateCamera(delta) {
  if(trainingMode){
    camera.position.copy(player.position);
    camera.position.y=1.77;
    cameraTarget.set(camera.position.x+Math.sin(yaw),1.77-Math.tan(pitch),camera.position.z+Math.cos(yaw));
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    return;
  }
  const distance = innerWidth < 700 ? 8.2 : 9.2;
  const height = innerWidth < 700 ? 3.5 : 3.8;
  const desired = new THREE.Vector3(
    player.position.x - Math.sin(yaw) * distance,
    player.position.y + height + pitch * 3,
    player.position.z - Math.cos(yaw) * distance
  );
  camera.position.lerp(desired, 1 - Math.pow(0.001, delta));
  cameraTarget.set(player.position.x, player.position.y + 2.4, player.position.z);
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
  if(run){run.tick(delta);return;}
  if(lite){
    if(trainingMode)arcade.tick(delta);
    else {lite.idle();stopRenderLoop();}
    return;
  }
  updatePlayer(delta);
  updateCamera(delta);
  if(trainingMode) {
    arcade.tick(delta, Boolean(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD));
    if(firing || buttonFiring || keys.Space) shootAtCrosshair(aimPoint || centre);
  }

  const time = now * 0.001;
  if(!trainingMode)animatePool(time);
  markerObjects.forEach((marker, index) => {
    marker.beacon.position.y = 5.25 + Math.sin(time * 1.5 + index) * 0.12;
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

const gameTiles=Array.from(document.querySelectorAll("[data-level]"));
const gameNames=LEVELS.map(level=>level.game);

function pendingStory() {
  for (const level of LEVELS.slice(0, completed)) {
    for (const id of level.chapters) {
      const chapter = chapters.find(entry => entry.id === id);
      if (chapter && chapter.paragraphs.some((_, page) => !viewedPages.has(pageKey(id, page)))) {
        return id;
      }
    }
  }
  return null;
}

function refreshMenu(){
  const pending = pendingStory();
  // Home always marks the beginning of a new visitor journey. A saved journey
  // remains separately resumable and is never cleared by the main button.
  activeJourneyLevel = 0;
  setStartButtonLabel(completed===0 && stars>0 ? "Resume Skyway" : "Start Journey");
  $("resumeButton").textContent = pending
    ? "Continue story · " + chapters.find(chapter=>chapter.id===pending).name
    : "Continue saved journey";
  $("resumeButton").hidden = completed === 0;
  $("cityButton").textContent = "Explore city";
  $("cityButton").hidden = completed === 0 || Boolean(lite) || Boolean(pending);
  updateTracks(completed,viewedPages,false,activeJourneyLevel,{stars});
  gameTiles.forEach((tile,i)=>{
    const current=i===completed;
    const locked=i>completed;
    const state=locked?"Locked":current?"Play":"Replay";
    tile.disabled=locked;
    tile.setAttribute("aria-current",String(current));
    tile.querySelector(".tile-action").textContent=state;
    tile.setAttribute("aria-label",state+" "+gameNames[i]+", "+levelLabel(i)+(locked?". Clear "+gameNames[i-1]+" to unlock.":""));
    tile.title=locked?"Clear "+gameNames[i-1]+" to unlock":state+" "+gameNames[i];
  });
}
async function importEngine(){
  return await import(THREE_MODULE_URL);
}

async function beginGame(event) {
  const source=event?.currentTarget;
  const isNewJourney=source===$("startButton");
  const isCity=source===$("cityButton");
  const requestedLevel=source?.hasAttribute("data-level")?Number(source.dataset.level):null;

  if (startupPromise) return startupPromise;
  if (started || anyPanelOpen()) return;
  if (requestedLevel!==null &&
      (!Number.isInteger(requestedLevel) || requestedLevel<0 ||
       requestedLevel>=LEVELS.length || requestedLevel>completed)) return;

  // Start Journey replays the campaign in memory. The saved level count,
  // checkpoints, cleared obstacles and read-page set remain untouched.
  if(isNewJourney && completed>0 && !beginReplayJourney())return;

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
      if (elapsed > 10000 && !lite) {
        $("loadingDetail").textContent = "Taking longer than the 10-second target on this device or connection. The world is still loading.";
      }
    }, 200);

    try {
      if (!environmentReady) {
        let deadline;
        try{
          setLoadingStage("Loading the 3D engine", "Downloading the graphics engine from the pinned CDN.", 18);
          const engineStartedAt = performance.now();
          const threeModule = await Promise.race([
            importEngine(),
            new Promise((_,reject)=>{deadline=setTimeout(()=>reject(new Error("Engine timed out")),10000);})
          ]);
          engineLoadMs = Math.round(performance.now() - engineStartedAt);
          initialiseThreeRuntime(threeModule);
          setLoadingStage("Building the city", "Creating the plaza, chapter pavilions and character.", 54);

          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const worldBuildStartedAt = performance.now();
          createEnvironment();
          worldBuildMs = Math.round(performance.now() - worldBuildStartedAt);
        }catch(error){
          console.warn("Switching to the local 2D games.",error);
          const {createLiteRenderer}=await import("./lite.js?v=9");
          renderer?.dispose?.();
          scene=camera=sky=player=null;
          renderer=lite=createLiteRenderer();
          clockStep=lite.clock;
          $("game").classList.add("lite");
          $("runHelp").setAttribute("aria-label","2D Skyway");
          $("liteNotice").hidden=false;
        }finally{
          clearTimeout(deadline);
        }
        environmentReady = true;
        bindControls();
        updateProgress();
        updateMissionHud();
      }

      setLoadingStage("Almost ready", "Opening your world…", 94);
      await new Promise(resolve => requestAnimationFrame(resolve));

      started = true;
      $("intro").hidden = true;
      $("game").hidden = false;
      $("loading").hidden = true;
      clearKeys();
      updateProgress();
      updateMissionHud();

      if(isCity && !lite) {
        approachLevel();
      } else {
        const resumeStory = isNewJourney ? null : pendingStory();
        if (resumeStory) openChapter(resumeStory, true, false);
        else if (requestedLevel!==null && requestedLevel<completed) startPractice(requestedLevel);
        else playCurrent();
      }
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

      if(isCity&&!lite)showToast("Explore the city or choose Play to start your game.");
    } catch (error) {
      if(started) returnHome();
      else restoreReplayJourney();
      showBootError(error);
    } finally {
      window.clearInterval(loadingTicker);
      loadingTicker = 0;
      startupPromise = null;
      $("startButton").disabled = false;
      if(!started)refreshMenu();
    }
  })();

  return startupPromise;
}
function returnHome() {

  hideFinale();
  started = false;
  stopRun();
  stopRenderLoop();
  if(trainingMode)exitArena();
  restorePractice();
  for (const id of worldChunks.keys()) unloadWorldChunk(id);
  lastStreamPosition = null;
  if(!lite){
    scene.fog.near = 48;
    scene.fog.far = 112;
  }

  pointerStart = null;
  pointerDragged = false;
  dragging = false;
  closePanels();
  restoreReplayJourney();
  activeJourneyLevel = Math.min(completed, LEVELS.length - 1);
  updateMissionHud();
  $("missionHud").hidden = true;
  $("shootButton").hidden = true;
  $("missionExitButton").hidden = true;
  clearKeys();
  $("game").hidden = true;
  refreshMenu();
  $("intro").hidden = false;
  $("startButton").focus({preventScroll:true});
  $("interactButton").hidden = true;
  $("nearbyHint").hidden = true;
}

function setMovementKey(code, down) {
  if (!started || anyPanelOpen()) return;
  keys[code] = down;
}

function bindControls() {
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
  window.addEventListener("keydown", (event) => {
    if(!started)return;
    if(run && !anyPanelOpen() && !event.altKey && !event.ctrlKey && !event.metaKey){
      const action={KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",
        KeyW:"start",ArrowUp:"start",KeyS:"pause",ArrowDown:"pause",Escape:"pause",Space:"jump"}[event.code];
      if(action){
        event.preventDefault();
        if(!event.repeat)run.act(action);
        return;
      }
      if(event.code==="KeyE")return;
    }
    if(anyPanelOpen() && event.code.startsWith("Arrow"))return;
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
      if(lite)playCurrent();else interact();
    }
    if (started && !anyPanelOpen() && (event.code==="Space" || (event.code==="Enter" && trainingMode && event.target.tagName!=="BUTTON"))) {
      event.preventDefault();
      if(!event.repeat) {
        if (trainingMode) { if(event.code==="Space") keys.Space=true; shootAtCrosshair(); }
      }
    }
    if(event.code==="Space" && event.target.tagName==="BUTTON" && anyPanelOpen())return;
    if (event.code === "Escape") {
      event.preventDefault();
      closePanels();
    }
  });

  window.addEventListener("keyup", (event) => {
    keys[event.code] = false;
  });

  const canvas = renderer.domElement;
  const aimAt = event => new THREE.Vector2(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
  canvas.addEventListener("pointerdown",event=>{
    if(!started || run || anyPanelOpen())return;
    if(lite){
      if(trainingMode)arcade.fire(event.clientX,event.clientY);
      return;
    }
    if(document.pointerLockElement===canvas){
      firing=true;
      shootAtCrosshair();
      return;
    }
    dragging=true;
    pointerDragged=false;
    pointerStart=lastPointer={x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
    if(trainingMode && event.pointerType==="mouse" && event.button===0){
      aimPoint=aimAt(event);
      firing=true;
      shootAtCrosshair(aimPoint);
    }
  });
  canvas.addEventListener("pointermove",event=>{
    const locked=document.pointerLockElement===canvas;
    if ((!dragging&&!locked)||anyPanelOpen())return;
    if (trainingMode&&firing&&event.pointerType==="mouse"&&!locked){
      aimPoint=aimAt(event);
      return;
    }
    const dx=locked?event.movementX:event.clientX-lastPointer.x;
    const dy=locked?event.movementY:event.clientY-lastPointer.y;
    if (pointerStart && Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>5) pointerDragged=true;
    lastPointer={x:event.clientX,y:event.clientY};
    yaw-=dx*(locked?.0022:.0045);
    pitch=THREE.MathUtils.clamp(pitch+dy*(trainingMode?.0026:-.0028),-.55,.72);
  });
  const cancelDrag=()=>{
    dragging=false;
    pointerStart=null;
    firing=false;
    aimPoint=null;
  };
  canvas.addEventListener("pointerup",event=>{
    if(trainingMode && pointerStart && !pointerDragged && event.pointerType!=="mouse") shootAtCrosshair(aimAt(event));
    cancelDrag();
  });
  canvas.addEventListener("pointercancel",cancelDrag);
  canvas.addEventListener("lostpointercapture",cancelDrag);
  canvas.addEventListener("contextmenu",event=>event.preventDefault());
  canvas.addEventListener("touchstart",e=>{if(trainingMode)e.preventDefault();},{passive:false});
  document.addEventListener("pointerlockchange",cancelDrag);
  $("aimMode").addEventListener("click",async()=>{
    if(!trainingMode)return;
    try {await canvas.requestPointerLock();}
    catch {showToast("HOLD RIGHT MOUSE TO LOOK  ·  LEFT CLICK TO FIRE");}
  });
  for(const [id,dir] of [["turnLeft",1],["turnRight",-1]]) {
    $(id).addEventListener("click",()=>{
      if(!trainingMode || anyPanelOpen())return;
      yaw+=dir*(innerWidth<650?.45:.78);
      pitch=.018;
      updateCamera(0);
    });
  }
  $("resetView").addEventListener("click",()=>{ if(trainingMode)faceArena(); });
  $("shootButton").addEventListener("pointerdown",e=>{
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    buttonFiring=true;
    shootAtCrosshair();
  });
  $("shootButton").addEventListener("touchstart",e=>e.preventDefault(),{passive:false});
  for(const type of ["pointerup","pointercancel","lostpointercapture"]){
    $("shootButton").addEventListener(type,()=>{buttonFiring=false;});
  }
  $("shootButton").addEventListener("click",e=>{if(e.detail===0)shootAtCrosshair();});
  document.querySelectorAll("[data-run]").forEach(button=>{
    const act=()=>{ if(run&&!anyPanelOpen())run.act(button.dataset.run); };
    button.addEventListener("pointerdown",e=>{
      if(e.button!==0)return;
      e.preventDefault();
      act();
    });
    button.addEventListener("click",e=>{ if(e.detail===0)act(); });
  });
  $("endRun").addEventListener("click",returnHome);
  $("quitPractice").addEventListener("click",()=>{
    if(trainingMode)leaveTrainingGround();
    else {restorePractice();closePanels();}
  });

  $("homeButton").addEventListener("click", (event) => {
    event.preventDefault();
    returnHome();
  });
  $("puzzleHome").addEventListener("click",returnHome);
  $("interactButton").addEventListener("click", interact);
  $("guideButton").addEventListener("click", () => {
    if (anyPanelOpen() || trainingMode || !started) return;
    playCurrent();
  });
  $("journalButton").addEventListener("click", openJournal);

  $("missionExitButton").addEventListener("click", leaveTrainingGround);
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
  settings();
  const saved = readSavedProgress();
  viewedPages=saved.viewedPages;
  updateTracks=makeTrackers(readFromMenu);
  completed = saved.completed;
  stars = saved.stars;
  clearedObstacles = saved.clearedObstacles || new Set();
  trainingMode = false;

  $("continueButton").addEventListener("click", continueStory);

  document.querySelectorAll("[data-close]").forEach((element) => {
    element.addEventListener("click", closePanels);
  });
  window.addEventListener("keydown",event=>{
    if(!started && event.code==="Escape" && !$("storyPanel").hidden)closePanels();
  });
  // Home is always the first screen. Start Journey begins at Level 1; visitors
  // with existing progress can resume it using the secondary Home action.
  $("startButton").addEventListener("click", beginGame);
  $("finaleHomeButton").addEventListener("click", returnHome);
  $("resumeButton").addEventListener("click", beginGame);
  $("cityButton").addEventListener("click",beginGame);
  gameTiles.forEach((tile,index)=>{
    tile.addEventListener("click",beginGame);
    drawCover(tile.querySelector("canvas"),index);
  });
  refreshMenu();
  updateProgress();
  setLoadingStage("Preparing your world", "The 3D engine will load when you enter.", 0);
  // Every visit lands on Home. The visitor deliberately starts or resumes the journey.
}

boot();
