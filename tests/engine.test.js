import {describe,it,expect} from 'vitest';
import LEVELS from '../src/data/levels.json';
import {normalize} from '../src/format.js';
import {newGame,step,tap,canTap,pickUp,removeBooster,tornado,rvSlot,simulate,blockedCol} from '../src/engine.js';

const run=(g,s=30)=>{for(let t=0;t<s&&g.state==='play';t+=0.05)step(g,0.05);return g;};
const lvl=(o)=>normalize({Level:1,Colors:'RB',SlotCount:2,WallRows:['RRRRR','RBBBR','RRRRR'],Columns:[[{Color:'R',Miners:12}],[{Color:'B',Miners:3}]],...o});

describe('engine',()=>{
  it('a tapped cart rolls to the leftmost empty slot and its miners clear bricks',()=>{
    const g=newGame(lvl(),1);expect(tap(g,1).ok).toBe(true);
    expect(g.slots[0].cart.Color).toBe('B');
    run(g,2);expect(g.bricks).toBe(15); // blue is covered: nothing moves
    tap(g,0);run(g,30);expect(g.state).toBe('won');
  });
  it('lose: slots full and no reachable brick for any slot cart',()=>{
    const g=newGame(lvl({SlotCount:1,SlotLocks:[0],Columns:[[{Color:'B',Miners:3}],[{Color:'R',Miners:12}]]}),1);
    tap(g,0);run(g,3);expect(g.state).toBe('lost');expect(g.why).toMatch(/All slots are full/);
  });
  it('a stuck cart keeps its slot until every miner is out',()=>{
    const g=newGame(lvl(),1);tap(g,1);tap(g,0);run(g,0.3);
    expect(g.slots[0].cart).not.toBe(null);
  });
  it('Locked Slot: carts skip it, each sent cart counts it down',()=>{
    const lv=lvl({SlotCount:3,SlotLocks:[1,0,0],Columns:[[{Color:'R',Miners:6},{Color:'R',Miners:6}],[{Color:'B',Miners:3}]]});
    const g=newGame(lv,1);tap(g,0);expect(g.slots[1].cart).not.toBe(null);expect(g.slots[0].lock).toBe(0);
    tap(g,0);expect(g.slots[0].cart).not.toBe(null);
  });
  it('Locked Cart counts down only while it is at the front',()=>{
    const lv=lvl({SlotCount:3,SlotLocks:[0,0,0],Columns:[[{Color:'R',Miners:6},{Color:'R',Miners:6,Lock:1}],[{Color:'B',Miners:3}]]});
    const g=newGame(lv,1);tap(g,0); // the locked cart just became the front cart: its counter does not move yet
    expect(g.cols[0][0].Lock).toBe(1);expect(canTap(g,0).ok).toBe(false);
    tap(g,1);expect(g.cols[0][0].Lock).toBe(0);expect(canTap(g,0).ok).toBe(true);
  });
  it('Linked Carts need both at the front and 2 empty slots',()=>{
    const lv=lvl({SlotCount:2,Columns:[[{Color:'R',Miners:6,Link:1},{Color:'R',Miners:6}],[{Color:'B',Miners:3,Link:1}]]});
    const g=newGame(lv,1);expect(canTap(g,0).ok).toBe(true);
    tap(g,1);expect(g.slots[0].cart.Color).toBe('R');expect(g.slots[1].cart.Color).toBe('B');
    const g2=newGame(lvl({SlotCount:1,SlotLocks:[0],Columns:[[{Color:'R',Miners:6,Link:1},{Color:'R',Miners:6}],[{Color:'B',Miners:3,Link:1}]]}),1);
    expect(canTap(g2,0).why).toMatch(/2 empty slots/);
  });
  it('Blocked Queue moves to the other column when its counter hits 0',()=>{
    const lv=lvl({SlotCount:5,SlotLocks:[0,0,0,0,0],Columns:[[{Color:'R',Miners:4},{Color:'R',Miners:4},{Color:'R',Miners:4}],[{Color:'B',Miners:3}],[]],BlockedQueue:{Columns:[1,0],Count:2}});
    const g=newGame(lv,1);expect(blockedCol(g)).toBe(1);expect(canTap(g,1).ok).toBe(false);
    tap(g,0);tap(g,0);expect(blockedCol(g)).toBe(0);expect(canTap(g,1).ok).toBe(true);
  });
  it('Hidden cart shows when it goes up',()=>{
    const g=newGame(lvl({Columns:[[{Color:'R',Miners:12,Hidden:true}],[{Color:'B',Miners:3}]]}),1);
    tap(g,0);expect(g.slots[0].cart.Hidden).toBe(false);
  });
  it('boosters: Pick Up, Remove, Tornado, RV Slot',()=>{
    const g=newGame(lvl({Columns:[[{Color:'B',Miners:3},{Color:'R',Miners:12}],[]]}),1);
    expect(pickUp(g,0,1).ok).toBe(true);expect(g.slots[0].cart.Color).toBe('R');
    tap(g,0);removeBooster(g);expect(g.slots.every(s=>!s.cart)).toBe(true);run(g,30);expect(g.state).toBe('won');
    const g2=newGame(lvl(),1);tornado(g2,'B');expect(g2.bricks).toBe(12);expect(g2.cols[1].length).toBe(0);
    expect(rvSlot(g2).ok).toBe(true);expect(g2.slots.length).toBe(3);
  });
  it('the bot wins the first built-in level',()=>{
    expect(simulate(LEVELS[0],{runs:3}).wins).toBe(3);
  });
});
