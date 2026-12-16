/* Layout shared by the design view (SVG) and the play test (canvas). Units are wall cells.
   Wall at the top, warehouse right under it, then the slots, then the mine cart columns. */
import {colorHex,LIGHT,EMPTY} from './format.js';
import {RULES,boardW,slotPos,doorPos,blockedCol} from './engine.js';

export const SHOW_CARTS=6;
export function layout(R,C,nSlots,nCols){
  const W=boardW(C),x0=(C-W)/2-0.5;
  const slotY=R+RULES.warehouseGap+1.6,slotH=1.45,slotW=Math.min(2.2,W/Math.max(1,nSlots)*0.82);
  const colTop=slotY+slotH/2+1.2,cartH=1.2,cartGap=0.22,colW=W/Math.max(1,nCols),cartW=Math.min(2.6,colW*0.8);
  const H=colTop+SHOW_CARTS*(cartH+cartGap)+0.9;
  return {R,C,W,x0,y0:-1,w:W+1,h:H+1,slotY,slotH,slotW,colTop,cartH,cartGap,colW,cartW,
    slotX:i=>(C-W)/2+(i+0.5)*W/Math.max(1,nSlots),
    colX:ci=>(C-W)/2+(ci+0.5)*colW,
    cartY:i=>colTop+i*(cartH+cartGap),
    door:{x:C/2,y:R+RULES.warehouseGap}};
}

/* ---------- play test canvas ---------- */
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h);}
const shade=(hex,k)=>{const n=parseInt(hex.slice(1),16);let r=n>>16,g=(n>>8)&255,b=n&255;
  const f=v=>Math.round(k<0?v*(1+k):v+(255-v)*k);return `rgb(${f(r)},${f(g)},${f(b)})`;};

export function fitCanvas(cv,wrap,L){
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const aw=Math.max(200,wrap.clientWidth-16),ah=Math.max(200,wrap.clientHeight-40);
  const cs=Math.min(aw/L.w,ah/L.h);
  cv.style.width=Math.floor(L.w*cs)+'px';cv.style.height=Math.floor(L.h*cs)+'px';
  cv.width=Math.floor(L.w*cs*dpr);cv.height=Math.floor(L.h*cs*dpr);
  return {cs,dpr};
}
export function toWorld(L,cs,px,py){return {x:px/cs+L.x0,y:py/cs+L.y0};}

export function draw(ctx,g,L,cs,dpr,ui){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#F6E7CF';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.setTransform(cs*dpr,0,0,cs*dpr,-L.x0*cs*dpr,-L.y0*cs*dpr);
  // wall frame
  ctx.fillStyle='#EFD9B4';rr(ctx,-0.4,-0.4,g.C+0.8,g.R+0.8,0.5);ctx.fill();
  ctx.strokeStyle='#C9A270';ctx.lineWidth=0.12;ctx.stroke();
  const re=g.reach||[];
  for(let r=0;r<g.R;r++)for(let c=0;c<g.C;c++){
    const k=g.grid[r][c];if(k===EMPTY)continue;
    const hex=colorHex(k),claimed=g.claimed[r][c];
    ctx.globalAlpha=claimed?0.45:1;
    ctx.fillStyle=shade(hex,-0.25);rr(ctx,c+0.05,r+0.08,0.9,0.9,0.16);ctx.fill();
    ctx.fillStyle=hex;rr(ctx,c+0.05,r+0.02,0.9,0.84,0.16);ctx.fill();
    if(ui.showReach&&re[r]&&re[r][c]){ctx.strokeStyle='rgba(0,0,0,.55)';ctx.lineWidth=0.07;rr(ctx,c+0.09,r+0.06,0.82,0.76,0.14);ctx.stroke();}
    ctx.globalAlpha=1;
  }
  if(ui.tornado){ctx.fillStyle='rgba(31,85,214,.10)';ctx.fillRect(-0.4,-0.4,g.C+0.8,g.R+0.8);}
  // warehouse
  const d=L.door;
  ctx.fillStyle='#B9824E';rr(ctx,d.x-1.6,g.R+0.7,3.2,1.6,0.25);ctx.fill();
  ctx.fillStyle='#8C5A2E';ctx.beginPath();ctx.moveTo(d.x-1.9,g.R+0.85);ctx.lineTo(d.x,g.R+0.15);ctx.lineTo(d.x+1.9,g.R+0.85);ctx.closePath();ctx.fill();
  ctx.fillStyle='#3B2414';rr(ctx,d.x-0.45,g.R+1.25,0.9,1.05,0.3);ctx.fill();
  // slots
  g.slots.forEach((s,i)=>{
    const x=L.slotX(i),y=L.slotY;
    ctx.fillStyle=s.lock>0?'#D7DCE6':'#FFFFFF';rr(ctx,x-L.slotW/2,y-L.slotH/2,L.slotW,L.slotH,0.3);ctx.fill();
    ctx.strokeStyle=s.rv?'#1F9E5A':'rgba(0,0,0,.15)';ctx.lineWidth=0.08;ctx.stroke();
    if(s.lock>0){text(ctx,'🔒'+s.lock,x,y,0.55,'#3A4256');}
    else if(s.cart){cartBox(ctx,x,y,L.slotW*0.92,L.slotH*0.88,s.cart,s.cart.left,true);
      if(!ui.canRelease(i)&&s.cart.left>0){ctx.strokeStyle='#D9363E';ctx.lineWidth=0.1;rr(ctx,x-L.slotW/2,y-L.slotH/2,L.slotW,L.slotH,0.3);ctx.stroke();}}
  });
  // columns
  const bc=blockedCol(g);
  g.cols.forEach((col,ci)=>{
    const x=L.colX(ci);
    col.slice(0,SHOW_CARTS).forEach((c,i)=>{
      const y=L.cartY(i)+L.cartH/2,front=i===0,sel=ui.sel&&ui.sel.ci===ci&&ui.sel.i===i;
      ctx.globalAlpha=front?1:0.78;
      cartBox(ctx,x,y,L.cartW,L.cartH,c,c.Miners,front,sel);
      ctx.globalAlpha=1;
    });
    if(col.length>SHOW_CARTS)text(ctx,`+${col.length-SHOW_CARTS}`,x,L.cartY(SHOW_CARTS)+0.3,0.45,'#7A6A55');
    if(ci===bc){
      const h=Math.min(col.length,SHOW_CARTS)*(L.cartH+L.cartGap);
      ctx.fillStyle='rgba(40,46,64,.72)';rr(ctx,x-L.cartW/2-0.12,L.colTop-0.12,L.cartW+0.24,Math.max(h,L.cartH)+0.1,0.3);ctx.fill();
      text(ctx,'⛔ '+g.blocker.count,x,L.colTop+L.cartH/2,0.6,'#fff');
    }
  });
  linkLines(ctx,g,L);
  // miners
  for(const m of g.miners){
    let x,y;const b={x:m.c+0.5,y:m.r+0.5};
    if(m.t<m.t1){const k=m.t/m.t1;x=m.from.x+(b.x-m.from.x)*k;y=m.from.y+(b.y-m.from.y)*k;}
    else{const k=Math.min(1,(m.t-m.t1)/Math.max(0.01,m.t2-m.t1));x=b.x+(d.x-b.x)*k;y=b.y+(d.y+1.6-b.y)*k;}
    ctx.fillStyle=colorHex(m.color);ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineWidth=0.06;
    ctx.beginPath();ctx.arc(x,y,0.22,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(m.got){ctx.fillStyle=shade(colorHex(m.color),-0.2);ctx.fillRect(x-0.18,y-0.48,0.36,0.26);}
  }
  ctx.setTransform(1,0,0,1,0,0);
}
function linkLines(ctx,g,L){
  const pos={};
  g.cols.forEach((col,ci)=>col.slice(0,SHOW_CARTS).forEach((c,i)=>{if(c.Link)(pos[c.Link]=pos[c.Link]||[]).push({x:L.colX(ci),y:L.cartY(i)+L.cartH/2,ci});}));
  ctx.strokeStyle='#5B4632';ctx.lineWidth=0.12;ctx.setLineDash([0.2,0.15]);
  Object.values(pos).forEach(a=>{if(a.length!==2)return;const [p,q]=a[0].x<a[1].x?a:[a[1],a[0]];
    ctx.beginPath();ctx.moveTo(p.x+L.cartW/2,p.y);ctx.lineTo(q.x-L.cartW/2,q.y);ctx.stroke();});
  ctx.setLineDash([]);
}
function text(ctx,t,x,y,size,color){ctx.fillStyle=color;ctx.font=`800 ${size}px "Baloo 2",system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,x,y+size*0.06);}
function cartBox(ctx,x,y,w,h,c,n,front,sel){
  const hidden=c.Hidden&&!front,hex=hidden?'#8A93A6':colorHex(c.Color);
  ctx.fillStyle=shade(hex,-0.3);rr(ctx,x-w/2,y-h/2+0.1,w,h,0.25);ctx.fill();
  ctx.fillStyle=hex;rr(ctx,x-w/2,y-h/2,w,h-(front?0.12:0.02),0.25);ctx.fill();
  if(sel){ctx.strokeStyle='#F0B323';ctx.lineWidth=0.14;rr(ctx,x-w/2,y-h/2,w,h,0.25);ctx.stroke();}
  const ink=hidden?'#fff':LIGHT.has(c.Color)?'#2B2F3A':'#fff';
  text(ctx,hidden?'?':String(n),x,y-0.04,Math.min(0.75,h*0.6),ink);
  if(c.Lock>0){ctx.fillStyle='rgba(255,255,255,.92)';ctx.beginPath();ctx.arc(x+w/2-0.25,y-h/2+0.22,0.3,0,Math.PI*2);ctx.fill();text(ctx,String(c.Lock),x+w/2-0.25,y-h/2+0.22,0.36,'#2B2F3A');
    ctx.fillStyle='rgba(30,34,48,.35)';rr(ctx,x-w/2,y-h/2,w,h,0.25);ctx.fill();text(ctx,'🔒',x-w/2+0.3,y-h/2+0.28,0.34,'#fff');}
}

/* Hit test in world units. */
export function hitPlay(g,L,p){
  for(let ci=0;ci<g.cols.length;ci++){
    const x=L.colX(ci);if(Math.abs(p.x-x)>L.cartW/2+0.1)continue;
    for(let i=0;i<Math.min(SHOW_CARTS,g.cols[ci].length);i++){const y=L.cartY(i);if(p.y>=y-0.05&&p.y<=y+L.cartH+0.05)return {area:'cart',ci,i};}
  }
  if(p.x>=0&&p.y>=0&&p.x<g.C&&p.y<g.R)return {area:'wall',r:Math.floor(p.y),c:Math.floor(p.x)};
  return null;
}
