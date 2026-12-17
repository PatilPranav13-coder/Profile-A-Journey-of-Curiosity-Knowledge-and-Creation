// The five tasks keep their original save identifiers. Skyway now has five
// sectors of four gates each, extending the course from 12 to 20 stars.
export const SECTIONS=5, PER_SECTION=4;
export const ROUTE_LENGTH=SECTIONS*PER_SECTION;
export const PAIRS=[3,6], ECHO_LENGTHS=[3,4,5];

// Start and pause are commands, not a toggle. A pause command must never
// unexpectedly resume a stopped Skyway run.
export function skywayActiveState(active, action) {
  if (action === "start") return true;
  if (action === "pause") return false;
  return Boolean(active);
}

export function buildRoute(random=Math.random) {
  const mirror=random()<.5 ? -1 : 1;
  const layout = [
    // Sector 1: introduces lane changes and the first jump.
    [0,false],[-1,false],[0,true],[1,false],
    // Sector 2: two elevated stars, with time to recover between them.
    [0,true],[-1,false],[0,false],[1,true],
    // Sector 3: alternates between a clear lane and jump gates.
    [0,false],[-1,true],[0,false],[1,true],
    // Sector 4: changes direction while retaining one-lane moves.
    [0,true],[1,false],[0,true],[-1,false],
    // Sector 5: a final, slightly more demanding sequence.
    [0,true],[1,false],[0,true],[1,true]
  ];
  return layout.map(([lane,high],i)=>({lane:lane*mirror,high,distance:14*(i+1)}));
}
export function jumpHeight(t) {
  return Math.max(0,8.65*t-8.65*t*t);
}
export function gateResult(gate,x,lift) {
  if(Math.abs(x-gate.lane*2.5)>1.06)return "lane";
  return gate.high && lift<.77 ? "jump" : "clear";
}

// Bit flags point north, east, south and west. The second grid splits into
// two branches. It includes two locked contacts that the player routes around.
export const CIRCUIT=[10,10,12,6,10,9,3,10,10];
export const BOARDS=[
  {size:3, target:CIRCUIT, fixed:[]},
  {size:4, target:[14,10,10,12,5,6,10,9,5,3,12,4,3,10,11,11], fixed:[5,14]}
];

export function rotateTile(mask) {
  return ((mask<<1)|(mask>>3))&15;
}
export function traceCircuit(tiles){
  const size=Math.sqrt(tiles.length);
  const powered=new Set();
  if(!Number.isInteger(size))return {powered,solved:false};
  const stack=tiles[0]&8?[0]:[];
  let open=0;
  while(stack.length){
    const i=stack.pop();
    if(powered.has(i))continue;
    powered.add(i);
    for(const [bit,offset,back,inside] of [
      [1,-size,4,i>=size],[2,1,8,i%size!==size-1],
      [4,size,1,i<tiles.length-size],[8,-1,2,i%size!==0]
    ]){
      if(!(tiles[i]&bit))continue;
      if(inside && (tiles[i+offset]&back))stack.push(i+offset);
      else if(!(i===0 && bit===8) && !(i===tiles.length-1 && bit===2))open++;
    }
  }
  return {powered,open,solved:!open && powered.size===tiles.length && Boolean(tiles.at(-1)&2)};
}

export function validGrid(tiles,board) {
  if (!Array.isArray(tiles) || tiles.length!==board.target.length)return false;
  return board.target.every((mask,i)=>{
    if(board.fixed.includes(i))return tiles[i]===mask;
    for(let r=0;r<4;r++,mask=rotateTile(mask))if(tiles[i]===mask)return true;
    return false;
  }) && traceCircuit(tiles).solved;
}
export function scramble(board,random=Math.random) {
  return board.target.map((mask,i)=>{
    if(board.fixed.includes(i))return mask;
    const turns=i===0?(board.size===3?1:3):Math.floor(random()*4);
    for(let r=0;r<turns;r++) mask=rotateTile(mask);
    return mask;
  });
}

export function completedTrial(task,result){
  if(task==="trail")return result===SECTIONS;
  if(task==="memory")return Array.isArray(result) && result.length===PAIRS.length &&
    PAIRS.every((n,i)=>result[i]===n);
  if(task==="build")return Array.isArray(result) && result.length===BOARDS.length &&
    BOARDS.every((b,i)=>validGrid(result[i],b));
  if(task==="reflection")return result?.choice==="integrity" &&
    Array.isArray(result.rounds) && result.rounds.length===ECHO_LENGTHS.length &&
    ECHO_LENGTHS.every((n,i)=>result.rounds[i]===n);
  return false;
}
