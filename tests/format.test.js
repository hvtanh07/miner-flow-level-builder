import {describe,it,expect} from 'vitest';
import LEVELS from '../src/data/levels.json';
import {normalize,serialize,serializeAll,parseLevels,check,reachable,genCarts,brickCounts,minerCounts,blankLevel,KEYS} from '../src/format.js';
import {rng} from '../src/engine.js';

describe('format',()=>{
  it('writes every level back byte for byte',()=>{
    for(const lv of LEVELS){const s=serialize(lv);expect(serialize(parseLevels(s)[0])).toBe(s);}
  });
  it('keeps keys in order and unknown keys at the end',()=>{
    const lv=normalize({...blankLevel(3),Extra:1});
    expect(Object.keys(lv)).toEqual([...KEYS,'Extra']);
  });
  it('reads a list, sheet rows and objects pasted one after another',()=>{
    expect(parseLevels(serializeAll(LEVELS)).length).toBe(LEVELS.length);
    const rows=LEVELS.slice(0,3).map(lv=>`${lv.Level}\t"${serialize(lv).replace(/"/g,'""')}"`).join('\n');
    expect(parseLevels(rows).map(l=>l.Level)).toEqual([1,2,3]);
    expect(parseLevels(serialize(LEVELS[0])+'\n'+serialize(LEVELS[1])).length).toBe(2);
  });
  it('built-in levels have no errors and no warnings',()=>{
    for(const lv of LEVELS)expect(check(lv)).toEqual([]);
  });
  it('flags miners that do not match bricks',()=>{
    const lv=blankLevel(1);lv.Columns[0][0].Miners+=1;
    expect(check(lv).some(i=>i.lvl==='bad'&&/Blue/.test(i.t))).toBe(true);
  });
  it('flags a link that skips a column',()=>{
    const lv=blankLevel(1);lv.Columns[0][0].Link=1;lv.Columns[2][0].Link=1;
    expect(check(lv).some(i=>/side by side/.test(i.t))).toBe(true);
  });
});

describe('wall',()=>{
  it('only bricks open to the outside are reachable',()=>{
    const g=['BBB','BWB','BBB'].map(r=>[...r]);
    const re=reachable(g);
    expect(re[1][1]).toBe(0);expect(re[0][0]).toBe(1);
    g[0][1]='.';expect(reachable(g)[1][1]).toBe(1);
  });
  it('a hole inside the wall that is closed off does not open bricks',()=>{
    const g=['BBBBB','BB.BB','BBBBB'].map(r=>[...r]);
    expect(reachable(g)[1][1]).toBe(0);
  });
  it('genCarts matches miners to bricks',()=>{
    for(const lv of LEVELS){
      const cols=genCarts(lv,{columns:4,min:5,max:25,step:5,mix:0.5,rand:rng(3)});
      expect(minerCounts({Columns:cols}).by).toEqual(brickCounts(lv).by);
      expect(cols.length).toBe(4);
    }
  });
});
