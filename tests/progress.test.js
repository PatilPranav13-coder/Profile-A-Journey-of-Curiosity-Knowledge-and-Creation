import test from "node:test";
import assert from "node:assert/strict";
import { chapters } from "../src/content.js";
import {
  LEVELS, INNER_OBSTACLE_IDS, MAX_PROGRESS_PAYLOAD_LENGTH, advance,
  normaliseProgress, parseProgressPayload, canOpenChapter, canEnterTrainingGround
} from "../src/progress.js";

import {CIRCUIT, BOARDS, SECTIONS, PER_SECTION, ROUTE_LENGTH, scramble, rotateTile, traceCircuit, buildRoute, jumpHeight, gateResult, validGrid, skywayActiveState} from "../src/trials.js";
const tasks = LEVELS.map(l => l.id);
const solutions = [SECTIONS, [3,6], BOARDS.map(b=>b.target), {choice:"integrity",rounds:[3,4,5]}, INNER_OBSTACLE_IDS.length];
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
  for (const stars of [0,1,2,3,4]) assert.equal(normaliseProgress({ stars }).stars, stars);
  for (const stars of [null,5,6,-1,1.5,"2"]) assert.equal(normaliseProgress({ stars }).stars, 0);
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
    assert.equal(advance(2,"build",[changed,BOARDS[1].target]),2);
    assert.equal(rotateTile(rotateTile(rotateTile(changed[i]))),CIRCUIT[i]);
  }
});


test("the extended Skyway has five sectors, twenty gates and achievable jump/lane patterns",()=>{
  assert.equal(SECTIONS,5);
  assert.equal(PER_SECTION,4);
  assert.equal(ROUTE_LENGTH,20);
  for (const value of [0,.75]) {
    const gates=buildRoute(()=>value);
    assert.equal(gates.length,20);
    assert.equal(gates.filter(g=>g.high).length,10);
    assert.equal(gates.at(-1).distance,280);
    gates.forEach(({lane,high,distance},i)=>{
      assert.ok(Math.abs(lane)<=1);
      assert.equal(distance,(i+1)*14);
      assert.equal(gateResult(gates[i],lane*2.5,0),high?"jump":"clear");
      assert.equal(gateResult(gates[i],lane*2.5,jumpHeight(.5)),"clear");
      assert.equal(gateResult(gates[i],lane*2.5+2.5,2),"lane");
    });
    for(let sector=0;sector<SECTIONS;sector++){
      const section=gates.slice(sector*PER_SECTION,(sector+1)*PER_SECTION);
      assert.equal(section.length,4);
      assert.ok(section.some(g=>g.high),"Every sector should include a jump gate.");
    }
  }
});

test("Skyway checkpoint progression banks five sectors before awarding Level 1",()=>{
  assert.equal(SECTIONS,5);
  assert.equal(ROUTE_LENGTH/PER_SECTION,5);
  assert.equal(advance(0,"trail",3),0);
  assert.equal(advance(0,"trail",4),0);
  assert.equal(advance(0,"trail",5),1);
});

test("circuits start broken, respect locks and reject open branches",()=>{
  for(const board of BOARDS){
    for(const seed of [0,.4,.9]){
      const tiles=scramble(board,()=>seed);
      for(const i of board.fixed)assert.equal(tiles[i],board.target[i]);
      assert.equal(traceCircuit(tiles).solved,false);
    }
    assert.equal(validGrid(board.target,board),true);
    for(let i=0;i<board.target.length;i++){
      const tiles=board.target.slice();
      tiles[i]=rotateTile(tiles[i]);
      assert.equal(validGrid(tiles,board),false);
    }
  }
});

test("incomplete rounds cannot unlock the next level",()=>{
  for(const [index,results] of [[1,[[3],[6,3],3]],[2,[[CIRCUIT],CIRCUIT]],
    [3,[{rounds:[3,4],choice:"integrity"},{rounds:[3,4,5],choice:"speed"},"integrity"]]]){
    for(const value of results)assert.equal(advance(index,tasks[index],value),index);
  }
});

test("Skyway start and pause commands are idempotent", () => {
  assert.equal(skywayActiveState(false, "start"), true);
  assert.equal(skywayActiveState(true, "start"), true);
  assert.equal(skywayActiveState(true, "pause"), false);
  assert.equal(skywayActiveState(false, "pause"), false);
  assert.equal(skywayActiveState(false, "left"), false);
});
