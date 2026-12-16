/* Play-test rules for Miner Flow, from the GDD (sections 1.2 and 1.4) as of 2026-12-04.
   Time-based: step(g, dt) moves the game forward by dt seconds. Positions are in wall cells. */
import {EMPTY,normalize,reachable,LIMITS} from './format.js';

export const RULES={
  release:0.09,     // seconds between two miners jumping out of one cart
  walk:9,           // miner walking speed, wall cells per second (100%)
  warehouseGap:2.2  // cells between the wall bottom and the warehouse door
};

export function rng(seed){let s=(seed>>>0)||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}

export function newGame(lv,seed){
  lv=normalize(lv);
  const grid=lv.WallRows.map(r=>[...r]);
  const R=grid.length,C=Math.max(0,...grid.map(r=>r.length));
  grid.forEach(r=>{while(r.length<C)r.push(EMPTY);});
  let id=0;
  const cols=lv.Columns.map(col=>col.map(c=>({id:++id,Color:c.Color,Miners:c.Miners,left:c.Miners,Hidden:!!c.Hidden,Lock:+c.Lock||0,Link:+c.Link||0})));
  const g={
    lv,grid,R,C,cols,
    slots:lv.SlotLocks.map(n=>({cart:null,lock:n,t:0})),
    blocker:lv.BlockedQueue?{cols:lv.BlockedQueue.Columns.slice(),at:0,count:lv.BlockedQueue.Count,max:lv.BlockedQueue.Count}:null,
    claimed:Array.from({length:R},()=>new Uint8Array(C)),
    reach:null,dirty:true,
    miners:[],time:0,sent:0,taken:0,tornadoed:0,
    bricks:grid.reduce((n,r)=>n+r.filter(ch=>ch!==EMPTY).length,0),
    state:'play',why:'',rand:rng(seed||1),
    boosters:{pickup:0,remove:0,tornado:0,rv:0},
    peakStuck:0,events:[]
  };
  return g;
}

const front=(g,ci)=>g.cols[ci]&&g.cols[ci][0];
export const blockedCol=g=>g.blocker&&g.blocker.count>0?g.blocker.cols[g.blocker.at]:-1;
const freeSlots=g=>g.slots.reduce((n,s)=>n+(!s.cart&&!(s.lock>0)?1:0),0);
function reach(g){if(g.dirty){g.reach=reachable(g.grid);g.dirty=false;}return g.reach;}
export const wallLeft=g=>g.bricks;

/* Can the player tap the front cart of column ci? Returns {ok, why, pair}. */
export function canTap(g,ci){
  if(g.state!=='play')return {ok:false,why:'The level is over.'};
  const c=front(g,ci);
  if(!c)return {ok:false,why:'This column is empty.'};
  if(blockedCol(g)===ci)return {ok:false,why:'This column is blocked.'};
  if(c.Lock>0)return {ok:false,why:`Locked: ${c.Lock} more cart${c.Lock>1?'s':''} to send.`};
  if(c.Link){
    const pc=[ci-1,ci+1].find(x=>front(g,x)&&front(g,x).Link===c.Link&&front(g,x)!==c);
    if(pc==null)return {ok:false,why:'Linked: the other cart is not at the front yet.'};
    const p=front(g,pc);
    if(blockedCol(g)===pc)return {ok:false,why:'Linked: the other cart is in a blocked column.'};
    if(p.Lock>0)return {ok:false,why:'Linked: the other cart is still locked.'};
    if(freeSlots(g)<2)return {ok:false,why:'Linked carts need 2 empty slots.'};
    return {ok:true,pair:pc};
  }
  if(freeSlots(g)<1)return {ok:false,why:'No empty slot.'};
  return {ok:true};
}
function toSlot(g,cart){
  const i=g.slots.findIndex(s=>!s.cart&&!(s.lock>0));
  if(i<0)return -1;
  cart.Hidden=false;g.slots[i].cart=cart;g.slots[i].t=0;return i;
}
/* Counters that go down by 1 for each cart sent to a slot: Locked Slot, Locked Cart (front carts only), Blocked Queue. */
function countSends(g,n,fronts){
  for(let k=0;k<n;k++){
    g.sent++;
    g.slots.forEach(s=>{if(s.lock>0)s.lock--;});
    fronts.forEach(c=>{if(c.Lock>0)c.Lock--;});
    if(g.blocker&&g.blocker.count>0){g.blocker.count--;if(g.blocker.count===0){g.blocker.at=1-g.blocker.at;g.blocker.count=g.blocker.max;}}
  }
}
export function tap(g,ci){
  const t=canTap(g,ci);if(!t.ok)return t;
  const sent=[ci];if(t.pair!=null)sent.push(t.pair);
  const fronts=g.cols.map((col,i)=>sent.includes(i)?null:col[0]).filter(Boolean);
  sent.sort((a,b)=>a-b).forEach(x=>{const c=g.cols[x].shift();toSlot(g,c);});
  countSends(g,sent.length,fronts);
  g.events.push({k:'send',cols:sent});
  return {ok:true};
}

/* ---------- miners ---------- */
/* Board width in cells: the wall, but at least 10 cells so slots and columns have room. Slots spread across it. */
export const boardW=C=>Math.max(C,10);
export function slotPos(g,i){const n=g.slots.length,W=boardW(g.C),x0=(g.C-W)/2;return {x:x0+(i+0.5)*W/n,y:g.R+RULES.warehouseGap+1.6};}
export const doorPos=g=>({x:g.C/2,y:g.R+RULES.warehouseGap});
function pickBrick(g,color,from,anywhere){
  const re=reach(g);let best=null,bs=-1e9;
  for(let r=g.R-1;r>=0;r--){
    for(let c=0;c<g.C;c++){
      if(g.grid[r][c]!==color||g.claimed[r][c])continue;
      if(!anywhere&&!re[r][c])continue;
      const s=r*1000-Math.abs(c+0.5-from.x);
      if(s>bs){bs=s;best={r,c};}
    }
    if(best)break; // lowest row first
  }
  return best;
}
function launch(g,color,from,b){
  g.claimed[b.r][b.c]=1;
  const d=Math.abs(b.c+0.5-from.x)+Math.abs(b.r+0.5-from.y);
  const dd=Math.abs(b.c+0.5-doorPos(g).x)+Math.abs(b.r+0.5-doorPos(g).y);
  g.miners.push({color,from,r:b.r,c:b.c,t:0,t1:d/RULES.walk,t2:d/RULES.walk+dd/RULES.walk,got:false});
}
export function canRelease(g,slot){
  const c=slot.cart;if(!c||c.left<=0)return false;
  return !!pickBrick(g,c.Color,{x:0,y:0});
}

export function step(g,dt){
  if(g.state!=='play')return;
  g.time+=dt;
  // miners walking
  for(const m of g.miners){
    m.t+=dt;
    if(!m.got&&m.t>=m.t1){
      m.got=true;
      if(g.grid[m.r][m.c]===m.color&&g.claimed[m.r][m.c]){g.grid[m.r][m.c]=EMPTY;g.claimed[m.r][m.c]=0;g.dirty=true;g.bricks--;g.taken++;}
      else m.lost=true;
    }
  }
  g.miners=g.miners.filter(m=>m.t<m.t2&&!m.lost);
  // carts in slots send out miners
  let stuck=0;
  g.slots.forEach((s,i)=>{
    const c=s.cart;if(!c)return;
    if(c.left<=0){s.cart=null;return;}
    s.t+=dt;
    let waited=true;
    while(s.t>=RULES.release&&c.left>0){
      const from=slotPos(g,i),b=pickBrick(g,c.Color,from);
      if(!b){s.t=Math.min(s.t,RULES.release);break;}
      launch(g,c.Color,from,b);c.left--;s.t-=RULES.release;waited=false;
    }
    if(c.left<=0)s.cart=null;
    else if(waited&&!pickBrick(g,c.Color,slotPos(g,i)))stuck++;
  });
  g.peakStuck=Math.max(g.peakStuck,stuck);
  // end
  if(g.bricks<=0){g.state='won';g.why='The wall is empty.';return;}
  if(!g.miners.some(m=>!m.got)&&!anyRelease(g)&&!anyTap(g)){
    g.state='lost';
    const full=freeSlots(g)===0;
    g.why=full?'All slots are full and no reachable brick matches a cart in the slots.'
      :(g.cols.every(c=>!c.length)?'No carts left, but bricks are still on the wall.':'No cart can be sent and no cart in the slots can take a brick.');
  }
}
const anyRelease=g=>g.slots.some(s=>s.cart&&s.cart.left>0&&pickBrick(g,s.cart.Color,{x:0,y:0}));
const anyTap=g=>g.cols.some((_,i)=>canTap(g,i).ok);
export const isStuck=g=>g.state==='play'&&!g.miners.some(m=>!m.got)&&!anyRelease(g)&&!anyTap(g);

/* ---------- boosters ---------- */
export function canBooster(g,k){
  if(g.state!=='play')return false;
  if(k==='pickup')return freeSlots(g)>0&&g.cols.some(c=>c.some(x=>!x.Link));
  if(k==='remove')return g.slots.some(s=>s.cart);
  if(k==='tornado')return g.bricks>0;
  if(k==='rv')return g.slots.length<LIMITS.maxSlots;
  return false;
}
/* Pick Up: any cart in the queues, even deep, rolls to the leftmost empty slot. */
export function pickUp(g,ci,i){
  if(!canBooster(g,'pickup'))return {ok:false,why:'Pick Up needs an empty slot.'};
  const c=g.cols[ci]&&g.cols[ci][i];if(!c)return {ok:false,why:'No cart there.'};
  if(c.Link)return {ok:false,why:'Pick Up skips linked carts in the play test (the GDD does not say).'};
  const fronts=g.cols.map((col,x)=>x===ci&&i===0?null:col[0]).filter(Boolean);
  g.cols[ci].splice(i,1);c.Lock=0;toSlot(g,c);countSends(g,1,fronts);
  g.boosters.pickup++;g.events.push({k:'pickup'});return {ok:true};
}
/* Remove: the 3 slot carts with the most miners left empty out at once; their miners take bricks from anywhere. */
export function removeBooster(g){
  const list=g.slots.map((s,i)=>({s,i,r:g.rand()})).filter(x=>x.s.cart).sort((a,b)=>b.s.cart.left-a.s.cart.left||a.r-b.r).slice(0,3);
  if(!list.length)return {ok:false,why:'No cart in the slots.'};
  list.forEach(({s,i})=>{
    const c=s.cart,from=slotPos(g,i);
    while(c.left>0){const b=pickBrick(g,c.Color,from,true);if(!b)break;launch(g,c.Color,from,b);c.left--;}
    s.cart=null;
  });
  g.boosters.remove++;g.events.push({k:'remove'});return {ok:true};
}
/* Tornado: clears one color from the wall, the slots and the queues. Cleared bricks are not carried. */
export function tornado(g,color){
  let n=0;
  for(let r=0;r<g.R;r++)for(let c=0;c<g.C;c++)if(g.grid[r][c]===color){g.grid[r][c]=EMPTY;g.claimed[r][c]=0;n++;}
  g.bricks-=n;g.tornadoed+=n;g.dirty=true;
  g.miners.forEach(m=>{if(m.color===color&&!m.got)m.lost=true;});
  g.slots.forEach(s=>{if(s.cart&&s.cart.Color===color)s.cart=null;});
  const gone=new Set();
  g.cols.forEach(col=>col.forEach(c=>{if(c.Color===color&&c.Link)gone.add(c.Link);}));
  g.cols=g.cols.map(col=>col.filter(c=>c.Color!==color));
  g.cols.forEach(col=>col.forEach(c=>{if(gone.has(c.Link))c.Link=0;}));
  g.boosters.tornado++;g.events.push({k:'tornado',color});return {ok:true,n};
}
export function rvSlot(g){
  if(!canBooster(g,'rv'))return {ok:false,why:`RV Slot max is ${LIMITS.maxSlots} slots.`};
  g.slots.push({cart:null,lock:0,t:0,rv:true});g.boosters.rv++;return {ok:true};
}

/* ---------- bot ----------
   Greedy: send the front cart whose color has the most reachable bricks for it right now. Keeps one slot free
   while miners are still at work, unless the cart can finish at once. It never uses boosters. */
function demand(g){
  const d={};g.slots.forEach(s=>{if(s.cart)d[s.cart.Color]=(d[s.cart.Color]||0)+s.cart.left;});return d;
}
function reachCount(g){
  const re=reach(g),n={};
  for(let r=0;r<g.R;r++)for(let c=0;c<g.C;c++)if(re[r][c]&&!g.claimed[r][c]){const k=g.grid[r][c];n[k]=(n[k]||0)+1;}
  return n;
}
export function botChoice(g,noise){
  const opts=[];
  for(let i=0;i<g.cols.length;i++){const t=canTap(g,i);if(t.ok)opts.push({i,t});}
  if(!opts.length)return null;
  const rc=reachCount(g),dm=demand(g),busy=g.miners.length>0||anyRelease(g);
  let best=null,bs=-1e9;
  for(const o of opts){
    const carts=[front(g,o.i)];if(o.t.pair!=null)carts.push(front(g,o.t.pair));
    let s=0;
    for(const c of carts){const avail=Math.max(0,(rc[c.Color]||0)-(dm[c.Color]||0));s+=Math.min(avail,c.Miners)/c.Miners+(avail>=c.Miners?0.5:0);}
    s=s/carts.length+(noise||0)*g.rand();
    if(s>bs){bs=s;best=o;}
  }
  const free=freeSlots(g);
  if(busy&&bs<0.2)return null;            // nothing useful: wait for miners to open the wall
  if(busy&&free<=1&&bs<1.0)return null;   // keep the last slot for a cart that can finish
  return best.i;
}
export function simulate(lv,o){
  const {runs=20,think=0.5,seed=1,limit=900}=o||{};
  const res={runs,wins:0,times:[],left:[],stuck:[],why:{}};
  for(let k=0;k<runs;k++){
    const g=newGame(lv,seed+k*7919);let next=0;
    while(g.state==='play'&&g.time<limit){
      if(g.time>=next){const c=botChoice(g,k?0.25:0);if(c!=null){tap(g,c);next=g.time+think;}else next=g.time+0.1;}
      step(g,0.05);
    }
    if(g.state==='won'){res.wins++;res.times.push(g.time);}
    else{res.left.push(g.bricks);res.why[g.why||'Time limit']=(res.why[g.why||'Time limit']||0)+1;}
    res.stuck.push(g.peakStuck);
  }
  return res;
}
