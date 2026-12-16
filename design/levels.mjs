// Builds the sample levels in src/data/levels.json: pixel-art walls, carts made by genCarts, checked with the bot.
// Run: node design/levels.mjs
import {writeFileSync} from 'node:fs';
import {normalize,genCarts,check,serializeAll,EMPTY} from '../src/format.js';
import {simulate,rng} from '../src/engine.js';

const ART={
heart:[
'.RR...RR.',
'RKKR.RRRR',
'RKRRRRRRR',
'RKRRRRRRR',
'.RKRRRRR.',
'..RRRRR..',
'...RRR...',
'....R....'],
mushroom:[
'...RRRR...',
'.RRWWRRRR.',
'RRWWWRRWRR',
'RRRRRRWWWR',
'RWWRRRRWRR',
'RRRRRRRRRR',
'..WWWWWW..',
'..WDWWDW..',
'..WDWWDW..',
'..WWDDWW..'],
fish:[
'....OOOO....',
'..OOYOOOO..O',
'.OODYOOOOOOO',
'ODDOYOOOOOO.',
'ODDOYOOOOOO.',
'.OOOYOOOOOOO',
'..OOYOOOO..O',
'....OOOO....'],
flower:[
'...KKK.KKK..',
'..KKKKKKKKK.',
'..KKKYYYKKK.',
'..KKYYYYYKK.',
'..KKKYYYKKK.',
'..KKKKKKKKK.',
'...KKK.KKK..',
'......G.....',
'..GG..G.....',
'...GGGG..GG.',
'......GGGG..',
'......G.....'],
cat:[
'A..........A',
'AA........AA',
'AWA......AWA',
'AWWAAAAAAWWA',
'AAAAAAAAAAAA',
'AAGDAAAAGDAA',
'AAGGAAAAGGAA',
'AAAAADDAAAAA',
'AWWWADDAWWWA',
'.AWWWWWWWWA.',
'..AAAAAAAA..'],
penguin:[
'....BBBBBB....',
'..BBBBBBBBBB..',
'.BBCCCCCCCCBB.',
'.BCCWWCCWWCCB.',
'BBCWPWWWWPWCBB',
'BCWWPWWWWPWWCB',
'BCWWWWOOWWWWCB',
'PCWWWWWWWWWWCP',
'PBCWWWWWWWWCBP',
'PBCWWWWWWWWCBP',
'.BCCWWWWWWCCB.',
'.BBCCCCCCCCBB.',
'..OOO....OOO..'],
apple:[
'....NN.....',
'.....NGGG..',
'.....NGG...',
'..RRRNRRR..',
'.RRWWRRRRR.',
'RRWRRRRRRRR',
'RRWRRRRRRRR',
'RRRWRRRRRRR',
'RRRRRRRRRRR',
'.RRRRRRRRR.',
'..RRRRRRR..',
'...RR.RR...'],
star:[
'......Y......',
'.....YYY.....',
'.....YOY.....',
'YYYYYYOYYYYYY',
'.YYOOOOOOOYY.',
'..YYOOOOOYY..',
'...YYOOOYY...',
'...YYOYOYY...',
'..YYOY.YOYY..',
'..YYY...YYY..',
'.YY.......YY.'],
house:[
'.....RR.......',
'....RRRR..NN..',
'...RRRRRR.NN..',
'..RRRRRRRRRR..',
'.RRRRRRRRRRRR.',
'RRRRRRRRRRRRRR',
'.WWWWWWWWWWWW.',
'.WCCCWWWWNNNW.',
'.WCCCWWWWNNNW.',
'.WWWWWWWWNNNW.',
'.WWWWWWWWNNNW.',
'GGGGGGGGGGGGGG'],
rainbow:[
'.....RRRRRR.....',
'...RRROOOORRR...',
'..RROOYYYYOORR..',
'.RROYYLLLLYYORR.',
'.ROYYLLBBLLYYOR.',
'RROYLBBPPBBLYORR',
'ROYLLBPPPPBLLYOR',
'ROYLBBP..PBBLYOR',
'ROYLBP....PBLYOR',
'WWWLBP....PBLWWW',
'WWWWWW....WWWWWW']
};

const PLAN=[
  {art:'heart',  cols:2,slots:5,min:6, max:12,step:2,mix:0.0},
  {art:'mushroom',cols:2,slots:5,min:6,max:15,step:3,mix:0.1},
  {art:'fish',   cols:3,slots:5,min:8, max:15,step:1,mix:0.15},
  {art:'flower', cols:3,slots:5,min:6, max:15,step:3,mix:0.2},
  {art:'cat',    cols:3,slots:5,min:8, max:20,step:4,mix:0.25},
  {art:'penguin',cols:4,slots:5,min:8, max:25,step:1,mix:0.25},
  {art:'apple',  cols:3,slots:5,min:8, max:20,step:4,mix:0.25,hidden:2},
  {art:'star',   cols:4,slots:4,min:6, max:15,step:3,mix:0.6, hidden:4},
  {art:'house',  cols:4,slots:4,min:8,max:20,step:4,mix:0.6, hidden:3},
  {art:'rainbow',cols:4,slots:3,min:6,max:15,step:3,mix:0.9, hidden:3,diff:1}
];

const pad=rows=>{const W=Math.max(...rows.map(r=>r.length));return rows.map(r=>r.padEnd(W,EMPTY));};
const colorsOf=rows=>{const s=new Set();rows.forEach(r=>{for(const ch of r)if(ch!==EMPTY)s.add(ch);});return 'ROYLGCBPKNWAD'.split('').filter(k=>s.has(k)).join('');};

const out=[];
PLAN.forEach((p,i)=>{
  const rows=pad(ART[p.art]);
  let best=null;
  for(let seed=1;seed<=60;seed++){
    const r=rng(seed*101+i);
    const lv=normalize({Level:i+1,Difficulty:p.diff||0,Colors:colorsOf(rows),SlotCount:p.slots,SlotLocks:[],WallRows:rows,Columns:[],BlockedQueue:null});
    lv.Columns=genCarts(lv,{columns:p.cols,min:p.min,max:p.max,step:p.step,mix:p.mix,rand:r});
    if(p.hidden){ // hide some carts that are not at the front
      const spots=[];lv.Columns.forEach((c,ci)=>c.forEach((x,j)=>{if(j>0)spots.push([ci,j]);}));
      for(let k=0;k<p.hidden&&spots.length;k++){const [ci,j]=spots.splice(Math.floor(r()*spots.length),1)[0];lv.Columns[ci][j].Hidden=true;}
    }
    if(check(lv).some(x=>x.lvl==='bad'))continue;
    const s=simulate(lv,{runs:12,think:0.5,seed:7});
    const rate=s.wins/s.runs;
    // target: early levels easy, later ones a little harder
    const want=p.diff?0.55:i<3?1:0.85;
    const score=-Math.abs(rate-want);
    if(!best||score>best.score){best={lv,score,rate};}
    if(Math.abs(rate-want)<0.09)break;
  }
  console.log(`L${i+1} ${p.art}: ${best.lv.WallRows[0].length}x${best.lv.WallRows.length}, carts ${best.lv.Columns.flat().length}, bot win ${Math.round(best.rate*100)}%`);
  out.push(best.lv);
});
writeFileSync(new URL('../src/data/levels.json',import.meta.url),serializeAll(out)+'\n');
