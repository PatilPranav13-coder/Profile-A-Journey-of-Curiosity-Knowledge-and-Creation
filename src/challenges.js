// The circuit uses N, E, S, W bit flags. A signal crosses only connected edges.
export function rotateTile(mask) {
  return ((mask << 1) | (mask >> 3)) & 15;
}

export function traceCircuit(tiles) {
  const powered = new Set();
  const stack = tiles[0] & 8 ? [0] : [];
  while (stack.length) {
    const i = stack.pop();
    if (powered.has(i)) continue;
    powered.add(i);
    for (const [bit, offset, opposite, inside] of [
      [1, -3, 4, i >= 3], [2, 1, 8, i % 3 !== 2],
      [4, 3, 1, i < 6], [8, -1, 2, i % 3 !== 0]
    ]) {
      if (inside && (tiles[i] & bit) && (tiles[i+offset] & opposite)) stack.push(i + offset);
    }
  }
  return {powered, solved: powered.size === 9 && Boolean(tiles[8] & 2)};
}

export const CIRCUIT = [10,10,12,6,10,9,3,10,10];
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

export function mountTask(task, valid, finish) {
  const byId = id => document.getElementById(id);
  const options = byId("taskOptions"), hint = byId("puzzleFeedback");
  const after = (ms,fn) => setTimeout(()=>{ if (valid()) fn(); },ms);
  function layout(title, intro, name) {
    byId("puzzleTitle").textContent = title;
    byId("taskIntro").textContent = intro;
    options.className = "puzzle-options " + name;
    options.replaceChildren();
    hint.textContent = "";
  }
  function choice(label,action) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "puzzle-option";
    b.textContent = label;
    b.addEventListener("click",()=>{ if (valid() && !b.disabled) action(b); });
    options.append(b);
    return b;
  }

  if (task.id === "memory") {
    layout("Twin constellations","Find three pairs in as few turns as possible. Each pair has a shape and a name.","memory-grid");
    const deck = ["☄ Comet","✧ Nova","☾ Moon"];
    let first, busy = false, turns = 0, pairs = 0;
    const report = () => { hint.textContent = pairs+" / 3 pairs  ·  "+turns+" turns"; };
    report();
    shuffle([...deck,...deck]).forEach((face, i)=>{
      const back = "✦  " + (i+1);
      const card = choice(back,b=>{
        if (busy || first === b) return;
        b.classList.add("flipped");
        b.textContent = face;
        chime(380+deck.indexOf(face)*115);
        if (!first) {first = b; return;}
        turns++;
        const a = first;
        first = null;
        if (a.textContent === face) {
          pairs++;
          a.disabled = b.disabled = true;
          chime(640,1100);
          if (pairs===3) after(380,()=>finish("memory",pairs));
        } else {
          busy = true;
          after(780,()=>{
            for (const tile of [a,b]) {
              tile.textContent = tile.dataset.back;
              tile.classList.remove("flipped");
            }
            busy = false;
          });
        }
        report();
      });
      card.dataset.back = back;
    });
  } else if (task.id === "build") {
    layout("Light up the lab","Tap a tile to rotate it. Connect IN to OUT through all nine tiles. Follow the lit path from the top left.","circuit-grid");
    const tiles = CIRCUIT.map((mask,i)=>{
      const n = Math.floor(Math.random()*4);
      for(let j=0;j<n;j++) mask=rotateTile(mask);
      return i===0 ? 5 : mask;
    });
    let moves = 0, solved = false;
    const paint = () => {
      const state = traceCircuit(tiles);
      solved = state.solved;
      tiles.forEach((mask,i)=>{
        const button = options.children[i];
        button.classList.toggle("lit",state.powered.has(i));
        const edges = ["north","east","south","west"].filter((_,j)=>mask & (1<<j));
        button.setAttribute("aria-label","Tile "+(i+1)+", "+edges.join(" and ")+(state.powered.has(i)?", powered":""));
        button.dataset.edges = edges.join(" ");
      });
      hint.textContent = state.powered.size+" / 9 lit  ·  "+moves+" turns"+(moves>=12 && !solved ? "  ·  Try a zigzag across the rows." : "");
      if (solved) after(440,()=>finish("build",tiles));
    };
    tiles.forEach((_,i)=>{
      const tile=choice("",()=>{
        if (solved) return;
        moves++;
        tiles[i] = rotateTile(tiles[i]);
        paint();
        chime(270+traceCircuit(tiles).powered.size*60);
      });
      for (const edge of ["north","east","south","west"]) {
        const line = document.createElement("i");
        line.className = edge;
        tile.append(line);
      }
    });
    paint();
  } else {
    layout("Echoes of the Archive","Watch the four symbols light up. Repeat the sequence to open the inscription.","echo-grid");
    const glyphs = ["◆","☀","☾","✦"], notes=[294,370,440,587];
    const pattern = [...shuffle([0,1,2,3]).slice(0,3),Math.floor(Math.random()*4)];
    const pads = [];
    let listening=false, at=0, round=0;
    function pulse(i) {
      chime(notes[i],notes[i],.42);
      const pad = pads[i];
      pad.classList.add("ringing");
      after(370,()=>pad.classList.remove("ringing"));
    }
    function play(){
      round++;
      const run=round;
      listening=false;
      at=0;
      hint.textContent="Watch…";
      pattern.forEach((v,i)=>after(350+i*690,()=>{
        if (run===round) {pulse(v);hint.textContent="Watch  ·  "+(i+1)+" / 4   "+glyphs[v];}
      }));
      after(3080,()=>{
        if (run===round) {listening=true;hint.textContent="Your turn  ·  0 / 4";}
      });
    }
    glyphs.forEach((symbol,i)=>{
      const b=choice(symbol,()=>{
        if (!listening) return;
        pulse(i);
        if (pattern[at]!==i) {
          hint.textContent="Listen again. The pattern stays the same.";
          listening=false;
          after(850,play);
          return;
        }
        hint.textContent="Your turn  ·  "+(++at)+" / 4";
        if (at===4) {
          listening=false;
          round++;
          after(440,reflection);
        }
      });
      b.setAttribute("aria-label",["Diamond","Sun","Moon","Star"][i]);
      pads.push(b);
    });
    const replay=choice("▶  Play pattern",()=>{
      replay.textContent="↻  Hear it again";
      play();
    });
    replay.classList.add("echo-play");
    function reflection() {
      layout("A choice at the Archive","Your prototype has a flaw. A demo is due today. What do you do?","reflection-grid");
      shuffle([["speed","Show only the parts that work and keep the flaw quiet."],
        ["integrity","Explain the flaw, who it affects and how you would fix it."],
        ["recognition","Let a teammate take the blame to protect the project."]]).forEach(([key,label])=>{
        choice(label,()=>{
          if (!finish("reflection",key)) {
            hint.textContent="How would that choice affect the people trusting your work?";
            chime(300,120);
          }
        });
      });
      options.firstElementChild.focus();
    }
  }
  options.firstElementChild.focus({preventScroll:true});
}
