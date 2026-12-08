import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const repoBase = "https://github.com/PatilPranav13-coder/";
const chapters = [
  {
    id:"beginning", number:"01", name:"The Beginning", category:"ORIGINS & IDENTITY", position:[0,0,22], color:0xb9a17b,
    title:"Every journey begins somewhere.",
    paragraphs:[
      "I am Pranav Patil, from Pune, Maharashtra, India. I am a fairly grounded person who is still learning, exploring and trying to understand the world around me.",
      "I completed my schooling up to Grade 10 at SSRVM, Bhugaon. I am currently pursuing a Bachelor of Computer Applications (BCA) at Bharati Vidyapeeth's Institute of Management and Entrepreneurship Development (IMED), Pune.",
      "I do not consider my story complete or fully defined. I see myself as someone who is still becoming — guided by curiosity, independent learning and the desire to turn ideas into something meaningful."
    ],
    footnote:"PUNE, MAHARASHTRA · INDIA"
  },
  {
    id:"academy", number:"02", name:"The Academy", category:"EDUCATION & LEARNING", position:[19,0,10], color:0x8da99a,
    title:"Learning is larger than a classroom.",
    paragraphs:[
      "My academic journey has taken me from SSRVM, Bhugaon, to IMED, Pune, where I am pursuing a BCA.",
      "My studies introduce me to programming, mathematics, web technologies, computing and software development. Beyond the syllabus, I explore artificial intelligence, software architecture, engineering and research-driven technology.",
      "I believe a degree can provide structure, but genuine understanding grows through questioning, experimentation, independent exploration and practical application. To me, education is not simply collecting information; it is learning how to think, investigate and create."
    ],
    footnote:"BCA · BHARATI VIDYAPEETH IMED, PUNE"
  },
  {
    id:"curiosity", number:"03", name:"The Curiosity Centre", category:"INTERESTS & EXPLORATION", position:[22,0,-12], color:0x7894a2,
    title:"Different fields. One instinct: to explore.",
    paragraphs:[
      "My interests span technology, science, engineering, business and history. They may seem different, but they share a common thread: the human desire to understand, discover, invent and progress.",
      "I am fascinated by Artificial Intelligence, Large Language Models, robotics, space research, aviation and aerospace, semiconductors, advanced engineering and quantum computation. I enjoy learning how these systems work, what makes them possible and what might come next.",
      "I am equally interested in startups, business models, company histories, leadership and how ambitious ideas become useful products and sustainable organisations.",
      "History gives my curiosity a different direction. I enjoy reading about the Indus Valley Civilisation and India's freedom movement, especially lesser-known details, archaeological discoveries, artefacts and historical records. I am also drawn to old buildings and houses that have stood for more than a century.",
      "I am highly optimistic about India's future. I believe the country has enormous potential in research, technology, manufacturing, aerospace and entrepreneurship. I do not want to simply watch that progress — I want to contribute to it."
    ],
    footnote:"AI · ROBOTICS · SPACE · SEMICONDUCTORS · QUANTUM · BUSINESS · HISTORY"
  },
  {
    id:"research", number:"04", name:"Research & Innovation", category:"PROJECTS & EXPERIMENTS", position:[0,0,-24], color:0xc1a16d,
    title:"An idea becomes meaningful when you begin building.",
    paragraphs:[
      "I enjoy taking ideas beyond imagination and experimenting with ways to turn them into something tangible. My projects reflect interests in artificial intelligence, space research, software, history and knowledge systems.",
      "Medha is my long-term vision for an AI research and engineering environment. Satellite Conjunction AI Lab explores machine-learning approaches to forecasting satellite conjunction risk. Explore Bharat is a travel discovery and itinerary-planning platform focused on India.",
      "The Sindhu–Saraswati Digital Museum brings together archaeology, historical records and interactive learning. Beyond Speech Generation is a research proposal exploring how conversational AI could preserve continuity across interrupted discussions. KnowledgeBridge explores evidence-backed organisational knowledge handovers.",
      "I see each project as part of a learning process. Some are working prototypes, some are research experiments and some are proposals. I believe it is important to be honest about what has been built, what has been tested and what remains an ambition."
    ],
    footnote:"A WORK IN PROGRESS — JUST LIKE THE PERSON BUILDING IT"
  },
  {
    id:"values", number:"05", name:"The Principles Archive", category:"PHILOSOPHY & VALUES", position:[-19,0,-10], color:0x9a9c82,
    title:"The way matters as much as the destination.",
    paragraphs:[
      "One belief that resonates with me is: “If you genuinely love doing something, you won't need motivation to do it.” I believe genuine interest creates its own willingness to return, learn and improve. Curiosity can sustain a journey long after temporary motivation fades.",
      "The value I consider most important is ethics. No opportunity, position, financial reward or achievement is worth abandoning integrity. Honesty, fairness, accountability and respect should remain central to how a person lives, works and leads.",
      "I also value empathy. Everyone carries different circumstances, experiences and struggles. I believe people deserve to be treated with dignity and consideration. Professional or personal success should never come at the expense of humanity.",
      "I do not think ambition and humility need to oppose each other. I want to aim high while remaining grounded, keep learning without pretending to know everything, and build without compromising the principles that guide me."
    ],
    footnote:"CURIOSITY · INTEGRITY · EMPATHY"
  },
  {
    id:"future", number:"06", name:"The Future", category:"AMBITION & POSSIBILITY", position:[-22,0,12], color:0x829b91, locked:true,
    title:"I don't just want to witness the future. I want to help build it.",
    paragraphs:[
      "My long-term ambition is to become a technology entrepreneur. I want to build organisations that develop meaningful products, address difficult problems and contribute to technological progress.",
      "I am especially interested in artificial intelligence, advanced engineering, aerospace, semiconductors, robotics, quantum technologies and scientific research. I want to understand the journey from identifying a problem to researching a solution, building a product, finding customers, creating a team and scaling an organisation.",
      "I am highly optimistic about India's future. I believe the coming decades can bring extraordinary progress in scientific research, advanced manufacturing, technology and entrepreneurship. I want my work to contribute to that progress — not only for personal achievement, but for something larger than myself.",
      "I know that ambition alone is not enough. Building something significant requires knowledge, patience, discipline, collaboration, ethical judgement and the willingness to learn from failure.",
      "I am still a student, still exploring and still discovering what I can contribute. The destination is not fully defined. That is part of the point: the journey is still unfolding."
    ],
    footnote:"THE NEXT CHAPTER IS YOURS TO WRITE"
  }
];

const projects = [
  {name:"Medha AI",kind:"AI research & engineering",status:"Long-term platform under active development",description:"An ambitious AI research and engineering environment intended to support scientific literature analysis, research workflows, computational experiments, engineering tools, software creation and original model development.",url:repoBase+"Medha"},
  {name:"Satellite Conjunction AI Lab",kind:"Space research & machine learning",status:"Exploratory experiments",description:"Investigates whether machine learning can forecast satellite conjunction risk from sequential orbital tracking data. Initial tests improved average prediction error over a persistence baseline, while high-risk ranking remains an open challenge.",url:repoBase+"satellite-conjunction-ai-lab"},
  {name:"Explore Bharat",kind:"Travel technology",status:"Published frontend with backend-dependent features",description:"A travel discovery and itinerary-planning platform focused on India, with destination discovery, trip building, search and an AI assistant interface.",url:repoBase+"Explore-Bharat---Web-Technologies"},
  {name:"Sindhu–Saraswati Digital Museum",kind:"Indian history & digital humanities",status:"Interactive project",description:"An evidence-led digital museum, archaeological atlas, research library and learning platform exploring the Indus/Sindhu–Saraswati Valley Civilisation through sites, artefacts, architecture and sources.",url:repoBase+"Sindu-Saraswati-Vally-civiliation"},
  {name:"Beyond Speech Generation",kind:"Conversational AI research",status:"Conceptual research proposal",description:"Proposes Thread-Aware Conversational Architecture (TACA), a framework for managing interleaved conversations and resuming unfinished discussions. It is not yet an experimentally validated implementation.",url:repoBase+"Beyond-Speech-Genration---A-Research-Paper-by-Pranav-Patil"},
  {name:"KnowledgeBridge",kind:"Knowledge management",status:"Frontend prototype",description:"Explores evidence-based knowledge continuity and handovers, linking organisational claims to sources and surfacing information gaps or contradictions.",url:repoBase+"Pune-hackathon-"},
  {name:"Savarkar's Website",kind:"Historical archive & web development",status:"Interactive website",description:"A historical website with chronology, works, sources, contextual notes, comparisons and an archival image gallery.",url:repoBase+"Savarkars-website"},
  {name:"Tessera / iPhone Duo",kind:"Data analytics & productivity",status:"Developing project",description:"A mobile-oriented application exploring data imports, profiling, visualisation, notes, drawing and productivity tools.",url:repoBase+"App-For-Iphone-Duo"},
  {name:"NovaBank",kind:"Fintech interface exploration",status:"Early project",description:"A banking and fintech interface exploration.",url:repoBase+"Nova-bank"}
];

let scene, camera, renderer, clock, player, playerVelocity, markerObjects = [], interactive = [], keys = {}, discovered = new Set(), puzzleSolved = false;
let activeChapter = null, activeInteractable = null, yaw = 0, pitch = .22, dragging = false, pointer = {x:0,y:0}, started = false, toastTimer;
const moveVector = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const screenCenter = new THREE.Vector2(0,0);
const SAVE_KEY = "pranav-experience-progress-v1";

function loadProgress(){
  try{const saved=JSON.parse(localStorage.getItem(SAVE_KEY)||"{}");discovered=new Set(Array.isArray(saved.discovered)?saved.discovered:[]);puzzleSolved=!!saved.puzzleSolved;}catch{discovered=new Set();puzzleSolved=false;}
}
function saveProgress(){try{localStorage.setItem(SAVE_KEY,JSON.stringify({discovered:[...discovered],puzzleSolved}));}catch{}}
function color(hex){return new THREE.Color(hex);}
function mat(hex,roughness=.8,metalness=0){return new THREE.MeshStandardMaterial({color:hex,roughness,metalness});}
function addMesh(parent,geometry,material,position,scale,rotation){const mesh=new THREE.Mesh(geometry,material);if(position)mesh.position.set(...position);if(scale)mesh.scale.set(...scale);if(rotation)mesh.rotation.set(...rotation);parent.add(mesh);return mesh;}
function box(parent,x,y,z,w,h,d,material){return addMesh(parent,new THREE.BoxGeometry(w,h,d),material,[x,y,z]);}
function cylinder(parent,x,y,z,r1,r2,h,material,segments=24){return addMesh(parent,new THREE.CylinderGeometry(r1,r2,h,segments),material,[x,y,z]);}
function makeLabel(text){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;const ctx=canvas.getContext("2d");
  ctx.fillStyle="rgba(22,39,51,.86)";ctx.beginPath();ctx.roundRect(8,12,496,104,13);ctx.fill();
  ctx.fillStyle="#e8e6dc";ctx.font="700 29px DM Sans, sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text.toUpperCase(),256,64,460);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sprite.scale.set(7.8,1.95,1);return sprite;
}

function createEnvironment(){
  scene=new THREE.Scene();scene.background=color(0xd9e0d7);scene.fog=new THREE.Fog(0xd9e0d7,42,105);
  camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,180);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  $("scene").appendChild(renderer.domElement);
  clock=new THREE.Clock();
  scene.add(new THREE.HemisphereLight(0xf5f2e7,0x7c8e7f,2));
  const sun=new THREE.DirectionalLight(0xffe7c4,2.35);sun.position.set(-25,45,18);sun.castShadow=false;scene.add(sun);
  const fill=new THREE.DirectionalLight(0xc2d7df,.8);fill.position.set(30,20,-30);scene.add(fill);

  const ground=mat(0xd4d6c9);addMesh(scene,new THREE.PlaneGeometry(180,180),ground,[0,-.18,0],null,[-Math.PI/2,0,0]);
  const floor=mat(0xbfc8bc);addMesh(scene,new THREE.CircleGeometry(34,96),floor,[0,-.08,0],null,[-Math.PI/2,0,0]);
  const plaza=mat(0xe2dfd1);addMesh(scene,new THREE.CircleGeometry(13.5,96),plaza,[0,-.03,0],null,[-Math.PI/2,0,0]);
  const darkStone=mat(0xaab4a7), paleStone=mat(0xe9e4d6), gold=mat(0xb79b6b,.48,.25), water= new THREE.MeshStandardMaterial({color:0x91b5b3,roughness:.2,metalness:.35});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(13.5,.13,8,100),gold);ring.rotation.x=Math.PI/2;ring.position.y=.03;scene.add(ring);

  // Radial walkways and subtle paving seams.
  for(let i=0;i<6;i++){const a=i*Math.PI/3;const path=box(scene,Math.sin(a)*19,.015,Math.cos(a)*19,3.2,.08,21,paleStone);path.rotation.y=a;}
  for(let r=8;r<=32;r+=4){const line=new THREE.Mesh(new THREE.TorusGeometry(r,.025,4,120),darkStone);line.rotation.x=Math.PI/2;line.position.y=.015;scene.add(line);}

  // Central reflecting pool and an understated monument.
  cylinder(scene,0,.08,0,3.35,3.35,.22,mat(0x9da99e));cylinder(scene,0,.22,0,2.9,2.9,.12,water);cylinder(scene,0,.55,0,.38,.55,.68,gold);cylinder(scene,0,1.1,0,.28,.28,.46,paleStone);cylinder(scene,0,1.38,0,.43,.43,.12,gold);
  const plinth=box(scene,0,.18,0,1.7,.35,1.7,mat(0x9c9e8e));plinth.position.y=.14;
  const orb=addMesh(scene,new THREE.IcosahedronGeometry(.68,1),mat(0xd4c49f,.35,.42),[0,2.2,0]);orb.material.emissive=color(0x6b5739);orb.material.emissiveIntensity=.12;

  // Chapter pavilions: six unique architectural silhouettes around the hub.
  chapters.forEach((chapter,index)=>createPavilion(chapter,index));
  createLandmarks(paleStone,darkStone,gold);
  createPlayer();
  camera.position.set(0,5.5,8.5);camera.lookAt(0,1.2,0);
  window.addEventListener("resize",onResize);
}

function createPavilion(chapter,index){
  const [x,,z]=chapter.position;const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
  const stone=mat(index%2?0xe7e2d5:0xded9cb), shadow=mat(0x8c9a8c), accent=mat(chapter.color,.42,.22), dark=mat(0x334a52);
  cylinder(group,0,.15,0,4.15,4.15,.3,shadow,48);cylinder(group,0,.34,0,3.65,3.65,.12,stone,48);
  box(group,0,1.5,0,4.7,2.25,3.2,stone);
  // Recessed entrance, lintel, and side columns.
  box(group,0,1.25,1.63,1.25,1.75,.1,dark);
  for(const px of [-1.22,1.22]){cylinder(group,px,1.35,1.72,.14,.14,1.95,accent,12);cylinder(group,px,2.35,1.72,.24,.24,.14,accent,12);}
  box(group,0,2.67,0,5.05,.2,3.5,accent);
  const roof=index===2||index===4?new THREE.ConeGeometry(3.1,1.7,4):new THREE.ConeGeometry(3.0,1.05,4);
  const roofMesh=addMesh(group,roof,shadow,[0,3.35,0]);roofMesh.rotation.y=Math.PI/4;
  // A warm portal ring is the chapter's discoverable beacon.
  const portalMat=new THREE.MeshStandardMaterial({color:chapter.color,emissive:chapter.color,emissiveIntensity:.36,roughness:.35,metalness:.2});
  const portal=new THREE.Mesh(new THREE.TorusGeometry(1.12,.075,12,64),portalMat);portal.position.set(0,1.4,1.82);group.add(portal);
  const sigil=addMesh(group,new THREE.OctahedronGeometry(.35),portalMat,[0,3.9,0]);sigil.userData.chapterId=chapter.id;
  const label=makeLabel(chapter.name);label.position.set(0,5.35,0);group.add(label);
  const light=new THREE.PointLight(chapter.color,chapter.locked && !puzzleSolved ? 0.4 : 1.15,9,2);light.position.set(0,2.0,2.6);group.add(light);
  group.userData.chapterId=chapter.id;
  markerObjects.push({chapter,group,beacon:sigil,portal,light});
  interactive.push({type:"chapter",id:chapter.id,position:new THREE.Vector3(x,0,z),object:sigil,chapter});
}

function createLandmarks(stone,dark,gold){
  // Low-rise Pune-inspired skyline and heritage-inspired gateways around the plaza.
  const buildingColors=[0xc0c8bc,0xb8c1b8,0xd0c6b2,0x9eafa6,0xc4c8bd];
  for(let i=0;i<24;i++){
    const a=i/24*Math.PI*2,r=43+(i%3)*3,h=5+(i%5)*1.9,w=4+(i%3)*.8;
    const b=box(scene,Math.sin(a)*r,h/2-.15,Math.cos(a)*r,w,h,w,mat(buildingColors[i%buildingColors.length]));
    b.rotation.y=a*.4;
    const roof=box(scene,Math.sin(a)*r,h+.02,Math.cos(a)*r,w+.12,.15,w+.12,dark);roof.rotation.y=a*.4;
    for(let y=1.4;y<h-1;y+=1.55)for(let k=-1;k<=1;k++){const win=box(scene,Math.sin(a)*r+k*1.05,y,Math.cos(a)*r+.01,.32,.46,.035,mat(0x839d99,.4,.15));win.rotation.y=a*.4;}
  }
  for(let i=0;i<24;i++){
    const a=i/24*Math.PI*2,r=16+(i%2)*.8,x=Math.sin(a)*r,z=Math.cos(a)*r;
    const trunk=cylinder(scene,x,.85,z,.16,.22,1.7,mat(0x8b7863),8);
    const crown=addMesh(scene,new THREE.IcosahedronGeometry(1.1,1),mat(i%2?0x819787:0x9aaa91),[x,2.2,z]);crown.scale.set(1.05,1.2,1.0);
  }
  // Boundary colonnade.
  for(let i=0;i<32;i++){const a=i/32*Math.PI*2,x=Math.sin(a)*36,z=Math.cos(a)*36;cylinder(scene,x,1,z,.22,.22,2,stone,12);cylinder(scene,x,2.06,z,.38,.38,.14,gold,12);}
}

function createPlayer(){
  player=new THREE.Group();scene.add(player);
  const body=mat(0x344d5a), shirt=mat(0x738c7d), skin=mat(0xc99f7d), pants=mat(0x38424b), shoe=mat(0x202c34);
  const torso=addMesh(player,new THREE.CapsuleGeometry(.39,.64,4,8),shirt,[0,1.25,0]);torso.scale.set(.85,1,0.55);
  addMesh(player,new THREE.SphereGeometry(.28,16,12),skin,[0,2.02,0]);
  addMesh(player,new THREE.CylinderGeometry(.085,.11,.75,10),body,[-.38,1.25,0],[1,1,1],[0,0,-.11]);
  addMesh(player,new THREE.CylinderGeometry(.085,.11,.75,10),body,[.38,1.25,0],[1,1,1],[0,0,.11]);
  for(const x of [-.18,.18]){addMesh(player,new THREE.CylinderGeometry(.12,.14,.65,10),pants,[x,.48,0]);addMesh(player,new THREE.BoxGeometry(.25,.12,.42),shoe,[x,.12,.06]);}
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.64,.018,6,40),mat(0xd6bb8b));halo.rotation.x=Math.PI/2;halo.position.y=.03;player.add(halo);
  playerVelocity=new THREE.Vector3();
}

function onResize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));}

function showToast(message){const el=$("discoveryToast");el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2700);}
function updateProgress(){
  const count=chapters.filter(c=>discovered.has(c.id)&&c.id!=="future").length,goal=3,pct=Math.min(100,Math.round(count/goal*100));
  $("progressBar").style.width=pct+"%";$("progressText").textContent=count+" / 3 DISCOVERED";$("progressPercent").textContent=pct+"%";
  if(count>=3&&!puzzleSolved){$("questTitle").textContent="The Archive awaits";$("questDescription").textContent="Return to the central monument and reflect on the principle that guides this journey.";$("puzzleButton").hidden=false;}
  else if(puzzleSolved){$("questTitle").textContent="The future is open";$("questDescription").textContent="The final chapter is unlocked. Discover the vision that lies ahead.";$("puzzleButton").hidden=true;}
  else{$("questTitle").textContent="A curious beginning";$("questDescription").textContent="Explore the plaza and discover three chapters of this story.";$("puzzleButton").hidden=true;}
}
function openChapter(id){
  const chapter=chapters.find(c=>c.id===id);if(!chapter)return;
  if(chapter.locked&&!puzzleSolved){showToast("The Future is sealed. Complete the Archive Puzzle first.");return;}
  if(!discovered.has(id)){discovered.add(id);saveProgress();updateProgress();showToast("DISCOVERED · "+chapter.name.toUpperCase());}
  activeChapter=chapter;
  $("panelIndex").textContent="CHAPTER "+chapter.number+" / 06";
  $("panelCategory").textContent=chapter.category;$("panelTitle").textContent=chapter.title;
  $("panelBody").innerHTML=chapter.paragraphs.map(p=>"<p>"+escapeHTML(p)+"</p>").join("");
  $("panelFootnote").textContent=chapter.footnote||"A CHAPTER IN AN ONGOING JOURNEY";
  $("panelLinks").innerHTML="";
  if(id==="research"){
    const heading=document.createElement("h3");heading.textContent="PROJECT NOTEBOOK";$("panelBody").appendChild(heading);
    const list=document.createElement("ul");
    projects.forEach(p=>{const li=document.createElement("li");li.innerHTML="<strong>"+escapeHTML(p.name)+"</strong> — "+escapeHTML(p.kind)+". <span style='color:#869187'>"+escapeHTML(p.status)+".</span>";list.appendChild(li);});
    $("panelBody").appendChild(list);
    projects.forEach(p=>{const a=document.createElement("a");a.href=p.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=p.name;a.title=p.description;$("panelLinks").appendChild(a);});
  }
  if(id==="curiosity"){
    const heading=document.createElement("h3");heading.textContent="THE FIELDS I KEEP EXPLORING";$("panelBody").appendChild(heading);
    const list=document.createElement("ul");["Artificial Intelligence and Large Language Models","Robotics and automation","Space research, aviation and aerospace","Semiconductors and chip technology","Advanced engineering","Quantum computation","Startups, business and entrepreneurship","Research and scientific exploration","Indian history, archaeology and heritage"].forEach(t=>{const li=document.createElement("li");li.textContent=t;list.appendChild(li);});$("panelBody").appendChild(list);
  }
  if(id==="future"){
    const heading=document.createElement("h3");heading.textContent="THE IDEA THAT GUIDES THE NEXT CHAPTER";$("panelBody").appendChild(heading);
    const quote=document.createElement("p");quote.innerHTML="<em>“I don't just want to witness the future of India. I want to help build it.”</em>";$("panelBody").appendChild(quote);
  }
  $("storyPanel").hidden=false;$("continueButton").focus();
}
function escapeHTML(value){return value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function closePanels(){$("storyPanel").hidden=true;$("puzzlePanel").hidden=true;$("journalPanel").hidden=true;activeChapter=null;}
function openPuzzle(){
  $("puzzleFeedback").textContent="";$("puzzlePanel").hidden=false;
}
function answerPuzzle(answer){
  const feedback=$("puzzleFeedback");
  if(answer==="integrity"){puzzleSolved=true;saveProgress();updateProgress();feedback.textContent="Correct. Principles give achievement its meaning. The final chapter is now open.";document.querySelectorAll(".puzzle-option").forEach(b=>b.disabled=true);setTimeout(()=>{$("puzzlePanel").hidden=true;showToast("NEW CHAPTER UNLOCKED · THE FUTURE");openChapter("future");},1100);}
  else{feedback.textContent="Look beyond what is gained. Consider what should remain unchanged, whatever the outcome."; }
}
function openJournal(){
  const content=$("journalContent");content.innerHTML="";
  chapters.forEach(c=>{const row=document.createElement("div");row.className="journal-row";const left=document.createElement("span");left.textContent=c.number+" · "+c.name;const right=document.createElement("strong");right.textContent=discovered.has(c.id)?"DISCOVERED":(c.locked&&!puzzleSolved?"SEALED":"UNDISCOVERED");row.append(left,right);content.appendChild(row);});
  const note=document.createElement("p");note.style.cssText="font-size:11px;line-height:1.7;color:#718078;margin-top:18px";note.textContent="Projects discovered: "+projects.length+". Your progress is saved in this browser.";content.appendChild(note);
  $("journalPanel").hidden=false;
}

function closestInteraction(){
  let best=null,bestDist=5.2;
  for(const item of interactive){
    if(item.chapter?.locked&&!puzzleSolved)continue;
    const dist=player.position.distanceTo(item.position);
    if(dist<bestDist){best=item;bestDist=dist;}
  }
  return best;
}
function interact(){
  if(!started)return;
  const item=activeInteractable||closestInteraction();
  if(!item){showToast("Move closer to a chapter marker to explore it.");return;}
  if(item.type==="chapter")openChapter(item.id);
}
function updatePlayer(delta){
  const forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
  const side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  moveVector.set(side,0,forward);
  const moving=moveVector.lengthSq()>0;
  if(moving){
    moveVector.normalize();
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const dx=moveVector.x*cos+moveVector.z*sin;
    const dz=-moveVector.x*sin+moveVector.z*cos;
    player.position.x+=dx*7.2*delta;player.position.z+=dz*7.2*delta;
    player.rotation.y=Math.atan2(dx,dz);
  }
  const d=Math.hypot(player.position.x,player.position.z);
  if(d>31.5){player.position.x*=31.5/d;player.position.z*=31.5/d;}
  player.position.y=0;
  const nearest=closestInteraction();
  activeInteractable=nearest;
  $("interactButton").hidden=!nearest;
  $("nearbyHint").hidden=!nearest;
  if(nearest){const chapter=nearest.chapter;$("nearbyText").textContent=chapter.name+(discovered.has(chapter.id)?" · REVISIT":" · DISCOVER");}
  // Softly pulse chapter beacons and highlight the nearest destination.
  markerObjects.forEach(m=>{const active=nearest?.id===m.chapter.id;m.beacon.rotation.y+=delta*(active?1.9:.55);m.beacon.scale.setScalar(active?1.22:1);m.light.intensity=active?2.0:.95;});
}

function updateCamera(delta){
  const distance=8.7,height=3.6;
  const desired=new THREE.Vector3(player.position.x-Math.sin(yaw)*distance,player.position.y+height+pitch*3,player.position.z-Math.cos(yaw)*distance);
  camera.position.lerp(desired,1-Math.pow(.001,delta));
  cameraTarget.set(player.position.x,player.position.y+1.25,player.position.z);
  camera.lookAt(cameraTarget);
}
function animate(){
  requestAnimationFrame(animate);if(!renderer||!scene)return;
  const delta=Math.min(clock.getDelta(),.045);
  if(started){const panelOpen=!$("storyPanel").hidden||!$("puzzlePanel").hidden||!$("journalPanel").hidden;if(!panelOpen)updatePlayer(delta);updateCamera(delta);}
  const t=clock.elapsedTime;
  scene.children.forEach(o=>{if(o.userData.chapterId){o.position.y=3.9+Math.sin(t*1.5+o.id)*.12;}});
  renderer.render(scene,camera);
}

function bindControls(){
  window.addEventListener("keydown",e=>{
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();
    keys[e.code]=true;
    if(e.code==="KeyE"&&!e.repeat){if(!$("storyPanel").hidden||!$("puzzlePanel").hidden||!$("journalPanel").hidden)return;interact();}
    if(e.code==="Escape")closePanels();
  });
  window.addEventListener("keyup",e=>{keys[e.code]=false;});
  const canvas=renderer.domElement;
  canvas.addEventListener("pointerdown",e=>{dragging=true;pointer.x=e.clientX;pointer.y=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(!dragging)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer.x=e.clientX;pointer.y=e.clientY;yaw-=dx*.005;pitch=THREE.MathUtils.clamp(pitch-dy*.003,-.3,.75);});
  canvas.addEventListener("pointerup",()=>{dragging=false;});
  canvas.addEventListener("pointercancel",()=>{dragging=false;});
  $("startButton").addEventListener("click",startGame);
  $("homeButton").addEventListener("click",e=>{e.preventDefault();if(confirm("Return to the opening screen? Your discoveries will remain saved.")){started=false;$("game").hidden=true;$("intro").hidden=false;}});
  $("interactButton").addEventListener("click",interact);$("puzzleButton").addEventListener("click",openPuzzle);$("journalButton").addEventListener("click",openJournal);
  $("continueButton").addEventListener("click",closePanels);
  document.querySelectorAll("[data-close]").forEach(el=>el.addEventListener("click",closePanels));
  document.querySelectorAll(".puzzle-option").forEach(el=>el.addEventListener("click",()=>answerPuzzle(el.dataset.answer)));
  document.querySelectorAll("[data-move]").forEach(button=>{
    const code={forward:"KeyW",back:"KeyS",left:"KeyA",right:"KeyD"}[button.dataset.move];
    button.addEventListener("pointerdown",e=>{e.preventDefault();keys[code]=true;});
    ["pointerup","pointerleave","pointercancel"].forEach(type=>button.addEventListener(type,()=>{keys[code]=false;}));
  });
}
function startGame(){
  started=true;$("intro").hidden=true;$("game").hidden=false;player.position.set(0,0,10);yaw=0;pitch=.2;
  updateProgress();showToast("WELCOME TO PUNE · YOUR JOURNEY BEGINS");setTimeout(()=>showToast("Explore the six chapter pavilions. Press E to discover."),2400);
}

async function boot(){
  loadProgress();
  try{
    createEnvironment();bindControls();animate();
    $("loading").style.opacity="0";setTimeout(()=>$("loading").remove(),450);
  }catch(error){console.error("Unable to initialise the 3D world:",error);$("loading").hidden=true;$("errorMessage").hidden=false;}
}
boot();