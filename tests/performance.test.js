import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Three.js is dynamically imported only after the visitor starts the experience", async () => {
  const game = await read("../src/game.js");
  const html = await read("../index.html");

  assert.doesNotMatch(game, /^import\s+\*\s+as\s+THREE/m);
  assert.match(game, /await import\(THREE_MODULE_URL\)/);
  assert.match(game, /async function beginGame\(/);
  assert.match(game, /\$\("startButton"\)\.addEventListener\("click", beginGame\)/);
  assert.match(html, /id="startButton"/);
  assert.match(html, /https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.187\.0\/build\/three\.module\.js/);
});

test("initial boot does not construct WebGL or the 3D city", async () => {
  const game = await read("../src/game.js");
  const boot = game.slice(game.indexOf("function boot()"), game.indexOf("\nboot();"));
  assert.doesNotMatch(boot, /createEnvironment\(/);
  assert.doesNotMatch(boot, /new THREE\.WebGLRenderer/);
  assert.match(boot, /setLoadingStage\(/);
});

test("Level 05 arena and obstacle characters are created only on mission entry", async () => {
  const game = await read("../src/game.js");
  const environment = game.slice(game.indexOf("function createEnvironment()"), game.indexOf("\nfunction createTrainingGate("));
  const trainingEntry = game.slice(game.indexOf("function enterTrainingGround()"), game.indexOf("\nfunction leaveTrainingGround("));
  assert.doesNotMatch(environment, /createTrainingArena\(/);
  assert.match(trainingEntry, /createTrainingArena\(\)/);
  assert.match(game, /if \(trainingArenaCreated\) return/);
});

test("repeated city objects are instanced and use shared geometry", async () => {
  const game = await read("../src/game.js");
  const landmarks = game.slice(game.indexOf("function createLandmarkChunk("), game.indexOf("\nfunction unloadWorldChunk("));
  assert.match(landmarks, /new THREE\.InstancedMesh/);
  assert.match(landmarks, /setInstanceTransform/);
  assert.match(game, /sharedBoxGeometry = new THREE\.BoxGeometry\(1, 1, 1\)/);
  assert.match(game, /cylinderGeometryCache/);
});

test("loading overlay is hidden initially and exposes real startup progress", async () => {
  const html = await read("../index.html");
  const game = await read("../src/game.js");
  const css = await read("../styles.css");
  assert.match(html, /id="loading"[^>]*hidden/);
  assert.match(html, /id="loadingTitle"/);
  assert.match(html, /id="loadingDetail"/);
  assert.match(html, /id="loadingElapsed"/);
  assert.match(game, /performance\.now\(\) - startupStartedAt/);
  assert.match(game, /window\.__PRANAV_STARTUP__/);
  assert.match(game, /targetMs: 10000/);
  assert.match(css, /\.loading-meter span\[data-progress=/);
});

test("render resolution and antialiasing are adapted for lower-power devices", async () => {
  const game = await read("../src/game.js");
  assert.match(game, /lowPowerDevice/);
  assert.match(game, /antialias: !lowPowerDevice/);
  assert.match(game, /lowPowerDevice \? 1 : 1\.25/);
});
