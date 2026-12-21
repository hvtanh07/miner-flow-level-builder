import './style.css';
import ORIGINAL_STD from './data/levels.json';
import {PALETTE,COLOR_KEYS,colorHex,colorName,LIGHT,EMPTY,DIFFICULTY,LIMITS,normalize,normCart,serialize,fromStandard,STD_COLOR,STD_CONFIRMED,serializeAll,parseLevels,
  blankLevel,tally,check,statusOf,wallSize,brickCounts,minerCounts,genCarts,reachable} from './format.js';
import {newGame,step,tap,canTap,pickUp,removeBooster,tornado,rvSlot,canBooster,canRelease,botChoice,simulate,rng,blockedCol} from './engine.js';
import {layout,fitCanvas,toWorld,draw,hitPlay} from './render.js';

const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const NS='http://www.w3.org/2000/svg';
const STORE='minerFlowLevelBuilder.v1';
const SHEET_URL='https://docs.google.com/spreadsheets/d/1pt5CedPTNwWk6kuUXW-Ks_0mnfgxQMjzOBYGcoxYtCo/edit';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const inFrame=(()=>{try{return window.self!==window.top;}catch(e){return true;}})();

/* ---------- state ---------- */
let levels=[],cur=0,tab='level',mode='edit';
let undo=[],redo=[],lastSnap='';
let tool='paint',brushColor='B',sel=null;
let prefs={zoom:'fit',botRuns:20,botThink:0.5,showReach:true,gen:{columns:3,min:10,max:30,step:5,mix:0.3,seed:1}};
const L=()=>levels[cur];

/* Built-in levels are stored in the standard format; level N is entry N in the list. */
const ORIGINAL=ORIGINAL_STD.map((o,i)=>fromStandard(o,i+1));
const BASE=(()=>{const t=JSON.stringify(ORIGINAL);let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;return String(h>>>0);})();
let savedBase=BASE;
function load(){
  let saved=null;
  try{saved=JSON.parse(localStorage.getItem(STORE)||'null');}catch(e){}
  if(saved&&Array.isArray(saved.levels)&&saved.levels.length){levels=saved.levels.map(normalize);cur=Math.min(saved.cur|0,levels.length-1);savedBase=saved.base||'';}
  else{levels=ORIGINAL.map(normalize);cur=0;}
  try{const p=JSON.parse(localStorage.getItem(STORE+'.prefs')||'{}');Object.assign(prefs,p.prefs||{});if(p.tool)tool=p.tool;if(p.brushColor)brushColor=p.brushColor;}catch(e){}
}
const STALE='The built-in levels changed since you last saved here. Press Reset to built-in to load them (export first to keep your edits).';
function persist(){
  try{localStorage.setItem(STORE,JSON.stringify({levels,cur,base:savedBase}));$('#saveNote').textContent=savedBase===BASE?'Changes are saved in this browser.':STALE;}
  catch(e){$('#saveNote').textContent='This browser is not saving changes. Export before you close the page.';}
}
function savePrefs(){try{localStorage.setItem(STORE+'.prefs',JSON.stringify({prefs,tool,brushColor}));}catch(e){}}
const origByLevel=n=>ORIGINAL.find(o=>o.Level===n);
const isChanged=lv=>{const o=origByLevel(lv.Level);return !o||serialize(o)!==serialize(lv);};

/* ---------- history ---------- */
function resetHistory(){undo=[];redo=[];lastSnap=JSON.stringify(L());syncUndo();}
function commit(){
  const s=JSON.stringify(L());if(s===lastSnap)return;
  undo.push(lastSnap);if(undo.length>200)undo.shift();redo=[];lastSnap=s;persist();syncUndo();refreshList();refreshChecks();
}
function doUndo(){if(!undo.length)return;redo.push(lastSnap);lastSnap=undo.pop();levels[cur]=JSON.parse(lastSnap);fixSel();persist();syncUndo();renderAll();}
function doRedo(){if(!redo.length)return;undo.push(lastSnap);lastSnap=redo.pop();levels[cur]=JSON.parse(lastSnap);fixSel();persist();syncUndo();renderAll();}
function syncUndo(){$('#tUndo').disabled=!undo.length;$('#tRedo').disabled=!redo.length;}
function fixSel(){if(sel&&!(L().Columns[sel.ci]&&L().Columns[sel.ci][sel.i]))sel=null;}

/* ---------- level list ---------- */
let listStatus=[];
function refreshAllStatus(){listStatus=levels.map(lv=>statusOf(check(lv)));}
const diffName=d=>(DIFFICULTY.find(x=>x.v===d)||{name:'Difficulty '+d}).name;
function elementTags(t){const el=[];if(t.hidden)el.push('hidden');if(t.linked)el.push('linked');if(t.locked)el.push('locked cart');if(t.lockedSlots)el.push('locked slot');if(t.blocked)el.push('blocked');return el;}
function refreshList(){
  listStatus[cur]=statusOf(check(L()));
  const q=$('#lvSearch').value.trim().toLowerCase();
  $('#lvList').innerHTML=levels.map((lv,i)=>{
    if(q&&!(String(lv.Level)===q||('level '+lv.Level).includes(q)))return '';
    const st=listStatus[i]||'ok',ch=isChanged(lv),t=tally(lv),w=wallSize(lv),el=elementTags(t);
    return `<li><button type="button" class="lv" data-i="${i}" aria-current="${i===cur}"><span class="n">${esc(lv.Level)}</span><span><span class="t">Level ${esc(lv.Level)}${lv.Name?' · '+esc(lv.Name):''}${ch?' <i class="sr">changed</i>':''}</span><span class="m">${ch?'<i>● </i>':''}${lv.Difficulty>0?`<b class="hard">${esc(diffName(lv.Difficulty).toUpperCase())}</b> · `:''}${w.cols}×${w.rows} · ${t.carts} carts · ${lv.Columns.length} col · ${lv.SlotCount} slots${el.length?' · '+el.join(', '):''}</span></span><span class="dot ${st}" title="${st==='ok'?'No problems':st==='warn'?'Has warnings':'Has errors'}"></span></button></li>`;
  }).join('');
  const a=$('#lvList [aria-current="true"]');if(a)a.scrollIntoView({block:'nearest'});
}
function selectLevel(i){
  if(i<0||i>=levels.length)return;
  if(mode==='play')setMode('edit');
  cur=i;sel=null;resetHistory();persist();renderAll();
}
$('#lvList').addEventListener('click',e=>{const b=e.target.closest('.lv');if(b)selectLevel(+b.dataset.i);});
$('#lvSearch').addEventListener('input',refreshList);
const nextLevelNo=()=>Math.max(0,...levels.map(l=>+l.Level||0))+1;
$('#lvNew').addEventListener('click',()=>{const lv=blankLevel(nextLevelNo());levels.push(lv);refreshAllStatus();selectLevel(levels.length-1);toast(`Made Level ${lv.Level}.`);});
$('#lvDup').addEventListener('click',()=>{const c=clone(L());c.Level=nextLevelNo();levels.push(c);refreshAllStatus();selectLevel(levels.length-1);toast(`Copied to Level ${c.Level}.`);});
function swapLevels(a,b){[levels[a],levels[b]]=[levels[b],levels[a]];const n=levels[a].Level;levels[a].Level=levels[b].Level;levels[b].Level=n;}
$('#lvUp').addEventListener('click',()=>{if(cur<1)return;swapLevels(cur-1,cur);cur--;refreshAllStatus();persist();resetHistory();renderAll();});
$('#lvDown').addEventListener('click',()=>{if(cur>=levels.length-1)return;swapLevels(cur+1,cur);cur++;refreshAllStatus();persist();resetHistory();renderAll();});
function arm(btn,label,fn){
  if(btn.classList.contains('armed')){btn.classList.remove('armed');btn.textContent=btn.dataset.label;fn();return;}
  btn.dataset.label=btn.textContent;btn.classList.add('armed');btn.textContent=label;
  setTimeout(()=>{if(btn.classList.contains('armed')){btn.classList.remove('armed');btn.textContent=btn.dataset.label;}},3500);
}
$('#lvDel').addEventListener('click',e=>arm(e.currentTarget,'Confirm delete',()=>{
  if(levels.length<=1){toast('Keep at least one level.');return;}
  const n=L().Level;levels.splice(cur,1);cur=Math.min(cur,levels.length-1);refreshAllStatus();persist();selectLevel(cur);toast(`Deleted Level ${n}.`);
}));
$('#btnReset').addEventListener('click',e=>arm(e.currentTarget,'Confirm reset',()=>{
  levels=ORIGINAL.map(normalize);cur=0;savedBase=BASE;refreshAllStatus();persist();selectLevel(0);
  toast(`Back to the built-in levels: ${levels.length}.`);
}));

/* ---------- wall editing ---------- */
const setCh=(s,i,ch)=>s.slice(0,i)+ch+s.slice(i+1);
function ensureColor(lv,k){if(k!==EMPTY&&!lv.Colors.includes(k)){lv.Colors=COLOR_KEYS.filter(x=>lv.Colors.includes(x)||x===k).join('');}}
function paintCell(lv,r,c,k){if(lv.WallRows[r][c]===k)return;lv.WallRows[r]=setCh(lv.WallRows[r],c,k);ensureColor(lv,k);}
function floodFill(lv,r,c,k){
  const from=lv.WallRows[r][c];if(from===k)return;
  const rows=lv.WallRows.map(x=>[...x]),R=rows.length,C=rows[0].length,st=[[r,c]];
  while(st.length){const [y,x]=st.pop();if(y<0||x<0||y>=R||x>=C||rows[y][x]!==from)continue;rows[y][x]=k;st.push([y+1,x],[y-1,x],[y,x+1],[y,x-1]);}
  lv.WallRows=rows.map(x=>x.join(''));ensureColor(lv,k);
}
function resizeWall(lv,R,C,anchor){
  let rows=lv.WallRows.slice();const W=rows.length?rows[0].length:0;
  const dc=C-W,left=anchor==='center'?Math.floor(dc/2):0;
  rows=rows.map(r=>{if(dc>=0)return EMPTY.repeat(left)+r+EMPTY.repeat(dc-left);const cut=anchor==='center'?Math.floor(-dc/2):0;return r.slice(cut,cut+C);});
  const dr=R-rows.length;
  if(dr>0){const top=anchor==='center'?Math.floor(dr/2):0;for(let i=0;i<top;i++)rows.unshift(EMPTY.repeat(C));while(rows.length<R)rows.push(EMPTY.repeat(C));}
  else if(dr<0){const cut=anchor==='center'?Math.floor(-dr/2):0;rows=rows.slice(cut,cut+R);}
  lv.WallRows=rows;
}
function trimWall(lv){
  const rows=lv.WallRows;let t=0,b=rows.length-1,l=1e9,r=-1;
  while(t<=b&&!/[^.]/.test(rows[t]))t++;while(b>=t&&!/[^.]/.test(rows[b]))b--;
  if(t>b)return;
  rows.slice(t,b+1).forEach(x=>{const a=x.search(/[^.]/),z=x.length-1-[...x].reverse().join('').search(/[^.]/);l=Math.min(l,a);r=Math.max(r,z);});
  lv.WallRows=rows.slice(t,b+1).map(x=>x.slice(l,r+1));
}
function shiftWall(lv,dx,dy){
  const R=lv.WallRows.length,C=lv.WallRows[0].length;
  lv.WallRows=Array.from({length:R},(_,r)=>Array.from({length:C},(_,c)=>{const y=r-dy,x=c-dx;return y>=0&&y<R&&x>=0&&x<C?lv.WallRows[y][x]:EMPTY;}).join(''));
}
let strokeTouched=false;
function applyWall(h,first){
  const lv=L(),{r,c}=h,ch=lv.WallRows[r][c];
  if(tool==='paint'){paintCell(lv,r,c,brushColor);strokeTouched=true;}
  else if(tool==='erase'){paintCell(lv,r,c,EMPTY);strokeTouched=true;}
  else if(tool==='fill'&&first){floodFill(lv,r,c,brushColor);strokeTouched=true;}
  else if(tool==='pick'&&first&&ch!==EMPTY){brushColor=ch;setTool('paint');}
}

/* ---------- carts ---------- */
const cartAt=(lv,s)=>s&&lv.Columns[s.ci]&&lv.Columns[s.ci][s.i];
function addCart(lv,ci,cart){lv.Columns[ci].push(normCart(cart||{Color:brushColor,Miners:10}));ensureColor(lv,(cart||{}).Color||brushColor);}
function removeCart(lv,s){const c=cartAt(lv,s);if(!c)return;if(c.Link)unlink(lv,c.Link);lv.Columns[s.ci].splice(s.i,1);}
function unlink(lv,id){lv.Columns.forEach(col=>col.forEach(c=>{if(c.Link===id)delete c.Link;}));}
function nextLinkId(lv){let m=0;lv.Columns.forEach(col=>col.forEach(c=>{if(c.Link>m)m=c.Link;}));return m+1;}
function moveCart(lv,s,dci,di){
  const c=cartAt(lv,s);if(!c)return s;
  if(di){const j=s.i+di;if(j<0||j>=lv.Columns[s.ci].length)return s;const col=lv.Columns[s.ci];[col[s.i],col[j]]=[col[j],col[s.i]];return {ci:s.ci,i:j};}
  const ci=s.ci+dci;if(ci<0||ci>=lv.Columns.length)return s;
  lv.Columns[s.ci].splice(s.i,1);const i=Math.min(s.i,lv.Columns[ci].length);lv.Columns[ci].splice(i,0,c);return {ci,i};
}
/* Make miners per color match bricks: grow or shrink the last carts of a color; add carts in the shortest column. */
function fixCounts(lv,only){
  const b=brickCounts(lv).by,m=minerCounts(lv).by;
  const colors=new Set([...Object.keys(b),...Object.keys(m)]);
  let changed=0;
  colors.forEach(k=>{
    if(only&&k!==only)return;
    let diff=(b[k]||0)-(m[k]||0);if(!diff)return;changed++;
    const mine=[];lv.Columns.forEach((col,ci)=>col.forEach((c,i)=>{if(c.Color===k)mine.push({ci,i,c});}));
    if(diff>0){
      for(let j=mine.length-1;j>=0&&diff>0;j--){const c=mine[j].c,add=Math.min(diff,LIMITS.maxMiners-c.Miners);if(add>0){c.Miners+=add;diff-=add;}}
      while(diff>0){const n=Math.min(diff,20);const ci=lv.Columns.reduce((a,col,i)=>col.length<lv.Columns[a].length?i:a,0);lv.Columns[ci].push({Color:k,Miners:n});diff-=n;}
    }else{
      for(let j=mine.length-1;j>=0&&diff<0;j--){const c=mine[j].c,cut=Math.min(-diff,c.Miners);c.Miners-=cut;diff+=cut;}
      lv.Columns.forEach(col=>col.filter(c=>c.Miners<=0&&c.Link).forEach(c=>unlink(lv,c.Link)));
      lv.Columns=lv.Columns.map(col=>col.filter(c=>c.Miners>0));
    }
  });
  return changed;
}

/* ---------- design view (SVG) ---------- */
const svg=$('#edit');
function el(tag,attrs,parent){const n=document.createElementNS(NS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);if(parent)parent.appendChild(n);return n;}
const U=40; // svg units per cell
function editLayout(lv){
  const w=wallSize(lv),n=Math.max(1,lv.Columns.length);
  const E=layout(w.rows,w.cols,+lv.SlotCount||1,n);
  const longest=Math.max(0,...lv.Columns.map(c=>c.length));
  E.h=E.colTop+(longest+1)*(E.cartH+E.cartGap)+0.6-E.y0;
  return E;
}
function renderEdit(){
  const lv=L(),E=editLayout(lv);
  svg.innerHTML='';
  svg.setAttribute('viewBox',`${E.x0*U} ${E.y0*U} ${E.w*U} ${E.h*U}`);
  const wrap=$('#editWrap'),kw=(wrap.clientWidth-24)/(E.w*U),kh=(wrap.clientHeight-24)/(E.h*U);
  const k=Math.max(0.2,Math.min(1.4,prefs.zoom==='fit'?Math.min(kw,kh):kw));
  svg.style.width=E.w*U*k+'px';svg.style.height=E.h*U*k+'px';
  const R=E.R,C=E.C;
  el('rect',{class:'frame',x:-0.4*U,y:-0.4*U,width:(C+0.8)*U,height:(R+0.8)*U,rx:0.5*U},svg);
  const re=prefs.showReach?reachable(lv.WallRows.map(r=>[...r])):null;
  const g=el('g',{},svg);
  lv.WallRows.forEach((row,r)=>{
    if(r%5===0||r===R-1){const t=el('text',{class:'rown',x:-0.55*U,y:(r+0.5)*U},svg);t.textContent=String(r+1);}
    for(let c=0;c<row.length;c++){const k2=row[c],x=c*U,y=r*U;
      if(k2===EMPTY){el('rect',{class:'empty',x:x+3,y:y+3,width:U-6,height:U-6,rx:6},g);continue;}
      const known=lv.Colors.includes(k2);
      const rc=el('rect',{class:'brick'+(known?'':' unknown')+(re&&re[r][c]?' reach':''),x:x+2,y:y+2,width:U-4,height:U-4,rx:7,fill:colorHex(k2)},g);
      el('title',{},rc).textContent=`Row ${r+1}, cell ${c+1}: ${colorName(k2)}${re&&re[r][c]?' (reachable at the start)':''}`;
    }
  });
  for(let c=0;c<C;c+=5){const t=el('text',{class:'coln',x:(c+0.5)*U,y:-0.62*U},svg);t.textContent=String(c+1);}
  // warehouse
  const d=E.door;
  el('path',{class:'wh-roof',d:`M${(d.x-1.9)*U} ${(R+0.85)*U} L${d.x*U} ${(R+0.15)*U} L${(d.x+1.9)*U} ${(R+0.85)*U} Z`},svg);
  el('rect',{class:'wh',x:(d.x-1.6)*U,y:(R+0.7)*U,width:3.2*U,height:1.6*U,rx:0.25*U},svg);
  el('rect',{class:'wh-door',x:(d.x-0.45)*U,y:(R+1.25)*U,width:0.9*U,height:1.05*U,rx:0.3*U},svg);
  // slots
  for(let i=0;i<lv.SlotCount;i++){const x=E.slotX(i),lk=lv.SlotLocks[i]||0;
    const s=el('rect',{class:'slot'+(lk?' locked':''),x:(x-E.slotW/2)*U,y:(E.slotY-E.slotH/2)*U,width:E.slotW*U,height:E.slotH*U,rx:0.3*U,'data-slot':i},svg);
    el('title',{},s).textContent=lk?`Slot ${i+1}: Locked Slot, opens after ${lk} carts. Click +1, Shift+click −1.`:`Slot ${i+1}: open. Click to lock it.`;
    const t=el('text',{class:'slotn',x:x*U,y:E.slotY*U},svg);t.textContent=lk?'🔒 '+lk:String(i+1);}
  // columns
  const bq=lv.BlockedQueue;
  lv.Columns.forEach((col,ci)=>{
    const x=E.colX(ci);
    const h=el('text',{class:'colh',x:x*U,y:(E.colTop-0.35)*U},svg);h.textContent=`Column ${ci+1}`+(bq&&bq.Columns.includes(ci)?(bq.Columns[0]===ci?` ⛔ ${bq.Count}`:' ⛔ next'):'');
    col.forEach((c,i)=>{
      const y=E.cartY(i),isSel=sel&&sel.ci===ci&&sel.i===i;
      const gg=el('g',{class:'cart'+(isSel?' sel':'')+(i===0?' front':''),'data-ci':ci,'data-i':i},svg);
      const hex=c.Hidden?'#8A93A6':colorHex(c.Color);
      el('rect',{class:'cbody',x:(x-E.cartW/2)*U,y:y*U,width:E.cartW*U,height:E.cartH*U,rx:0.25*U,fill:hex},gg);
      if(c.Hidden)el('rect',{x:(x-E.cartW/2)*U+4,y:y*U+4,width:0.38*U,height:E.cartH*U-8,rx:4,fill:colorHex(c.Color)},gg);
      const t=el('text',{class:'cn'+(LIGHT.has(c.Color)&&!c.Hidden?' dk':''),x:x*U,y:(y+E.cartH/2)*U},gg);t.textContent=(c.Hidden?'? ':'')+c.Miners;
      if(c.Lock){const b=el('g',{},gg);el('circle',{class:'badge',cx:(x+E.cartW/2-0.2)*U,cy:(y+0.18)*U,r:0.28*U},b);const bt=el('text',{class:'badget',x:(x+E.cartW/2-0.2)*U,y:(y+0.18)*U},b);bt.textContent='🔒'+c.Lock;}
      if(c.Link){const lt=el('text',{class:'linkt',x:(x-E.cartW/2+0.22)*U,y:(y+0.22)*U},gg);lt.textContent='⛓'+c.Link;}
      el('title',{},gg).textContent=`Column ${ci+1}, cart ${i+1}${i===0?' (front)':''}: ${colorName(c.Color)}, ${c.Miners} miners${c.Hidden?', Hidden':''}${c.Lock?`, Locked ${c.Lock}`:''}${c.Link?`, Link ${c.Link}`:''}`;
    });
    const ay=E.cartY(col.length);
    const add=el('g',{class:'addcart','data-add':ci},svg);
    el('rect',{x:(x-E.cartW/2)*U,y:ay*U,width:E.cartW*U,height:E.cartH*U,rx:0.25*U},add);
    const at=el('text',{x:x*U,y:(ay+E.cartH/2)*U},add);at.textContent='+ cart';
    el('title',{},add).textContent=`Add a ${colorName(brushColor)} cart to column ${ci+1}`;
  });
  // link lines
  const pos={};lv.Columns.forEach((col,ci)=>col.forEach((c,i)=>{if(c.Link)(pos[c.Link]=pos[c.Link]||[]).push({x:E.colX(ci),y:E.cartY(i)+E.cartH/2});}));
  Object.values(pos).forEach(a=>{if(a.length!==2)return;const [p,q]=a[0].x<a[1].x?a:[a[1],a[0]];
    el('line',{class:'chain',x1:(p.x+E.cartW/2)*U,y1:p.y*U,x2:(q.x-E.cartW/2)*U,y2:q.y*U},svg);});
  if(hover&&hover.area==='wall')el('rect',{class:'hov',x:hover.c*U+1,y:hover.r*U+1,width:U-2,height:U-2,rx:7},svg);
}
let hover=null,painting=false;
function svgPoint(e){const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(svg.getScreenCTM().inverse());return {x:p.x/U,y:p.y/U};}
function hitAt(e){
  const lv=L(),p=svgPoint(e),w=wallSize(lv);
  if(p.x>=0&&p.y>=0&&p.x<w.cols&&p.y<w.rows)return {area:'wall',r:Math.floor(p.y),c:Math.floor(p.x)};
  const t=e.target.closest&&e.target.closest('[data-ci],[data-add],[data-slot]');
  if(t&&t.dataset.add!=null)return {area:'add',ci:+t.dataset.add};
  if(t&&t.dataset.ci!=null)return {area:'cart',ci:+t.dataset.ci,i:+t.dataset.i};
  if(t&&t.dataset.slot!=null)return {area:'slot',i:+t.dataset.slot,shift:e.shiftKey};
  return null;
}
svg.addEventListener('pointerdown',e=>{
  const h=hitAt(e);if(!h)return;
  const lv=L();
  if(h.area==='wall'){painting=true;strokeTouched=false;svg.setPointerCapture(e.pointerId);hover=h;applyWall(h,true);renderEdit();return;}
  if(h.area==='cart'){sel={ci:h.ci,i:h.i};tab='carts';renderEdit();renderPane();return;}
  if(h.area==='add'){addCart(lv,h.ci);sel={ci:h.ci,i:lv.Columns[h.ci].length-1};tab='carts';commit();renderAll();return;}
  if(h.area==='slot'){const s=lv.SlotLocks;s[h.i]=Math.max(0,(s[h.i]||0)+(h.shift?-1:1));commit();renderEdit();if(tab==='level')renderPane();}
});
svg.addEventListener('pointermove',e=>{
  const h=hitAt(e);const hw=h&&h.area==='wall'?h:null;
  if((!hw&&!hover)||(hw&&hover&&hw.r===hover.r&&hw.c===hover.c))return;
  hover=hw;
  if(painting&&hw&&(tool==='paint'||tool==='erase'))applyWall(hw,false);
  renderEdit();
});
function endPaint(){if(!painting)return;painting=false;if(strokeTouched){commit();renderPane();syncTools();}}
svg.addEventListener('pointerup',endPaint);svg.addEventListener('pointercancel',endPaint);
svg.addEventListener('pointerleave',()=>{if(!painting&&hover){hover=null;renderEdit();}});

/* ---------- tools ---------- */
function setTool(t){tool=t;savePrefs();syncTools();}
function syncTools(){
  $$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
  const lvCols=String(L().Colors||'');
  const order=[...lvCols,...COLOR_KEYS.filter(k=>!lvCols.includes(k))];
  $('#brush').innerHTML=`<span class="hint gl">Color</span>`+order.map((k,i)=>`<button type="button" class="sw${lvCols.includes(k)?'':' off'}" data-brush="${k}" style="background:${colorHex(k)};color:${LIGHT.has(k)?'#2B2F3A':'#fff'}" aria-pressed="${k===brushColor}" title="${colorName(k)}${i<9&&lvCols.includes(k)?` (${i+1})`:''}${lvCols.includes(k)?'':' — not in this level yet; painting adds it'}">${k}</button>`).join('');
}
$$('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
$('#zoom').addEventListener('change',e=>{prefs.zoom=e.target.value;savePrefs();renderEdit();});
$('#brush').addEventListener('click',e=>{const b=e.target.closest('[data-brush]');if(!b)return;brushColor=b.dataset.brush;if(tool==='erase'||tool==='pick')tool='paint';savePrefs();syncTools();});

/* ---------- inspector ---------- */
function fld(label,key,inner,cls){return `<label class="fld${cls?' '+cls:''}"><span>${label}${key?` <code>${key}</code>`:''}</span>${inner}</label>`;}
function num(id,v,extra){return `<input type="number" id="${id}" value="${v==null?'':esc(v)}" ${extra||''}>`;}
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;renderPane();});
const colorOpts=(lv,v)=>[...new Set([...lv.Colors,v])].filter(Boolean).map(k=>`<option value="${k}" ${k===v?'selected':''}>${k} · ${esc(colorName(k))}</option>`).join('');
function renderPane(){
  $$('#tabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===tab)));
  const lv=L(),p=$('#pane');
  if(tab==='level'){
    const bq=lv.BlockedQueue,nc=lv.Columns.length;
    p.innerHTML=`<h2>Level</h2><div class="fields">
      ${fld('Level number','Level',num('fLevel',lv.Level,'min="1"'))}
      ${fld('Name','name',`<input type="text" id="fName" value="${esc(lv.Name)}">`)}
      ${fld('Difficulty (tool only, not in the file)','',`<select id="fDiff">${DIFFICULTY.map(d=>`<option value="${d.v}" ${d.v===lv.Difficulty?'selected':''}>${d.v} · ${d.name}</option>`).join('')}</select>`)}
      </div>
      <h3>Colors <code>Colors</code></h3>
      <div class="swatches" id="fColors">${PALETTE.map(c=>`<button type="button" class="sw big" data-col="${c.k}" style="background:${c.hex};color:${LIGHT.has(c.k)?'#2B2F3A':'#fff'}" aria-pressed="${lv.Colors.includes(c.k)}" title="${c.name}">${c.k}</button>`).join('')}</div>
      <p class="hint">In this level: <code>${esc(lv.Colors)||'none'}</code>. Carts are written with the color number: ${[...lv.Colors].map(k=>`${k} = ${STD_COLOR[k]}${STD_CONFIRMED.includes(k)?'':'?'}`).join(', ')}. A "?" number is a guess until the game's full color list is known. Painting with a new color adds it here.</p>
      <h3>Slots</h3>
      <div class="fields">${fld('Slots at start','SlotCount',num('fSlots',lv.SlotCount,`min="1" max="${LIMITS.maxSlots}"`))}</div>
      <p class="hint">Locked Slot <code>SlotLocks</code>: carts to send before it opens. 0 = open. Carts skip a locked slot. You can also click a slot in the design view (+1, Shift −1).</p>
      <div class="locks">${lv.SlotLocks.map((v,i)=>`<label class="fld"><span>Slot ${i+1}</span><input type="number" min="0" max="99" data-lock="${i}" value="${v}"></label>`).join('')}</div>
      <h3>Blocked Queue <code>BlockedQueue</code></h3>
      <label class="chk"><input type="checkbox" id="fBq" ${bq?'checked':''} ${nc<2?'disabled':''}> A blocker takes turns on 2 columns</label>
      ${bq?`<div class="fields" style="margin-top:8px">
        ${fld('Starts on column','',`<select id="fBqA">${lv.Columns.map((_,i)=>`<option value="${i}" ${bq.Columns[0]===i?'selected':''}>Column ${i+1}</option>`).join('')}</select>`)}
        ${fld('Then column','',`<select id="fBqB">${lv.Columns.map((_,i)=>`<option value="${i}" ${bq.Columns[1]===i?'selected':''}>Column ${i+1}</option>`).join('')}</select>`)}
        ${fld('Counter','Count',num('fBqN',bq.Count,'min="1" max="99"'))}</div>
        <p class="hint">Each cart sent takes 1 off. At 0 the blocker moves to the other column and the counter resets. In the JSON, columns count from 0.</p>`:''}
      <h3>Elements in this level</h3>${elementSummary(lv)}
      <h3>Level data</h3><p class="hint">Levels live in the <a href="${SHEET_URL}" target="_blank" rel="noopener">Miner Flow – Level Data</a> sheet: column A the level number, column B this level's JSON. Export → Copy as sheet rows pastes straight into it.</p>
      <h3>Keys</h3><div class="keys"><kbd>P</kbd><span>Design / Play test</span><kbd>Ctrl Z</kbd><span>Undo (Ctrl Y redo)</span><kbd>B F E I</kbd><span>Paint, Fill, Erase, Pick color</span><kbd>1–9</kbd><span>Level colors</span><kbd>Del</kbd><span>Delete the selected cart</span><kbd>Arrows</kbd><span>Move the selected cart</span><kbd>R / Space</kbd><span>Play test: restart / pause</span></div>`;
    $('#fLevel').addEventListener('change',e=>{const v=Math.max(1,Math.round(+e.target.value)||lv.Level);lv.Level=v;commit();$('#lvTitle').textContent='Level '+v;});
    $('#fName').addEventListener('change',e=>{lv.Name=e.target.value.trim();commit();refreshAllStatus();});
    $('#fDiff').addEventListener('change',e=>{lv.Difficulty=+e.target.value;commit();});
    $('#fColors').addEventListener('click',e=>{const b=e.target.closest('[data-col]');if(!b)return;const k=b.dataset.col;
      lv.Colors=lv.Colors.includes(k)?lv.Colors.replace(k,''):COLOR_KEYS.filter(x=>lv.Colors.includes(x)||x===k).join('');commit();syncTools();renderAll();});
    $('#fSlots').addEventListener('change',e=>{const n=Math.max(1,Math.min(LIMITS.maxSlots,+e.target.value||1));lv.SlotCount=n;const s=lv.SlotLocks.slice(0,n);while(s.length<n)s.push(0);lv.SlotLocks=s;commit();renderAll();});
    $$('[data-lock]').forEach(i=>i.addEventListener('change',e=>{lv.SlotLocks[+e.target.dataset.lock]=Math.max(0,Math.min(99,Math.round(+e.target.value)||0));commit();renderEdit();}));
    $('#fBq').addEventListener('change',e=>{lv.BlockedQueue=e.target.checked?{Columns:[0,1],Count:3}:null;commit();renderAll();});
    if(bq){
      $('#fBqA').addEventListener('change',e=>{bq.Columns[0]=+e.target.value;commit();renderAll();});
      $('#fBqB').addEventListener('change',e=>{bq.Columns[1]=+e.target.value;commit();renderAll();});
      $('#fBqN').addEventListener('change',e=>{bq.Count=Math.max(1,Math.round(+e.target.value)||1);commit();renderAll();});
    }
  }
  else if(tab==='wall'){
    const w=wallSize(lv),b=brickCounts(lv),m=minerCounts(lv);
    p.innerHTML=`<h2>Wall</h2>
      <p class="hint">Row 1 is the top. Miners take only bricks they can reach from outside the wall, lowest row first. With "Show reachable" on, bricks a miner can reach at the start have a dark edge.</p>
      <div class="fields">${fld('Columns','',num('wCols',w.cols,`min="1" max="${LIMITS.maxWall}"`))}${fld('Rows','',num('wRows',w.rows,`min="1" max="${LIMITS.maxWall}"`))}</div>
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="wCenter" checked> Resize around the center</label>
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="wReach" ${prefs.showReach?'checked':''}> Show reachable bricks</label>
      <div class="btns"><button class="btn" id="wMirror" type="button">Mirror left → right</button><button class="btn" id="wFlipH" type="button">Flip left ↔ right</button><button class="btn" id="wFlipV" type="button">Flip top ↔ bottom</button><button class="btn" id="wTrim" type="button">Trim empty edges</button></div>
      <div class="btns"><button class="btn" data-shift="-1,0" type="button">← Shift</button><button class="btn" data-shift="1,0" type="button">Shift →</button><button class="btn" data-shift="0,-1" type="button">↑ Shift</button><button class="btn" data-shift="0,1" type="button">Shift ↓</button><button class="btn" id="wClear" type="button">Clear wall</button></div>
      <h3>Picture to wall</h3>
      <p class="hint">Load a pixel-art picture or any image. It is scaled to the wall size below and each pixel takes the nearest color. Transparent pixels become empty cells.</p>
      <div class="fields">${fld('Width (cells)','',num('iW',w.cols||20,`min="2" max="${LIMITS.maxWall}"`))}${fld('Height (cells, blank = keep shape)','',num('iH','',`min="2" max="${LIMITS.maxWall}"`))}
      ${fld('Colors to use','',`<select id="iPal"><option value="level">This level's colors</option><option value="all" selected>Any palette color</option></select>`)}${fld('Max colors','',num('iMax',6,'min="1" max="13"'))}</div>
      <div class="btns"><label class="btn primary filebtn">Load picture<input type="file" id="iFile" accept="image/*" hidden></label></div>
      <h3>Bricks and miners per color</h3>
      ${balanceTable(lv)}
      <div class="btns"><button class="btn" id="wFix" type="button">Match miners to bricks</button></div>
      <p class="hint">Grows or shrinks the last carts of each color, and adds carts where a color has none.</p>`;
    const center=()=>$('#wCenter').checked?'center':'start';
    $('#wCols').addEventListener('change',e=>{resizeWall(lv,w.rows,Math.max(1,Math.min(LIMITS.maxWall,+e.target.value||1)),center());commit();renderAll();});
    $('#wRows').addEventListener('change',e=>{resizeWall(lv,Math.max(1,Math.min(LIMITS.maxWall,+e.target.value||1)),w.cols,center());commit();renderAll();});
    $('#wReach').addEventListener('change',e=>{prefs.showReach=e.target.checked;savePrefs();renderEdit();});
    $('#wMirror').addEventListener('click',()=>{const C=w.cols,h=Math.floor(C/2);lv.WallRows=lv.WallRows.map(r=>r.slice(0,C-h)+[...r.slice(0,h)].reverse().join(''));commit();renderAll();});
    $('#wFlipH').addEventListener('click',()=>{lv.WallRows=lv.WallRows.map(r=>[...r].reverse().join(''));commit();renderAll();});
    $('#wFlipV').addEventListener('click',()=>{lv.WallRows.reverse();commit();renderAll();});
    $('#wTrim').addEventListener('click',()=>{trimWall(lv);commit();renderAll();});
    $('#wClear').addEventListener('click',e=>arm(e.currentTarget,'Confirm clear',()=>{lv.WallRows=lv.WallRows.map(r=>EMPTY.repeat(r.length));commit();renderAll();}));
    $$('[data-shift]').forEach(b=>b.addEventListener('click',()=>{const [dx,dy]=b.dataset.shift.split(',').map(Number);shiftWall(lv,dx,dy);commit();renderAll();}));
    $('#iFile').addEventListener('change',e=>{const f=e.target.files[0];if(f)loadPicture(f);e.target.value='';});
    $('#wFix').addEventListener('click',()=>{const n=fixCounts(lv);commit();renderAll();toast(n?`Fixed ${n} color${n>1?'s':''}.`:'Already matched.');});
    $$('[data-fix]').forEach(b=>b.addEventListener('click',()=>{fixCounts(lv,b.dataset.fix);commit();renderAll();}));
  }
  else if(tab==='carts'){
    const c=cartAt(lv,sel),g=prefs.gen;
    p.innerHTML=`<h2>Mine carts</h2>
      <div class="fields">${fld(`Columns (${LIMITS.minColumns}–${LIMITS.maxColumns})`,'Columns',num('cCols',lv.Columns.length,`min="${LIMITS.minColumns}" max="${LIMITS.maxColumns}"`))}</div>
      <p class="hint">The first cart of each column is the front cart. Click a cart in the design view to edit it, "+ cart" to add one with the brush color.</p>
      <h3>Selected cart</h3>
      ${c?`<div class="elem"><b>Column ${sel.ci+1}, cart ${sel.i+1}${sel.i===0?' (front)':''}</b>
        <div class="fields">
          ${fld('Color','Color',`<select id="sColor">${colorOpts(lv,c.Color)}</select>`)}
          ${fld(`Miners (${LIMITS.minMiners}–${LIMITS.maxMiners})`,'Miners',num('sMiners',c.Miners,'min="1" max="99"'))}
          ${fld('Locked Cart counter (0 = none)','Lock',num('sLock',c.Lock||0,'min="0" max="99"'))}
          ${fld('Link','Link',`<select id="sLink"><option value="">No link</option>${sel.ci>0?`<option value="L">With the cart on the left</option>`:''}${sel.ci<lv.Columns.length-1?`<option value="R">With the cart on the right</option>`:''}${c.Link?`<option value="keep" selected>Linked (${c.Link})</option>`:''}</select>`)}
        </div>
        <label class="chk"><input type="checkbox" id="sHidden" ${c.Hidden?'checked':''}> Hidden Cart: color and number show only at the front</label>
        <p class="hint">Link: joins this cart with the cart at the same place in the column beside it (or its last cart if that column is shorter). Both must reach the front; they need 2 empty slots.</p>
        <div class="btns"><button class="btn" id="sUp" type="button" title="Toward the front">↑</button><button class="btn" id="sDown" type="button">↓</button><button class="btn" id="sLeft" type="button">←</button><button class="btn" id="sRight" type="button">→</button><button class="btn" id="sDup" type="button">Duplicate</button><button class="btn" id="sDel" type="button">Delete</button></div></div>`
      :'<p class="hint">No cart selected.</p>'}
      <h3>Bricks and miners per color</h3>
      ${balanceTable(lv)}
      <div class="btns"><button class="btn" id="cFix" type="button">Match miners to bricks</button></div>
      <h3>Make carts from the wall</h3>
      <p class="hint">Splits each color into carts in the order miners free the bricks (outer layer and lowest rows first), then deals them into the columns. Mix 0 follows that order (easy); 1 is fully random (hard). It replaces all carts; element settings are dropped.</p>
      <div class="fields">${fld('Columns','',num('gCols',g.columns,'min="1" max="5"'))}${fld('Seed','',num('gSeed',g.seed,'min="1"'))}
      ${fld('Min miners','',num('gMin',g.min,'min="1" max="40"'))}${fld('Max miners','',num('gMax',g.max,'min="1" max="40"'))}
      ${fld('Step','',num('gStep',g.step,'min="1" max="20"'))}${fld('Mix (0–1)','',num('gMix',g.mix,'min="0" max="1" step="0.05"'))}</div>
      <div class="btns"><button class="btn primary" id="gGo" type="button">Make carts</button><button class="btn" id="gNext" type="button">Next seed</button></div>`;
    $('#cCols').addEventListener('change',e=>{const n=Math.max(LIMITS.minColumns,Math.min(LIMITS.maxColumns,+e.target.value||1));
      while(lv.Columns.length<n)lv.Columns.push([]);
      if(lv.Columns.length>n){const extra=lv.Columns.splice(n).flat();extra.forEach(x=>{if(x.Link)unlink(lv,x.Link);});lv.Columns[n-1].push(...extra);}
      if(lv.BlockedQueue&&lv.BlockedQueue.Columns.some(x=>x>=n))lv.BlockedQueue=n>=2?{Columns:[0,1],Count:lv.BlockedQueue.Count}:null;
      fixSel();commit();renderAll();});
    if(c){
      $('#sColor').addEventListener('change',e=>{c.Color=e.target.value;commit();renderAll();});
      $('#sMiners').addEventListener('change',e=>{c.Miners=Math.max(1,Math.round(+e.target.value)||1);commit();renderAll();});
      $('#sLock').addEventListener('change',e=>{const v=Math.max(0,Math.round(+e.target.value)||0);if(v)c.Lock=v;else delete c.Lock;commit();renderAll();});
      $('#sHidden').addEventListener('change',e=>{if(e.target.checked)c.Hidden=true;else delete c.Hidden;commit();renderAll();});
      $('#sLink').addEventListener('change',e=>{const v=e.target.value;if(v==='keep')return;
        if(c.Link)unlink(lv,c.Link);
        if(v==='L'||v==='R'){const oc=sel.ci+(v==='L'?-1:1),col=lv.Columns[oc];if(!col.length){toast('That column has no cart to link.');renderAll();return;}
          const o=col[Math.min(sel.i,col.length-1)];if(o.Link)unlink(lv,o.Link);const id=nextLinkId(lv);c.Link=id;o.Link=id;}
        commit();renderAll();});
      $('#sUp').addEventListener('click',()=>{sel=moveCart(lv,sel,0,-1);commit();renderAll();});
      $('#sDown').addEventListener('click',()=>{sel=moveCart(lv,sel,0,1);commit();renderAll();});
      $('#sLeft').addEventListener('click',()=>{sel=moveCart(lv,sel,-1,0);commit();renderAll();});
      $('#sRight').addEventListener('click',()=>{sel=moveCart(lv,sel,1,0);commit();renderAll();});
      $('#sDup').addEventListener('click',()=>{const x=clone(c);delete x.Link;lv.Columns[sel.ci].splice(sel.i+1,0,x);sel={ci:sel.ci,i:sel.i+1};commit();renderAll();});
      $('#sDel').addEventListener('click',()=>{removeCart(lv,sel);sel=null;commit();renderAll();});
    }
    $('#cFix').addEventListener('click',()=>{const n=fixCounts(lv);fixSel();commit();renderAll();toast(n?`Fixed ${n} color${n>1?'s':''}.`:'Already matched.');});
    $$('[data-fix]').forEach(b=>b.addEventListener('click',()=>{fixCounts(lv,b.dataset.fix);fixSel();commit();renderAll();}));
    const readGen=()=>{g.columns=Math.max(1,Math.min(5,+$('#gCols').value||3));g.seed=Math.max(1,+$('#gSeed').value||1);g.min=Math.max(1,+$('#gMin').value||10);
      g.max=Math.max(g.min,+$('#gMax').value||30);g.step=Math.max(1,+$('#gStep').value||5);g.mix=Math.max(0,Math.min(1,+$('#gMix').value||0));savePrefs();};
    const go=()=>{readGen();lv.Columns=genCarts(lv,{columns:g.columns,min:g.min,max:g.max,step:g.step,mix:g.mix,rand:rng(g.seed*7919)});
      if(lv.BlockedQueue&&lv.BlockedQueue.Columns.some(x=>x>=g.columns))lv.BlockedQueue=null;sel=null;commit();renderAll();toast(`Made ${minerCounts(lv).carts} carts (seed ${g.seed}).`);};
    $('#gGo').addEventListener('click',go);
    $('#gNext').addEventListener('click',()=>{$('#gSeed').value=(+$('#gSeed').value||1)+1;go();});
  }
  else if(tab==='check'){
    const iss=check(lv),t=tally(lv);
    p.innerHTML=`<h2>Check</h2><ul class="issues">${iss.length?iss.map(i=>`<li class="${i.lvl}">${esc(i.t)}</li>`).join(''):'<li class="ok">No problems found.</li>'}</ul>
      <h3>Summary</h3><table class="tally"><tbody>
      <tr><td>Bricks</td><td>${t.bricks}</td></tr><tr><td>Miners</td><td>${t.miners}</td></tr>
      <tr><td>Carts</td><td>${t.carts} in ${lv.Columns.length} column${lv.Columns.length===1?'':'s'}</td></tr>
      <tr><td>Slots</td><td>${lv.SlotCount}${t.lockedSlots?` (${t.lockedSlots} locked)`:''}</td></tr>
      <tr><td>Elements</td><td>${elementTags(t).join(', ')||'–'}</td></tr></tbody></table>
      <h3>Bot estimate</h3>
      <p class="hint">A greedy bot plays the level many times with the play-test rules. It waits ${prefs.botThink} s between taps and never uses boosters, so it is a rough floor, not a real player.</p>
      <div class="fields">${fld('Runs','',num('botN',prefs.botRuns,'min="1" max="500"'))}${fld('Think time (s)','',num('botT',prefs.botThink,'min="0" step="0.1"'))}</div>
      <div class="btns"><button class="btn primary" id="botGo" type="button">Run the bot</button></div>
      <div id="botOut"></div>`;
    $('#botN').addEventListener('change',e=>{prefs.botRuns=Math.max(1,Math.min(500,+e.target.value||20));savePrefs();});
    $('#botT').addEventListener('change',e=>{prefs.botThink=Math.max(0,+e.target.value||0);savePrefs();});
    $('#botGo').addEventListener('click',runBot);
  }
  else if(tab==='json'){
    p.innerHTML=`<h2>JSON</h2><p class="hint">The game's standard level format (README has every key). The level number is not in the JSON: it is the sheet row. Edit and press Apply, or paste a level anywhere on the page.</p>
      <textarea class="code" id="jText" spellcheck="false" aria-label="Level JSON"></textarea>
      <div class="btns"><button class="btn primary" id="jApply" type="button">Apply</button><button class="btn" id="jCopy" type="button">Copy</button><button class="btn" id="jRow" type="button">Copy as sheet row</button>${inFrame?'':'<button class="btn" id="jDl" type="button">Download .json</button>'}</div><div class="msg" id="jMsg"></div>`;
    $('#jText').value=serialize(lv);
    $('#jApply').addEventListener('click',()=>{const got=parseLevels($('#jText').value),m=$('#jMsg');
      if(got.length!==1){m.className='msg bad';m.textContent='Paste exactly one level (an object with picture and columns).';return;}
      got[0].Level=lv.Level;got[0].Difficulty=lv.Difficulty;levels[cur]=got[0];fixSel();commit();renderAll();m.className='msg ok';m.textContent='Applied.';});
    $('#jCopy').addEventListener('click',()=>copyText(serialize(lv),'Level JSON copied.',$('#jText')));
    $('#jRow').addEventListener('click',()=>copyText(sheetRows([lv]),`Copied Level ${lv.Level} as a sheet row.`,$('#jText')));
    if($('#jDl'))$('#jDl').addEventListener('click',()=>download(fileName(lv),serialize(lv)));
  }
}
function balanceTable(lv){
  const b=brickCounts(lv).by,m=minerCounts(lv).by;
  const ks=COLOR_KEYS.filter(k=>b[k]||m[k]).concat(Object.keys({...b,...m}).filter(k=>!COLOR_KEYS.includes(k)));
  if(!ks.length)return '<p class="hint">No bricks and no carts yet.</p>';
  return `<table class="tally"><thead><tr><th>Color</th><th>Bricks</th><th>Miners</th><th></th></tr></thead><tbody>
    ${ks.map(k=>{const d=(m[k]||0)-(b[k]||0);return `<tr><td><span class="pc" style="background:${colorHex(k)}"></span> ${esc(colorName(k))}</td><td>${b[k]||0}</td><td class="${d?'x':''}">${m[k]||0}</td><td>${d?`<button class="ib" type="button" data-fix="${k}" title="Make the miners match the bricks">${d>0?'+':''}${d} · fix</button>`:'✓'}</td></tr>`;}).join('')}
    </tbody></table>`;
}
function elementSummary(lv){
  const t=tally(lv),bq=lv.BlockedQueue,rows=[
    ['Hidden Cart',t.hidden?`${t.hidden} cart${t.hidden>1?'s':''}`:'–'],['Linked Carts',t.linked?`${t.linked} pair${t.linked>1?'s':''}`:'–'],
    ['Locked Cart',t.locked?`${t.locked} cart${t.locked>1?'s':''}`:'–'],['Locked Slot',t.lockedSlots?`${t.lockedSlots} slot${t.lockedSlots>1?'s':''}`:'–'],
    ['Blocked Queue',bq?`columns ${bq.Columns[0]+1} and ${bq.Columns[1]+1}, counter ${bq.Count}`:'–']];
  return `<table class="tally"><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table>`;
}
function refreshChecks(){
  const iss=check(L()),b=$('#chkBadge'),bad=iss.filter(i=>i.lvl==='bad').length;
  b.textContent=String(iss.length);b.className='badge'+(bad?' bad':iss.length?' warn':'');
}
function runBot(){
  const lv=L(),out=$('#botOut');
  if(check(lv).some(i=>i.lvl==='bad')){out.innerHTML='<p class="msg bad">Fix the errors above first: the bot needs a valid level.</p>';return;}
  out.innerHTML='<p class="hint">Running…</p>';
  setTimeout(()=>{
    const t0=performance.now(),s=simulate(lv,{runs:prefs.botRuns,think:prefs.botThink,seed:+$('#pSeed').value||1});
    const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
    out.innerHTML=`<table class="tally"><tbody>
      <tr><td>Won</td><td><b>${s.wins} / ${s.runs}</b> (${Math.round(s.wins/s.runs*100)}%)</td></tr>
      ${s.times.length?`<tr><td>Time to win (1×)</td><td>${avg(s.times).toFixed(1)} s avg</td></tr>`:''}
      ${s.left.length?`<tr><td>Bricks left when lost</td><td>${avg(s.left).toFixed(0)} avg</td></tr>`:''}
      <tr><td>Most carts waiting at once</td><td>${Math.max(...s.stuck)} (avg ${avg(s.stuck).toFixed(1)})</td></tr>
      ${Object.entries(s.why).map(([k,v])=>`<tr><td colspan="2" class="hint">${v}× ${esc(k)}</td></tr>`).join('')}
      </tbody></table><p class="hint">${s.runs} runs in ${Math.round(performance.now()-t0)} ms.</p>`;
  },20);
}

/* ---------- picture import ---------- */
function loadPicture(file){
  const lv=L(),img=new Image(),url=URL.createObjectURL(file);
  img.onload=()=>{
    const W=Math.max(2,Math.min(LIMITS.maxWall,+$('#iW').value||20));
    let H=+$('#iH').value;if(!(H>1))H=Math.max(2,Math.min(LIMITS.maxWall,Math.round(W*img.height/img.width)));
    const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d');
    ctx.imageSmoothingEnabled=true;ctx.drawImage(img,0,0,W,H);
    const px=ctx.getImageData(0,0,W,H).data;URL.revokeObjectURL(url);
    let pal=PALETTE;if($('#iPal').value==='level'&&lv.Colors)pal=PALETTE.filter(p=>lv.Colors.includes(p.k));
    const rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16,(n>>8)&255,n&255];};
    const pr=pal.map(p=>({k:p.k,c:rgb(p.hex)}));
    const near=(r,g,b,list)=>{let best=list[0],bd=1e9;for(const p of list){const d=(p.c[0]-r)**2*0.3+(p.c[1]-g)**2*0.59+(p.c[2]-b)**2*0.11;if(d<bd){bd=d;best=p;}}return best.k;};
    const cells=[];const count={};
    for(let i=0;i<W*H;i++){const a=px[i*4+3];if(a<128){cells.push(EMPTY);continue;}const k=near(px[i*4],px[i*4+1],px[i*4+2],pr);cells.push(k);count[k]=(count[k]||0)+1;}
    const max=Math.max(1,+$('#iMax').value||6),keep=Object.keys(count).sort((a,b)=>count[b]-count[a]).slice(0,max);
    const pk=pr.filter(p=>keep.includes(p.k));
    const rows=[];for(let r=0;r<H;r++){let s='';for(let c=0;c<W;c++){let k=cells[r*W+c];if(k!==EMPTY&&!keep.includes(k)){const i=(r*W+c)*4;k=near(px[i],px[i+1],px[i+2],pk);}s+=k;}rows.push(s);}
    lv.WallRows=rows;lv.Colors=COLOR_KEYS.filter(k=>rows.some(r=>r.includes(k))).join('');
    commit();renderAll();toast(`Wall ${W}×${H} from the picture, ${lv.Colors.length} colors. Undo to go back.`);
  };
  img.onerror=()=>{URL.revokeObjectURL(url);toast('That file is not a picture this browser can read.');};
  img.src=url;
}

/* ---------- play test ---------- */
const cv=$('#cv'),ctx=cv.getContext('2d');
let game=null,paused=false,auto=false,speed=1,pmode=null,psel=null,botNext=0,lastT=0,PL=null,fit=null,endShown=false;
function setMode(m){
  mode=m;$('#modeEdit').setAttribute('aria-pressed',String(m==='edit'));$('#modePlay').setAttribute('aria-pressed',String(m==='play'));
  $$('[data-edit]').forEach(n=>n.hidden=m!=='edit');$$('[data-play]').forEach(n=>n.hidden=m!=='play');
  $('#banner').hidden=true;
  if(m==='play')startGame();else{game=null;renderEdit();}
}
$('#modeEdit').addEventListener('click',()=>setMode('edit'));
$('#modePlay').addEventListener('click',()=>{const bad=check(L()).filter(i=>i.lvl==='bad');setMode('play');if(bad.length)banner(`This level has ${bad.length} error${bad.length>1?'s':''} (see Check). The play test may not finish.`,'info');});
function startGame(){
  game=newGame(L(),+$('#pSeed').value||1);pmode=null;psel=null;endShown=false;botNext=0;$('#banner').hidden=true;
  game.reach=reachable(game.grid);layoutPlay();syncPlay();
}
function layoutPlay(){if(!game)return;PL=layout(game.R,game.C,game.slots.length,game.cols.length);fit=fitCanvas(cv,$('#playWrap'),PL);}
$('#pRestart').addEventListener('click',startGame);
$('#pPause').addEventListener('click',e=>{paused=!paused;e.currentTarget.setAttribute('aria-pressed',String(paused));e.currentTarget.textContent=paused?'Resume':'Pause';});
$('#pSpeed').addEventListener('change',e=>{speed=+e.target.value||1;});
$('#pAuto').addEventListener('click',e=>{auto=!auto;e.currentTarget.setAttribute('aria-pressed',String(auto));});
$('#pSeed').addEventListener('change',startGame);
function setPmode(k){pmode=pmode===k?null:k;syncPlay();if(pmode==='pickup')banner('Pick Up: click any cart in the queues.','info');else if(pmode==='tornado')banner('Tornado: click a brick to clear its color.','info');else $('#banner').hidden=true;}
$('#bPickup').addEventListener('click',()=>setPmode('pickup'));
$('#bTornado').addEventListener('click',()=>setPmode('tornado'));
$('#bRemove').addEventListener('click',()=>{if(!game)return;const r=removeBooster(game);if(!r.ok)toast(r.why);syncPlay();});
$('#bRv').addEventListener('click',()=>{if(!game)return;const r=rvSlot(game);if(!r.ok)toast(r.why);layoutPlay();syncPlay();});
function syncPlay(){
  if(!game)return;
  $('#nPickup').textContent=game.boosters.pickup;$('#nRemove').textContent=game.boosters.remove;$('#nTornado').textContent=game.boosters.tornado;$('#nRv').textContent=game.boosters.rv;
  $('#bPickup').setAttribute('aria-pressed',String(pmode==='pickup'));$('#bTornado').setAttribute('aria-pressed',String(pmode==='tornado'));
  $('#bPickup').disabled=!canBooster(game,'pickup');$('#bRemove').disabled=!canBooster(game,'remove');$('#bTornado').disabled=!canBooster(game,'tornado');$('#bRv').disabled=!canBooster(game,'rv');
}
cv.addEventListener('pointerdown',e=>{
  if(!game||!PL||game.state!=='play')return;
  const r=cv.getBoundingClientRect(),p=toWorld(PL,fit.cs,e.clientX-r.left,e.clientY-r.top),h=hitPlay(game,PL,p);
  if(!h)return;
  if(pmode==='pickup'&&h.area==='cart'){const res=pickUp(game,h.ci,h.i);if(!res.ok)toast(res.why);else{pmode=null;$('#banner').hidden=true;}syncPlay();return;}
  if(pmode==='tornado'&&h.area==='wall'){const k=game.grid[h.r][h.c];if(k===EMPTY)return;const res=tornado(game,k);pmode=null;$('#banner').hidden=true;toast(`Tornado cleared ${res.n} ${colorName(k)} brick${res.n===1?'':'s'}.`);syncPlay();return;}
  if(h.area==='cart'){const res=tap(game,h.ci);if(!res.ok)toast(res.why);syncPlay();}
});
function banner(t,cls){const b=$('#banner');b.textContent=t;b.className='banner '+cls;b.hidden=false;}
function frame(t){
  const dt=Math.min(0.1,(t-lastT)/1000||0);lastT=t;
  if(mode==='play'&&game){
    if(!paused&&game.state==='play'){
      let left=dt*speed;
      while(left>0){const d=Math.min(0.05,left);left-=d;
        if(auto&&game.time>=botNext){const c=botChoice(game,0);if(c!=null){tap(game,c);botNext=game.time+prefs.botThink;}else botNext=game.time+0.1;}
        step(game,d);if(game.state!=='play')break;}
      syncPlay();
    }else if(!paused){for(const m of game.miners)m.t+=dt*speed;game.miners=game.miners.filter(m=>m.t<m.t2);}
    if(game.dirty){game.reach=reachable(game.grid);game.dirty=false;}
    draw(ctx,game,PL,fit.cs,fit.dpr,{showReach:prefs.showReach,tornado:pmode==='tornado',sel:null,canRelease:i=>canRelease(game,game.slots[i])});
    const stuck=game.slots.filter(s=>s.cart&&s.cart.left>0&&!canRelease(game,s)).length;
    $('#pStats').innerHTML=`<span>${game.time.toFixed(1)} s</span><span>Bricks left ${game.bricks}</span><span>Carts sent ${game.sent}</span><span class="${stuck?'hot':''}">Stuck carts ${stuck}</span>${game.blocker?`<span>Blocker on column ${blockedCol(game)+1}</span>`:''}`;
    if(game.state!=='play'&&!endShown){endShown=true;banner(game.state==='won'?`Level clear in ${game.time.toFixed(1)} s. ${game.why}`:`Lost. ${game.why}`,game.state==='won'?'won':'lost');}
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>{if(mode==='play')layoutPlay();else renderEdit();});

/* ---------- import / export ---------- */
function openModal(title,body,foot){$('#dlgTitle').textContent=title;$('#dlgBody').innerHTML=body;$('#dlgFoot').innerHTML=foot||'';$('#modal').hidden=false;}
function closeModal(){$('#modal').hidden=true;}
$('#dlgX').addEventListener('click',closeModal);
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
function addLevels(got,replace){
  let a=0,r=0;
  got.forEach(lv=>{if(lv.Level==null)lv.Level=nextLevelNo();const i=replace?levels.findIndex(x=>x.Level===lv.Level):-1;
    if(i>=0){levels[i]=lv;r++;}else{if(levels.some(x=>x.Level===lv.Level))lv.Level=nextLevelNo();levels.push(lv);a++;}});
  levels.sort((x,y)=>x.Level-y.Level);
  refreshAllStatus();persist();const i=levels.indexOf(got[0]);selectLevel(i>=0?i:cur);
  return {a,r};
}
$('#btnImport').addEventListener('click',()=>{
  openModal('Import levels',`<p class="hint">Paste one level, a JSON list, or rows copied from the <a href="${SHEET_URL}" target="_blank" rel="noopener">Level Data sheet</a> (select columns A and B, copy). Or pick .json files.</p>
    <textarea class="code" id="impText" spellcheck="false" aria-label="Levels to import"></textarea>
    <div class="btns"><input type="file" id="impFile" accept=".json,.txt,application/json" multiple></div>
    <label class="chk" style="margin-top:8px"><input type="checkbox" id="impReplace" checked> Replace levels that have the same Level number</label>
    <div class="msg" id="impMsg"></div>`,
    `<button class="btn" type="button" id="impCancel">Cancel</button><button class="btn primary" type="button" id="impGo">Import</button>`);
  $('#impCancel').addEventListener('click',closeModal);
  $('#impFile').addEventListener('change',e=>{const fs=[...e.target.files];if(!fs.length)return;Promise.all(fs.map(f=>f.text())).then(t=>{$('#impText').value=t.join('\n');});});
  $('#impGo').addEventListener('click',()=>{
    const got=parseLevels($('#impText').value),m=$('#impMsg');
    if(!got.length){m.className='msg bad';m.textContent='No level found. A level needs picture and columns.';return;}
    const {a,r}=addLevels(got,$('#impReplace').checked);closeModal();
    toast(`Imported ${got.length} level${got.length>1?'s':''}: ${r} replaced, ${a} added.`);
  });
  setTimeout(()=>$('#impText').focus(),30);
});
const fileName=lv=>`miner_flow_level_${lv.Level}.json`;
/* Sheet rows: Level number, tab, the JSON in one cell (quotes doubled, as Google Sheets expects for pasted text). */
const sheetRows=list=>list.map(lv=>`${lv.Level}\t"${serialize(lv).replace(/"/g,'""')}"`).join('\n');
$('#btnExport').addEventListener('click',()=>{
  openModal('Export levels',`<p class="hint">"Copy as sheet rows" gives one row per level, Level number then JSON: click cell A2 of the <a href="${SHEET_URL}" target="_blank" rel="noopener">Level Data sheet</a> (or the row of the first level) and paste.</p>
    <div class="btns"><button class="btn primary" type="button" data-exp="sheet">Copy as sheet rows (${levels.length})</button><button class="btn" type="button" data-exp="one">Copy this level</button><button class="btn" type="button" data-exp="all">Copy all as a list</button>
    ${inFrame?'':'<button class="btn" type="button" data-exp="dlone">Download this level</button><button class="btn" type="button" data-exp="dlall">Download all</button>'}</div>
    <div class="msg" id="expMsg"></div>
    <textarea class="code" id="expText" spellcheck="false" aria-label="Exported text" readonly></textarea>`,
    `<button class="btn" type="button" id="expClose">Done</button>`);
  $('#expClose').addEventListener('click',closeModal);
  $('#expText').value=serialize(L());
  $('#dlgBody').addEventListener('click',e=>{const b=e.target.closest('[data-exp]');if(!b)return;const k=b.dataset.exp;
    if(k==='dlone'){download(fileName(L()),serialize(L()));return;}
    if(k==='dlall'){download('miner_flow_levels.json',serializeAll(levels));return;}
    const txt=k==='sheet'?sheetRows(levels):k==='all'?serializeAll(levels):serialize(L());$('#expText').value=txt;
    copyText(txt,k==='sheet'?`Copied ${levels.length} sheet rows.`:k==='all'?`Copied ${levels.length} levels.`:'Level JSON copied.',$('#expText'));});
});
$('#tCopy').addEventListener('click',()=>copyText(serialize(L()),'Level JSON copied.'));
function copyText(txt,ok,fallbackEl){
  const fail=()=>{if(fallbackEl){fallbackEl.value=txt;fallbackEl.focus();fallbackEl.select();toast('Copy is blocked here. The text is selected, press Ctrl+C.');}
    else{openModal('Copy JSON','<textarea class="code" id="cpText" readonly></textarea>','<button class="btn" type="button" id="cpClose">Done</button>');$('#cpText').value=txt;$('#cpText').select();$('#cpClose').addEventListener('click',closeModal);toast('Copy is blocked here. The text is selected, press Ctrl+C.');}};
  try{navigator.clipboard.writeText(txt).then(()=>toast(ok),fail);}catch(e){fail();}
}
function download(name,txt){
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt+'\n'],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}catch(e){toast('Download is blocked here. Use Copy instead.');}
}
let toastT=0;
function toast(t){const n=$('#toast');n.textContent=t;n.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{n.hidden=true;},2800);}

/* ---------- keyboard and paste ---------- */
document.addEventListener('keydown',e=>{
  if(!$('#modal').hidden){if(e.key==='Escape')closeModal();return;}
  const a=document.activeElement,typing=a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'||a.isContentEditable);
  if(typing)return;
  const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey;
  if(k==='p'&&!mod){mode==='edit'?$('#modePlay').click():setMode('edit');e.preventDefault();return;}
  if(mode==='play'){if(k===' '){$('#pPause').click();e.preventDefault();}if(k==='r'&&!mod)startGame();if(k==='escape'&&pmode)setPmode(pmode);return;}
  if(mod&&k==='z'&&!e.shiftKey){doUndo();e.preventDefault();return;}
  if(mod&&(k==='y'||(k==='z'&&e.shiftKey))){doRedo();e.preventDefault();return;}
  if(mod)return;
  if(sel&&(k==='delete'||k==='backspace')){removeCart(L(),sel);sel=null;commit();renderAll();e.preventDefault();return;}
  if(sel&&k.startsWith('arrow')){const d={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[k];sel=moveCart(L(),sel,d[0],d[1]);commit();renderAll();e.preventDefault();return;}
  const map={b:'paint',f:'fill',e:'erase',i:'pick'};
  if(map[k]){setTool(map[k]);return;}
  if(/^[1-9]$/.test(k)){const c=String(L().Colors)[+k-1];if(c){brushColor=c;if(tool==='erase'||tool==='pick')tool='paint';savePrefs();syncTools();}}
  if(k==='escape'&&sel){sel=null;renderEdit();renderPane();}
});
document.addEventListener('paste',e=>{
  const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'))return;
  const txt=(e.clipboardData||window.clipboardData).getData('text');const got=parseLevels(txt||'');
  if(!got.length)return;e.preventDefault();
  const {a:ad,r}=addLevels(got,true);toast(`Pasted ${got.length} level${got.length>1?'s':''}: ${r} replaced, ${ad} added.`);
});

/* ---------- render ---------- */
function renderAll(){
  $('#lvTitle').textContent='Level '+L().Level;
  syncTools();refreshChecks();renderEdit();renderPane();refreshList();syncUndo();
}

load();
if(savedBase!==BASE){$('#saveNote').textContent=STALE;setTimeout(()=>toast('New built-in levels: press Reset to built-in to load them.'),400);}
$('#zoom').value=prefs.zoom;refreshAllStatus();resetHistory();renderAll();
requestAnimationFrame(()=>renderEdit());
requestAnimationFrame(frame);
