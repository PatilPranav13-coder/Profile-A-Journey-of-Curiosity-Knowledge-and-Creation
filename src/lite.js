import {backdrop,emblem} from "./art.js?v=8";
import {chime} from "./challenges.js?v=9";

// Local Canvas rendering for browsers that cannot start the WebGL world.
// It uses the same Skyway simulation, puzzle rules, chapter gates and save.
export function createLiteRenderer(){
  const canvas=document.createElement("canvas"),c=canvas.getContext("2d");
  canvas.tabIndex=0;
  canvas.setAttribute("aria-label","2D game view");
  document.getElementById("scene").replaceChildren(canvas);
  const tau=Math.PI*2;
  let w,h,previous=0;
  const clock={
    start(){previous=performance.now();},
    getDelta(){const t=performance.now(),dt=t-previous;previous=t;return dt/1000;}
  };
  function fit(){
    if(w===innerWidth && h===innerHeight)return;
    w=canvas.width=innerWidth;h=canvas.height=innerHeight;
  }
  function gradient(a,b){
    fit();
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<112;i++){
      c.fillStyle="#ffffff70";c.fillRect((i*393.4)%w,(i*i*22.9)%h,2,2);
    }
  }
  function path(p,color,width=0){
    c.beginPath();
    p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke();}
    else{c.closePath();c.fillStyle=color;c.fill();}
  }
  function circle(x,y,r,col,width=0){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke();}
    else{c.fillStyle=col;c.fill();}
  }
  function sky(route,{index,travel,x,lift,elapsed}){
    const night=document.documentElement.dataset.theme==="dark";
    gradient(night?"#0c142e":"#5f80c9",night?"#704484":"#ffd695");
    const cx=w/2,top=h*.35,base=h*.77,size=Math.min(w*.15,h*.158);
    circle(w*.74,h*.3,Math.min(w,h)*.093,night?"#cee2ff":"#fff2ca");
    for(let j=0;j<13;j++){
      const x=w*j/12,y=top+Math.sin(j*4.12)*h*.064;
      path([[x-w*.21,h*.6],[x,y],[x+w*.2,h*.6]],"#344571");
    }
    c.fillStyle="#283359";c.fillRect(0,h*.59,w,h*.41);
    const project=(lane,z)=>[cx+lane*size*1.86*z,top+(base-top)*z];
    path([project(-1.55,.06),project(1.55,.06),project(1.55,1.8),project(-1.55,1.8)],"#142344");
    for(const lane of [-1.5,-.5,.5,1.5])path([project(lane,.06),project(lane,1.8)],Math.abs(lane)>1?"#52ffe6":"#7999ce",3);
    for(let i=0;i<9;i++){
      const z=1/(1+(i*3-travel%3)*.09);
      path([project(-1.5,z),project(1.5,z)],"#6289bd88",1);
    }
    for(let i=Math.min(route.length-1,index+3);i>=index;i--){
      const gate=route[i],z=1/(1+(gate.distance-travel)*.086),s=size*z;
      for(const lane of [-1,0,1]){
        const [px,py]=project(lane,z);
        if(lane!==gate.lane||gate.high){
          const height=s*(lane===gate.lane?.35:1);
          c.fillStyle="#452045";c.fillRect(px-s*.84,py-height,s*1.68,height);
          c.fillStyle=lane===gate.lane?"#ffbe53":"#fc578a";c.fillRect(px-s*.84,py-height,s*1.68,s*.12);
        }
        if(lane!==gate.lane)continue;
        const y=py-s*(gate.high?1.45:.76);
        circle(px,y,s*.62,gate.high?"#ffbe53":"#54efed",s*.065);
        path(Array.from({length:10},(_,k)=>{
          const r=s*(k%2?.21:.48),a=tau*k/10+Math.sin(elapsed*3)*.13;
          return [px+r*Math.sin(a),y-r*Math.cos(a)];
        }),"#ffdc74");
      }
    }
    const [px]=project(x/2.5,1),py=base-lift*size*.55;
    c.fillStyle="#ff665c";c.fillRect(px-size*.27,py-size*.6,size*.54,size*.6);
    circle(px,py-size*.79,size*.32,"#ffcc98");
    circle(px,py-size*.88,size*.325,"#161633");
    c.fillStyle="#39cbd6";c.fillRect(px-size*.2,py-size*.48,size*.4,size*.35);
    c.fillStyle="#fff5b2";c.fillRect(px-size*.12,py-size*.4,size*.24,size*.085);
  }

  // Repaint only when a puzzle changes or its hit areas move.
  function board(kind,panel,options){
    const bg=backdrop(kind),maps=new Map();
    let deck=[],frame;
    function paint(){
      fit();c.drawImage(bg,0,0,w,h);
      if(options.dataset.mode==="choice")return;
      Array.from(options.children).forEach((b,i)=>{
        const r=b.getBoundingClientRect(),s=Math.min(r.width,r.height);
        const x=r.x+r.width/2,y=r.y+r.height/2,lit=b.dataset.state==="lit";
        c.save();c.translate(x,y);c.scale(s/100,s/100);
        if(kind==="build"){
          c.fillStyle="#172b4d";c.fillRect(-49,-49,98,98);
          const mask=Number(b.dataset.mask),ink=lit?"#56ffe4":"#99a7c2";
          for(let d=0;d<4;d++){
            if(mask&(1<<d))path([[0,0],[0,-51]],ink,8);
            c.rotate(Math.PI/2);
          }
          circle(0,0,12,"#ffcb72");circle(0,0,9,ink);
        }else{
          const disc=kind==="reflection",index=disc?i:b.dataset.state==="down"?-1:deck[i];
          if(!maps.has(index))maps.set(index,emblem(index,disc));
          if(disc){circle(0,0,49,"#efa957");c.clip();}
          c.drawImage(maps.get(index),-50,-50,100,100);
          if(lit)circle(0,0,49,"#fff",6);
        }
        c.restore();
      });
    }
    function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(paint);}
    const mutations=new MutationObserver(queue);
    mutations.observe(options,{subtree:true,attributes:true,attributeFilter:["data-mask","data-state"]});
    const observer=new ResizeObserver(queue);observer.observe(options);
    window.addEventListener("resize",queue);panel.addEventListener("scroll",queue);
    return {build(cards){deck=cards||[];queue();},dispose(){
      mutations.disconnect();observer.disconnect();cancelAnimationFrame(frame);
      window.removeEventListener("resize",queue);panel.removeEventListener("scroll",queue);
    }};
  }
  function arena(obstacles,cleared,hit){
    let bots=[],time=0,wave=0;
    function tick(dt){
      time+=dt;gradient("#151633","#38235b");
      if(!bots.length){
        wave=1+Math.floor(cleared.size/5);
        bots=obstacles.filter(o=>!cleared.has(o.id)).slice(0,5-cleared.size%5).map(o=>({id:o.id,slot:obstacles.indexOf(o)%5}));
        document.getElementById("wave").textContent="WAVE "+wave+" / 4";
      }
      const gap=Math.min(w/3.7,h/4.8),r=Math.max(17,gap*.32);
      c.fillStyle="#f4eeff";c.font="bold 14px system-ui";c.textAlign="center";
      c.fillText("Tap the moving bots",w/2,Math.max(177,h*.3));
      for(const bot of bots){
        const i=bot.slot,t=time*(.78+wave*.39)+i;
        const row=i>2;
        bot.x=w/2+((row?i-3.5:i-1)+Math.sin(t)*.28)*gap;
        bot.y=Math.max(205,h*.59)+(row?.58:-.58)*gap+Math.cos(t*1.4)*gap*.23;
        bot.r=r;
        const {x,y}=bot;
        circle(x,y,r*1.12,"#71ffd0",2);
        circle(x,y,r,"#e2e8fa");
        c.fillStyle="#14223d";c.fillRect(x-r*.86,y-r*.4,r*1.72,r*.8);
        for(const d of [-1,1])circle(x+d*r*.37,y,r*.2,"#ff526b");
      }
    }
    function fire(x,y){
      const b=bots.find(bot=>Math.hypot(x-bot.x,y-bot.y)<=bot.r+7);
      if(!b)return;
      bots=bots.filter(bot=>bot!==b);chime(310,1000,.19);hit(b.id);
    }
    return {tick,fire};
  }
  return {domElement:canvas,clock,sky,board,arena,idle:()=>gradient("#183653","#192038")};
}