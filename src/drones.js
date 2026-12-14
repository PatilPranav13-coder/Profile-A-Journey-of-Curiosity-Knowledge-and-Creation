import { bevel, contact, finish, halo, texture } from "./surfaces.js?v=7";
import { ROLES } from "./brains.js?v=7";

export function buildDrone(T, root, role, compact) {
  const rig = new T.Group(), head = new T.Group(), body = new T.Group();
  const heavy = role==="warden", guard = heavy||role==="guard", swift=role==="skater";
  const hullColor=ROLES[role].shell;
  const std=(color,metalness=.36,roughness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const luminous=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const porcelain=std(0xd9eeff,.26), carbon=std(0x1e233c,.44), face=std(0x040824,.3,.18);
  const casing=finish(T,std(hullColor,.3,.35),"metal");
  const pulse=luminous(0xff607a), plasma=luminous(0x61faff), lamp=luminous(0xffffd6);
  const shape=(parent,geometry,mat,x,y,z)=>{
    const mesh=new T.Mesh(geometry,mat);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  const plate=(parent,m,x,y,z,w,h,d,r=.06)=>shape(parent,bevel(T,w,h,d,r),m,x,y,z);
  const pod=(parent,m,x,y,z,r)=>shape(parent,new T.SphereGeometry(r,14,9),m,x,y,z);
  const band=(p,m,x,y,z,r,thickness)=>shape(p,new T.TorusGeometry(r,thickness,7,28),m,x,y,z);
  root.add(rig);
  rig.add(body);
  body.add(head);
  head.position.y=2.02;
  // A floating ceramic mask with articulated fins and an inset luminous visor.
  const helmetWidth=heavy?1.52:guard?1.32:1.19;
  plate(head,guard?casing:porcelain,0,.02,0,helmetWidth,.8,.92,.22);
  plate(head,face,0,-.015,.406,helmetWidth*.88,.47,.35,.13);
  if(swift) {
    pod(head,pulse,0,0,.584,.16);
    pod(head,lamp,0,.03,.702,.065);
  } else for(const side of [-1,1]){
    const brow=plate(head,pulse,side*.219,.012,.59,.313,.101,.047,.021);
    brow.rotation.z=side*(guard?.36:.12);
  }
  plate(head,carbon,0,-.318,.382,.49,.14,.26);
  const ear=new T.CylinderGeometry(.19,.19,.134,12);
  for(const sign of [-1,1]) {
    const hub=shape(head,ear,carbon,sign*helmetWidth*.498,.015,.04);
    hub.rotation.z=Math.PI/2;
    const fin=plate(head,guard?porcelain:casing,sign*helmetWidth*.472,.295,-.05,.124,swift?.78:.51,.27);
    fin.rotation.z=-sign*(swift?.92:.29);
    fin.rotation.x=-.21;
  }
  if(heavy){
    const crown=band(head,lamp,0,.64,-.12,.61,.031);
    crown.rotation.x=Math.PI/2;
    plate(head,porcelain,0,.36,.32,.18,.55,.16).rotation.z=.78;
  }
  const core=shape(body,new T.CapsuleGeometry(.42,.54,4,10),carbon,0,1.186,0);
  core.scale.set(1.38,1.04,1.05);
  plate(body,casing,0,1.255,.035,1.1,.75,.86,.2);
  const lens=pod(body,pulse,0,1.28,.491,.197);
  lens.scale.z=.44;
  band(body,carbon,0,1.28,.515,.23,.055);
  band(body,porcelain,0,1.28,.54,.268,.019);
  const glow=halo(T,body,0,1.28,.68,0xff604f,.91,.5);
  const arms=[];
  for(const sign of [-1,1]){
    const side=new T.Group();
    side.position.set(.62*sign,1.38,.02);
    body.add(side);arms.push(side);
    plate(side,carbon,.075*sign,-.23,.04,.3,.73,.45,.125);
    const pauldrons=plate(side,guard?porcelain:casing,.123*sign,.03,0,guard?.57:.39,.49,.68,.122);
    pauldrons.rotation.z=-sign*.24;
    plate(side,casing,sign*.11,-.42,.09,.374,.345,.522,.075);
    plate(side,plasma,sign*.11,-.54,.097,.31,.095,.504,.034);
    if(guard || swift) {
      const wing=plate(side,casing,sign*.15,.3,-.35,swift?.21:.41,swift?1.18:.89,.18,.04);
      wing.rotation.z=-sign*(swift?1.18:.62);
    }
    const thruster=shape(body,new T.CylinderGeometry(.21,.15,.335,12),porcelain,sign*.277,.637,0);
    thruster.rotation.z=-sign*.19;
    shape(body,new T.CylinderGeometry(.134,.048,.27,12),plasma,sign*.267,.371,0);
    halo(T,body,sign*.267,.288,.035,0x50faff,.86,.84);
  }
  const health=[];
  for(let i=0;i<ROLES[role].hp-1;i++){
    const indicator=band(body,plasma,0,1.19+i*.22,0,1.038+i*.084,.024);
    indicator.rotation.x=Math.PI/2;
    health.push(indicator);
  }
  if(heavy)body.scale.setScalar(1.16);
  const cue=band(body,lamp,0,1.46,.01,1.27,.034);
  cue.visible=false;
  const shadow=contact(T,rig,0,.016,0,3.65,2.62,.78);
  // A soft pool of engine light stays on the floor under the hovering model.
  const pool=shape(rig,new T.PlaneGeometry(2.4,1.74),new T.MeshBasicMaterial({
    map:texture(T,"halo"),color:0x27c7ea,blending:T.AdditiveBlending,
    opacity:.57,depthWrite:false,transparent:true}),0,.021,0);
  pool.rotation.x=-Math.PI/2;
  const hit=shape(rig,new T.BoxGeometry(heavy?2.5:(compact?2.19:1.89),heavy?3.01:2.56,1.38),
    new T.MeshBasicMaterial({visible:false}),0,heavy?1.68:1.42,0);
  let stagger=0;
  const motion=matchMedia("(prefers-reduced-motion: reduce)").matches?.22:1;
  function update(t,dt,pilot,hp) {
    stagger=Math.max(0,stagger-dt*4);
    const charge=pilot.charge>0 ? 1-pilot.charge/ROLES[role].windup : 0;
    const oscillation=Math.sin(3*t+pilot.slot*1.27)*motion;
    body.position.y=.11+.107*oscillation;
    body.rotation.z=-motion*.035*(pilot.vx*Math.cos(rig.rotation.y)-pilot.vz*Math.sin(rig.rotation.y));
    head.rotation.y=.14*Math.sin(2.3*t+pilot.slot)*motion;
    head.rotation.x=.22*stagger-.15*charge;
    for(const arm of arms)arm.rotation.x=-.13-.16*oscillation-charge*.96;
    pulse.color.setHex(stagger>0?0xffffff:charge>0?0xffd245:0xff3757);
    for(let i=0;i<health.length;i++)health[i].visible=hp>i+1;
    cue.visible=pilot.charge>0;
    cue.scale.setScalar(1.29-.79*charge);
    glow.material.color.copy(pulse.color);
    glow.scale.setScalar(1.1+charge*2.1);
    glow.material.opacity=.48+.4*charge;
    shadow.material.opacity=.72-.1*oscillation;
  }
  return {rig,hit,update,hitFlash(){stagger=1;}};
}

// The rim consists of repeated architectural panels and one skyline draw call.
export function arenaDetail(T, root, box, cover) {
  const neon=new T.MeshBasicMaterial({color:0x58e1f9,toneMapped:false});
  const coral=new T.MeshBasicMaterial({color:0xfa437b,toneMapped:false});
  const steel=finish(T,new T.MeshStandardMaterial({color:0x65739e,roughness:.49,metalness:.37}),"metal");
  const dark=new T.MeshStandardMaterial({color:0x202344,roughness:.54,metalness:.32});
  const sunset=new T.Color(0xff744e);
  const position=new T.Object3D();
  const city=new T.InstancedMesh(new T.BoxGeometry(),dark,68);
  const signs=new T.InstancedMesh(new T.BoxGeometry(),neon,68);
  for(let i=0;i<68;i++){
    const a=i*2.3999632, radius=39+i%12, h=7+12*Math.abs(Math.sin(i*28.23))+(i%7===0?8:0);
    position.position.set(70+radius*Math.sin(a),h/2-1,radius*Math.cos(a));
    position.rotation.y=a;
    position.scale.set(1.8+i%3,h,3);position.updateMatrix();
    city.setMatrixAt(i,position.matrix);
    position.position.y=h-1;position.scale.set(1.9+i%3,.22,3.15);position.updateMatrix();
    signs.setMatrixAt(i,position.matrix);
    signs.setColorAt(i,i%3?new T.Color(0x6daeff):sunset);
  }
  root.add(city,signs);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, p=new T.Group();
    p.position.set(70+25.8*Math.sin(a),0,25.8*Math.cos(a));
    p.rotation.y=a;root.add(p);
    const h=i%3===0?11.8:7.9;
    const color=i%3?neon:coral;
    box(p,0,h/2,-.45,1.82,h,1.09,steel);
    box(p,0,h/2,-1.01,.91,h-.46,.1,dark);
    box(p,0,h/2,-1.1,.24,h-.67,.1,color);
    box(p,0,h-.6,-.47,2.46,.62,1.73,dark);
    box(p,0,h-.6,-1.35,2.14,.25,.16,color);
    halo(T,p,0,h-.64,-1.61,i%3?0x65dbff:0xff5687,6,.58);
  }
  for (let i=0;i<cover.length;i+=2) {
    const m=cover[i],{x,z}=m.position,w=m.scale.x;
    contact(T,root,x,.006,z,w*1.6,4.8,.74);
    for (const sign of [-1,1]) {
      box(root,x+sign*(w/2-.21),m.position.y,z,.275,m.scale.y+.1,m.scale.z+.14,dark);
      box(root,x+sign*(w/2-.21),m.position.y,z,.102,.55,m.scale.z+.16,neon);
    }
  }
  for(let row=0;row<3;row++){
    const ring=new T.Mesh(new T.TorusGeometry(29+row*1.1,row===1?.13:.055,6,96),row===1?coral:neon);
    ring.position.set(70,11.5+row*.41,0);
    ring.rotation.x=Math.PI/2;root.add(ring);
  }
  const emblem=new T.Group();
  emblem.position.set(70,8,-24);root.add(emblem);
  for(let i=0;i<3;i++){
    const accent=new T.Mesh(new T.TorusGeometry(2.42+i*.34,.071,7,54),i===1?neon:coral);
    emblem.add(accent);
  }
  const tile=new T.Mesh(new T.OctahedronGeometry(1.76),neon);
  tile.scale.x=.69;emblem.add(tile);
  halo(T,emblem,0,0,1.9,0x28eeff,8,.62);
}
