import { bevel, contact, finish, halo, texture } from "./surfaces.js?v=7";

export function nightGlow(mat,intensity) {
  mat.userData.nightLight=intensity;
  mat.emissive.setHex(0xffb657);
  mat.emissiveIntensity=document.documentElement.dataset.theme==="dark"?intensity:.045;
  return mat;
}

// Batch the path lamps, flowerbeds and tufts into one draw per material.
export function promenade(T,scene,chapters) {
  const garden=new T.Group();
  garden.name="promenade";
  scene.add(garden);
  const item=new T.Object3D();
  const groups=new Map();
  const standard=(color,metalness=0,roughness=.8)=>new T.MeshStandardMaterial({color,metalness,roughness});
  function group(name,shape,mat){
    groups.set(name,{shape,mat,items:[]});
  }
  group("slate",new T.CylinderGeometry(.7,1,1,8),standard(0x384d5b,.26));
  group("brass",new T.CylinderGeometry(1,1,1,10),standard(0xe1ad5a,.52,.34));
  group("light",new T.CylinderGeometry(.78,1,1,8),nightGlow(standard(0xffda95),2.25));
  group("leaves",new T.IcosahedronGeometry(1,0),standard(0xffffff));
  group("lawn",new T.ConeGeometry(.8,1,4),standard(0xffffff));
  group("flowers",new T.IcosahedronGeometry(1,0),standard(0xffffff));
  group("shadow",new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture(T,"shadow"),color:0x0a1c23,
    transparent:true,opacity:.53,depthWrite:false}));
  let seed=187;
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
  for(const chapter of chapters) {
    const [cx,,cz]=chapter.position, angle=Math.atan2(cx,cz),s=Math.sin(angle),c=Math.cos(angle);
    function add(kind,x,y,z,w,h,d,shade,tilt=0) {
      item.position.set(s*z+c*x,y,c*z-s*x);
      item.rotation.set(kind==="shadow"?-Math.PI/2:0,kind==="shadow"?0:angle,tilt);
      item.scale.set(w,h,d);item.updateMatrix();
      groups.get(kind).items.push([item.matrix.clone(),shade]);
    }
    for(const side of [-1,1]){
      for(const z of [14.1,19.85]){
        const x=side*1.94;
        add("shadow",x,-.057,z,1.5,1.25,1);
        add("slate",x,.08,z,.28,.32,.28);
        add("brass",x,.244,z,.197,.052,.197);
        add("slate",x,.42,z,.134,.36,.134);
        add("light",x,.722,z,.164,.31,.164);
        add("brass",x,.895,z,.213,.056,.213);
        add("slate",x,.98,z,.223,.124,.223);
        add("brass",x,1.073,z,.049,.086,.049);
        halo(T,garden,s*z+c*x,.744,c*z-s*x,0xffc259,1.36,.48);
      }
      for(let i=0;i<170;i++){
        const z=13.9+rand()*7.1,x=side*(1.7+rand()*3.15);
        const h=.13+rand()*.23;
        add("lawn",x,h*.42-.075,z,.05,h,.05,[0x619441,0x4d7a49,0xbdc35a][i%3],rand()-.5);
        if(i%3===0) {
          const y=.16+rand()*.21;
          add("leaves",x,.034,z,.22,y,.24,i%2?0x396b52:0x54915e);
          add("flowers",x,y+.04,z,.075,.068,.076,[0xf7bb4d,0xff885d,0xffedd5][(i/3)%3]);
        }
      }
    }
  }
  for(const {shape,mat,items} of groups.values()){
    const instances=new T.InstancedMesh(shape,mat,items.length);
    items.forEach(([matrix,color],i)=>{
      instances.setMatrixAt(i,matrix);
      if(color)instances.setColorAt(i,new T.Color(color));
    });
    instances.computeBoundingSphere();
    garden.add(instances);
  }
}

export function dressPavilion(T,parent,{box,cylinder,material,addMesh}) {
  const teal=finish(T,material(0x194749,.53,.19),"metal");
  const brass=material(0xe7b668,.36,.44);
  const wood=finish(T,material(0x81432d),"bark");
  const light=nightGlow(material(0xffdd9a),2.1);
  const shadow=contact(T,parent,0,-.055,0,11.1,10.5,.57);
  shadow.receiveShadow=false;
  box(parent,0,2.74,1.79,5.17,.184,.13,wood);
  const heads=new T.InstancedMesh(new T.BoxGeometry(.099,.14,.25),brass,23);
  for(let i=0;i<23;i++)heads.setMatrixAt(i,new T.Matrix4().makeTranslation(-2.42+i*.22,2.745,1.83));
  parent.add(heads);
  for(const side of [-1,1]){
    const x=side*2.29;
    cylinder(parent,x,1.43,1.99,.097,.14,2.13,teal,12);
    cylinder(parent,x,.46,1.99,.189,.23,.24,brass,12);
    cylinder(parent,x,2.49,1.99,.24,.124,.28,brass,12);
    box(parent,x-side*.23,2.4,1.997,.61,.098,.088,teal).rotation.z=-side*.7;
    cylinder(parent,side*1.12,2.305,1.97,.09,.1,.27,light,8);
    cylinder(parent,side*1.12,2.56,1.97,.026,.026,.25,wood);
    halo(T,parent,side*1.12,2.3,2.03,0xffb24a,1.17,.48);
    box(parent,1.55*side,2.33,1.78,1.02,.094,.42,teal).rotation.x=.18;
  }
  const lintel=addMesh(parent,new T.TorusGeometry(.99,.072,8,36,Math.PI),brass,[0,1.566,2.014]);
  lintel.rotation.z=0;
  box(parent,0,2.513,2.025,.22,.22,.105,teal).rotation.z=Math.PI/4;
}

export function outfit(T,rig,{material,addMesh,box}){
  const cloth=finish(T,material(0x235170,.72),"fabric",2,2);
  const hide=finish(T,material(0x763e2a,.6),"fabric");
  const gold=material(0xf1bb54,.28,.42);
  const trim=material(0xafe5dc,.5);
  const rounded=(mat,x,y,z,w,h,d,r)=>addMesh(rig,bevel(T,w,h,d,r),mat,[x,y,z]);
  rounded(cloth,0,1.297,-.24,.565,.734,.302,.12);
  rounded(hide,0,1.161,-.38,.51,.275,.126,.068);
  rounded(cloth,0,1.478,-.324,.52,.237,.183,.072);
  rounded(hide,0,1.571,-.436,.117,.175,.026,.014);
  box(rig,0,1.493,-.455,.093,.066,.023,gold);
  for(const sign of [-1,1]){
    rounded(hide,sign*.185,1.22,-.45,.038,.34,.026,.012);
    rounded(gold,sign*.185,1.26,-.472,.058,.048,.023,.008);
    box(rig,sign*.243,1.574,-.052,.075,.33,.408,cloth);
  }
  const badge=addMesh(rig,new T.TorusGeometry(.084,.014,6,22),gold,[0,1.171,-.451]);
  badge.rotation.z=.32;
  box(rig,0,1.17,-.466,.04,.126,.017,trim).rotation.z=-.57;
  const roll=addMesh(rig,new T.CylinderGeometry(.076,.076,.634,12),trim,[0,1.688,-.29]);
  roll.rotation.z=Math.PI/2;
  for(const sign of [-1,1]){
    addMesh(rig,new T.CylinderGeometry(.081,.081,.047,12),hide,[.169*sign,1.688,-.29]).rotation.z=Math.PI/2;
  }
  contact(T,rig.parent,0,.071,0,1.54,1.05,.71);
}

export function poolDetails(T,scene,{material,addMesh}){
  const arc=material(0xe8b865,.27,.48);
  const orbit=new T.Group();
  scene.add(orbit);
  orbit.position.set(0,2.2,0);
  for(let i=0;i<3;i++){
    const path=addMesh(orbit,new T.TorusGeometry(1.04+.17*i,.027,6,54),arc,[0,0,0]);
    path.rotation.set(.45+i*.43,i*1.1,.4);
  }
  const ripples=[];
  for(let i=0;i<3;i++){
    const ripple=addMesh(scene,new T.RingGeometry(.96,1,60),
      new T.MeshBasicMaterial({color:0xb6fff6,transparent:true,opacity:.4,depthWrite:false}),
      [0,.296,0],null,[-Math.PI/2,0,0]);
    ripples.push(ripple);
  }
  const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  return time=>{
    if(still)return;
    orbit.rotation.y=.42*time;
    ripples.forEach((m,i)=>{
      const phase=(i/3+time*.26)%1;
      m.scale.setScalar(.59+2.2*phase);
      m.material.opacity=(1-phase)*.54;
    });
  };
}
