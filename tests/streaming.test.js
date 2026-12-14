import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { distanceToCellBounds, getNearbyCells } from "../src/streaming.js";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("nearby cell selection includes the current cell and excludes distant cells", () => {
  const cells = getNearbyCells({ x: 2, z: 3 }, 10, 24);
  assert.ok(cells.some(cell => cell.x === 0 && cell.z === 0));
  assert.ok(!cells.some(cell => cell.x === 2 || cell.z === 2));
});

test("cell distance is measured to the nearest edge, not the cell centre", () => {
  assert.equal(distanceToCellBounds({ x: 25, z: 12 }, 0, 0, 24), 1);
  assert.equal(distanceToCellBounds({ x: 12, z: 12 }, 0, 0, 24), 0);
  assert.equal(distanceToCellBounds({ x: -1, z: 12 }, -1, 0, 24), 0);
});

test("negative world coordinates map to the correct cells", () => {
  const cells = getNearbyCells({ x: -25, z: -25 }, 0, 24);
  assert.deepEqual(cells.map(({x,z})=>[x,z]), [[-2,-2]]);
});

test("streaming helpers reject invalid coordinates and radii", () => {
  assert.throws(() => getNearbyCells({ x: NaN, z: 0 }, 10, 24), TypeError);
  assert.throws(() => getNearbyCells({ x: 0, z: 0 }, -1, 24), TypeError);
  assert.throws(() => distanceToCellBounds({ x: 0, z: 0 }, 0, 0, 0), TypeError);
});

test("chapters and static environment cells are created and removed by proximity", async () => {
  const game = await read("../src/game.js");
  const environment = game.slice(game.indexOf("function createEnvironment()"), game.indexOf("\nfunction createTrainingGate("));
  const sync = game.slice(game.indexOf("function syncWorldChunks("), game.indexOf("\nfunction createPlayer("));
  const movement = game.slice(game.indexOf("function updatePlayer("), game.indexOf("\nfunction updateCamera("));
  const enter = game.slice(game.indexOf("function enterTrainingGround("), game.indexOf("\nfunction leaveTrainingGround("));
  const cleanup = game.slice(game.indexOf("function exitArena("),game.indexOf("\nfunction leaveTrainingGround("));
  const approach = game.slice(game.indexOf("function approachLevel("),game.indexOf("\nfunction finishLevel("));
  const leave = game.slice(game.indexOf("function leaveTrainingGround("), game.indexOf("\nfunction botCleared("));
  const complete = game.slice(game.indexOf("function botCleared("), game.indexOf("\nfunction shootAtCrosshair("));
  assert.doesNotMatch(environment, /chapters\.forEach\([\s\S]*createPavilion/);
  assert.doesNotMatch(environment, /createLandmarkChunk\(/);
  assert.match(sync, /PAVILION_LOAD_RADIUS/);
  assert.match(sync, /PAVILION_UNLOAD_RADIUS/);
  assert.match(sync, /getNearbyCells\(/);
  assert.match(sync, /unloadWorldChunk\(/);
  assert.match(movement, /syncWorldChunks\(\)/);
  assert.match(enter, /syncWorldChunks\(true\)/);
  assert.match(cleanup, /disposeTrainingArena\(\)/);
  assert.match(leave, /exitArena\(\)/);
  assert.match(leave, /approachLevel\(\)/);
  assert.match(approach, /syncWorldChunks\(true\)/);
  assert.match(complete, /exitArena\(\)/);
  assert.match(complete, /syncWorldChunks\(true\)/);
});

test("streamed objects dispose only their own resources, retaining shared geometry caches", async () => {
  const game = await read("../src/game.js");
  const dispose = game.slice(game.indexOf("function disposeObjectTree("), game.indexOf("\nfunction disposeTrainingArena("));
  assert.match(dispose, /sharedBoxGeometry/);
  assert.match(dispose, /cylinderGeometryCache/);
  assert.match(dispose, /geometry\.dispose\(\)/);
  assert.match(dispose, /texture\.dispose\(\)/);
  assert.match(dispose, /entry\.dispose\(\)/);
});
