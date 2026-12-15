import {BOARDS, PAIRS, ECHO_LENGTHS, rotateTile, traceCircuit, scramble} from "./trials.js?v=8";
import {bodies,voices} from "./art.js?v=8";
import {boardView} from "./boards.js?v=8";

export function shuffle(items) {
  const copy = [...items];
  for (let i=copy.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

let audio;
export function chime(note, end = note*1.3, duration = .16, wave = "sine") {
  if (document.documentElement.dataset.audio !== "on" || !window.AudioContext) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(()=>{});
    const t = audio.currentTime, gain = audio.createGain(), tone = audio.createOscillator();
    tone.type = wave;
    tone.frequency.setValueAtTime(note,t);
    tone.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.055,t);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(t);
    tone.stop(t+duration);
  } catch { /* The puzzles are also playable in silence. */ }
}

export function mountTask(task,valid,finish,graphics){
  const $=id=>document.getElementById(id),panel=$("puzzlePanel");
  const options=$("taskOptions"),hint=$("puzzleFeedback"),stats=$("taskStats"),action=$("taskAction");
  const kind=task.id,results=[];
  panel.dataset.kind=kind;
  const view=graphics.renderer.board
    ?graphics.renderer.board(kind,panel,options)
    :boardView(graphics,kind,panel,options);
  const pending=new Set();
  let round=0,act=null;
  function after(ms,fn){
    const id=setTimeout(()=>{
      pending.delete(id);
      if(valid())fn();
    },ms);
    pending.add(id);
  }
  function cancel(){
    for(const id of pending)clearTimeout(id);
    pending.clear();
  }
  function layout(mode,title,copy,total,label,fn){
    cancel();
    $("puzzleTitle").textContent=title;
    $("taskIntro").textContent=copy;
    $("roundCount").textContent=total?"ROUND 0"+(round+1)+"  /  0"+total:"THE INSCRIPTION";
    options.dataset.mode=mode;
    options.dataset.round=String(round+1);
    options.dataset.phase="ready";
    options.replaceChildren();
    options.removeAttribute("data-size");
    stats.textContent=hint.textContent="";
    act=fn;
    action.hidden=!label;action.disabled=false;action.textContent=label||"";
  }
  const trigger=()=>{if(valid()&&!action.disabled)act?.();};
  action.addEventListener("click",trigger);
  function navigate(e){
    const width=Number(options.dataset.size)||(options.dataset.mode==="choice"?1:2);
    const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:-width,ArrowDown:width}[e.key];
    if(!step)return;
    e.preventDefault();
    let i=Array.from(options.children).indexOf(e.target);
    do {i+=step;} while(options.children[i]?.disabled);
    options.children[i]?.focus();
  }
  options.addEventListener("keydown",navigate);
  function cell(label,fn){
    const b=document.createElement("button");
    b.type="button";b.setAttribute("aria-label",label);
    b.addEventListener("click",()=>{if(valid())fn();});
    options.append(b);
    return b;
  }
  function advance(value,total,next){
    action.disabled=true;
    options.dataset.phase="won";
    results.push(value);
    hint.textContent=round+1===total?"Complete!":"Round clear. Get ready…";
    chime(530,1210,.43);
    after(840,()=>{
      round++;
      if(round<total)next();
      else if(kind==="reflection")inscription();
      else finish(kind,results);
    });
  }

  function memory(){
    const count=PAIRS[round],deck=shuffle(Array.from({length:count*2},(_,i)=>i%count));
    let first=-1,busy=false,moves=0,found=0,streak=0,scanned=false;
    const cards=[];
    const report=()=>{stats.textContent=found+" / "+count+" pairs  ·  "+moves+" turns  ·  "+streak+" streak";};
    function flip(i,state){
      const card=cards[i];
      card.dataset.state=state;
      card.setAttribute("aria-label","Card "+(i+1)+(state==="down"?"":", "+bodies[deck[i]])+(state==="found"?", matched":""));
      card.disabled=state==="found";
    }
    function pick(i){
      if(busy || cards[i].dataset.state!=="down")return;
      flip(i,"up");chime(330+deck[i]*55);
      if(first<0){
        first=i;action.disabled=true;hint.textContent="Find the other "+bodies[deck[i]]+".";return;
      }
      const a=first;first=-1;moves++;
      if(deck[i]===deck[a]){
        found++;streak++;
        flip(a,"found");flip(i,"found");report();
        hint.textContent=streak>1?streak+" in a row!":"Pair found!";
        chime(530+streak*60,1150,.32);
        action.disabled=scanned;
        if(found===count){busy=true;advance(found,PAIRS.length,memory);}
      }else{
        streak=0;busy=true;report();hint.textContent="Different skies. Remember both positions.";
        after(950,()=>{
          flip(a,"down");flip(i,"down");busy=false;action.disabled=scanned;
          hint.textContent="Choose another pair.";
        });
      }
    }
    layout("cards",round?"Deep space":"Orbit match",
      "Flip two cards to find a pair. Chain matches without a miss. One scan reveals the whole deck for two seconds.",
      PAIRS.length,"✧  Scan deck",()=>{
        if(busy||scanned||first!==-1)return;
        busy=scanned=action.disabled=true;action.textContent="Scan used";
        cards.forEach((c,i)=>{if(!c.disabled)flip(i,"up");});
        chime(390,990,.6);hint.textContent="Memorize the sky…";
        after(2100,()=>{
          cards.forEach((c,i)=>{if(!c.disabled)flip(i,"down");});
          busy=false;hint.textContent="Find the pairs.";
        });
      });
    options.dataset.size=round?"4":"3";
    deck.forEach((_,i)=>{cards.push(cell("",()=>pick(i)));flip(i,"down");});
    report();hint.textContent="Pick any two cards.";
    view.build(deck);cards[0].focus({preventScroll:true});
  }

  function circuit(){
    const board=BOARDS[round],tiles=scramble(board),pieces=[];
    let moves=0,helped=false,won=false;
    const turnsToGoal=i=>{
      let mask=tiles[i],count=0;
      while(mask!==board.target[i] && count<4){mask=rotateTile(mask);count++;}
      return count;
    };
    const par=tiles.reduce((sum,_,i)=>sum+turnsToGoal(i),0);
    function refresh(){
      const path=traceCircuit(tiles);
      pieces.forEach((b,i)=>{
        const powered=path.powered.has(i);
        const ports=["north","east","south","west"].filter((_,d)=>tiles[i]&(1<<d));
        b.dataset.state=powered?"lit":"off";
        b.dataset.mask=String(tiles[i]);
        b.setAttribute("aria-label","Tile "+(i+1)+", "+ports.join(" and ")+(powered?", powered":"")+(b.disabled?", locked":""));
      });
      stats.textContent=path.powered.size+" / "+tiles.length+" lit  ·  "+moves+" turns  ·  Par "+par;
      hint.textContent=path.powered.size?path.open+" open contacts. Connect every track.":"Rotate the first tile to take power from IN.";
      if(path.solved){
        won=true;advance(tiles.slice(),BOARDS.length,circuit);
        if(moves<=par&&!helped)hint.textContent="Perfect circuit! No wasted turns.";
      }
    }
    function rotate(i,n=1){
      if(won||board.fixed.includes(i))return;
      const b=pieces[i];
      for(let k=0;k<n;k++)tiles[i]=rotateTile(tiles[i]);
      b.dataset.turns=String(Number(b.dataset.turns)+n);
      moves+=n;chime(256,530,.12,"triangle");refresh();
    }
    layout("circuit",round?"Split current":"Power grid",
      (round?"The two ◆ tiles are locked. ":"")+"Turn tiles clockwise to light every track from IN to OUT. Can you finish on par?",
      BOARDS.length,"⚡  Align one tile",()=>{
        const i=tiles.findIndex((_,j)=>turnsToGoal(j)>0);
        if(i===-1||helped||won)return;
        helped=action.disabled=true;action.textContent="Hint used";
        rotate(i,turnsToGoal(i));
      });
    options.dataset.size=String(board.size);
    tiles.forEach((mask,i)=>{
      const b=cell("",()=>rotate(i));
      b.disabled=board.fixed.includes(i);
      b.dataset.turns="0";b.dataset.mask=String(mask);
      pieces.push(b);
    });
    refresh();view.build();pieces[0].focus({preventScroll:true});
  }

  function echo(){
    const count=ECHO_LENGTHS[round],reverse=round===ECHO_LENGTHS.length-1;
    const notes=[293.66,369.99,440,587.33],pads=[],phrase=[];
    for(let i=0;i<count;i++){
      const pool=notes.map((_,j)=>j).filter(j=>j!==phrase.at(-1));
      phrase.push(shuffle(pool)[0]);
    }
    if(reverse&&phrase.every((n,i)=>n===phrase[count-1-i])){
      phrase[count-1]=notes.findIndex((_,i)=>i!==phrase[0]&&i!==phrase[count-2]);
    }
    const answer=reverse?phrase.slice().reverse():phrase;
    let at=0,mistakes=0;
    const report=()=>{stats.textContent=(reverse?"Reverse":"Forward")+"  ·  "+at+" / "+count+" notes";};
    function pulse(i,ms){
      const b=pads[i];
      b.dataset.state="lit";b.setAttribute("aria-pressed","true");
      chime(notes[i],notes[i]*1.003,.44);
      after(ms,()=>{b.dataset.state="off";b.setAttribute("aria-pressed","false");});
    }
    function play(){
      cancel();
      at=0;report();
      pads.forEach(b=>{b.dataset.state="off";b.setAttribute("aria-pressed","false");});
      options.dataset.phase="playing";action.disabled=true;action.textContent="↻  Replay";
      hint.textContent="Watch the dials…";
      const beat=820-round*110+Math.min(2,mistakes)*115;
      phrase.forEach((i,k)=>after(420+k*beat,()=>{
        pulse(i,beat*.7);hint.textContent=(k+1)+"  ·  "+voices[i];
      }));
      after(420+count*beat,()=>{
        options.dataset.phase="input";action.disabled=false;
        hint.textContent=reverse?"Your turn. Last note first!":"Your turn. Repeat the sequence.";
      });
    }
    function press(i){
      if(options.dataset.phase!=="input")return;
      pulse(i,240);
      if(i!==answer[at]){
        mistakes++;
        options.dataset.phase="retry";action.disabled=true;
        hint.textContent="Try again. Same notes, slower this time.";
        after(1250,play);return;
      }
      at++;report();hint.textContent=voices[i]+"  ·  "+(count-at)+" left";
      if(at===count)advance(count,ECHO_LENGTHS.length,echo);
    }
    layout("echo",reverse?"Backwards in time":"Echo chamber",
      reverse?"Watch five notes. Play them back in reverse, from last to first.":"Watch the dials light up, then play the same notes in order. Sound is optional.",
      ECHO_LENGTHS.length,"▶  Play pattern",play);
    voices.forEach((label,i)=>{
      const b=cell(label,()=>press(i));b.textContent=label;
      b.dataset.state="off";b.setAttribute("aria-pressed","false");
      pads.push(b);
    });
    report();hint.textContent="Press Play pattern to begin.";
    view.build();action.focus({preventScroll:true});
  }

  function inscription(){
    layout("choice","A choice at the Archive","Your prototype has a flaw. A demo is due today. What do you do?");
    stats.textContent="Three melodies restored";
    shuffle([["speed","Show only the parts that work and keep the flaw quiet."],
      ["integrity","Explain the flaw, who it affects and how you would fix it."],
      ["recognition","Let a teammate take the blame to protect the project."]]).forEach(([key,label])=>{
      cell(label,()=>{
        if(!finish(kind,{rounds:results,choice:key})){
          hint.textContent="How would that choice affect the people trusting your work?";
          chime(300,120);
        }
      }).textContent=label;
    });
    view.build();options.firstElementChild.focus({preventScroll:true});
  }

  ({memory,build:circuit,reflection:echo})[kind]();
  return ()=>{
    cancel();view.dispose();
    action.removeEventListener("click",trigger);
    options.removeEventListener("keydown",navigate);
    options.replaceChildren();
  };
}