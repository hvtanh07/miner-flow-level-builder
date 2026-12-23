// Builds levels 21–40 into src/data/levels.json (levels 1–20 stay as they are). Run: node design/levels40.mjs [--only N]
// Same method as design/levels20.mjs: own pixel-art pictures, carts from genCarts, elements by plan, difficulty tuned
// with the bot. Elements follow the GDD unlock levels: Locked Slot from 22, Blocked Queue from 27.
import {canvas,rng,buildLevels,writeLevels,onlyArg} from './kit.mjs';
import {ART2} from './art2.mjs';

const ART0={
  cat:()=>{const c=canvas(16,16);c.ell(8,9.5,7,6,'O');c.poly([[1.5,7],[2.5,0.5],[7,4]],'O');c.poly([[14.5,7],[13.5,0.5],[9,4]],'O');
    c.poly([[2.6,5],[3.1,2],[5.5,4]],'K');c.poly([[13.4,5],[12.9,2],[10.5,4]],'K');
    c.ell(5,8.5,1.4,1.6,'G').ell(11,8.5,1.4,1.6,'G').rect(5,8,1,2,'D').rect(10,8,1,2,'D');c.poly([[7,11],[9,11],[8,12.4]],'K');
    c.ell(8,14,4,1.8,'W');c.rect(2,6,1,1,'W');return c.out();},
  apple:()=>{const c=canvas(15,16);c.ell(7.5,9.5,7,6.4,'R');c.ell(4.5,7,1.4,2,'O');c.rect(7,1,1,4,'N');c.ell(10,2.5,2.6,1.2,'G');return c.out();},
  penguin:()=>{const c=canvas(14,18);c.ell(7,10,6.2,7.6,'D');c.ell(7,11,4.4,6,'W');c.ell(7,4,4.4,3.6,'D');c.ell(5.2,4,1,1,'W').ell(8.8,4,1,1,'W');
    c.poly([[5.5,6],[8.5,6],[7,7.6]],'O');c.rect(4,17,2,1,'O').rect(8,17,2,1,'O');return c.out();},
  car:()=>{const c=canvas(20,12);c.poly([[5,1],[14,1],[17,5],[2,5]],'R');c.rect(0,5,20,4,'R');c.poly([[6,2],[9,2],[9,5],[4,5]],'C');c.poly([[10,2],[13.5,2],[15.5,5],[10,5]],'C');
    c.ell(5,9.5,2.5,2.5,'D').ell(15,9.5,2.5,2.5,'D').ell(5,9.5,1,1,'A').ell(15,9.5,1,1,'A');c.rect(0,6,1,1,'Y').rect(19,6,1,1,'O');return c.out();},
  butterfly:()=>{const c=canvas(20,16);c.ell(5,5,4.8,4.6,'P').ell(15,5,4.8,4.6,'P').ell(5.5,11.5,4,3.8,'B').ell(14.5,11.5,4,3.8,'B');
    c.ell(5,5,2.4,2.2,'K').ell(15,5,2.4,2.2,'K').ell(5.5,11.5,1.8,1.6,'C').ell(14.5,11.5,1.8,1.6,'C');c.ell(4,4,0.9,0.9,'Y').ell(16,4,0.9,0.9,'Y');
    c.rect(9,2,2,14,'D');c.px(8,0,'D').px(11,0,'D').px(8,1,'D').px(11,1,'D');return c.out();},
  cherries:()=>{const c=canvas(16,16);c.poly([[8,1],[9.2,1],[5,9.5],[4,9.5]],'G');c.poly([[8,1],[9.2,1],[12.2,9.5],[11.2,9.5]],'G');c.ell(11,2,3,1.3,'L');
    c.ell(4.5,12,3.6,3.6,'R').ell(12,12,3.6,3.6,'R');c.px(3,10,'W').px(3,11,'W').px(10,10,'W').px(10,11,'W');return c.out();},
  frog:()=>{const c=canvas(18,14);c.ell(9,9,8.5,5,'G');c.ell(4.5,3.5,3,3,'G').ell(13.5,3.5,3,3,'G');c.ell(4.5,3.5,1.8,1.8,'W').ell(13.5,3.5,1.8,1.8,'W');
    c.ell(4.5,3.5,0.9,0.9,'D').ell(13.5,3.5,0.9,0.9,'D');c.rect(5,9,8,1,'R');c.ell(9,12,5,1.8,'L');c.ell(3,7,0.8,0.8,'K').ell(15,7,0.8,0.8,'K');return c.out();},
  umbrella:()=>{const c=canvas(18,18,'C');c.ell(9,9,8.6,8,'R',null);c.rect(0,9,18,9,'C');
    c.map((k,x,y)=>k==='R'&&y<9&&Math.floor((x+0.5)/3)%2?'W':k);c.rect(8,9,2,7,'N');c.rect(5,15,2,2,'N').rect(7,16,1,1,'N');
    c.ell(3,13,1,1.4,'B').ell(14,14,1,1.4,'B').ell(12,11,0.8,1.2,'B');return c.out();},
  snowman:()=>{const c=canvas(16,20,'B');[[1,1],[14,2],[3,8],[13,9],[1,15],[14,16],[7,0],[10,3]].forEach(([x,y])=>c.px(x,y,'W'));
    c.ell(8,15,6,4.8,'W').ell(8,7.5,4.4,3.8,'W');c.rect(5,0,6,4,'D').rect(3,3,10,1,'D');c.px(6,7,'D').px(9,7,'D');c.rect(8,8,2,1,'O');
    c.rect(4,10,8,1,'R').rect(9,11,2,2,'R');c.px(8,13,'D').px(8,15,'D').px(8,17,'D');c.rect(0,19,16,1,'W');return c.out();},
  parrot:()=>{const c=canvas(18,20,'C');c.rect(0,16,18,1,'N');c.ell(9,10,4.6,7,'R');c.ell(9,4.2,3.6,3.4,'R');c.poly([[11.5,3],[15,4.5],[12,7.5]],'Y');
    c.ell(9.5,3.5,0.9,0.9,'W');c.px(9,3,'D');c.ell(6.5,10.5,2.6,4.6,'B');c.ell(6.5,12.5,1.8,3,'G');c.poly([[7,15],[11,15],[10,20],[8,20]],'Y');
    c.ell(11.5,10,1.4,3,'O');c.rect(8,16,1,1,'D').rect(10,16,1,1,'D');return c.out();},
  cactus:()=>{const c=canvas(16,18);c.rect(6,1,4,13,'G');c.ell(8,1.5,2,1.6,'G');c.rect(2,5,2,5,'G').rect(2,9,4,2,'G');c.rect(12,4,2,5,'G').rect(10,8,4,2,'G');
    c.ell(3,5,1,1,'G').ell(13,4,1,1,'G');c.px(7,3,'L').px(8,6,'L').px(7,9,'L').px(8,11,'L');c.ell(8,0.6,1.2,0.9,'K');
    c.rect(3,13,10,2,'O');c.poly([[4,15],[12,15],[11,18],[5,18]],'N');return c.out();},
  crown:()=>{const c=canvas(20,14,'P');c.poly([[1,4],[5.5,9],[10,1],[14.5,9],[19,4],[18,12],[2,12]],'Y');c.rect(2,11,16,2,'O');
    c.ell(10,7,1.6,1.6,'R').ell(5,9,1.1,1.1,'B').ell(15,9,1.1,1.1,'B');c.ell(1,4,1,1,'W').ell(10,1,1,1,'W').ell(19,4,1,1,'W');
    for(let x=3;x<18;x+=3)c.px(x,12,'R');return c.out();},
  turtle:()=>{const c=canvas(20,14);c.ell(9,7,7.5,5.5,'G');c.map((k,x,y)=>k==='G'&&(Math.round(x)+Math.round(y))%4===0?'N':k);
    c.ell(9,7,4,3,'L');c.ell(17.5,7,2.4,2,'L');c.px(18,6,'D');c.ell(4,11.5,1.6,1.4,'L').ell(14,11.5,1.6,1.4,'L').ell(4,2.5,1.6,1.4,'L').ell(14,2.5,1.6,1.4,'L');
    c.poly([[1.5,6.5],[0,7],[1.5,7.5]],'L');return c.out();},
  hotAirBalloon:()=>{const c=canvas(18,20,'C');c.ell(4,15,3,1.2,'W').ell(15,4,2.6,1.1,'W');c.ell(9,7,7,7,'R');
    c.map((k,x,y)=>{if(k!=='R'||y>=14)return k;const b=Math.floor((Math.round(x)-2)/2.4);return ['R','Y','O','Y','R','Y'][((b%6)+6)%6];});
    c.poly([[4,12],[14,12],[11,15],[7,15]],'R');c.rect(8,15,1,2,'N').rect(10,15,1,2,'N');c.rect(7,17,5,3,'N');return c.out();},
  robot:()=>{const c=canvas(18,20,'K');c.rect(4,3,10,7,'A');c.rect(8,0,2,3,'D');c.ell(9,0.5,1.2,0.8,'R');c.rect(6,5,2,2,'C').rect(10,5,2,2,'C');c.rect(6,8,6,1,'D');
    c.rect(3,11,12,6,'B');c.rect(6,12,6,3,'A');c.px(7,13,'R').px(9,13,'Y').px(11,13,'G');c.rect(0,11,3,2,'A').rect(15,11,3,2,'A').rect(0,13,2,3,'A').rect(16,13,2,3,'A');
    c.rect(5,17,3,3,'D').rect(10,17,3,3,'D');c.rect(2,4,2,3,'D').rect(14,4,2,3,'D');return c.out();},
  whale:()=>{const c=canvas(22,14,'C');c.ell(10,8,9.5,5.2,'B');c.poly([[18,7],[22,2],[21.5,9]],'B');c.poly([[18,8],[22,13],[21,7]],'B');
    c.map((k,x,y)=>k==='B'&&y>=8.5&&x>=1.5&&x<17.5?'W':k);c.ell(5,6.5,0.8,0.8,'D');c.rect(5,1,1,2,'W').rect(3,0,1,1,'W').rect(7,0,1,1,'W');
    c.rect(0,13,22,1,'D');return c.out();},
  pumpkin:()=>{const c=canvas(20,16,'D');c.ell(10,9.5,9.5,6.3,'O');c.ell(5,9.5,2.6,6,'Y',null);c.ell(10,9.5,2.6,6.3,'Y');c.ell(15,9.5,2.6,6,'Y');
    c.map((k,x)=>k!=='Y'?k:([5,10,15].some(v=>Math.abs(x-v)<0.5)?'N':'O'));
    c.rect(9,1,2,3,'G');c.ell(13,2,2.4,1,'L');c.poly([[5,7],[8,7],[6.5,5]],'D');c.poly([[12,7],[15,7],[13.5,5]],'D');c.rect(5,11,10,2,'D');c.px(7,11,'O').px(12,11,'O');
    c.px(1,1,'W').px(18,2,'W').px(4,0,'W');return c.out();},
  truck:()=>{const c=canvas(22,13);c.rect(0,1,13,8,'B');c.rect(13,3,6,6,'R');c.poly([[19,4],[21,6],[21,9],[19,9]],'R');c.rect(14,4,3,2,'C');c.rect(2,3,9,4,'W');
    c.rect(0,9,22,1,'A');c.ell(4,10.5,2.4,2.4,'D').ell(16,10.5,2.4,2.4,'D').ell(4,10.5,0.9,0.9,'A').ell(16,10.5,0.9,0.9,'A');c.px(21,7,'Y');return c.out();},
  bee:()=>{const c=canvas(20,16,'L');c.ell(6,4,4,3,'W').ell(13,4,4,3,'W');c.ell(10,10,8,5,'Y');c.map((k,x,y)=>k==='Y'&&y>=3.5&&Math.round(x)%4===2?'D':k);
    c.ell(2.5,10,2,2,'D');c.px(2,9,'W');c.poly([[18,9],[20,10],[18,11]],'D');c.rect(1,6,1,2,'D').rect(3,6,1,2,'D');return c.out();},
  treasureChest:()=>{const c=canvas(22,18,'C');c.ell(11,6,8,3,'Y');c.rect(2,5,18,4,'N');c.ell(11,5.5,9,2.2,'N');c.rect(2,9,18,7,'N');
    c.rect(2,8,18,1,'O').rect(2,15,18,1,'O');c.rect(4,4,1,12,'O').rect(17,4,1,12,'O');c.rect(10,7,2,4,'A');c.px(10,9,'D').px(11,9,'D');
    c.ell(11,2.2,4,1.6,'Y');c.px(9,2,'R').px(13,2,'G').px(11,1,'B');c.rect(0,16,22,2,'Y');return c.out();},
};

// Levels 15–40 use the detailed pictures of design/art2.mjs (drawn in the 11 colors: raw, no recolor).
const ART={...ART0,...ART2};

/* ---------- plan ----------
   GDD unlock levels: Locked Slot 22, Blocked Queue 27 (Hidden, Linked, Locked Cart are already in).
   Hard levels: 25, 30, 35, 40 (every 5th, as 10, 15, 20). want = target bot win rate (greedy bot, no boosters).
   slotLock = a 6th slot that starts locked with this counter; blocker = Blocked Queue counter. */
const PLAN=[
  {art:'cat',          cols:4,slots:5,min:10,max:35,step:1,mix:0.45,want:0.75,hidden:3,linked:1,locked:1,scale:1.6,outline:1,raw:1},
  {art:'apple',        cols:4,slots:5,min:8, max:22,step:1,mix:0.4, want:0.85,hidden:2,slotLock:3,scale:1.6,outline:1,raw:1},
  {art:'penguin',      cols:4,slots:3,min:8, max:22,step:1,mix:0.9,want:0.75,hidden:2,linked:1,slotLock:4,scale:1.6,raw:1},
  {art:'car',          cols:4,slots:5,min:10,max:35,step:1,mix:0.5, want:0.7, hidden:3,locked:1,slotLock:3,scale:1.6,outline:1,raw:1},
  {art:'butterfly',    cols:4,slots:4,min:10,max:35,step:1,mix:0.7, want:0.4, hidden:3,linked:2,locked:2,slotLock:4,diff:1,scale:1.6,raw:1},
  {art:'cherries',     cols:4,slots:5,min:6, max:14,step:1,mix:0.45,want:0.75,hidden:3,linked:1,slotLock:4,scale:1.6,outline:1,raw:1},
  {art:'frog',         cols:4,slots:5,min:10,max:35,step:1,mix:0.4, want:0.85,hidden:2,blocker:3,scale:1.6,outline:1,raw:1},
  {art:'umbrella',     cols:4,slots:5,min:10,max:35,step:1,mix:0.5, want:0.75,hidden:3,linked:1,blocker:3,scale:1.6,raw:1},
  {art:'snowman',      cols:4,slots:5,min:10,max:35,step:1,mix:0.5, want:0.7, hidden:3,locked:1,slotLock:4,blocker:2,scale:1.6,raw:1},
  {art:'parrot',       cols:4,slots:4,min:10,max:40,step:1,mix:0.7, want:0.4, hidden:4,linked:2,locked:2,slotLock:3,blocker:2,diff:1,scale:1.6,raw:1},
  {art:'cactus',       cols:4,slots:5,min:8, max:18,step:1,mix:0.5, want:0.75,hidden:3,linked:1,locked:1,scale:1.75,outline:1,raw:1},
  {art:'crown',        cols:4,slots:5,min:10,max:35,step:1,mix:0.5, want:0.7, hidden:3,slotLock:3,blocker:3,scale:1.75,raw:1},
  {art:'turtle',       cols:4,slots:5,min:8, max:22,step:1,mix:0.55,want:0.7, hidden:3,linked:2,locked:2,scale:1.75,outline:1,raw:1},
  {art:'hotAirBalloon',cols:5,slots:5,min:10,max:40,step:1,mix:0.55,want:0.65,hidden:3,linked:1,slotLock:4,blocker:3,name:'Hot Air Balloon',scale:1.75,raw:1},
  {art:'robot',        cols:4,slots:4,min:10,max:40,step:1,mix:0.75,want:0.4, hidden:4,linked:2,locked:2,slotLock:3,blocker:2,diff:1,scale:1.75,raw:1},
  {art:'whale',        cols:5,slots:5,min:10,max:40,step:1,mix:0.55,want:0.65,hidden:4,linked:1,locked:2,scale:1.75,raw:1},
  {art:'pumpkin',      cols:5,slots:5,min:10,max:40,step:1,mix:0.6, want:0.65,hidden:3,locked:1,slotLock:3,blocker:3,scale:1.75,raw:1},
  {art:'truck',        cols:5,slots:5,min:8, max:28,step:1,mix:0.6, want:0.6, hidden:4,linked:2,locked:2,slotLock:4,scale:1.75,raw:1},
  {art:'bee',          cols:5,slots:5,min:10,max:40,step:1,mix:0.6, want:0.6, hidden:4,linked:2,locked:2,blocker:2,scale:1.75,raw:1},
  {art:'treasureChest',cols:5,slots:4,min:10,max:40,step:1,mix:0.8, want:0.35,hidden:5,linked:2,locked:3,slotLock:4,blocker:2,diff:1,name:'Treasure Chest',scale:1.75,raw:1},
];

export {ART,PLAN};
if(process.argv[1]&&process.argv[1].endsWith('levels40.mjs')){
  const only=onlyArg();
  const out=buildLevels(PLAN,ART,21,only);
  if(!only)writeLevels(out);
}
