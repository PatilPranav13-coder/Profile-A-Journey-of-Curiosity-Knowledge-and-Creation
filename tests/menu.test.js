import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LEVELS, normaliseProgress } from "../src/progress.js";

test("the opening page lists one game per sequential level before WebGL starts",async()=>{
  const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
  const menu=html.slice(html.indexOf('id="levelMenu"'),html.indexOf('id="game"'));
  const tiles=[...menu.matchAll(/<button [^>]*data-level="(\d+)"[^>]*>/g)];
  assert.deepEqual(tiles.map(m=>Number(m[1])),LEVELS.map((_,i)=>i));
  for(const [i,tile] of tiles.entries())assert.equal(tile[0].includes("disabled"),i>0);
  assert.equal((menu.match(/<canvas /g)||[]).length,LEVELS.length);
});
