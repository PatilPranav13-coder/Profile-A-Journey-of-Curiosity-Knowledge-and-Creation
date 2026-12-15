// Original engraved artwork for the observatory, power station and archive.
// Generated once per board at a fixed resolution, independent of display size.
const tau=Math.PI*2;
export const inks=["#50f0e2","#ffbc52","#a396ff","#ff7599","#80d5ff","#cafe7b"];
export const bodies=["Saturn","Sun","Moon","Nova","Comet","Earth"];
export const voices=["Crystal","Sun","Moon","Star"];

function brush(w,h=w){
  const canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext("2d");
  c.lineCap="round";c.lineJoin="round";
  function circle(x,y,r,color,width=0){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke();}
    else {c.fillStyle=color;c.fill();}
  }
  function line(points,color,width=1){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function star(x,y,r,n,color,inner=.36){
    c.beginPath();
    for(let i=0;i<2*n;i++){
      const a=Math.PI*i/n,s=i%2?r*inner:r;
      c.lineTo(x+s*Math.sin(a),y-s*Math.cos(a));
    }
    c.closePath();c.fillStyle=color;c.fill();
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
    circle(x,y,r,g);
  }
  function globe(x,y,r,color){
    const g=c.createRadialGradient(x-r*.4,y-r*.55,0,x,y,r);
    g.addColorStop(0,"#fffef7");g.addColorStop(.52,color);g.addColorStop(.95,"#21204d");
    g.addColorStop(1,color);circle(x,y,r,g);
  }
  function orbit(x,y,r){
    c.save();c.translate(x,y);c.rotate(-.35);
    glow(0,0,r*2,"#b784f94d");
    const ring=(from,to)=>{
      c.beginPath();c.ellipse(0,0,r*1.68,r*.39,0,from,to);
      c.lineWidth=r*.13;c.strokeStyle="#eddbff";c.stroke();
      c.beginPath();c.ellipse(0,0,r*1.84,r*.46,0,from,to);
      c.lineWidth=r*.025;c.strokeStyle="#9cd6ff";c.stroke();
    };
    ring(Math.PI,tau);globe(0,0,r,"#64e7e4");ring(0,Math.PI);c.restore();
  }
  let seed=1349;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function dust(n){
    for(let i=0;i<n;i++){
      const x=rand()*w,y=rand()*h,r=rand()**8;
      if(i%29===0)star(x,y,3+r*6,4,"#ffecd4af",.2);
      else circle(x,y,.45+r*1.4,"#d9eaff88");
    }
  }
  function dial(x,y,r,tint){
    for(const d of [1,.96,.84,.8,.53])circle(x,y,d*r,tint,1.5);
    for(let i=0;i<120;i++){
      const a=i*tau/120,dx=r*Math.sin(a),dy=r*Math.cos(a);
      const p=i%5?.922:.861;
      line([[x+p*dx,y+p*dy],[x+.96*dx,y+.96*dy]],tint,i%5?1:3);
      if(!(i%10))star(x+dx*.67,y+dy*.67,r*.056,4,tint);
    }
  }
  return {c,canvas,circle,line,star,glow,globe,orbit,dust,dial,rand};
}

export function backdrop(task){
  const {c,canvas,circle,line,glow,orbit,dust,dial,rand}=brush(1536,1080);
  const cosmos=task==="memory",lab=task==="build";
  const color=cosmos?"#8276ff":lab?"#16cfc2":"#f7a552";
  const g=c.createLinearGradient(0,0,1400,980);
  g.addColorStop(0,cosmos?"#141336":lab?"#051826":"#201a27");
  g.addColorStop(1,cosmos?"#0b0c23":lab?"#03121e":"#071e2b");
  c.fillStyle=g;c.fillRect(0,0,1536,1080);
  glow(1120,470,810,color+"4a");glow(0,1100,570,"#2caad43e");
  if(lab){
    for(let i=0;i<49;i++){
      line([[i*32,0],[i*32,1080]],"#6ddbea0e");
      line([[0,i*32],[1536,i*32]],"#6ddbea0e");
    }
    for(let i=0;i<60;i++){
      const x=rand()*1680-50,y=i%2?1080:0,d=y?-1:1,k=rand()*228;
      line([[x,y],[x,y+d*k],[x+66,y+d*(k+66)],[x+196,y+d*(k+66)]],"#72d8ea33",2);
      circle(x+196,y+d*(k+66),4,color+"77",2);
    }
  }else{
    dust(640);
    if(cosmos){
      for(let i=0;i<6;i++)circle(1540,98,280+i*141,"#b8b8ff18",2);
      orbit(176,34,117);glow(1280,900,530,"#9646fb66");
      glow(450,50,450,"#34b4f627");
    }else{
      dial(1090,542,548,color+"42");dial(5,1000,210,color+"39");
      glow(1380,120,500,"#24889b44");
    }
  }
  return canvas;
}

export function emblem(index,record=false){
  const {canvas,c,circle,line,star,glow,globe,orbit,dust,dial}=brush(384);
  const ink=inks[index]||"#c2b0ff", ivory="#ffedc8";
  const g=c.createLinearGradient(0,0,280,390);
  g.addColorStop(0,record?"#263f50":"#37366e");g.addColorStop(.65,"#10162f");g.addColorStop(1,"#201836");
  c.fillStyle=g;c.fillRect(0,0,384,384);dust(74);
  glow(192,180,235,ink+"56");
  if(record)dial(192,192,187,"#ffdc9fcc");
  else{
    for(const d of [7,15]){
      c.strokeStyle=ink+"ad";c.lineWidth=d===7?3:1;c.strokeRect(d,d,384-2*d,384-2*d);
    }
    for(const x of [28,356])for(const y of [28,356])star(x,y,16,4,ivory);
  }
  c.translate(192,record?192:index<0?192:169);
  if(index===-1){
    dial(0,0,142,"#aeb7f788");circle(0,0,54,"#433488");
    line([[0,-135],[103,0],[0,135],[-103,0],[0,-135]],ivory,3);
    star(0,0,88,8,ink);star(0,0,71,4,ivory,.21);star(0,0,37,4,"#50338e");
  }else if(index===0 && record){
    const points=[[0,-98],[70,0],[0,98],[-70,0],[0,-98]];
    line(points,ink,10);star(0,0,66,4,ink);star(0,0,43,4,ivory);
  }else if(index===0)orbit(0,0,70);
  else if(index===1){
    glow(0,0,142,"#ffab18b3");star(0,0,109,16,ink,.68);globe(0,0,67,ink);
    circle(0,0,68,ivory,4);
  }else if(index===2){
    circle(-8,0,94,ink);circle(29,-28,82,"#222347");
    star(38,-24,41,4,ivory);star(76,31,15,4,ink);
  }else if(index===3){
    glow(0,0,124,"#ff33609e");star(0,0,110,5,ink,.51);star(0,0,75,5,ivory,.47);
    star(0,0,40,5,"#e83e64",.47);
  }else if(index===4){
    for(let i=0;i<4;i++)line([[-73+i*15,30+i*15],[47+16*i,-90+i*11]],ink,9+i*4);
    globe(-46,49,64,ink);star(-46,49,48,4,ivory);
  }else{
    globe(0,0,98,"#2daaff");
    c.fillStyle=ink;
    for(const coast of [
      [[-85,-36],[-42,-76],[-8,-69],[-21,-49],[-9,-35],[-36,-12],[-34,4],[-67,-13]],
      [[-36,3],[-15,-3],[11,19],[-9,33],[-22,66],[-35,72],[-31,40],[-46,20]],
      [[38,-73],[67,-52],[78,-21],[62,-24],[54,-5],[31,-14],[17,-42]],
      [[33,-6],[60,0],[81,21],[63,29],[51,61],[36,45],[38,24],[16,20],[15,3]]
    ]){
      c.beginPath();coast.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill();
    }
    line([[-73,-29],[-45,-34],[-15,-30]],"#ffffffad",8);
    line([[33,38],[60,34],[75,37]],"#ffffffb3",6);
    circle(0,0,99,ink,4);
  }
  if(!record && index>=0){
    c.font="bold 34px sans-serif";c.textAlign="center";c.fillStyle=ivory;
    c.fillText(bodies[index].toUpperCase(),0,160);
  }
  return canvas;
}