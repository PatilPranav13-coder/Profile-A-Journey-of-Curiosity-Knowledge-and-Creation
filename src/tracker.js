import { chapters } from "./content.js";
import { LEVELS, readingProgress } from "./progress.js?v=10";

function node(tag, className, text=""){
  const el=document.createElement(tag);
  el.className=className;
  el.textContent=text;
  return el;
}

// A checkpoint is earned by winning a game. Its ring fills as the player
// visits distinct pages of the stories belonging to that checkpoint.
function makeTrack(root,openLevel){
  const path=node("div","journey-path");
  const stops=node("div","journey-stops");
  const first=node("span","journey-stop");
  first.append(node("span","journey-pin","✓"),node("span","journey-label","Start"));
  stops.append(first);
  const steps=LEVELS.map((level,i)=>{
    const step=node(openLevel?"button":"span","journey-stop");
    const pin=node("span","journey-pin");
    pin.setAttribute("aria-hidden","true");
    step.append(pin,node("span","journey-label","Level "+(i+1)));
    if(openLevel){
      step.type="button";
      step.disabled=true;
      step.addEventListener("click",()=>openLevel(i));
    }
    stops.append(step);
    return {step,pin};
  });
  const marker=node("span","journey-marker");
  marker.setAttribute("aria-hidden","true");
  const photo=node("img","journey-face");
  photo.src="./pranav.jpg";
  photo.alt="";
  photo.width=photo.height=40;
  const ns="http://www.w3.org/2000/svg";
  const ring=document.createElementNS(ns,"svg");
  ring.setAttribute("viewBox","0 0 44 44");
  const arc=document.createElementNS(ns,"circle");
  for(const [name,value] of Object.entries({cx:22,cy:22,r:20,pathLength:100,fill:"none","stroke-width":3,"stroke-dasharray":100})){
    arc.setAttribute(name,String(value));
  }
  ring.append(arc);
  marker.append(photo,ring,node("span","journey-check","✓"));
  path.append(stops,marker);
  root.append(path);

  return (completed,progress,animate)=>{
    steps.forEach(({step,pin},i)=>{
      const reached=i<completed;
      const read=progress.levels[i].finished;
      const name="Level "+(i+1)+" · "+LEVELS[i].name;
      const status=reached?(read?"Read":"Unlocked"):i===completed?"Current game":"Locked";
      if(openLevel)step.disabled=!reached;
      step.dataset.state=reached?"won":i===completed?"next":"locked";
      step.title=reached&&openLevel?"Read "+name:name+" · "+status;
      step.setAttribute("aria-label",name+" · "+status+(reached&&openLevel?". Open stories.":""));
      pin.textContent=reached?"✓":String(i+1);
    });
    const active=progress.levels[completed-1];
    arc.setAttribute("stroke-dashoffset",String(active?100-100*active.seen/active.total:100));
    if(animate && completed>0 && !matchMedia("(prefers-reduced-motion: reduce)").matches){
      // The dialog can lay out at the new checkpoint while it opens.
      // Snap both the photo and the rail back before starting their travel.
      root.classList.add("journey-reset");
      root.dataset.completed=String(completed-1);
      marker.getBoundingClientRect();
      root.classList.remove("journey-reset");
    }
    root.dataset.completed=String(completed);
    root.setAttribute("aria-label",completed+" of "+LEVELS.length+" levels completed. "+
      progress.read+" of "+chapters.length+" stories read.");
  };
}

export function makeTrackers(openLevel){
  const menu=makeTrack(document.getElementById("menuTrack"),openLevel);
  const story=makeTrack(document.getElementById("storyTrack"));
  const journal=makeTrack(document.getElementById("journalTrack"));
  return (completed,viewed,animate=false)=>{
    const progress=readingProgress(completed,viewed);
    menu(completed,progress,false);
    story(completed,progress,animate);
    journal(completed,progress,false);
    document.getElementById("menuProgress").textContent=completed+" / "+LEVELS.length+" levels complete";
    document.getElementById("readProgress").textContent=progress.read+" / "+chapters.length+" stories read";
    document.getElementById("journalProgress").textContent=completed+" of "+LEVELS.length+" levels complete";
    document.getElementById("hudCount").textContent=completed+"/"+LEVELS.length;
    const journalButton=document.getElementById("journalButton");
    journalButton.title="Journal · "+completed+" of "+LEVELS.length+" levels complete";
    journalButton.setAttribute("aria-label","Open "+journalButton.title);
    document.getElementById("trackHint").textContent=completed
      ?"Choose a completed level to read its stories."
      :"Win each game to unlock its stories.";
    return progress;
  };
}
