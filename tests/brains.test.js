import test from "node:test";
import assert from "node:assert/strict";
import { blocked, roleFor, ROLES, waveRoster, beat, beginCharge, finishCharge,
  makePilot, evade, moveBot } from "../src/brains.js";

const blocks=[{position:{x:70,y:.9,z:8},scale:{x:4,y:1.8,z:1.3}}];
const player={x:70,y:0,z:16};
const still={x:0,z:0};
const bot=(role,x=70,z=0)=>({pos:{x,y:0,z},pilot:makePilot(role,2)});

test("four increasingly rapid waves, with a single Warden in the last one",()=>{
  const roster=[1,2,3,4].map(w=>Array.from({length:5},(_,i)=>roleFor(w,i)));
  assert.deepEqual(roster[0],Array(5).fill("scout"));
  assert.equal(roster.flat().filter(role=>role==="warden").length,1);
  assert.equal(roster[3][2],"warden");
  assert.equal(ROLES.warden.pulses,3);
  for(const w of [2,3,4])assert.ok(beat(w)<beat(w-1));
});

test("resuming a wave preserves survivor types and accepts old out-of-order saves",()=>{
  const all=Array.from({length:20},(_,id)=>({id}));
  const cleared=new Set([0,1,2,3,4,5,6,8]);
  assert.deepEqual(waveRoster(all,cleared).map(({info,slot})=>[info.id,slot]),[[7,2],[9,4]]);
  const mixed=new Set([1,7,14,17,9,11,0,6,10]);
  while(mixed.size<20){
    const bots=waveRoster(all,mixed);
    assert.equal(bots.length,5-mixed.size%5);
    for(const {info} of bots){assert.equal(mixed.has(info.id),false);mixed.add(info.id);}
  }
  assert.deepEqual(waveRoster(all,mixed),[]);
});

test("a block stops pulses crossing between frames and prevents a charge through a wall",()=>{
  const a={x:70,y:1.35,z:6}, b={x:70,y:1.15,z:10};
  assert.equal(blocked(a,b,blocks),true);
  assert.equal(blocked(b,a,blocks),true);
  assert.equal(blocked({...a,x:75},{...b,x:75},blocks),false);
  assert.equal(blocked({...a,y:3},{...b,y:3},blocks),false);
  assert.equal(beginCharge([bot("guard")],player,still,blocks,3),null);
  const visible=bot("guard",79);
  assert.equal(beginCharge([bot("scout"),visible],player,still,blocks,3),visible);
});

test("charge locks on cue, respects cooldown and cannot be interrupted by evasion",()=>{
  const unit=bot("skater"), p=unit.pilot;
  const mover={...player};
  beginCharge([unit],mover,{x:7,z:0},[],2);
  assert.ok(p.target.x>player.x && p.target.x<=player.x+3);
  const before={...p.target};
  mover.x+=10;
  evade(unit,69);
  assert.equal(p.dodge,0);
  assert.deepEqual(p.target,before);
  finishCharge(p,1,2);
  assert.equal(p.target,null);
  assert.equal(beginCharge([unit],player,still,[],2),null);
  evade(unit,69);
  assert.ok(p.dodge>0);
  const side=p.side;
  evade(unit,75);
  assert.equal(p.side,side);
});

test("pilots change direction, avoid scenery and stay on the court across frame rates",()=>{
  for (const dt of [1/60,.085]) {
    const units=Array.from({length:5},(_,i)=>({pos:{x:66+i*2,y:0,z:5},pilot:makePilot(roleFor(4,i),i)}));
    for(let t=0;t<24;t+=dt) {
      const moving={x:70+20*Math.sin(t*.65),z:20*Math.cos(t*.65)};
      for(const unit of units){
        moveBot(unit,units,moving,blocks,4,.46,dt);
        const {x,z}=unit.pos;
        assert.ok(Math.hypot(x-70,z)<=19.21);
        assert.ok(Math.abs(x-70)>=2.85 || Math.abs(z-8)>=1.50);
      }
    }
  }
});

test("the last Skater moves back into a narrow field of view",()=>{
  const last={pos:{x:62,y:0,z:6},pilot:makePilot("skater",0)};
  const position={x:70,z:21.5};
  let visibleFrames=0;
  for(let frame=0;frame<600;frame++){
    moveBot(last,[last],position,[],4,.46,1/60);
    const halfWidth=(position.z-last.pos.z)*.46*Math.tan(38*Math.PI/180);
    if(Math.abs(last.pos.x-70)<halfWidth)visibleFrames++;
  }
  assert.ok(visibleFrames>360);
});
