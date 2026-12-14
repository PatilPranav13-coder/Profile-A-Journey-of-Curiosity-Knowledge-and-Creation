// Lazy, seamless materials. Canvases are shared for the lifetime of the renderer.
// Streamed meshes own their materials but never dispose these texture maps.
const sources=new Map(), textures=new Map();
let relief=true, filtering=4;
export function configureSurfaces(renderer,compact) {
  relief=!compact;
  filtering=Math.min(compact?2:6,renderer.capabilities.getMaxAnisotropy());
}

function paint(type) {
  if(sources.has(type))return sources.get(type);
  let seed=7857;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=256;
  const c=canvas.getContext("2d");
  function rect(x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function line(x,y,X,Y,color,w=1){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function grad(x,y,X,Y,stops) {
    const g=c.createLinearGradient(x,y,X,Y);
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  rect(0,0,256,256,"#e6e5e3");
  if(type==="shadow"||type==="halo"){
    c.clearRect(0,0,256,256);
    const g=c.createRadialGradient(128,128,0,128,128,128);
    g.addColorStop(0,"#ffffff");
    g.addColorStop(.28,type==="shadow"?"#ffffffc7":"#ffffff64");
    g.addColorStop(.74,"#ffffff19");
    g.addColorStop(1,"#ffffff00");
    rect(0,0,256,256,g);
  } else if(type==="paving"||type==="masonry"||type==="roof"){
    const roof=type==="roof",w=roof?32:64,h=type==="paving"?64:32;
    rect(0,0,256,256,roof?"#643933":"#8c8782");
    for(let row=0;row<256/h;row++)for(let i=-1;i<256/w;i++) {
      const x=i*w+(row%2)*w/2,y=row*h;
      const stone=grad(0,y,0,y+h,roof?["#7c645c","#deccbd","#fbdfc5","#e4c5ac"]:
        ["#fffef6","#ede9e3","#eeeae6","#d8d6d2"]);
      rect(x+1,y+1,w-2,h-2,stone);
      rect(x+1,y+1,w-2,h-2,"rgba(45,38,36,"+(random()*.115)+")");
      line(x+2,y+2,x+2,y+h-3,"#ffffff88",2);
      if(roof) {
        rect(x+1,y+1,w-2,h-2,grad(x,0,x+w,0,["#30180e66","#ffcd9433","#732f1144"]));
        line(x+2,y+h-2,x+w-2,y+h-2,"#793826",2);
      }
    }
  } else if(type==="meadow"||type==="leaf"){
    rect(0,0,256,256,"#dbecd1");
    for(let i=0;i<3500;i++){
      const x=random()*256,y=random()*256;
      line(x,y,x+random()*7-3.5,y-2-random()*6,random()>.5?"#3866384a":"#ffeb91a3",random()*2+.5);
    }
  } else if(type==="fabric"){
    for(let x=0;x<256;x+=4){
      rect(x,0,2,256,"#32304833");rect(0,x,256,1,"#10183437");
      line(x,0,0,x,"#ffffff59");line(256,x,x,256,"#ffffff59");
    }
  } else if(type==="bark"){
    for(let i=0;i<350;i++){
      const x=random()*256,y=random()*256;
      line(x,y,x-5,y+random()*76,"#431f0d44",random()*4);
    }
  } else if(type==="metal"||type==="deck"||type==="guardrail"){
    const size=type==="deck"?128:256;
    rect(0,0,256,256,"#252b43");
    for(let y=0;y<256;y+=size)for(let x=0;x<256;x+=size){
      rect(x+1,y+1,size-2,size-2,grad(x,y,x+size,y+size,["#a8b0c8","#f9fbff","#b6c0cf"]));
      rect(x+5,y+5,size-10,size-10,grad(x,y,x+size,y+size,["#e7efff","#b2c1da","#f0f7ff"]));
      for(const dx of [10,size-10])for(const dy of [10,size-10]){
        rect(x+dx-2,y+dy-2,4,5,"#374364");rect(x+dx-2,y+dy+2,4,1,"white");
      }
      for(let j=0;j<6;j++)line(x+size-52+j*5,y+size-12,x+size-49+j*5,y+size-21,"#364362",2);
      if(type==="guardrail")for(let i=-2;i<16;i++)line(x+i*16,190,x+20+i*16,150,"#232a44",8);
    }
  } else if(type==="ripple"){
    for(let i=0;i<620;i++){
      const x=random()*256,y=random()*256;
      line(x,y,x+random()*37,y+(random()-.5)*6,random()>.5?"#35658940":"#fffce9aa",1+random());
    }
  }
  if(type!=="shadow"&&type!=="halo"){
    const data=c.getImageData(0,0,256,256);
    for(let i=0;i<data.data.length;i+=4){
      const grain=(random()-.5)*(type==="metal"?8:24);
      for(let k=0;k<3;k++)data.data[i+k]+=grain;
    }
    c.putImageData(data,0,0);
  }
  sources.set(type,canvas);
  return canvas;
}

export function texture(T,type,u=1,v=u) {
  const key=[type,u,v].join("/");
  if(!textures.has(key)){
    const map=new T.CanvasTexture(paint(type));
    map.name=type;
    map.userData.shared=true;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(u,v);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=filtering;
    textures.set(key,map);
  }
  return textures.get(key);
}

export function finish(T,base,type,u=1,v=u,bump=.015) {
  const map=texture(T,type,u,v);
  base.map=map;
  if(relief && bump>0) {
    base.bumpMap=map;
    base.bumpScale=bump;
  }
  return base;
}

export function contact(T,parent,x,y,z,wide,deep,opacity=.56) {
  const mat=new T.MeshBasicMaterial({map:texture(T,"shadow"),color:0x081125,
    transparent:true,opacity,depthWrite:false});
  const patch=new T.Mesh(new T.PlaneGeometry(wide,deep),mat);
  patch.rotation.x=-Math.PI/2;patch.position.set(x,y,z);
  parent.add(patch);
  return patch;
}

export function halo(T,parent,x,y,z,color,r,opacity=.45) {
  const sprite=new T.Sprite(new T.SpriteMaterial({map:texture(T,"halo"),color,
    blending:T.AdditiveBlending,transparent:true,opacity,depthWrite:false}));
  sprite.position.set(x,y,z);sprite.scale.setScalar(r);
  parent.add(sprite);
  return sprite;
}

// Move the vertices of a subdivided box onto rounded edges, preserving UVs.
export function bevel(T,w,h,d,r=.08) {
  const geo=new T.BoxGeometry(w,h,d,4,4,4);
  const p=geo.attributes.position,n=geo.attributes.normal;
  const radius=Math.min(r,w*.46,h*.46,d*.46);
  const core=new T.Vector3(w/2-radius,h/2-radius,d/2-radius);
  const min=core.clone().negate();
  const point=new T.Vector3(),closest=new T.Vector3();
  for(let i=0;i<p.count;i++) {
    point.fromBufferAttribute(p,i);
    closest.copy(point).clamp(min,core);
    point.sub(closest).normalize();
    n.setXYZ(i,point.x,point.y,point.z);
    closest.addScaledVector(point,radius);
    p.setXYZ(i,closest.x,closest.y,closest.z);
  }
  return geo;
}
