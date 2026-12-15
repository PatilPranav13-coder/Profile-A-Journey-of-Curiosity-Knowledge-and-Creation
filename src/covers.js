import {emblem} from "./art.js?v=8";

// Paint small, local game covers before the player requests the 3D engine.
export function drawCover(canvas,level){
  const c=canvas.getContext("2d");
  if(!c)return;
  const tau=Math.PI*2,white="#fff7df",teal="#4ff6df",gold="#ffca61";
  const g=c.createLinearGradient(0,0,360,180);
  g.addColorStop(0,["#6273c0","#172046","#10324b","#0b2635","#381b65"][level]);
  g.addColorStop(1,["#ffd59e","#7948ba","#067681","#c07436","#16729c"][level]);
  c.fillStyle=g;c.fillRect(0,0,360,180);
  function circle(x,y,r,fill,stroke=0){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(stroke){c.lineWidth=stroke;c.strokeStyle=fill;c.stroke();}
    else{c.fillStyle=fill;c.fill();}
  }
  function path(p,color,width=0){
    c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke();}
    else{c.closePath();c.fillStyle=color;c.fill();}
  }
  for(let i=1;i<76;i++)circle((i*91)%359,(i*i*73)%179,i%4===1?1.6:.9,"#ffffff79");
  if(level===0){
    circle(247,51,38,"#ffefb0");
    for(let i=0;i<12;i++){
      const x=i*35,y=64+i*i*26%44;
      path([[x-40,134],[x,y],[x+44,141]],"#48587c");
      circle(x,148,36+i%4*8,"#efcbba");
    }
    path([[0,180],[145,83],[215,83],[360,180]],"#162742");
    for(const x of [14,120,240,346])path([[x,180],[180+(x-180)*.19,83]],teal,4);
    circle(180,76,46,gold,5);
    path(Array.from({length:10},(_,i)=>{
      const r=i%2?15:34;return [180+r*Math.sin(i*tau/10),76-r*Math.cos(i*tau/10)];
    }),gold);
  }else if(level===1){
    for(const [x,y,a,i] of [[99,100,-.25,0],[257,100,.25,0],[180,86,0,2]]){
      c.save();c.translate(x,y);c.rotate(a);c.fillStyle="#d9baf8";
      c.fillRect(-60,-60,120,120);c.drawImage(emblem(i),-57,-57,114,114);c.restore();
    }
  }else if(level===2){
    for(let i=0;i<7;i++)for(let j=0;j<4;j++){
      c.fillStyle="#0a203274";c.fillRect(i*60+2,j*60+2,56,56);
    }
    const pins=[[0,90],[90,90],[90,30],[210,30],[210,90],[150,90],[150,150],[270,150],[270,90],[360,90]];
    path(pins,"#142a41",19);path(pins,teal,8);
    for(const [x,y] of pins.slice(1,-1)){circle(x,y,13,gold);circle(x,y,8,white);}
  }else if(level===3){
    for(const [x,r,i] of [[70,48,2],[290,48,1],[180,72,0]]){
      c.save();circle(x,90,r+4,gold);circle(x,90,r,white);c.clip();
      c.drawImage(emblem(i,true),x-r,90-r,r*2,r*2);c.restore();
    }
  }else{
    for(const x of [4,104,256,356])path([[x,180],[180,70]],"#64dcfc66",3);
    for(const [x,y,r] of [[70,68,.64],[290,68,.64],[180,94,1]]){
      c.save();c.translate(x,y);c.scale(r,r);
      circle(0,0,66,"#52f6ff",2);
      path([[-75,-25],[0,-5],[75,-25],[59,33],[0,21],[-59,33]],"#f58d52");
      path([[-54,-18],[0,-52],[54,-18],[45,25],[0,50],[-45,25]],"#c8dff1");
      path([[-43,-16],[43,-16],[36,20],[0,35],[-36,20]],"#181d3a");
      for(const px of [-17,17])circle(px,5,8,"#ff456d");
      c.restore();
    }
  }
}