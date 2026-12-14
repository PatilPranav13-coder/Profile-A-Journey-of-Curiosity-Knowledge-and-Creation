import test from "node:test";
import assert from "node:assert/strict";
import { chapters } from "../src/content.js";
import {
  LEVELS, INNER_OBSTACLE_IDS, MAX_PROGRESS_PAYLOAD_LENGTH, advance,
  normaliseProgress, parseProgressPayload, canOpenChapter, canEnterTrainingGround
} from "../src/progress.js";

import {CIRCUIT, rotateTile, traceCircuit} from "../src/challenges.js";
const tasks = LEVELS.map(l => l.id);
const solutions = [3, 3, CIRCUIT, "integrity", INNER_OBSTACLE_IDS.length];
const wrong = [2, 1, 3, "speed", 19];

test("five sequential tasks cover all seven stories exactly once", () => {
  assert.equal(LEVELS.length, 5);
  assert.equal(new Set(tasks).size, 5);
  assert.equal(chapters.length, 7);
  assert.deepEqual(LEVELS.flatMap(level => level.chapters).sort(), chapters.map(c => c.id).sort());
});

for (const [i, level] of LEVELS.entries()) {
  test(level.name + " awards only its own completed task", () => {
    assert.equal(advance(i, level.id, wrong[i]), i);
    assert.equal(advance(i, level.id, solutions[i]), i + 1);
    assert.equal(advance(i + 1, level.id, solutions[i]), i + 1);
    for (let j = 0; j < i; j++) assert.equal(advance(j, level.id, solutions[i]), j);
  });
  test(level.name + " keeps its stories sealed until cleared", () => {
    for (const id of level.chapters) {
      assert.equal(canOpenChapter(id, i), false);
      assert.equal(canOpenChapter(id, i + 1), true);
    }
  });
}

test("save can restore only the contiguous sequence of completed tasks", () => {
  for (let i = 0; i < 4; i++) {
    const gap = tasks.slice();
    gap.splice(i, 1);
    const p = normaliseProgress({ tasks: gap, clearedObstacles: INNER_OBSTACLE_IDS });
    assert.equal(p.completed, i);
    assert.equal(p.clearedObstacles.size, 0);
  }
  assert.equal(normaliseProgress({ tasks:["trail","trail","build"] }).completed, 1);
  assert.equal(normaliseProgress({ tasks:[true, "memory"] }).completed, 0);
});

test("legacy visits and reflection flags cannot bypass tasks", () => {
  assert.equal(normaliseProgress({ discovered: chapters.map(c=>c.id), puzzleSolved:true,
    clearedObstacles:INNER_OBSTACLE_IDS }).completed,0);
  assert.equal(canOpenChapter("missing", 5),false);
});

test("a partial star trail can resume", () => {
  for (const stars of [0, 1, 2]) assert.equal(normaliseProgress({ stars }).stars, stars);
  for (const stars of [null,3,4,-1,1.5,"2"]) assert.equal(normaliseProgress({ stars }).stars, 0);
});

test("malformed and oversized data never unlock a level", () => {
  for (const raw of ["bad", "[]", "true", "null", undefined, " ".repeat(MAX_PROGRESS_PAYLOAD_LENGTH)+"{}"])
    assert.equal(parseProgressPayload(raw),null);
  for (const saved of [null, [], {}, {tasks:"trail"}, {completed:5}])
    assert.equal(normaliseProgress(saved).completed,0);
});

test("only a completed Archive authorizes arena entry", () => {
  for (const n of [0,1,2,3,5,undefined,"4",true]) assert.equal(canEnterTrainingGround(n),false);
  assert.equal(canEnterTrainingGround(4),true);
});

test("twenty unique known obstacles are required for the final reward", () => {
  assert.equal(INNER_OBSTACLE_IDS.length,20);
  assert.equal(new Set(INNER_OBSTACLE_IDS).size,20);
  for (let n=0; n<=20; n++) {
    const saved = {tasks,clearedObstacles:INNER_OBSTACLE_IDS.slice(0,n)};
    const p = parseProgressPayload(JSON.stringify(saved));
    assert.equal(p.clearedObstacles.size,n);
    assert.equal(p.completed,n===20?5:4);
    assert.equal(canOpenChapter("future",p.completed), n===20);
  }
});

test("unknown, duplicate and oversized obstacle lists cannot clear the arena", () => {
  const many = [...Array(64).fill("fear"), ...INNER_OBSTACLE_IDS];
  for (const list of [many, ["fear", "unknown", false, 1], "fear", undefined])
    assert.ok(normaliseProgress({tasks, clearedObstacles:list}).clearedObstacles.size <= 1);
});

test("a full playthrough ends at five with every chapter available", () => {
  let completed = 0;
  for (const [i,id] of tasks.entries()) completed = advance(completed,id,solutions[i]);
  assert.equal(completed,5);
  assert.equal(advance(5,undefined,0),5);
  assert.ok(chapters.every(c => canOpenChapter(c.id,completed)));
});

test("circuit requires both terminals and all nine connected tiles",()=>{
  assert.equal(traceCircuit(CIRCUIT).solved,true);
  for (let i=0;i<9;i++) {
    const changed=[...CIRCUIT];
    changed[i]=rotateTile(changed[i]);
    assert.equal(advance(2,"build",changed),2);
    assert.equal(rotateTile(rotateTile(rotateTile(changed[i]))),CIRCUIT[i]);
  }
});
