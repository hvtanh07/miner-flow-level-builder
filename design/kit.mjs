// Shared pieces for the level scripts (design/levels20.mjs, design/levels40.mjs): a tiny raster for pixel-art walls,
// element placement, and the build loop that makes carts with genCarts and tunes difficulty with the bot.
import {readFileSync,writeFileSync} from 'node:fs';
import {normalize,genCarts,check,toStandard,fromStandard,EMPTY,COLOR_KEYS} from '../src/format.js';
import {simulate,rng} from '../src/engine.js';
export {rng};

/* ---------- a tiny raster ---------- */
export function canvas(W,H,bg){const g=Array.from({length:H},()=>Array(W).fill(bg||EMPTY));
  const inb=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
  const api={W,H,g,
    px(x,y,k){if(inb(x,y))g[y][x]=k;return api;},
    rect(x,y,w,h,k){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)api.px(i,j,k);return api;},
    ell(cx,cy,rx,ry,k,only){for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(x+0.5-cx)/rx,dy=(y+0.5-cy)/ry;if(dx*dx+dy*dy<=1&&(!only||g[y][x]===only))g[y][x]=k;}return api;},
    ring(cx,cy,rx,ry,t,k){for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(x+0.5-cx)/rx,dy=(y+0.5-cy)/ry,d=dx*dx+dy*dy;const dx2=(x+0.5-cx)/(rx-t),dy2=(y+0.5-cy)/(ry-t);if(d<=1&&dx2*dx2+dy2*dy2>1)g[y][x]=k;}return api;},
    poly(pts,k){for(let y=0;y<H;y++)for(let x=0;x<W;x++){const px=x+0.5,py=y+0.5;let inside=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside;}
      if(inside)g[y][x]=k;}return api;},
    rows(list,x0=0,y0=0,map){list.forEach((r,j)=>[...r].forEach((ch,i)=>{if(ch!==' '&&ch!=='.')api.px(x0+i,y0+j,map&&map[ch]||ch);else if(ch==='.'&&map&&map['.'])api.px(x0+i,y0+j,map['.']);}));return api;},
    outline(k,of){const c=g.map(r=>r.slice());for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(c[y][x]!==EMPTY&&(!of||of.includes(c[y][x])))continue;
      const n=[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>inb(x+a,y+b)&&c[y+b][x+a]!==EMPTY&&(!of||of.includes(c[y+b][x+a])));if(n&&c[y][x]===EMPTY)g[y][x]=k;}return api;},
    mirror(){for(let y=0;y<H;y++)for(let x=0;x<W/2;x++)g[y][W-1-x]=g[y][x];return api;},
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
/* The pictures are drawn with the tool's first 13-color palette. recolor() moves a level onto the GDD's 8 colors:
   each old color takes the first free color on its list, so no two colors of one level end up the same (a level
   has at most 8 colors). Shapes, carts and elements stay as they are. */
const RECOLOR={R:'RPO',O:'OYR',Y:'YO',G:'GLB',B:'BLN',P:'NPB',K:'PRN',C:'LB',L:'GYL',N:'ORN',W:'LYP',A:'BNL',D:'NBG'};
const OLD_ORDER='ROYGBPKCLNWAD';
export function recolorMap(letters){
  const used=new Set(),map={};
  [...OLD_ORDER].filter(k=>letters.includes(k)).forEach(k=>{
    const c=[...RECOLOR[k]].find(x=>!used.has(x))||COLOR_KEYS.find(x=>!used.has(x));
    if(!c)throw new Error('more than 8 colors in one level');map[k]=c;used.add(c);});
  return map;
}
export function recolor(lv){
  const m=recolorMap([...new Set(lv.WallRows.join('').replace(/\./g,''))].join(''));
  lv.WallRows=lv.WallRows.map(r=>[...r].map(ch=>m[ch]||ch).join(''));
  lv.Columns.forEach(col=>col.forEach(c=>{c.Color=m[c.Color]||c.Color;}));
  lv.Colors=COLOR_KEYS.filter(k=>Object.values(m).includes(k)).join('');
  return lv;
}

/* Builds PLAN[i] as level first+i. p.slotLock adds one more slot at the end, locked with that counter (as in the
   team's sample files: 5 open slots + 1 locked). */
export function buildLevels(PLAN,ART,first=1,only=0){
  const out=[];
  PLAN.forEach((p,k)=>{
    const i=first-1+k;
    if(only&&only!==i+1)return;
    const rows=foldSmallColors(ART[p.art]());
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
      recolor(lv);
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
