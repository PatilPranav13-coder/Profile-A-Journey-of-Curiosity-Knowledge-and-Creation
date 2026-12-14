import { chime } from "./challenges.js?v=6";

// The practice mode keeps its own progress. A replay never changes the saved run.
export function createArcade({THREE, root, camera, player, box, material, addMesh, dispose, cover,
  obstacles, cleared, ray, remove, report, resetPosition}) {
  const $=id=>document.getElementById(id);
  const glow=color=>new THREE.MeshBasicMaterial({color});
  const neon=glow(0x6bfff1), gold=glow(0xffbf54), rose=glow(0xff477a);
  const navy=material(0x18203f,.51,.35), panel=material(0x384572,.37,.41);
  const white=material(0xe6ebff,.44,.18);
  const visuals=new THREE.Group();
  root.add(visuals);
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
  const slab=(x,y,z,w,h,d,m)=>box(blaster,x,y,z,w,h,d,m);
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
  const sparkGeo=new THREE.OctahedronGeometry(1);
  const beamGeo=new THREE.CylinderGeometry(1,1,1,7);
  const axis=new THREE.Vector3(0,1,0), aim=new THREE.Vector3(), muzzle=new THREE.Vector3();
  const tint=new THREE.Vector3(), forward=new THREE.Vector3();
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time=0,delay=0,shield=5,score=0,chain=0,last=-10,invincible=0,recoil=0,wave=0,cooldown=0;
  let best=0;
  try {best=Number(localStorage.getItem("pranav-arcade-best")) || 0;} catch {}
  function stats(){
    const lines=["♥".repeat(shield)+"♡".repeat(5-shield),"WAVE "+wave+" / 4",score+" PTS",chain>1?"×"+chain+" STREAK":"BEST "+best];
    for(const [i,id] of ["shield","wave","score","combo"].entries())$(id).textContent=lines[i];
  }
  function bot(info,slot,total) {
    const rig=new THREE.Group();
    rig.name=info.name;
    root.add(rig);
    const shell=material([0x6355cb,0xc74756,0x714590,0xbc4069][wave-1],.4,.46);
    const dark=material(0x11172c,.48,.32);
    const eyes=glow(wave>2?0xffdb56:0xff587e);
    const armor=material(0xb8c8ff,.4,.36);
    const part=(x,y,z,w,h,d,m)=>box(rig,x,y,z,w,h,d,m);
    addMesh(rig,new THREE.CapsuleGeometry(.42,.62,4,8),shell,[0,1.20,0],[1.55,1.10,1.1]);
    part(0,1.28,.37,.84,.49,.21,dark);
    part(0,1.3,.49,.5,.18,.05,eyes);
    part(0,1.98,0,1.17,.77,.97,armor);
    part(0,2.01,.45,1.14,.44,.17,dark);
    part(0,2.02,.56,.85,.129,.06,eyes);
    part(0,2.43,0,.56,.16,.58,shell);
    for(const sign of [-1,1]){
      part(sign*.699,1.32,0,.35,.72,.54,shell);
      part(sign*.701,1.05,.12,.37,.19,.49,armor);
      part(sign*.4,.5,0,.29,.44,.4,dark);
      part(sign*.4,.32,0,.31,.09,.42,eyes);
      part(sign*.6,2.03,0,.115,.32,.48,shell);
    }
    // The hit volume moves with the robot. The name only appears in the HUD on a hit.
    const hit=part(0,1.34,0,innerWidth<650?2.15:1.85,2.48,1.21,new THREE.MeshBasicMaterial({visible:false}));
    const hp=wave>2?2:1;
    if(hp===2)part(0,2.74,0,1.03,.085,.11,eyes).name="charge";
    const pos=(slot-(total-1)/2);
    const spacing=Math.min(5,Math.max(2.45,camera.aspect*5.85));
    const x=70+pos*spacing, z=7-(slot%2)*6-wave*.7;
    rig.position.set(x,0,z);
    bots.push({rig,hit,info,x,z,hp,phase:slot*1.4,eyes});
  }
  function nextWave(){
    const remaining=obstacles.filter(item=>!cleared.has(item.id));
    wave=Math.floor(cleared.size/5)+1;
    const batch=remaining.slice(0,5-cleared.size%5);
    batch.forEach((info,i)=>bot(info,i,batch.length));
    delay=2.3;
    stats();
    report("WAVE "+wave+"  ·  "+(wave>2?"ARMOURED BOTS  ·  TWO HITS":"PULSE BOTS"));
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
    if(!impact)return;
    const target=bots.find(bot=>bot.hit===impact.object);
    burst(end,target?gold:neon,target?14:5);
    if(!target)return;
    const marker=$("hitMarker");
    marker.hidden=false;
    marker.textContent=target.info.name+"  ·  "+(target.hp===2?"SHIELD DOWN":"+"+100*(time-last<3?Math.min(chain+1,8):1));
    marker.dataset.until=String(time+.72);
    if(--target.hp>0) {
      target.eyes.color.setHex(0x65fffa);
      target.rig.getObjectByName("charge").visible=false;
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
    target.rig.removeFromParent();dispose(target.rig);
    bots.splice(bots.indexOf(target),1);
    remove(target.info.id);
    if(!bots.length && cleared.size<obstacles.length)nextWave();
  }
  function reset(){
    resetPosition();
    for(const b of bolts)b.mesh.removeFromParent();
    bolts.length=0;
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
    for(const bot of bots){
      const pos=bot.rig.position;
      pos.x=bot.x+Math.sin(time*(.8+wave*.18)+bot.phase)*1.22;
      pos.z=bot.z+Math.cos(time*.84+bot.phase)*1.5;
      pos.y=Math.sin(time*3+bot.phase)*.13+.12;
      bot.rig.rotation.y=Math.atan2(player.position.x-pos.x,player.position.z-pos.z);
    }
    if(delay<=0 && bots.length){
      const source=bots[Math.floor(Math.random()*bots.length)].rig;
      const mesh=new THREE.Mesh(sparkGeo,rose);
      mesh.scale.setScalar(.28);
      mesh.position.copy(source.position);mesh.position.y+=1.33;
      const v=forward.copy(player.position);v.y=1.15;
      const velocity=v.sub(mesh.position).normalize().multiplyScalar(5+wave*1.1);
      visuals.add(mesh);bolts.push({mesh,velocity,life:6});
      delay=2.2-wave*.28;
    }
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i],p=b.mesh.position;
      b.mesh.rotation.y+=dt*6;
      p.addScaledVector(b.velocity,dt);
      const blocked=cover.some(m=>Math.abs(p.x-m.position.x)<m.scale.x/2+.12 &&
        Math.abs(p.z-m.position.z)<m.scale.z/2+.12 && Math.abs(p.y-m.position.y)<m.scale.y/2+.12);
      const collision=Math.hypot(p.x-player.position.x,p.z-player.position.z)<.88;
      if(!blocked&&!collision&&(b.life-=dt)>0)continue;
      b.mesh.removeFromParent();bolts.splice(i,1);burst(p,rose,4);
      if(blocked || !collision || invincible>0)continue;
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
    $("game").classList.remove("bumped");
    $("hitMarker").hidden=true;
    sparkGeo.dispose();beamGeo.dispose();
  }};
}
