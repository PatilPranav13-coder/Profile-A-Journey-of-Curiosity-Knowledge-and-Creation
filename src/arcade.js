import { bevel, finish, halo } from "./surfaces.js?v=7";
import { buildDrone, arenaDetail } from "./drones.js?v=7";
import { ROLES, makePilot, evade, moveBot, beginCharge, finishCharge, blocked, beat, roleFor, waveRoster } from "./brains.js?v=7";
import { chime } from "./challenges.js?v=8";

// The practice mode keeps its own progress. A replay never changes the saved run.
export function createArcade({THREE, root, camera, player, box, material, addMesh, dispose, cover,
  obstacles, cleared, ray, remove, report, resetPosition}) {
  const $=id=>document.getElementById(id);
  const glow=color=>new THREE.MeshBasicMaterial({color});
  const neon=glow(0x6bfff1), gold=glow(0xffbf54), rose=glow(0xff477a);
  const navy=material(0x18203f,.51,.35), panel=material(0x384572,.37,.41);
  finish(THREE,panel,"metal",1,1,.008);
  finish(THREE,navy,"metal",1,1,.008);
  const white=finish(THREE,material(0xe6ebff,.35,.27),"metal");
  const visuals=new THREE.Group();
  root.add(visuals);
  arenaDetail(THREE,visuals,box,cover);
  const stageLight=new THREE.HemisphereLight(0xd8efff,0x948bff,1.7);
  const rimLight=new THREE.DirectionalLight(0xffdbed,1.2);
  rimLight.position.set(70,11,12);
  rimLight.target.position.set(70,0,0);
  visuals.add(stageLight,rimLight,rimLight.target);
  // Pulsing floor markings and the luminous walls of a floating amphitheatre.
  for(let n=0;n<32;n++){
    const side=new THREE.Group(), a=n*Math.PI/16;
    side.position.set(70+Math.sin(a)*27,0,Math.cos(a)*27);
    side.rotation.y=a;
    visuals.add(side);
    const h=4.8+(n%4===0?4:n%2===0?2:.4);
    box(side,0,h/2-.15,0,5.42,h,1.7,navy);
    box(side,0,h/2,-.91,4.96,h-.8,.16,panel);
    box(side,0,h-.39,-1,5,.1,.18,n%4===0?rose:neon);
    box(side,-2.45,h/2,-1,.065,h,.12,neon);
    if(!(n%2)) box(side,0,h+2,0,.18,4,.18,gold);
  }
  const ring=(r,y,width,mat)=>{
    const hoop=new THREE.RingGeometry(r-width,r,96);
    addMesh(visuals,hoop,mat,[70,y,0],null,[-Math.PI/2,0,0]);
  };
  for(const r of [4,4.23,10.25,19.7,21.3,24.6])ring(r,.012,r===4?.16:.048,r===21.3?rose:neon);
  for(let i=-8;i<=8;i++){
    const d=Math.sqrt(24*24-i*i*7.84)*2;
    box(visuals,70+i*2.8,-.02,0,.023,.017,d,panel);
    box(visuals,70,-.02,i*2.8,d,.017,.023,panel);
  }
  // A floating arcade blaster with a glowing power cell in camera space.
  const blaster=new THREE.Group();
  root.add(blaster);
  const slab=(x,y,z,w,h,d,m)=>addMesh(blaster,bevel(THREE,w,h,d,.032),m,[x,y,z]);
  slab(0,-.11,.045,.107,.245,.118,navy);
  slab(0,0,-.092,.186,.169,.48,navy);
  slab(0,.071,-.117,.208,.06,.35,white);
  slab(0,.11,-.12,.092,.02,.264,panel);
  slab(0,.123,-.075,.032,.01,.158,neon);
  slab(0,-.014,.153,.147,.091,.016,panel);
  for(let i=-1;i<=1;i++)slab(i*.039,-.008,.167,.022,.05,.01,neon);
  for(const sign of [-1,1]){
    slab(sign*.093,.005,-.12,.027,.125,.31,panel);
    for(let j=0;j<4;j++)slab(sign*.108,.011,-.217+j*.05,.008,.066,.021,gold);
  }
  for(const [z,r,t,m] of [[-.36,.086,.115,neon],[-.42,.102,.064,white],[-.474,.078,.062,navy],[-.513,.065,.019,neon]]){
    addMesh(blaster,new THREE.CylinderGeometry(r,r,t,12),m,[0,0,z],null,[Math.PI/2,0,0]);
  }
  const flash=addMesh(blaster,new THREE.IcosahedronGeometry(.11,0),gold,[0,0,-.6]);
  flash.visible=false;
  const bots=[], effects=[], bolts=[];
  const sideCues=[$("turnLeft"),$("turnRight")];
  const projected=new THREE.Vector3();
  const cameraSpace=new THREE.Vector3();
  function updateCues(){
    let outside=0,danger=0;
    for (const bot of bots) {
      cameraSpace.copy(bot.pos).setY(1.42).applyMatrix4(camera.matrixWorldInverse);
      projected.copy(cameraSpace).applyMatrix4(camera.projectionMatrix);
      if(cameraSpace.z<0 && Math.abs(projected.x)<1 && Math.abs(projected.y)<1)continue;
      const bit=cameraSpace.x<0?1:2;
      outside|=bit;
      if(bot.pilot.charge>0)danger|=bit;
    }
    sideCues.forEach((cue,i)=>{
      const flag=1<<i;
      if(cue.hidden===Boolean(outside&flag))cue.hidden=!(outside&flag);
      cue.classList.toggle("warn",Boolean(danger&flag));
    });
  }
  const sparkGeo=new THREE.OctahedronGeometry(1);
  const beamGeo=new THREE.CylinderGeometry(1,1,1,7);
  const axis=new THREE.Vector3(0,1,0), aim=new THREE.Vector3(), muzzle=new THREE.Vector3();
  const tint=new THREE.Vector3(), origin=new THREE.Vector3();
  const previous=player.position.clone(), motion={x:0,z:0};
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time=0,delay=0,shield=5,score=0,chain=0,last=-10,invincible=0,recoil=0,wave=0,cooldown=0;
  let best=0;
  try {best=Number(localStorage.getItem("pranav-arcade-best")) || 0;} catch {}
  function stats(){
    const lines=["♥".repeat(shield)+"♡".repeat(5-shield),"WAVE "+wave+" / 4",score+" PTS",chain>1?"×"+chain+" STREAK":"BEST "+best];
    for(const [i,id] of ["shield","wave","score","combo"].entries())$(id).textContent=lines[i];
  }
  function bot(info,slot) {
    const role=roleFor(wave,slot),pilot=makePilot(role,slot);
    const model=buildDrone(THREE,root,role,innerWidth<650);
    model.rig.name=info.name;
    const pos=model.rig.position;
    const spacing=Math.min(4.4,Math.max(2.35,camera.aspect*5.5));
    pos.set(70+(slot-2)*spacing,0,5-(slot%2)*5-wave*.58);
    model.rig.rotation.y=Math.atan2(player.position.x-pos.x,player.position.z-pos.z);
    bots.push({...model,pos,info,pilot,hp:ROLES[role].hp});
  }

  function releaseBolt(b) {
    b.mesh.removeFromParent();
    b.glow.material.dispose();
  }
  function clearAttacks(){
    bolts.forEach(releaseBolt);
    bolts.length=0;
    for(const b of bots)finishCharge(b.pilot,bots.length,wave);
    previous.copy(player.position);motion.x=motion.z=0;
    for(const cue of sideCues)cue.hidden=true;
    $("game").classList.remove("charging");
    $("pulseWarning").hidden=true;
  }
  function nextWave(){
    clearAttacks();
    wave=Math.floor(cleared.size/5)+1;
    for(const {info,slot} of waveRoster(obstacles,cleared))bot(info,slot);
    delay=wave===1?1.26:.86;
    stats();
    report(["","SCOUTS  ·  DODGE ON GOLD","SKATERS  ·  WATCH THE DASH","GUARDS  ·  BREAK THE RINGS","WARDEN  ·  TRIPLE PULSE"][wave]);
  }
  function burst(p,mat,count){
    for(let i=0;i<(reduced?2:count);i++){
      const mesh=new THREE.Mesh(sparkGeo,mat);
      mesh.position.copy(p);
      const velocity=new THREE.Vector3(Math.random()-.5,Math.random()-.25,Math.random()-.5).multiplyScalar(7);
      visuals.add(mesh);
      effects.push({mesh,velocity,life:.39});
    }
  }
  function beam(from,to){
    const mesh=new THREE.Mesh(beamGeo,neon);
    mesh.position.lerpVectors(from,to,.5);
    mesh.quaternion.setFromUnitVectors(axis,tint.subVectors(to,from).normalize());
    mesh.scale.set(.021,from.distanceTo(to),.021);
    visuals.add(mesh);effects.push({mesh,life:.088});
  }
  function fire(point){
    if(cooldown>0 || !bots.length)return;
    cooldown=.145;
    recoil=1;
    chime(740,120,.13,"triangle");
    ray.near=.1;ray.far=40;
    ray.setFromCamera(point,camera);
    const impact=ray.intersectObjects([...cover,...bots.map(bot=>bot.hit)],false)[0];
    const end=impact?.point || ray.ray.at(34,aim);
    flash.getWorldPosition(muzzle);
    beam(muzzle,end);
    flash.visible=true;
    if(!impact){
      for(const b of bots) {
        if(ray.ray.distanceSqToPoint(tint.copy(b.pos).setY(1.42))<5)evade(b,b.pos.x);
      }
      return;
    }
    const target=bots.find(bot=>bot.hit===impact.object);
    burst(end,target?gold:neon,target?14:5);
    if(!target)return;
    const marker=$("hitMarker");
    marker.hidden=false;
    marker.textContent=target.info.name+"  ·  "+(target.hp>1?"ARMOR −1":"+"+100*(time-last<3?Math.min(chain+1,8):1));
    marker.dataset.until=String(time+.72);
    if(--target.hp>0) {
      target.hitFlash();
      evade(target,end.x);
      chime(480,940);
      return;
    }
    chain=time-last<3?Math.min(chain+1,8):1;
    score+=chain*100;last=time;
    if(score>best){
      best=score;
      try{localStorage.setItem("pranav-arcade-best",String(score));}catch{}
    }
    stats();
    chime(430,1090,.25);
    for(const b of bots)if(b!==target && b.pos.distanceTo(target.pos)<5)evade(b,target.pos.x);
    target.rig.removeFromParent();dispose(target.rig);
    bots.splice(bots.indexOf(target),1);
    remove(target.info.id);
    if(!bots.length && cleared.size<obstacles.length)nextWave();
  }
  function reset(){
    resetPosition();
    clearAttacks();
    invincible=2.5;
    delay=2;
  }
  function tick(dt,walking){
    time+=dt;
    invincible-=dt;cooldown-=dt;delay-=dt;
    recoil=Math.max(0,recoil-dt*7.5);
    flash.visible=recoil>.55;
    if(time>Number($("hitMarker").dataset.until))$("hitMarker").hidden=true;
    if(chain && time-last>=3){chain=0;stats();}
    const bob=walking&&!reduced?Math.sin(time*11)*.012:0;
    const ratio=Math.min(1,camera.aspect);
    blaster.scale.setScalar(.68*ratio+.14);
    blaster.position.set(.225*ratio,-.215+bob,-.69+recoil*.052);
    blaster.position.applyQuaternion(camera.quaternion).add(camera.position);
    blaster.quaternion.copy(camera.quaternion);
    blaster.rotateY(.18*ratio);
    blaster.rotateX(.066+recoil*(reduced?0:.08));
    blaster.updateMatrixWorld();
    // Speed is sampled in simulation time. Resetting or teleporting cannot
    // produce an extreme prediction when the arena is resumed.
    if(dt>0){
      const blend=1-Math.exp(-dt*7);
      motion.x+=(Math.max(-7,Math.min(7,(player.position.x-previous.x)/dt))-motion.x)*blend;
      motion.z+=(Math.max(-7,Math.min(7,(player.position.z-previous.z)/dt))-motion.z)*blend;
    }
    previous.copy(player.position);
    let signals=0;
    for(const bot of bots) {
      const {pilot,pos,rig}=bot;
      moveBot(bot,bots,player.position,cover,wave,camera.aspect,dt);
      rig.rotation.y=Math.atan2(player.position.x-pos.x,player.position.z-pos.z);
      if(pilot.charge>0) {
        pilot.charge-=dt;
        if(pilot.charge<=0) {
          const start=origin.set(pos.x,1.37,pos.z);
          if(!blocked(start,pilot.target,cover,.09)) {
            const count=ROLES[pilot.role].pulses;
            for(let i=0;i<count;i++){
              const mesh=new THREE.Mesh(sparkGeo,rose);
              mesh.scale.setScalar(.31);
              mesh.position.copy(start);
              const glow=halo(THREE,mesh,0,0,0,0xff477a,5.4,.85);
              glow.renderOrder=2;
              const velocity=new THREE.Vector3().copy(pilot.target).sub(start).normalize();
              velocity.applyAxisAngle(axis,(i-(count-1)*.5)*.195).multiplyScalar(7.3+wave*1.37);
              visuals.add(mesh);
              bolts.push({mesh,velocity,life:5,glow});
            }
            chime(330,96,.18,"triangle");
          }
          finishCharge(pilot,bots.length,wave);
        } else signals++;
      }
      bot.update(time,dt,pilot,bot.hp);
    }
    if(delay<=0 && bots.length && signals<(wave===4?2:1)) {
      const active=beginCharge(bots,player.position,motion,cover,wave);
      if(active) {
        chime(535,765,.19);
        signals++;
        delay=beat(wave);
      } else delay=.14;
    }
    updateCues();
    $("game").classList.toggle("charging",signals>0);
    $("pulseWarning").hidden=signals===0;
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i],p=b.mesh.position;
      b.mesh.rotation.y+=dt*6;
      const before=origin.copy(p);
      p.addScaledVector(b.velocity,dt);
      const stopped=blocked(before,p,cover,.11);
      const collision=Math.hypot(p.x-player.position.x,p.z-player.position.z)<.88;
      if(!stopped&&!collision&&(b.life-=dt)>0)continue;
      releaseBolt(b);bolts.splice(i,1);burst(p,rose,4);
      if(stopped || !collision || invincible>0)continue;
      shield--;chain=0;invincible=.8;
      chime(175,54,.26,"triangle");
      $("game").classList.add("bumped");
      if(shield===0){
        shield=5;
        score=Math.max(0,score-150);
        reset();report("SHIELD RESTORED  ·  −150 PTS");
        stats();
        break;
      }
      stats();
    }
    if(invincible<.48 || invincible>1)$("game").classList.remove("bumped");
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i];
      f.life-=dt;
      if(f.life<=0){f.mesh.removeFromParent();effects.splice(i,1);continue;}
      if(f.velocity){
        f.mesh.position.addScaledVector(f.velocity,dt);
        f.velocity.y-=12*dt;f.mesh.scale.setScalar(f.life*.4);
      }
    }
  }
  nextWave();
  return {tick,fire,reset,dispose(){
    clearAttacks();
    $("game").classList.remove("bumped");
    $("hitMarker").hidden=true;
    sparkGeo.dispose();beamGeo.dispose();
  }};
}
