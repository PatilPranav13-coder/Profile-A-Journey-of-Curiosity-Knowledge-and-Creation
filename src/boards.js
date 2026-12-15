import {bevel,finish,halo,texture} from "./surfaces.js?v=7";
import {backdrop,emblem,inks} from "./art.js?v=8";

// The DOM owns keyboard navigation and hit areas. Match the meshes to those
// areas in CSS pixels so screen rotation, safe areas and zoom stay aligned.
export function boardView({T,renderer,dispose},kind,panel,options){
  const stage=new T.Scene(), camera=new T.OrthographicCamera(0,1,1,0,1,2400);
  camera.position.z=1100;
  const paint=canvas=>{
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return map;
  };
  stage.background=paint(backdrop(kind));
  const key=new T.DirectionalLight(0xfff5ed,3.4);
  key.position.set(-4,6,4);
  const rim=new T.DirectionalLight(0x85dfff,2.8);
  rim.position.set(7,-4,1);
  stage.add(new T.HemisphereLight(0xd7e6ff,0x9c7697,1.7),key,rim);
  const moving=!matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame=0,items=[],group,last=0,dirty=true,layout=true,previous="";
  const measure=()=>{layout=dirty=true;};
  const observe=new ResizeObserver(measure);
  observe.observe(options);observe.observe(panel.querySelector(".trial"));
  window.addEventListener("resize",measure);
  panel.addEventListener("scroll",measure);
  function align(){
    layout=false;camera.right=innerWidth;camera.top=innerHeight;camera.updateProjectionMatrix();
    for(const tile of items){
      const r=tile.button.getBoundingClientRect();
      tile.root.position.set(r.left+r.width/2,innerHeight-r.top-r.height/2,0);
      tile.root.scale.setScalar(Math.min(r.width,r.height));
    }
  }
  function add(parent,geo,mat,x=0,y=0,z=0){
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;
  }
  function build(deck){
    if(group){group.removeFromParent();dispose(group);}
    group=new T.Group();stage.add(group);
    const metal=color=>finish(T,new T.MeshStandardMaterial({color,metalness:.46,roughness:.37}),"metal",1,1,.003);
    const flat=color=>new T.MeshBasicMaterial({color,toneMapped:false});
    const dark=metal(0x334862),brass=metal(0xf6b954),silver=metal(0xadbceb);
    const faceMaps=new Map();
    function enamel(index){
      if(!faceMaps.has(index)){
        const map=paint(emblem(index,kind==="reflection"));
        faceMaps.set(index,new T.MeshBasicMaterial({map,toneMapped:false}));
      }
      return faceMaps.get(index);
    }
    const plane=new T.PlaneGeometry(1,1);
    const shadow=new T.MeshBasicMaterial({map:texture(T,"shadow"),color:0x030919,transparent:true,
      opacity:.96,depthWrite:false});
    const card=bevel(T,.994,.994,.108,.048);
    const tape=bevel(T,.161,.55,.095,.04),strip=bevel(T,.074,.56,.043,.02);
    const joint=new T.TorusGeometry(.104,.029,8,24);
    const disc=new T.CircleGeometry(.44,64),rimGeo=new T.TorusGeometry(.454,.032,10,64);
    const socket=new T.CylinderGeometry(.49,.49,.12,64);
    items=Array.from(options.children,(button,i)=>{
      if(options.dataset.mode==="choice")return null;
      const root=new T.Group(),body=new T.Group();
      group.add(root);root.add(body);
      add(root,plane,shadow,.05,-.075,-.17).scale.setScalar(1.59);
      const tile={body,root,button,angle:0,scale:1};
      if(kind==="memory"){
        add(body,card,silver);
        add(body,plane,enamel(-1),0,0,.055).scale.setScalar(.914);
        const face=add(body,plane,enamel(deck[i]),0,0,-.055);
        face.rotation.y=Math.PI;face.scale.setScalar(.914);
        tile.shine=halo(T,root,0,0,-.1,0x66ffd3,1.9,.6);
      }else if(kind==="build"){
        add(body,card,dark);
        const wire=flat(0x95aed0);
        tile.wire=wire;
        const mask=Number(button.dataset.mask);
        for(let d=0;d<4;d++){
          if(!(mask&(1<<d)))continue;
          const branch=new T.Group();
          body.add(branch);branch.rotation.z=-d*Math.PI/2;
          add(branch,tape,silver,0,.276,.06);
          add(branch,strip,wire,0,.276,.108);
        }
        add(body,joint,brass,0,0,.125);
        add(body,new T.CircleGeometry(.08,20),wire,0,0,.13);
        tile.shine=halo(T,root,0,0,.16,0x14ffe4,1.28,.77);
      }else{
        add(body,socket,brass).rotation.x=Math.PI/2;
        add(body,disc,enamel(i),0,0,.07);
        add(body,rimGeo,brass,0,0,.07);
        const lit=flat(inks[i]);
        add(body,new T.TorusGeometry(.413,.011,8,64),lit,0,0,.078);
        tile.ring=add(body,rimGeo,lit,0,0,.09);
        tile.shine=halo(T,root,0,0,.16,inks[i],1.82,.71);
      }
      return tile;
    }).filter(Boolean);
    measure();previous="";
  }
  function tick(now){
    frame=requestAnimationFrame(tick);
    if(document.hidden)return;
    if(layout)align();
    const delta=Math.max(.01,Math.min(.09,(now-last)/1000));last=now;
    const signature=items.map(({button:b})=>[b.dataset.turns,b.dataset.state,b.matches(":hover:not(:disabled)")].join(",")).join("/");
    if(previous!==signature){dirty=true;previous=signature;}
    if(!dirty)return;
    dirty=false;
    for(const t of items){
      const {button:b,body,shine}=t,s=b.dataset.state,hot=s==="lit";
      const target=kind==="memory"?(s==="down"?0:Math.PI):kind==="build"?-Number(b.dataset.turns)*Math.PI/2:0;
      const scale=hot?1.075:b.matches(":hover:not(:disabled)")?1.033:1;
      const lerp=(a,v)=>{
        if(!moving||Math.abs(v-a)<.008)return v;
        dirty=true;
        return a+(v-a)*(1-Math.exp(-delta*19));
      };
      t.angle=lerp(t.angle,target);t.scale=lerp(t.scale,scale);
      body.scale.setScalar(t.scale);
      if(kind==="memory"){
        body.rotation.y=t.angle;
        body.rotation.x=-.07;
        shine.visible=s==="found";
      }else if(kind==="build"){
        body.rotation.z=t.angle;
        t.wire.color.setHex(hot?0xd4ffff:0x7e97bf);
        shine.visible=hot;
      }else{
        body.rotation.x=-.089;
        t.ring.visible=shine.visible=hot;
      }
    }
    renderer.render(stage,camera);
  }
  frame=requestAnimationFrame(tick);
  return {build,dispose(){
    cancelAnimationFrame(frame);
    observe.disconnect();
    window.removeEventListener("resize",measure);panel.removeEventListener("scroll",measure);
    stage.background.dispose();dispose(stage);items=[];
  }};
}