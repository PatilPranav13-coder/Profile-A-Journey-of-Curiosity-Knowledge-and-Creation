// Pure simulation. Distances are in plaza units, timers are in game seconds.
export const ROLES = {
  scout:   {hp:1, speed:2.6, windup:.90, orbit:0,   pulses:1, shell:0x16aaa9},
  skater:  {hp:1, speed:4.9, windup:.74, orbit:1.4, pulses:1, shell:0xf07843},
  guard:   {hp:2, speed:2.3, windup:.82, orbit:-2,  pulses:1, shell:0x7975f3},
  warden:  {hp:3, speed:3.1, windup:1.0, orbit:-1,  pulses:3, shell:0xffb127}
};
const waves = [
  ["scout","scout","scout","scout","scout"],
  ["skater","scout","guard","scout","skater"],
  ["guard","skater","guard","skater","guard"],
  ["skater","guard","warden","guard","skater"]
];
export const roleFor = (wave,slot) => waves[wave-1][slot];
const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
export const beat = wave => [1.36,1.07,.8,.59][wave-1];

// Sweep the entire segment, even on a slow frame. The same walls stop pulses
// and prevent a bot from starting a charge through an obstruction.
export function blocked(a,b,walls,pad=0) {
  for (const wall of walls) {
    let from=0, to=1;
    for (const axis of ["x","z","y"]) {
      const d = b[axis]-a[axis];
      const offset=wall.position[axis]-a[axis], r=wall.scale[axis]*.5+pad;
      if (Math.abs(d)<1e-7) {
        if (Math.abs(offset)>r) { to=-1;break; }
      } else {
        const lo=(offset-r)/d,hi=(offset+r)/d;
        from=Math.max(from,Math.min(lo,hi));
        to=Math.min(to,Math.max(lo,hi));
        if (from>to) break;
      }
    }
    if (from<=to) return true;
  }
  return false;
}

export function makePilot(role,slot) {
  return {role,slot,side:slot%2?1:-1,vx:0,vz:0,turn:1+slot*.34,
    dodge:0,rest:0,cool:0,charge:0,target:null,age:0};
}

export function evade(bot,fromX) {
  const p=bot.pilot;
  if (p.rest>0 || p.charge>0 || p.role==="scout")return;
  p.dodge=p.role==="skater"?.41:.32;
  p.rest=p.role==="skater"?1.2:1.85;
  p.side=bot.pos.x===fromX?-p.side:Math.sign(bot.pos.x-fromX);
}

export function moveBot(bot, neighbors, player, walls, wave, aspect, dt) {
  const {pilot:p,pos}=bot, role=ROLES[p.role];
  p.age+=dt;p.turn-=dt;p.cool-=dt;p.rest-=dt;p.dodge-=dt;
  if(p.turn<=0 && p.dodge<=0){
    p.side*=-1;
    p.turn=1.12+((p.slot*7+Math.floor(p.age)*3)%9)*.12;
  }
  // Rotate the lanes as the player moves around the circular court.
  const px=player.x-70,pz=player.z, dist=Math.hypot(px,pz);
  const ux=dist>2?px/dist:0, uz=dist>2?pz/dist:1;
  const width=clamp(aspect*5.5,2.35,4.7);
  // Collapse empty lanes rather than parking the final bot at the edge of a phone screen.
  const spread=neighbors.length===1?.26:neighbors.length===2?.59:1;
  const lane=(p.slot-2)*width*spread;
  const forward=clamp(dist-16+(p.slot%2?-2.6:1.2)+role.orbit,-6,8);
  const targetX=70+ux*forward+uz*lane;
  const targetZ=uz*forward-ux*lane;
  const dx=player.x-pos.x,dz=player.z-pos.z;
  const gap=Math.hypot(dx,dz)||.01;
  const away=clamp((8-gap)*1.7,0,9);
  const sway=p.side*(p.dodge>0 ? 9.8 : role.speed*.91);
  let vx=(targetX-pos.x)*1.05 + sway*uz - away*dx/gap;
  let vz=(targetZ-pos.z)*.85 - sway*ux - away*dz/gap;
  // Leave a blocked lane, even if the player stays behind the same block.
  const from={x:pos.x,y:1.37,z:pos.z}, to={x:player.x,y:1.12,z:player.z};
  if(blocked(from,to,walls,.08)){
    const escape=lane<0?1:-1;
    vx+=uz*escape*5;vz-=ux*escape*5;
  }
  for(const other of neighbors) {
    if(other===bot)continue;
    const x=pos.x-other.pos.x,z=pos.z-other.pos.z;
    const len=Math.hypot(x,z);
    if(len<2.8 && len>.001) {
      const k=(2.8-len)*2.7/len;
      vx+=x*k;vz+=z*k;
    }
  }
  const speed=p.charge>0?.36:p.dodge>0?8.2:role.speed+.33*(wave-1);
  const scale=Math.min(1,speed/(Math.hypot(vx,vz)||1));
  const blend=1-Math.exp(-dt*(p.dodge>0?16:7));
  p.vx+=(vx*scale-p.vx)*blend;p.vz+=(vz*scale-p.vz)*blend;
  pos.x+=p.vx*dt;pos.z+=p.vz*dt;
  for(const wall of walls){
    const x=pos.x-wall.position.x,z=pos.z-wall.position.z;
    const ox=wall.scale.x/2+.86-Math.abs(x),oz=wall.scale.z/2+.86-Math.abs(z);
    if(ox<=0||oz<=0)continue;
    if(ox<oz) {pos.x+=x<0?-ox:ox;p.vx=0;}
    else {pos.z+=z<0?-oz:oz;p.vz=0;}
  }
  const r=Math.hypot(pos.x-70,pos.z);
  if(r>19.2) {pos.x=70+(pos.x-70)*19.2/r;pos.z*=19.2/r;}
}

// Lock in a point at the start of the cue. Moving after the cue dodges a pulse.
export function beginCharge(bots,player,velocity,walls,wave) {
  let chosen,top=-Infinity;
  for(const bot of bots){
    const {pilot:p,pos}=bot;
    if(p.cool>0||p.charge>0||p.dodge>0)continue;
    const distance=Math.hypot(pos.x-player.x,pos.z-player.z);
    if(distance<2 || distance>37 || blocked({x:pos.x,y:1.37,z:pos.z},
      {x:player.x,y:1.12,z:player.z},walls,.09))continue;
    const priority=Math.min(-p.cool,5)+2-distance*.08+(p.role==="warden"?1.35:0);
    if(priority>top){top=priority;chosen=bot;}
  }
  if(!chosen)return null;
  const p=chosen.pilot;
  p.charge=ROLES[p.role].windup;
  const lead=[0,.18,.34,.49][wave-1];
  p.target={x:player.x+clamp(velocity.x*lead,-3,3),y:1.12,z:player.z+clamp(velocity.z*lead,-3,3)};
  return chosen;
}

export function finishCharge(p,count,wave) {
  p.charge=0;p.target=null;
  p.cool=count>1?1.65+beat(wave):.36;
  p.side*=-1;
}

// Older free-roaming versions could clear the twenty ids in any order. A
// normal partial wave keeps the same enemy types after a page reload.
export function waveRoster(obstacles,cleared) {
  const start=5*Math.floor(cleared.size/5);
  const count=5-cleared.size%5;
  const remaining=obstacles.map((info,index)=>({info,index})).filter(b=>!cleared.has(b.info.id)).slice(0,count);
  const consecutive=remaining.every(b=>b.index>=start && b.index<start+5);
  return remaining.map(({info,index},i)=>({info,slot:consecutive ? index-start : i}));
}
