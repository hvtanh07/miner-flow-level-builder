/* Miner Flow level format: the game's standard format (sample files from the team, 2026-12-21).
   One level is one JSON object with these keys, in this order:

   name        level name, e.g. "Heart"
   slots       slots at the start (RV Slot can add up to 6 in total)
   picture     the brick wall, one string per row, top row first. A color letter is a brick, "." is no brick.
   columns     mine cart columns, left to right (1-5). Each column is a list of carts, front cart first.
               A cart: {"color":5,"miners":18,"hidden":false,"link":-1,"lock":0}
                 color   color number (see STD_COLOR: the picture uses the letter, carts use the number)
                 hidden  Hidden Cart
                 link    -1 = no link; two carts with the same number are Linked Carts
                 lock    Locked Cart counter, 0 = not locked
   slotLocks   one number per slot: Locked Slot counter, 0 = open
   blocker     null, or {"first":0,"second":1,"count":2}: Blocked Queue between two columns (counted from 0)

   The level number is not in the JSON: it is the row in the Level Data sheet (column A).
   Inside the tool a level is kept in an internal shape (Level, Name, Difficulty, Colors, SlotCount, SlotLocks,
   WallRows, Columns with Color letters, BlockedQueue). toStandard / fromStandard convert. Difficulty and Colors
   are tool-only and are not written to the file.

   Rule the checks use: every color has as many miners in its carts as bricks on the wall. */

export const VERSION=1;
export const KEYS=['Level','Name','Difficulty','Colors','SlotCount','SlotLocks','WallRows','Columns','BlockedQueue'];
export const CART_KEYS=['Color','Miners','Hidden','Lock','Link'];

/* The 8 colors of the GDD's color list (Core game object concept), in the GDD's order. The color number in the
   level file is the place in that list counted from 0: it matches every number in the team's sample files
   (L 2, Y 4, P 5, N 7, W 10). Hex values are the GDD's. Letters L, Y, P, N come from the sample files; R, B, G, O
   are the tool's own until the game says otherwise. */
export const PALETTE=[
  {k:'R',n:0,name:'Red',hex:'#D9363E'},
  {k:'B',n:1,name:'Blue',hex:'#2563EB'},
  {k:'L',n:2,name:'Light blue',hex:'#22B8D1'},
  {k:'G',n:3,name:'Green',hex:'#1B8641'},
  {k:'Y',n:4,name:'Yellow',hex:'#F4BE0B'},
  {k:'P',n:5,name:'Pink',hex:'#F472B6'},
  {k:'O',n:6,name:'Orange',hex:'#F58220'},
  {k:'N',n:7,name:'Purple',hex:'#7C4DDB'},
];
/* Colors the GDD lists after the 8 (seen in the references only). The tool reads them so a team file that uses one
   loads without losing it, but they are not in the palette and the checks flag them. */
export const EXTRA_COLORS=[
  {k:'H',n:8,name:'Brown',hex:'#9A5B2E'},
  {k:'D',n:9,name:'Dark blue',hex:'#1E2A8A'},
  {k:'W',n:10,name:'White',hex:'#F3F1EA'},
];
export const COLOR_KEYS=PALETTE.map(p=>p.k);
const ALL_COLORS=[...PALETTE,...EXTRA_COLORS];
export const STD_COLOR=Object.fromEntries(ALL_COLORS.map(p=>[p.k,p.n]));
const STD_LETTER=Object.fromEntries(ALL_COLORS.map(p=>[p.n,p.k]));
export const LIGHT=new Set(['L','Y','P','O','W']);
export const colorHex=k=>(ALL_COLORS.find(p=>p.k===k)||{hex:'#888'}).hex;
export const colorName=k=>(ALL_COLORS.find(p=>p.k===k)||{name:k}).name;
export const EMPTY='.';
export const DIFFICULTY=[{v:0,name:'Normal'},{v:1,name:'Hard'},{v:2,name:'Super hard'}];
export const LIMITS={minColumns:1,maxColumns:5,minMiners:5,maxMiners:40,maxSlots:6,maxWall:48};

export function blankLevel(n){
  const rows=[
    '..BBBB..',
    '.BLLLLB.',
    'BLLYYLLB',
    'BLYYYYLB',
    'BLLYYLLB',
    '.BLLLLB.',
    '..BBBB..'];
  return normalize({Level:n||1,Difficulty:0,Colors:'BLY',SlotCount:5,SlotLocks:[0,0,0,0,0],WallRows:rows,
    Columns:[[{Color:'B',Miners:10},{Color:'Y',Miners:8}],[{Color:'L',Miners:10},{Color:'B',Miners:8}],[{Color:'L',Miners:8}]],BlockedQueue:null});
}

/* Cart: keys in a fixed order, element keys only when set. */
export function normCart(c){
  const o={Color:String(c&&c.Color||'').toUpperCase().slice(0,1)||'?',Miners:Math.round(+(c&&c.Miners))||0};
  if(c&&c.Hidden)o.Hidden=true;
  if(c&&+c.Lock>0)o.Lock=Math.round(+c.Lock);
  if(c&&+c.Link>0)o.Link=Math.round(+c.Link);
  for(const k of Object.keys(c||{}))if(!CART_KEYS.includes(k))o[k]=c[k];
  return o;
}
/* Fill in anything missing and put the keys in order. Unknown keys are kept at the end so nothing is lost. */
export function normalize(src){
  src=src&&typeof src==='object'?src:{};
  const out={};
  out.Level=src.Level===null?null:Number.isFinite(+src.Level)&&src.Level!==''&&src.Level!=null?+src.Level:1;
  out.Name=typeof src.Name==='string'?src.Name:'';
  out.Difficulty=Number.isFinite(+src.Difficulty)?+src.Difficulty:0;
  out.Colors=typeof src.Colors==='string'?src.Colors:inferColors(src);
  out.SlotCount=+src.SlotCount>0?Math.round(+src.SlotCount):5;
  let locks=Array.isArray(src.SlotLocks)?src.SlotLocks.map(x=>Math.max(0,Math.round(+x)||0)):[];
  while(locks.length<out.SlotCount)locks.push(0);locks.length=out.SlotCount;
  out.SlotLocks=locks;
  out.WallRows=Array.isArray(src.WallRows)?src.WallRows.map(String):[];
  out.Columns=Array.isArray(src.Columns)?src.Columns.map(col=>Array.isArray(col)?col.map(normCart):[]):[];
  const bq=src.BlockedQueue;
  out.BlockedQueue=bq&&Array.isArray(bq.Columns)?{Columns:bq.Columns.slice(0,2).map(x=>Math.round(+x)||0),Count:Math.max(1,Math.round(+bq.Count)||1)}:null;
  for(const k of Object.keys(src))if(!(k in out))out[k]=src[k];
  return out;
}
function inferColors(src){
  const s=new Set();(src.WallRows||[]).forEach(r=>{for(const ch of String(r))if(ch!==EMPTY)s.add(ch);});
  return COLOR_KEYS.filter(k=>s.has(k)).join('')+[...s].filter(k=>!COLOR_KEYS.includes(k)).join('');
}

/* Internal level -> standard object, keys in the standard order. */
export function toStandard(lv){
  lv=normalize(lv);
  const bq=lv.BlockedQueue;
  return {
    name:lv.Name||'',
    slots:lv.SlotCount,
    picture:[...lv.WallRows],
    columns:lv.Columns.map(col=>col.map(c=>({color:c.Color in STD_COLOR?STD_COLOR[c.Color]:-1,miners:c.Miners,hidden:!!c.Hidden,link:c.Link>0?c.Link:-1,lock:c.Lock>0?c.Lock:0}))),
    slotLocks:[...lv.SlotLocks],
    blocker:bq?{first:bq.Columns[0],second:bq.Columns[1],count:bq.Count}:null,
  };
}
/* Standard object -> internal level. level = the level number (from the sheet row or list position), or null. */
export function fromStandard(o,level=null){
  const cols=Array.isArray(o.columns)?o.columns:[];
  let top=0;cols.forEach(col=>(col||[]).forEach(c=>{if(+c.link>top)top=+c.link;}));
  const zero=cols.some(col=>(col||[]).some(c=>c&&c.link===0))?top+1:0; // link 0 is a real group in the file; inside the tool groups start at 1
  const rows=Array.isArray(o.picture)?o.picture.map(String):[];
  return normalize({Level:level,Name:typeof o.name==='string'?o.name:'',Difficulty:0,Colors:undefined,
    SlotCount:+o.slots>0?+o.slots:5,SlotLocks:Array.isArray(o.slotLocks)?o.slotLocks:[],WallRows:rows,
    Columns:cols.map(col=>(col||[]).map(c=>({Color:STD_LETTER[c.color]||'?',Miners:+c.miners||0,Hidden:!!c.hidden,
      Lock:+c.lock||0,Link:c.link===0?zero:+c.link>0?+c.link:0}))),
    BlockedQueue:o.blocker?{Columns:[+o.blocker.first||0,+o.blocker.second||0],Count:+o.blocker.count||1}:null});
}
const isStd=o=>!!(o&&typeof o==='object'&&!Array.isArray(o)&&Array.isArray(o.picture)&&Array.isArray(o.columns));
const isOld=o=>!!(o&&typeof o==='object'&&!Array.isArray(o)&&Array.isArray(o.WallRows)&&Array.isArray(o.Columns));
export const looksLikeLevel=o=>isStd(o)||isOld(o);
/* Any accepted object -> internal level. Old tool files (format v1) still load. */
const toInternal=(o,level)=>isStd(o)?fromStandard(o,level??null):normalize({...o,Level:o.Level??level??null});

/* Written layout: the standard file's layout, JSON with a 2-space indent. */
export const serialize=lv=>JSON.stringify(toStandard(lv),null,2);
export const serializeAll=list=>JSON.stringify(list.map(toStandard),null,2);

/* Reads one level, a list, {levels:[...]}, objects pasted one after another, or rows copied from the sheet
   (Level number, tab, the JSON cell; quotes doubled the way the sheet copies them).
   A level from a list gets its place in the list as its number; a level on its own gets null (the caller picks). */
export function parseLevels(text){
  text=String(text||'').trim();if(!text)return [];
  if(/\t"\{/.test(text)||/^"\{/.test(text)){
    const got=[];
    for(const m of text.matchAll(/(?:^|\n)\s*(\d*)\s*\t?"((?:[^"]|"")*)"/g)){
      try{const x=JSON.parse(m[2].replace(/""/g,'"'));if(looksLikeLevel(x))got.push(toInternal(x,m[1]?+m[1]:null));}catch(e){}
    }
    if(got.length)return got;
  }
  let o;
  try{o=JSON.parse(text);}catch(e){
    const parts=[];let depth=0,start=-1,q=false,es=false;
    for(let i=0;i<text.length;i++){const ch=text[i];
      if(q){if(es)es=false;else if(ch==='\\')es=true;else if(ch==='"')q=false;continue;}
      if(ch==='"')q=true;else if(ch==='{'){if(!depth)start=i;depth++;}else if(ch==='}'){depth--;if(!depth&&start>=0){parts.push(text.slice(start,i+1));start=-1;}}}
    const got=[];parts.forEach(p=>{try{const x=JSON.parse(p);if(looksLikeLevel(x))got.push(toInternal(x,null));}catch(e2){}});
    return got;
  }
  const list=Array.isArray(o)?o:o&&Array.isArray(o.levels)?o.levels:o&&Array.isArray(o.Levels)?o.Levels:null;
  if(list)return list.map((x,i)=>looksLikeLevel(x)?toInternal(x,i+1):null).filter(Boolean);
  if(looksLikeLevel(o))return [toInternal(o,null)];
  return [];
}

/* ---------- wall ---------- */
export const wallSize=lv=>({rows:(lv.WallRows||[]).length,cols:Math.max(0,...(lv.WallRows||['']).map(r=>r.length))});
export function brickCounts(lv){
  const by={};let total=0;
  (lv.WallRows||[]).forEach(r=>{for(const ch of r)if(ch!==EMPTY){by[ch]=(by[ch]||0)+1;total++;}});
  return {by,total};
}
export function minerCounts(lv){
  const by={};let total=0,carts=0;
  (lv.Columns||[]).forEach(col=>col.forEach(c=>{by[c.Color]=(by[c.Color]||0)+(+c.Miners||0);total+=+c.Miners||0;carts++;}));
  return {by,total,carts};
}
/* Bricks a miner can reach: a brick next to the outside of the wall, or next to an empty cell that is
   joined to the outside through other empty cells. */
export function reachable(grid){
  const R=grid.length,C=R?grid[0].length:0;
  const open=Array.from({length:R},()=>new Uint8Array(C));
  const st=[];
  const push=(r,c)=>{if(r<0||c<0||r>=R||c>=C||open[r][c]||grid[r][c]!==EMPTY)return;open[r][c]=1;st.push(r,c);};
  for(let r=0;r<R;r++){push(r,0);push(r,C-1);}
  for(let c=0;c<C;c++){push(0,c);push(R-1,c);}
  while(st.length){const c=st.pop(),r=st.pop();push(r+1,c);push(r-1,c);push(r,c+1);push(r,c-1);}
  const out=Array.from({length:R},()=>new Uint8Array(C));
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){
    if(grid[r][c]===EMPTY)continue;
    if(r===0||c===0||r===R-1||c===C-1||open[r-1][c]||open[r+1][c]||open[r][c-1]||open[r][c+1])out[r][c]=1;
  }
  return out;
}
/* Peel order: how many layers of bricks lie between a brick and the outside (0 = reachable now). */
export function depthMap(rows){
  const grid=rows.map(r=>[...r]),R=grid.length,C=R?grid[0].length:0;
  const d=Array.from({length:R},()=>new Array(C).fill(-1));
  let layer=0,left=0;grid.forEach(r=>r.forEach(ch=>{if(ch!==EMPTY)left++;}));
  while(left>0&&layer<999){
    const re=reachable(grid),hit=[];
    for(let r=0;r<R;r++)for(let c=0;c<C;c++)if(re[r][c]){d[r][c]=layer;hit.push([r,c]);}
    if(!hit.length)break;
    hit.forEach(([r,c])=>{grid[r][c]=EMPTY;left--;});layer++;
  }
  return d;
}

/* ---------- summary ---------- */
export function tally(lv){
  const b=brickCounts(lv),m=minerCounts(lv);
  let hidden=0,locked=0,links=new Set();
  (lv.Columns||[]).forEach(col=>col.forEach(c=>{if(c.Hidden)hidden++;if(c.Lock)locked++;if(c.Link)links.add(c.Link);}));
  return {bricks:b.total,bricksBy:b.by,miners:m.total,minersBy:m.by,carts:m.carts,hidden,locked,linked:links.size,
    lockedSlots:(lv.SlotLocks||[]).filter(x=>x>0).length,blocked:!!lv.BlockedQueue};
}

/* ---------- checks ---------- */
export function check(lv){
  const out=[];
  const bad=t=>out.push({lvl:'bad',t}),warn=t=>out.push({lvl:'warn',t});
  const colors=String(lv.Colors||'');
  if(!colors.length)bad('Colors is empty.');
  [...colors].forEach(k=>{if(COLOR_KEYS.includes(k))return;
    if(k in STD_COLOR)warn(`Colors has "${k}" (${colorName(k)}), which is not one of the GDD's 8 colors.`);
    else bad(`Colors has "${k}", which is not a known color letter.`);});
  if(new Set(colors).size!==colors.length)warn('Colors lists a color twice.');
  // wall
  const rows=lv.WallRows||[];
  if(!rows.length)bad('The wall has no rows.');
  const W=rows.length?rows[0].length:0;
  rows.forEach((row,r)=>{
    if(row.length!==W)bad(`Wall row ${r+1} has ${row.length} cells, row 1 has ${W}.`);
    [...row].forEach((k,c)=>{if(k!==EMPTY&&!colors.includes(k))bad(`Wall row ${r+1}, cell ${c+1}: "${k}" is not in Colors.`);});
  });
  if(rows.length>LIMITS.maxWall||W>LIMITS.maxWall)warn(`The wall is ${W}×${rows.length}; the tool is tuned for up to ${LIMITS.maxWall}×${LIMITS.maxWall}.`);
  // slots
  const n=+lv.SlotCount;
  if(!(n>0))bad('SlotCount must be above 0.');
  if(n>LIMITS.maxSlots)warn(`SlotCount is ${n}. RV Slot caps a level at ${LIMITS.maxSlots} slots, so a level should start below that.`);
  else if(n===LIMITS.maxSlots&&!(lv.SlotLocks||[]).some(x=>x>0))warn(`SlotCount is ${n}, the RV Slot cap: the RV Slot ad can't add a slot in this level.`);
  const locks=lv.SlotLocks||[];
  if(locks.length!==n)bad(`SlotLocks has ${locks.length} numbers, SlotCount is ${n}.`);
  if(n>0&&locks.length&&locks.every(x=>x>0))bad('Every slot is locked: no cart can ever go up, so no lock can open.');
  // columns
  const cols=lv.Columns||[];
  if(cols.length<LIMITS.minColumns||cols.length>LIMITS.maxColumns)bad(`The level has ${cols.length} cart columns; the GDD allows ${LIMITS.minColumns} to ${LIMITS.maxColumns}.`);
  cols.forEach((col,ci)=>{
    if(!col.length)warn(`Column ${ci+1} has no carts.`);
    col.forEach((c,i)=>{
      const at=`Column ${ci+1}, cart ${i+1}`;
      if(!colors.includes(c.Color))bad(`${at}: color "${c.Color}" is not in Colors.`);
      if(!(c.Miners>0))bad(`${at}: Miners must be above 0.`);
      else if(c.Miners<LIMITS.minMiners||c.Miners>LIMITS.maxMiners)warn(`${at}: ${c.Miners} miner${c.Miners===1?'':'s'}; the GDD range is ${LIMITS.minMiners}–${LIMITS.maxMiners}.`);
    });
  });
  // linked carts
  const links={};
  cols.forEach((col,ci)=>col.forEach((c,i)=>{if(c.Link){(links[c.Link]=links[c.Link]||[]).push({ci,i});}}));
  Object.entries(links).forEach(([id,a])=>{
    if(a.length!==2){bad(`Link ${id} is on ${a.length} cart${a.length===1?'':'s'}; a link joins exactly 2 carts.`);return;}
    const [p,q]=a;
    if(p.ci===q.ci)bad(`Link ${id} joins two carts in the same column ${p.ci+1}; it must join two columns side by side.`);
    else if(Math.abs(p.ci-q.ci)!==1)bad(`Link ${id} joins columns ${p.ci+1} and ${q.ci+1}; it must join two columns side by side.`);
    if(n<2)bad(`Link ${id}: linked carts need 2 empty slots, the level has ${n}.`);
  });
  // blocked queue
  const bq=lv.BlockedQueue;
  if(bq){
    const [a,b]=bq.Columns;
    if(bq.Columns.length!==2)bad('BlockedQueue needs exactly 2 columns.');
    else{
      if(a===b)bad('BlockedQueue: the 2 columns must be different.');
      [a,b].forEach(x=>{if(!(x>=0&&x<cols.length))bad(`BlockedQueue: column ${x} does not exist (columns are counted from 0).`);});
    }
    if(!(bq.Count>0))bad('BlockedQueue: Count must be above 0.');
    if(cols.length<3)warn('BlockedQueue with fewer than 3 columns: while one column is blocked, few carts can be sent.');
  }
  // bricks vs miners
  const b=brickCounts(lv),m=minerCounts(lv);
  const all=new Set([...Object.keys(b.by),...Object.keys(m.by)]);
  [...all].sort().forEach(k=>{
    const bb=b.by[k]||0,mm=m.by[k]||0;
    if(bb!==mm)bad(`${colorName(k)} (${k}): ${bb} brick${bb===1?'':'s'} on the wall, ${mm} miner${mm===1?'':'s'} in carts. They must be equal.`);
  });
  [...colors].forEach(k=>{if(!b.by[k]&&!m.by[k])warn(`${colorName(k)} (${k}) is in Colors but not used.`);});
  if(![0,1,2].includes(lv.Difficulty))warn(`Difficulty is ${lv.Difficulty}; the tool knows 0 Normal, 1 Hard, 2 Super hard.`);
  if(!(lv.Level>0))warn('Level should be a number from 1.');
  return out;
}
export const statusOf=issues=>issues.some(i=>i.lvl==='bad')?'bad':issues.some(i=>i.lvl==='warn')?'warn':'ok';

/* ---------- cart generator ----------
   Splits each color's bricks into carts in the order miners would take them (outer layer first, lowest row first),
   then deals the carts into columns. mix 0 = strict peel order (easy), 1 = fully random (hard). */
export function genCarts(lv,o){
  const {columns=3,min=10,max=30,step=5,mix=0.3,rand=Math.random}=o||{};
  const rows=lv.WallRows,d=depthMap(rows),R=rows.length,C=R?rows[0].length:0;
  const byColor={};
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){const k=rows[r][c];if(k===EMPTY)continue;(byColor[k]=byColor[k]||[]).push({r,c,d:d[r][c]});}
  const carts=[];
  const sizes=[];for(let s=Math.max(1,min);s<=max;s+=Math.max(1,step))sizes.push(s);
  Object.keys(byColor).forEach(k=>{
    const list=byColor[k].sort((a,b)=>a.d-b.d||b.r-a.r||Math.abs(a.c-C/2)-Math.abs(b.c-C/2));
    let i=0;
    while(i<list.length){
      let left=list.length-i;
      let s=sizes[Math.floor(rand()*sizes.length)]||left;
      if(left-s<min&&left-s>0)s=left<=max?left:Math.max(min,left-min);
      s=Math.min(s,left);
      const chunk=list.slice(i,i+s);
      carts.push({Color:k,Miners:s,key:chunk[0].d+chunk.length*0.02});
      i+=s;
    }
  });
  const maxKey=Math.max(1,...carts.map(c=>c.key));
  carts.forEach(c=>{c.sort=(1-mix)*c.key/maxKey+mix*rand();});
  carts.sort((a,b)=>a.sort-b.sort);
  const out=Array.from({length:columns},()=>[]);
  carts.forEach((c,i)=>out[i%columns].push({Color:c.Color,Miners:c.Miners}));
  return out;
}
