// Illustrated chapter postcards. The decorative canvas never contains story text.
const tabs = {
  beginning:["Pune","School","Outlook"],
  academy:["Campus","What I study","Learning"],
  curiosity:["Questions","Inventions","Enterprise","History","India"],
  research:["Ideas","Medha","Museum","Practice"],
  heritage:["Origins","Evidence","Places","Preservation"],
  values:["Purpose","Integrity","Empathy","Humility"],
  future:["Vision","Research","India","Discipline","Obstacles","Next steps"]
};
const skies = [
  ["#246c82","#ffd398","#253d55"], ["#275668","#a5e4cd","#18354b"],
  ["#201f55","#c976b1","#292655"], ["#073453","#38afbc","#092844"],
  ["#793c54","#ffbc72","#49273b"], ["#29445e","#80b3c8","#133349"],
  ["#141c50","#cb829d","#25294b"]
];

export function postcard(id) {
  const index=Object.keys(tabs).indexOf(id);
  const canvas=document.createElement("canvas");
  canvas.className="postcard";
  canvas.width=1440;
  canvas.height=300;
  canvas.setAttribute("aria-hidden","true");
  const c=canvas.getContext("2d");
  if(!c) return canvas;
  c.scale(2,2);
  const [top,sky,ink]=skies[index], cream="#ffe9b1";
  const fill=(color)=>{c.fillStyle=color;c.fill();};
  const disk=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);fill(color);};
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
  const poly=(coords,col)=>{
    c.beginPath();
    for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
    fill(col);
  };
  const orbit=(x,y,a,b,angle)=>{
    c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.strokeStyle=cream;c.lineWidth=1.7;c.stroke();
  };
  const bg=c.createLinearGradient(0,0,0,145);
  bg.addColorStop(0,top);bg.addColorStop(1,sky);
  box(0,0,720,150,bg);
  for(let i=1;i<90;i++)disk((i*181.37)%720,(i*i*1.47)%110,i%6===0?1.15:.45,"#fff9debb");
  if(index!==2 && index!==3 && index!==5)disk(446,72,43,cream);
  for(let j=0;j<3;j++){
    const ridge=[0,150];
    for(let x=0;x<=740;x+=20)ridge.push(x,91+j*23+Math.sin(x/47+j)*12+Math.cos(x/25+index)*8);
    poly([...ridge,720,150],ink+["55","aa","ff"][j]);
  }
  if (index===0 || index===4) {
    for(let i=0;i<21;i++){
      const x=30*i,y=120+Math.sin(i*7)*13;
      box(x,y,33,45,ink);
      for(let j=1;j<=4;j++) box(x+j*6,y+5,2,4,cream);
    }
    for(let i=0;i<3;i++){
      const x=225+i*80,y=i===1?47:69;
      box(x,y,69,130,ink);
      for(let j=0;j<3;j++)box(x-4+j*6,y-7-j*6,77-j*12,7,ink);
      for(let j=0;j<4;j++){
        disk(x+12+j*15,y+17,5,sky);
        box(x+7+j*15,y+17,10,14,sky);
      }
      box(x+34,y-39,1.5,23,cream);poly([x+35,y-40,x+55,y-35,x+35,y-30],"#ffb361");
    }
    disk(340,116,16,sky);box(324,116,32,35,sky);
  } else if (index===1) {
    disk(355,75,50,ink);box(351,8,7,21,cream);
    poly([220,82,355,43,490,82],ink);
    for(let i=0;i<8;i++)box(235+i*32,83,15,55,ink);
    for(let j=0;j<4;j++)box(223-j*8,134+j*5,265+j*16,5,ink);
    disk(355,63,16,cream);box(354,51,2,13,ink);box(355,62,9,2,ink);
  } else if(index===2 || index===3){
    disk(360,71,index===2?48:18,cream);
    if(index===2)disk(379,57,36,"#e89781");
    for (const angle of index===2?[-.28,-.32]:[-.48,.48,0])orbit(360,71,109,24,angle);
    disk(482,44,9,cream);disk(263,99,5,cream);
    if(index===3)for(let i=0;i<5;i++) {
      box(65+i*24,132-i*12,24,2,cream);disk(89+i*24,133-i*12,3,cream);
    }
  } else if(index===5) {
    orbit(355,75,61,61,0);orbit(355,75,54,54,0);
    for(let i=0;i<16;i++)disk(355+57*Math.cos(i*.393),75+57*Math.sin(i*.393),1.6,cream);
    poly([322,113,346,66,388,37,364,84],cream);
    poly([322,113,346,66,364,84],"#ff9471");disk(355,75,6,ink);
  } else {
    c.save();c.translate(360,65);c.rotate(.53);
    poly([-9,21,0,122,9,21],"#ffab60");
    poly([-19,30,-13,0,0,-13,14,0,20,30,0,20],"#f87265");
    c.beginPath();c.moveTo(-10,20);c.quadraticCurveTo(-16,-24,0,-45);c.quadraticCurveTo(16,-24,10,20);fill("#fffbe3");
    disk(0,-13,7,ink);c.restore();
  }
  return canvas;
}

export function showPages(body,chapter,createProjectCards,onView) {
  const node=(tag,cls,text="")=>{
    const n=document.createElement(tag); n.className=cls;n.textContent=text;return n;
  };
  const hero=node("div","story-art");
  hero.append(postcard(chapter.id));
  if(chapter.id==="beginning")hero.append(document.querySelector(".intro-nav .portrait").cloneNode(false));
  const strip=node("div","page-tabs"), copy=node("section","page-copy"), rail=node("div","page-rail");
  strip.setAttribute("role","group");strip.setAttribute("aria-label","Story pages");
  copy.setAttribute("aria-live","polite");
  const previous=node("button","turn","←"), next=node("button","turn","→");
  previous.setAttribute("aria-label","Previous page");
  next.setAttribute("aria-label","Next page");
  const count=node("span","page-count");
  rail.append(previous,count,next);
  const labels=tabs[chapter.id];
  const pageButtons=chapter.paragraphs.map((text,i)=>{
    const button=node("button","page-tab",labels[i] || "Page "+(i+1));
    button.addEventListener("click",()=>show(i));
    strip.append(button);
    return button;
  });
  let current=0;
  function show(i) {
    if(i<0 || i>=pageButtons.length)return;
    current=i;
    pageButtons.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
    copy.replaceChildren(node("p","entry",chapter.paragraphs[i]));
    count.textContent = "PAGE "+(i+1)+" / "+pageButtons.length;
    previous.disabled = i===0;
    next.disabled = i===pageButtons.length-1;
    strip.scrollLeft=pageButtons[i].offsetLeft-18;
    onView(i,pageButtons.length);
  }
  previous.onclick=()=>show(current-1);
  next.onclick=()=>show(current+1);
  let x,y;
  copy.addEventListener("touchstart",e=>{x=e.touches[0].clientX;y=e.touches[0].clientY;},{passive:true});
  copy.addEventListener("touchend",e=>{
    const t=e.changedTouches[0];
    if(Math.abs(t.clientX-x)>55 && Math.abs(t.clientY-y)<32)show(current+(t.clientX<x?1:-1));
  });
  body.append(hero,strip,copy,rail);
  show(0);
  if(chapter.id==="research"){
    const drawer=node("details","projects-drawer");
    drawer.append(node("summary","","Explore my project collection"));
    createProjectCards(drawer);
    body.append(drawer);
  }
  return ()=>{
    if(current===pageButtons.length-1)return false;
    show(current+1);
    return true;
  };
}
