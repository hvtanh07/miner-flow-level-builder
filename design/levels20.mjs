// Builds the first 20 levels in src/data/levels.json: pixel-art walls drawn with simple shapes, carts made by
// genCarts, elements placed by hand rules, difficulty tuned with the bot. Run: node design/levels20.mjs [--only N]
// Wall sizes, colors per level and cart sizes follow the reference screenshots (2026-12-16): small 2–3 color shapes
// first, then 16–22 cell pictures, some on a full background, carts of 5–40 miners in 3–4 columns, 5 slots.
import {EMPTY} from '../src/format.js';
import {canvas,rng,buildLevels,writeLevels,onlyArg} from './kit.mjs';
import {ART2} from './art2.mjs';

/* ---------- the 20 walls ---------- */
const ART0={
  // 1–7: small, 2–3 colors
  heart:()=>canvas(9,8).rows([
    '.RR...RR.',
    'RKKR.RRRR',
    'RKRRRRRRR',
    'RKRRRRRRR',
    '.RKRRRRR.',
    '..RRRRR..',
    '...RRR...',
    '....R....']).out(),
  sun:()=>canvas(11,11).ell(5.5,5.5,5.6,5.6,'O').ell(5.5,5.5,3.9,3.9,'Y').out(),
  mushroom:()=>canvas(10,10).rows([
    '...RRRR...',
    '.RRWWRRRR.',
    'RRWWWRRWRR',
    'RRRRRRWWWR',
    'RWWRRRRWRR',
    'RRRRRRRRRR',
    '..WWWWWW..',
    '..WWWWWW..',
    '..WWWWWW..',
    '..WWWWWW..']).out(),
  iceCream:()=>canvas(10,14).ell(5,4,4.6,4,'K').rows([
    '.NNNNNNNN.',
    '.NONNONNO.',
    '..NNONNN..',
    '..NONNON..',
    '...NONN...',
    '...NNNN...',
    '....NN....'],0,7).out(),
  fish:()=>canvas(13,9).ell(5.5,4.5,5.5,4.2,'O').poly([[9.5,4.5],[13,0.5],[13,8.5]],'O').rows(['Y','Y','Y','Y','Y'],5,2)
    .rect(2,3,2,3,'D').out(),
  tree:()=>canvas(11,13).ell(5.5,4.5,5.6,4.6,'G').ell(3.5,3,1.6,1.4,'L').ell(7.5,5.5,1.4,1.2,'L').rect(4,9,3,4,'N').out(),
  cupcake:()=>canvas(12,12).ell(6,5.5,5.8,3.2,'K').rect(5,0,2,2,'R').px(6,2,'R').px(5,2,'R')
    .rect(1,7,10,5,'N').rect(0,7,1,1,'.').rect(11,7,1,1,'.').out(),
  // 8–20: bigger pictures
  watermelon:()=>{const c=canvas(16,9);c.ell(8,0,8,9,'G').ell(8,0,7,7.8,'L').ell(8,0,6,6.6,'R');
    [[4,1],[8,1],[11,1],[6,3],[10,3],[8,5],[5,2],[12,3]].forEach(([x,y])=>c.px(x,y,'D'));return c.out();},
  house:()=>{const c=canvas(16,16,'C');c.ell(3,2.5,2.6,1.3,'W').ell(12.5,3,2.4,1.2,'W');c.poly([[1,8],[8,2],[15,8]],'R');c.rect(2,8,12,7,'W');
    c.rect(4,10,3,3,'B');c.rect(9,10,3,5,'N');c.rect(0,15,16,1,'G');c.rect(12,3,2,4,'N');return c.out();},
  rainbow:()=>{const c=canvas(18,11);const cols=['R','O','Y','G','B','P'];cols.forEach((k,i)=>c.ell(9,11,9-i,11-i,k));c.ell(9,11,3,5,EMPTY);
    c.ell(3,9.6,3,1.6,'W').ell(15,9.6,3,1.6,'W');return c.out();},
  rocket:()=>{const c=canvas(14,18,'D');[[1,1],[11,2],[3,7],[12,9],[1,13],[10,15],[6,1]].forEach(([x,y])=>c.px(x,y,'Y'));
    c.poly([[7,0.5],[10,5],[10,13],[4,13],[4,5]],'W');c.ell(7,7,1.6,1.6,'C');c.poly([[4,9],[1.5,14],[4,13]],'R');c.poly([[10,9],[12.5,14],[10,13]],'R');
    c.rect(5,13,4,1,'A');c.poly([[5,14],[9,14],[7,18]],'O');c.rect(6,14,2,2,'Y');c.rows(['RRR'],5,2);c.px(6,1,'R').px(7,1,'R');return c.out();},
  balloons:()=>{const c=canvas(15,17);c.ell(4,4.5,3.4,4,'R').ell(11,4.5,3.4,4,'B').ell(7.5,7,3.4,4,'Y');
    c.px(3,2,'W').px(10,2,'W').px(6,5,'W');c.rows(['A','A','A','A','A'],7,11);c.rows(['A','A','A'],4,9).rows(['A','A','A'],11,9);
    c.px(5,12,'A').px(6,13,'A').px(10,12,'A').px(9,13,'A');c.rect(5,14,5,3,'K');c.rows(['.R.R.'],5,15);return c.out();},
  sailboat:()=>{const c=canvas(18,16,'C');c.ell(14,3,2.2,2.2,'Y');c.poly([[9,1],[9,10],[2.5,10]],'W');c.poly([[10,3],[10,10],[15,10]],'W');c.rect(9,1,1,10,'N');
    c.poly([[2,11],[16,11],[14,13],[4,13]],'N');c.rect(0,13,18,3,'B');c.rows(['W..W...W..W...W..W'],0,13);return c.out();},
  flowerPot:()=>{const c=canvas(16,18);[[4,4],[11,3],[8,8]].forEach(([x,y],i)=>{const k=['K','P','R'][i];c.ell(x,y,2.6,2.6,k);c.ell(x,y,1,1,'Y');});
    c.rect(4,7,1,6,'G').rect(11,6,1,7,'G').rect(8,11,1,2,'G');c.ell(6,10,1.4,0.8,'L').ell(13,9,1.4,0.8,'L');
    c.rect(2,12,12,2,'O');c.poly([[3,14],[13,14],[11.5,18],[4.5,18]],'N');return c.out();},
  patchwork:()=>{const c=canvas(20,20);const k=['R','O','Y','G','C','B','P','K'],r=rng(15);
    for(let by=0;by<4;by++)for(let bx=0;bx<4;bx++)c.rect(bx*5,by*5,5,5,k[(bx*3+by*5+((bx+by)%2))%k.length]);
    for(let y=4;y<20;y+=5)for(let x=4;x<20;x+=5)c.px(x,y,'D');for(let i=0;i<12;i++){const x=Math.floor(r()*20),y=Math.floor(r()*20);c.px(x,y,'D');}return c.out();},
  owl:()=>{const c=canvas(16,17);c.ell(8,9,7.5,8,'N');c.poly([[1,0],[4.5,3],[1,4]],'N');c.poly([[15,0],[11.5,3],[15,4]],'N');
    c.ell(5,6,2.6,2.6,'W').ell(11,6,2.6,2.6,'W').ell(5,6,1.2,1.2,'D').ell(11,6,1.2,1.2,'D');c.poly([[7,8],[9,8],[8,10.5]],'O');
    c.ell(8,13,4.5,3.5,'Y');c.rows(['N.N.N','.N.N.'],6,12);c.rect(5,16,2,1,'O').rect(9,16,2,1,'O');return c.out();},
  strawberry:()=>{const c=canvas(16,17,'K');c.poly([[1.5,4],[14.5,4],[12,13],[8,17],[4,13]],'R');c.ell(8,4.5,6.4,2.6,'R');
    c.poly([[3,3],[8,0.5],[13,3],[8,5]],'G');c.rect(7,0,2,2,'N');
    [[4,7],[8,7],[12,7],[6,9],[10,9],[4,11],[8,11],[12,11],[6,13],[10,13],[8,15]].forEach(([x,y])=>c.px(x,y,'W'));return c.out();},
  lighthouse:()=>{const c=canvas(16,20,'C');c.ell(3,3,2.2,1,'W').ell(13,6,2.4,1.1,'W');c.poly([[0,18],[5,12],[9,18]],'A');
    c.rect(7,4,4,1,'D');c.poly([[6.5,5],[11.5,5],[12.5,16],[5.5,16]],'W');c.rect(6,8,7,2,'R').rect(6,12,7,2,'R');c.rect(7,1,4,3,'Y');c.poly([[6.5,1],[11.5,1],[9,-1.5]],'R');
    c.rect(0,16,16,4,'B');c.rows(['..W....W....W...','W....W....W....W'],0,17);return c.out();},
  planet:()=>{const c=canvas(18,16,'D');[[1,1],[16,2],[3,13],[14,14],[9,0],[0,8],[17,9],[12,1]].forEach(([x,y])=>c.px(x,y,'W'));
    c.ring(9,8.5,8.8,2.8,1.3,'Y');c.ell(9,8,5.4,5.4,'P');c.ell(7,6,1.6,1.2,'K');c.ell(11.5,10.5,1.2,0.8,'K');
    const f=canvas(18,16);f.ring(9,8.5,8.8,2.8,1.3,'O');c.map((k,x,y,i,j)=>y>=8.5&&f.g[j][i]==='O'?'Y':k);return c.out();},
  castle:()=>{const c=canvas(20,18,'C');c.ell(3,3,2.4,1.1,'W').ell(16,2.5,2.6,1.1,'W');
    c.rect(1,6,5,11,'A');c.rect(14,6,5,11,'A');c.rect(5,9,10,8,'A');[1,3,5,14,16,18].forEach(x=>c.rect(x,5,1,1,'A'));[5,7,9,11,13].forEach(x=>c.rect(x,8,1,1,'A'));
    c.poly([[0.5,6],[3.5,2],[6.5,6]],'B');c.poly([[13.5,6],[16.5,2],[19.5,6]],'B');c.rect(3,0,1,2,'N').rect(16,0,1,2,'N');c.rect(4,0,2,1,'R').rect(17,0,2,1,'R');
    c.rect(8,12,4,5,'N');c.ell(10,12,2,1.3,'N');c.rect(2,9,2,2,'D').rect(16,9,2,2,'D');c.rect(0,17,20,1,'G');return c.out();}
};

// Levels 15–40 use the detailed pictures of design/art2.mjs (drawn in the 11 colors: raw, no recolor).
const ART={...ART0,...ART2};

/* ---------- plan ----------
   GDD unlock levels inside 1–20: Hidden Cart 7, Pick Up 9, Linked Carts 12, Remove 13, Tornado 16, Locked Cart 17.
   want = target bot win rate (greedy bot, no boosters). Hard levels: 10, 15, 20. */
const PLAN=[
  {art:'heart',     cols:2,slots:5,min:5, max:15,step:5,mix:0.0,want:1},
  {art:'sun',       cols:2,slots:5,min:6, max:15,step:3,mix:0.0,want:1},
  {art:'mushroom',  cols:2,slots:5,min:6, max:15,step:3,mix:0.1,want:1},
  {art:'iceCream',  cols:3,slots:5,min:6, max:15,step:3,mix:0.1,want:1},
  {art:'fish',      cols:3,slots:5,min:6, max:20,step:2,mix:0.15,want:1},
  {art:'tree',      cols:3,slots:5,min:6, max:20,step:2,mix:0.15,want:1},
  {art:'cupcake',   cols:3,slots:5,min:6, max:20,step:2,mix:0.15,want:1,hidden:2,hiddenFrom:1},
  {art:'watermelon',cols:3,slots:5,min:8, max:25,step:1,mix:0.3,want:0.9,hidden:2},
  {art:'house',     cols:4,slots:5,min:8, max:30,step:1,mix:0.3,want:0.85,hidden:2},
  {art:'rainbow',   cols:4,slots:4,min:8, max:25,step:1,mix:0.6,want:0.5,hidden:3,diff:1},
  {art:'rocket',    cols:4,slots:5,min:8, max:30,step:1,mix:0.35,want:0.8,hidden:3},
  {art:'balloons',  cols:4,slots:5,min:8, max:30,step:1,mix:0.3,want:0.85,linked:1},
  {art:'sailboat',  cols:4,slots:5,min:10,max:35,step:1,mix:0.4,want:0.75,hidden:2,linked:1},
  {art:'flowerPot', cols:4,slots:5,min:8, max:30,step:1,mix:0.4,want:0.75,hidden:3,linked:1},
  {art:'patchwork', cols:4,slots:3,min:10,max:25,step:1,mix:0.9,want:0.45,hidden:3,linked:2,diff:1,scale:1.4,raw:1},
  {art:'owl',       cols:4,slots:5,min:10,max:35,step:1,mix:0.45,want:0.7,hidden:3,linked:1,scale:1.4,outline:1,raw:1},
  {art:'strawberry',cols:4,slots:5,min:10,max:35,step:1,mix:0.45,want:0.75,locked:1,hidden:2,scale:1.4,raw:1},
  {art:'lighthouse',cols:4,slots:5,min:10,max:40,step:1,mix:0.5,want:0.65,locked:2,hidden:3,linked:1,scale:1.4,raw:1},
  {art:'planet',    cols:4,slots:5,min:10,max:40,step:1,mix:0.5,want:0.65,locked:2,hidden:2,linked:1,scale:1.4,raw:1},
  {art:'castle',    cols:4,slots:4,min:10,max:40,step:1,mix:0.7,want:0.4,locked:2,hidden:4,linked:2,diff:1,scale:1.4,raw:1}
];

export {ART,PLAN};
if(process.argv[1]&&process.argv[1].endsWith('levels20.mjs')){
  const only=onlyArg();
  const out=buildLevels(PLAN,ART,1,only);
  if(!only)writeLevels(out);
}
