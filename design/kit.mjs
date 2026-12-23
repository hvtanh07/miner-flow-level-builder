// Shared pieces for the level scripts (design/levels20.mjs, design/levels40.mjs): a tiny raster for pixel-art walls,
// element placement, and the build loop that makes carts with genCarts and tunes difficulty with the bot.
import {readFileSync,writeFileSync} from 'node:fs';
import {normalize,genCarts,check,toStandard,fromStandard,EMPTY,COLOR_KEYS} from '../src/format.js';
import {simulate,rng} from '../src/engine.js';
export {rng};

/* ---------- a tiny raster ----------
   Pictures are drawn in "logical" cells. With a scale s > 1 (set per level with setScale) the grid has round(W*s) x
   round(H*s) real cells and every shape is drawn at the real resolution, so curves and edges get finer: the same
   picture with more, smaller bricks. At s = 1 it draws exactly as before. map(fn) changes cells one by one:
   fn(letter, x, y, realX, realY) where x, y are the logical position of the cell's center. */
let SCALE=1;
export const setScale=s=>{SCALE=s||1;};
export function canvas(W,H,bg,sc){const s=sc||SCALE,RW=Math.round(W*s),RH=Math.round(H*s);
  const g=Array.from({length:RH},()=>Array(RW).fill(bg||EMPTY));
  const inb=(x,y)=>x>=0&&y>=0&&x<RW&&y<RH,L=i=>(i+0.5)/s;
  const api={W:RW,H:RH,s,g,
    px(x,y,k){const x0=Math.round(x*s),x1=Math.round((x+1)*s),y0=Math.round(y*s),y1=Math.round((y+1)*s);
      for(let j=y0;j<Math.max(y1,y0+1);j++)for(let i=x0;i<Math.max(x1,x0+1);i++)if(inb(i,j))g[j][i]=k;return api;},
    // one real cell at a logical point (finer than px when s > 1), and a 1-cell-wide line between logical points
    dot(x,y,k){const i=Math.floor(x*s),j=Math.floor(y*s);if(inb(i,j))g[j][i]=k;return api;},
    line(x0,y0,x1,y1,k){const n=Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*s*2)+1;for(let t=0;t<=n;t++)api.dot(x0+(x1-x0)*t/n,y0+(y1-y0)*t/n,k);return api;},
    rect(x,y,w,h,k){for(let j=0;j<RH;j++){const ly=L(j);if(ly<y||ly>=y+h)continue;for(let i=0;i<RW;i++){const lx=L(i);if(lx>=x&&lx<x+w)g[j][i]=k;}}return api;},
    ell(cx,cy,rx,ry,k,only){for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const dx=(L(x)-cx)/rx,dy=(L(y)-cy)/ry;if(dx*dx+dy*dy<=1&&(!only||g[y][x]===only))g[y][x]=k;}return api;},
    ring(cx,cy,rx,ry,t,k){for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const dx=(L(x)-cx)/rx,dy=(L(y)-cy)/ry,d=dx*dx+dy*dy;const dx2=(L(x)-cx)/(rx-t),dy2=(L(y)-cy)/(ry-t);if(d<=1&&dx2*dx2+dy2*dy2>1)g[y][x]=k;}return api;},
    poly(pts,k){for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){const px=L(x),py=L(y);let inside=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside;}
      if(inside)g[y][x]=k;}return api;},
    rows(list,x0=0,y0=0,map){list.forEach((r,j)=>[...r].forEach((ch,i)=>{if(ch!==' '&&ch!=='.')api.px(x0+i,y0+j,map&&map[ch]||ch);else if(ch==='.'&&map&&map['.'])api.px(x0+i,y0+j,map['.']);}));return api;},
    map(fn){for(let y=0;y<RH;y++)for(let x=0;x<RW;x++)g[y][x]=fn(g[y][x],L(x)-0.5,L(y)-0.5,x,y);return api;},
    outline(k,of){const c=g.map(r=>r.slice());for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){if(c[y][x]!==EMPTY&&(!of||of.includes(c[y][x])))continue;
      const n=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>inb(x+a,y+b)&&c[y+b][x+a]!==EMPTY&&(!of||of.includes(c[y+b][x+a])));if(n&&c[y][x]===EMPTY)g[y][x]=k;}return api;},
    // Light from the top left: cells of color k whose neighbor d cells down-right (dx,dy) is not k turn dark; whose
    // neighbor up-left is not k turn light (o.vs: only neighbors of these colors count). Works on the real cells, on a copy, so it doesn't cascade. Edge = same.
    shade(k,dark,light,o={}){const dx=o.dx??1,dy=o.dy??1,dd=o.depth??1,ld=o.lightDepth??1,c=g.map(r=>r.slice());
      const vs=o.vs,is=(x,y)=>!inb(x,y)||c[y][x]===k||(vs&&!vs.includes(c[y][x]));
      for(let y=0;y<RH;y++)for(let x=0;x<RW;x++){if(c[y][x]!==k)continue;
        let done=false;if(dark)for(let t=1;t<=dd&&!done;t++)if(!is(x+dx*t,y+dy*t)){g[y][x]=dark;done=true;}
        if(!done&&light)for(let t=1;t<=ld;t++)if(!is(x-dx*t,y-dy*t)){g[y][x]=light;break;}}return api;},
    // scatter n single cells of color k on cells of color on (seeded)
    speck(on,k,n,seed=1){const r=rng(seed);let t=0;for(let i=0;i<n*40&&t<n;i++){const x=Math.floor(r()*RW),y=Math.floor(r()*RH);if(g[y][x]===on){g[y][x]=k;t++;}}return api;},
    mirror(){for(let y=0;y<RH;y++)for(let x=0;x<RW/2;x++)g[y][RW-1-x]=g[y][x];return api;},
    out(){return g.map(r=>r.join(''));}};
  return api;}

export const colorsOf=rows=>{const s=new Set();rows.forEach(r=>{for(const ch of r)if(ch!==EMPTY)s.add(ch);});return COLOR_KEYS.filter(k=>s.has(k)).join('');};
/* Colors with fewer than 5 bricks can't make a 5-miner cart: fold them into the most common neighbor color. */
export function foldSmallColors(rows){
  const g=rows.map(r=>[...r]),cnt={};g.flat().forEach(k=>{if(k!==EMPTY)cnt[k]=(cnt[k]||0)+1;});
  for(const k of Object.keys(cnt))if(cnt[k]<5){
    for(let y=0;y<g.length;y++)for(let x=0;x<g[0].length;x++)if(g[y][x]===k){
      const n={};[[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{const v=(g[y+b]||[])[x+a];if(v&&v!==EMPTY&&v!==k)n[v]=(n[v]||0)+1;});
      g[y][x]=Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||EMPTY;}
    console.log(`  folded ${cnt[k]} ${k} brick(s)`);
  }
  return g.map(r=>r.join(''));
}
export function placeElements(lv,p,r){
  const cols=lv.Columns;
  const spots=()=>{const s=[];cols.forEach((c,ci)=>c.forEach((x,j)=>{if(j>=(p.hiddenFrom??1)&&!x.Hidden&&!x.Link&&!x.Lock)s.push([ci,j]);}));return s;};
  for(let k=0;k<(p.linked||0);k++){ // a pair at the same depth in two columns side by side
    const opts=[];for(let ci=0;ci<cols.length-1;ci++)for(let j=1;j<Math.min(cols[ci].length,cols[ci+1].length);j++)
      if(![cols[ci][j],cols[ci+1][j]].some(x=>x.Link||x.Hidden||x.Lock))opts.push([ci,j]);
    if(!opts.length)break;const [ci,j]=opts[Math.floor(r()*opts.length)];cols[ci][j].Link=k+1;cols[ci+1][j].Link=k+1;
  }
  for(let k=0;k<(p.locked||0);k++){const s=spots().filter(([ci,j])=>j>=1&&j<=3);if(!s.length)break;const [ci,j]=s[Math.floor(r()*s.length)];cols[ci][j].Lock=2+Math.floor(r()*3);}
  for(let k=0;k<(p.hidden||0);k++){const s=spots();if(!s.length)break;const [ci,j]=s[Math.floor(r()*s.length)];cols[ci][j].Hidden=true;}
  if(p.blocker&&cols.length>=3){ // Blocked Queue between two columns side by side
    const ci=Math.floor(r()*(cols.length-1));lv.BlockedQueue={Columns:[ci,ci+1],Count:p.blocker};
  }
}


const title=a=>a.replace(/([A-Z])/g,' $1').replace(/^./,ch=>ch.toUpperCase());
/* The pictures are drawn with the tool's first 13-color palette (old letters). recolor() moves a level onto the
   tool's 11 colors (the GDD's list; old black becomes Dark blue): each old color takes the first free color on its list, so no two colors of one level end up the
   same. p.remap (per level) puts other lists first. Shapes, carts and elements stay as they are.
   Old letters: R red, O orange, Y yellow, L lime, G green, C cyan, B blue, P purple, K pink, N brown, W white,
   A gray, D black. */
const RECOLOR={R:'RPO',O:'OYR',Y:'YO',G:'GL',B:'BLN',P:'NPB',K:'PRN',C:'LB',N:'HO',W:'WL',D:'DNB',L:'GYL',A:'WHDL'};
const OLD_ORDER='ROYGBPKCLNWAD';
export function recolorMap(letters,remap){
  const used=new Set(),map={},pref={...RECOLOR,...(remap||{})};
  [...OLD_ORDER].filter(k=>letters.includes(k)).forEach(k=>{
    const c=[...pref[k]].find(x=>!used.has(x))||COLOR_KEYS.find(x=>!used.has(x));
    if(!c)throw new Error('more colors in one level than the palette has');map[k]=c;used.add(c);});
  return map;
}
export function recolor(lv,remap){
  const m=recolorMap([...new Set(lv.WallRows.join('').replace(/\./g,''))].join(''),remap);
  lv.WallRows=lv.WallRows.map(r=>[...r].map(ch=>m[ch]||ch).join(''));
  lv.Columns.forEach(col=>col.forEach(c=>{c.Color=m[c.Color]||c.Color;}));
  lv.Colors=COLOR_KEYS.filter(k=>Object.values(m).includes(k)).join('');
  return lv;
}

/* Builds PLAN[i] as level first+i. p.slotLock adds one more slot at the end, locked with that counter (as in the
   team's sample files: 5 open slots + 1 locked). */
export function buildLevels(PLAN,ART,first=1,only=0){
  const out=[];
  PLAN.forEach((p0,k)=>{
    // a bigger wall (scale) gets bigger carts too, so the cart count grows less than the brick count
    const p=p0.scale>1?{...p0,min:Math.round(p0.min*1.2),max:Math.min(40,Math.round(p0.max*p0.scale))}:p0;
    const i=first-1+k;
    if(only&&only!==i+1)return;
    setScale(p.scale||1);let art=ART[p.art]();setScale(1);
    if(p.outline){const o=canvas(art[0].length,art.length,null,1);o.rows(art);o.outline('D');art=o.out();}
    const rows=foldSmallColors(art);
    let best=null;
    // stages: the plan as written, then more random cart order, then one slot fewer (not below 3)
    const stages=p.want>=1?[p]:[p,{...p,mix:Math.min(1,p.mix+0.2)},{...p,mix:Math.min(1,p.mix+0.4)},{...p,mix:Math.min(1,p.mix+0.4),slots:Math.max(3,p.slots-1)},{...p,mix:1,slots:Math.max(3,p.slots-1)}];
    for(let n=0;n<stages.length*25;n++){
      const q=stages[Math.floor(n/25)],seed=n+1;
      if(best&&Math.abs(best.rate-p.want)<0.07)break;
      const r=rng(seed*101+i*7);
      const slots=q.slots+(p.slotLock?1:0),locks=Array(slots).fill(0);if(p.slotLock)locks[slots-1]=p.slotLock;
      const lv=normalize({Level:i+1,Name:p.name||title(p.art),Difficulty:p.diff||0,Colors:colorsOf(rows),SlotCount:slots,SlotLocks:locks,WallRows:rows,Columns:[],BlockedQueue:null});
      lv.Columns=genCarts(lv,{columns:q.cols,min:q.min,max:q.max,step:q.step,mix:q.mix,rand:r});
      placeElements(lv,p,r);
      if(!p.raw)recolor(lv,p.remap);
      if(check(lv).length)continue;
      const s=simulate(lv,{runs:16,think:0.5,seed:7});
      const rate=s.wins/s.runs,score=-Math.abs(rate-p.want);
      if(!best||score>best.score)best={lv,score,rate,seed};
    }
    if(!best){console.log(`L${i+1} ${p.art}: no version passed the checks`);return;}
    const lv=best.lv,t=lv.Columns.flat();
    const el=[t.some(c=>c.Hidden)&&'hidden',t.some(c=>c.Link)&&'linked',t.some(c=>c.Lock)&&'locked cart',lv.SlotLocks.some(x=>x)&&'locked slot',lv.BlockedQueue&&'blocker'].filter(Boolean).join(', ');
    console.log(`L${i+1} ${p.art}: ${lv.WallRows[0].length}x${lv.WallRows.length}, ${lv.Colors.length} colors ${lv.Colors}, ${t.length} carts (${Math.min(...t.map(c=>c.Miners))}-${Math.max(...t.map(c=>c.Miners))}), slots ${lv.SlotCount}, bot ${Math.round(best.rate*100)}% (want ${Math.round(p.want*100)}%)${el?' · '+el:''}`);
    if(only)console.log(lv.WallRows.join('\n'));
    out.push(lv);
  });
  return out;
}
/* Puts the built levels into src/data/levels.json at their level numbers, keeping every other level as it is. */
export function writeLevels(list){
  const f=new URL('../src/data/levels.json',import.meta.url);
  const all=JSON.parse(readFileSync(f,'utf8'));
  list.forEach(lv=>{while(all.length<lv.Level-1)throw new Error(`Level ${lv.Level}: levels before it are missing`);all[lv.Level-1]=toStandard(lv);});
  writeFileSync(f,JSON.stringify(all,null,2)+'\n');
}
export const onlyArg=()=>process.argv.includes('--only')?+process.argv[process.argv.indexOf('--only')+1]:0;
