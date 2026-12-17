import { createStars } from "./scenery.js?v=7";
import { finish,halo,contact } from "./surfaces.js?v=7";
import { chime } from "./challenges.js?v=9";
import { buildRoute, gateResult, jumpHeight, PER_SECTION, SECTIONS, skywayActiveState } from "./trials.js?v=10";

const $=id=>document.getElementById(id);

// The same controls, timing and reward checks drive both renderers.
export function skyRun(T,renderer,avatar,checkpoint,bank,dispose){
  const route=buildRoute(),count=route.length;
  const view=renderer.sky?null:skyView(T,renderer,avatar,route,checkpoint,dispose);
  let index=checkpoint*PER_SECTION, travel=index*14, lane=0,x=0,elapsed=0,
    airborne=2,flying=0,streak=0,score=0,active=false,easy=false,misses=0,burst=-1;
  const hud=$("runHud"),start=$("runStart"),cue=$("runCue"),jump=$("runJump");
  function refresh(){
    $("runStage").textContent="SECTOR 0"+(1+Math.floor(index/PER_SECTION))+" / 0"+SECTIONS;
    $("runTally").textContent=(index%PER_SECTION)+" / 4 STARS";
    $("runScore").textContent=score+" PTS  ·  "+streak+" STREAK";
    start.textContent=active?"Pause":travel>0?"Resume":"Start run";
    start.dataset.run=active?"pause":"start";
    hud.dataset.state=active?"running":"ready";
    hud.dataset.gate=String(index);
    hud.dataset.lane=String(lane);
    if(route[index])cue.textContent=direction(route[index])+(route[index].high?"  ·  HIGH":"");
    $("runPace").textContent=easy?"Cruise":"Sprint";
    $("runPace").setAttribute("aria-label",easy?"Cruise speed. Switch to Sprint":"Sprint speed. Switch to Cruise");
    $("runPace").setAttribute("aria-pressed",String(easy));
  }
  function direction(gate){
    return ["← LEFT","◆ CENTER","RIGHT →"][gate.lane+1];
  }
  function act(action){
    if(action==="start" || action==="pause"){
      active=skywayActiveState(active,action);refresh();return;
    }
    if(action==="pace"){
      easy=!easy;
      if(!active)$("runHelp").textContent=easy
        ?"Cruise gives you more time to steer and jump."
        :"Sprint for a faster run. Jump when the button turns gold.";
      refresh();return;
    }
    if(action==="left"||action==="right"){
      lane=Math.max(-1,Math.min(1,lane+(action==="right"?1:-1)));
      chime(255,330,.08);
    }
    if(active && action==="jump" && airborne>=1){airborne=0;chime(330,840,.27);}
  }
  function pause(){active=false;refresh();}
  function tick(dt){
    elapsed+=dt;
    const gate=route[index];
    const speed=(8.3+.66*Math.floor(index/PER_SECTION))*(easy?.66:1);
    if(active){
      travel+=speed*dt;
      airborne+=dt*(easy?.76:1);
    }
    const lift=jumpHeight(airborne);
    x+=Math.max(-dt*17,Math.min(dt*17,lane*2.5-x));
    const distance=gate.distance-travel;
    const urgent=gate.high && distance/speed<(easy?1.06:.78) && active;
    jump.classList.toggle("hot",urgent);
    const label=urgent && airborne>=1?"↑ Jump now":"↑ Jump";
    if(jump.textContent!==label)jump.textContent=label;
    const message=direction(gate)+(gate.high?(urgent?"  ·  JUMP NOW":"  ·  HIGH"):"");
    if(message!==cue.textContent)cue.textContent=message;
    if(hud.dataset.lane!==String(lane))hud.dataset.lane=String(lane);
    if(active && distance<=0){
      // Give a late jump the first tenth of a second of lift as the
      // front of the avatar reaches the bar, including on slow touch screens.
      const result=gateResult(gate,x,jumpHeight(Math.max(.11,airborne)));
      if(result!=="clear"){
        streak=0;misses++;travel=gate.distance-11;airborne=2;active=false;
        $("runHelp").textContent=(result==="lane"?"Missed the ring. Line up with the star.":"Jump when the button glows gold.")+
          (misses>=2&&!easy?" Try Cruise for more time.":"");
        refresh();chime(275,89,.36);
      }else{
        streak++;score+=100+20*Math.min(streak-1,6);
        view?.hide(index);burst=0;flying=x;
        index++;
        chime(495+streak*28,1360,.29);
        if(index%PER_SECTION===0) {
          const section=index/PER_SECTION;
          bank(section);
          if(index===count)return;
        }
        refresh();
      }
    }
    if(burst>=0)burst+=dt;
    const state={index,travel,x,lift,elapsed,burst,active,lane,airborne,flying};
    if(view)view.draw(state);
    else renderer.sky(route,state);
    if(burst>=.56)burst=-1;
  }
  $("runHelp").textContent="Collect 20 gold stars across five sectors. Change lanes and jump over gold bars.";
  refresh();
  return {act,pause,tick,dispose(){view?.dispose();}};
}

function skyView(T,renderer,avatar,route,checkpoint,dispose){
  const quiet=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const {player,rig,limbs}=avatar;
  const stage=new T.Scene(), camera=new T.PerspectiveCamera(57,1,.08,200);
  const count=route.length, length=route[count-1].distance+24;
  const ambient=new T.HemisphereLight(0xfff4da,0x94a6ed,2.4);
  const sun=new T.DirectionalLight(0xffd6a0,2.35);
  sun.position.set(-15,24,8);
  stage.add(ambient,sun,player);
  player.rotation.set(0,Math.PI,0);player.visible=true;
  const sky=new T.Mesh(new T.SphereGeometry(153,36,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{night:{value:0}},
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 dir;
      uniform float night;
      void main(){
        vec3 r=normalize(dir);
        float up=smoothstep(-.17,.36,r.y);
        vec3 day=mix(vec3(1.,.54,.29),vec3(.095,.39,.81),up);
        vec3 dark=mix(vec3(.32,.111,.34),vec3(.009,.014,.096),up);
        vec2 uv=vec2(atan(r.x,r.z),asin(clamp(r.y,-1.,1.)))*90.;
        float random=fract(sin(dot(floor(uv),vec2(45.22,13.14)))*4792.);
        float stars=smoothstep(.94,1.,random)*(1.-smoothstep(.01,.15,length(fract(uv)-.5)));
        vec3 color=mix(day,dark+stars*.95,night);
        float light=max(0.,dot(r,normalize(vec3(-.24,.058,-1.))));
        vec3 glow=mix(vec3(1.,.73,.26),vec3(.57,.84,1.),night);
        color+=glow*.39*pow(light,60.);
        vec3 disc=mix(vec3(1.,.7,.28),vec3(.71,.86,1.),night);
        color=mix(color,disc+smoothstep(-.04,.17,r.y)*.31,smoothstep(.995,.9956,light));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-2;stage.add(sky);
  stage.fog=new T.FogExp2(0xffd9b4,.019);
  const mat=(color,metalness=.08,roughness=.64)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const gold=lit(0xffd064),aqua=lit(0x48ffee),rose=lit(0xff4770);
  const ink=finish(T,mat(0x2a3a66,.38,.39),"metal"),bronze=mat(0xb97737,.32);
  const stone=finish(T,mat(0xffedcc,.15),"paving",1,28,.01);
  const block=new T.BoxGeometry(1,1,1);
  const add=(geo,m,x,y,z,parent=stage)=>{
    const o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o;
  };
  const bar=(x,y,z,w,h,d,m,p)=>{const o=add(block,m,x,y,z,p);o.scale.set(w,h,d);return o;};
  function batch(geometry,material,transforms){
    const mesh=new T.InstancedMesh(geometry,material,transforms.length), node=new T.Object3D();
    transforms.forEach(([x,y,z,w,h,d,color,rot=0],i)=>{
      node.position.set(x,y,z);node.scale.set(w,h,d);node.rotation.y=rot;node.updateMatrix();
      mesh.setMatrixAt(i,node.matrix);
      if(color!=null)mesh.setColorAt(i,new T.Color(color));
    });
    mesh.computeBoundingSphere();stage.add(mesh);return mesh;
  }
  const mid=10-length/2;
  bar(0,-.56,mid,8.7,.91,length,ink);
  for(const lane of [-1,0,1]){
    bar(lane*2.5,-.086,mid,2.43,.172,length,stone);
    for(const side of [-1,1])bar(lane*2.5+side*1.15,.01,mid,.042,.015,length,bronze);
  }
  const posts=[],islands=[],caps=[],puffs=[],spires=[],lights=[];
  for(const side of [-1,1]){
    bar(4*side,.012,mid,.41,.22,length,ink);
    bar(3.87*side,.135,mid,.11,.04,length,aqua);
    for(let i=0;i<80;i++){
      const z=7-i*4;
      posts.push([side*4.04,.28,z,.26,.73,.37]);
      lights.push([side*4.04,.69,z,.24,.135,.32,0x74fff1]);
    }
    for(let i=0;i<37;i++){
      const z=8-i*8.4+side*1.31;
      const x=side*(12+5*Math.sin(i*4.1)+i%4*3);
      const y=-3+Math.sin(i*2.1+side)*3;
      const width=2.5+(i%4)*.43;
      islands.push([x,y-4,z,width,8,width,0x636487,i]);
      caps.push([x,y+.15,z,width*1.02,.73,width*1.02,i%2?0x88c48a:0x599c87,i]);
      for(let j=0;j<4;j++){
        const h=1.6+j*.69;
        spires.push([x+Math.cos(j*3.8)*1.56,y+h/2+.2,z+Math.sin(j*3.8)*1.62,.68,h,.68,j%2?0x205c65:0x31777b,j]);
      }
      if(i%3===0){
        bar(x,y+2.12,z,1.85,4.1,1.85,ink);
        bar(x,y+3.84,z,2,.69,2,gold);
        add(new T.ConeGeometry(1.94,2,4),bronze,x,y+5.18,z).rotation.y=Math.PI/4;
        halo(T,stage,x,y+4.3,z,0xffc96e,5,.47);
      }
    }
    for(let i=0;i<150;i++){
      puffs.push([side*(6+Math.abs(Math.sin(i*.93))*30),-8+(i%7)*.52,12-i*2.04,7+i%4,2.33,5,0xffffff,i]);
    }
  }
  batch(block,bronze,posts);
  batch(block,lit(0xffffff),lights);
  batch(new T.CylinderGeometry(1,.13,1,7),mat(0xffffff),islands);
  batch(new T.CylinderGeometry(1,1,1,7),mat(0xffffff),caps);
  batch(new T.ConeGeometry(1,1,7),mat(0xffffff),spires);
  const clouds=batch(new T.IcosahedronGeometry(1,1),mat(0xfff3df),puffs);
  const shadow=contact(T,stage,0,.03,0,2.35,1.76,.76);
  const ringGeo=new T.TorusGeometry(1.06,.072,9,42);
  const hoops=createStars(T,stage,count);
  const gates=route.map(({lane,high,distance},i)=>{
    const group=new T.Group();group.position.z=-distance;stage.add(group);
    const star=hoops[i];group.add(star);star.position.set(lane*2.5,high?2.68:1.42,0);
    add(ringGeo,high?gold:aqua,lane*2.5,star.position.y,0,group);
    for(let l=-1;l<=1;l++){
      const x=l*2.5;
      if(l!==lane || high){
        const h=l===lane?.72:1.62;
        bar(x,h*.5,0,2.31,h,.48,ink,group);
        const strip=l===lane?gold:rose;
        bar(x,h,0,2.34,.105,.51,strip,group);
        for(const sign of [-1,1]){
          const dash=bar(x+sign*.195,h*.59,.253,.54,.107,.036,strip,group);
          dash.rotation.z=-sign*(l===lane?.52:-.64);
        }
      }
    }
    if((i+1)%PER_SECTION===0){
      const arch=add(new T.TorusGeometry(4.54,.14,8,42,Math.PI),bronze,0,.2,-.4,group);
      add(new T.TorusGeometry(4.34,.055,8,42,Math.PI),aqua,0,.2,-.4,group);
      arch.name="Checkpoint";
    }
    group.visible=i>=checkpoint*PER_SECTION;
    return group;
  });
  const sparkGeo=new T.OctahedronGeometry(.112),sparks=[];
  for(let i=0;i<15;i++){
    const m=add(sparkGeo,i%2?gold:aqua,0,0,0);
    m.visible=false;sparks.push(m);
  }
  function draw({index,travel,x,lift,elapsed,burst,active,lane,airborne,flying}){
    for(let i=index;i<gates.length;i++){
      gates[i].visible=route[i].distance-travel<69;
      hoops[i].rotation.y=quiet?0:Math.sin(elapsed*2.8+i)*.57;
    }
    const gait=active?Math.sin(elapsed*13.6)*.64:0;
    player.position.set(x,.02,-travel);
    shadow.position.set(x,.031,-travel);
    shadow.material.opacity=.72-.18*lift;
    rig.position.y=jumpHeight(airborne)+Math.abs(gait)*.094;
    rig.rotation.z=quiet?0:(x-lane*2.5)*.064;
    limbs.forEach((o,i)=>o.rotation.x=(i===0||i===3?1:-1)*(airborne<1?.75:gait));
    if(burst>=0){

      sparks.forEach((o,i)=>{
        const angle=i*2.4;o.visible=burst<.56 && !quiet;
        o.position.set(flying+Math.cos(angle)*burst*5,1.7+Math.sin(angle)*burst*5,-travel-burst*2);
        o.scale.setScalar(Math.max(0,1-burst*1.77));
      });

    }
    const aspect=innerWidth/innerHeight;
    if(camera.aspect!==aspect){
      camera.aspect=aspect;camera.fov=aspect<.7?70:55;camera.updateProjectionMatrix();
    }
    const narrow=aspect<.74;
    camera.position.set(narrow?x*.18:x*.47,narrow?5.65:4.36,-travel+(narrow?10.6:6.92));
    camera.lookAt(narrow?x*.08:x*.18,1.37,-travel-5.7);
    sky.position.copy(camera.position);
    const night=document.documentElement.dataset.theme==="dark";
    sky.material.uniforms.night.value=night?1:0;
    stage.fog.color.setHex(night?0x52457c:0xffdabe);
    ambient.intensity=night?1.62:2.4;sun.intensity=night?1.44:2.35;
    clouds.material.color.setHex(night?0x777cab:0xfff3df);
    renderer.render(stage,camera);
  }
  return {draw,hide(i){gates[i].visible=false;},dispose(){
    player.removeFromParent();rig.position.y=rig.rotation.z=0;
    limbs.forEach(o=>o.rotation.x=0);
    dispose(stage);
  }};
}