'use strict';
// Знаки партии поверх карты: схематичные значки из placeSigns и полосы цвета по границе двух владельцев.
// Корабли, полки и отряды вблизи — картинками (figures.js). Издали значок растёт, но не выходит к соседям; флаг области растёт сильнее и лежит под остальными.
function createSigns({ctx,S,shift,live,placeSigns,provinceNumber,figures,shipBerths}){
const INK='#1c1710',PAPER='#fff8e4';
const ORES={iron:['#6b6b6b','Fe'],coal:['#222222','C'],copper:['#b8642a','Cu'],tin:['#7f96a2','Sn'],silver:['#9aa3a8','Ag'],gold:['#c99700','Au'],gems:['#1f9d63','Gm'],diamonds:['#2f9fd0','Dm']};
// Рисунки внутри значка, поле от −4 до 4.
const GLYPHS=Object.fromEntries(Object.entries({
 builder:'M-3.6 -3.4H2.2L3.8 -1.6M-3.6 -3.4V-1.2H2.4M-.6 -1V4', // молоток
 engineer:'M0 -4L-3.2 4M0 -4L3.2 4M-2 .8H2', // циркуль
 explorer:'M1.8 -1A2.7 2.7 0 1 1 -3.6 -1A2.7 2.7 0 1 1 1.8 -1M1 1L3.8 3.8', // лупа
 railBuilder:'M-2 -4V4M2 -4V4M-3.8 -2.4H3.8M-3.8 0H3.8M-3.8 2.4H3.8', // рельсы
 merchant:'M-1.6 -4H1.6L.8 -2C4.8 .4 4 4 0 4S-4.8 .4 -.8 -2Z', // мешок
 lot:'M0 -4V4M-2.6 -1.8H2.2M-2.2 1.8H2.6', // монета
 level:'M0 4V-3.6M-3.2 -.6L0 -3.8L3.2 -.6', // стрелка вверх
 road:'M-1.4 -4L-3.6 4M1.4 -4L3.6 4M0 -3V-1.4M0 .4V2.6', // дорога
 rail:'M-2 -4V4M2 -4V4M-3.8 -2.4H3.8M-3.8 0H3.8M-3.8 2.4H3.8',
 port:'M0 -3.6V3.8M-2 -2H2M-3.6 1C-3.4 4.6 3.4 4.6 3.6 1', // якорь
 town:'M-3.8 0L0 -3.8L3.8 0M-2.6 -.6V3.8H2.6V-.6', // дом
 fort:'M-3.4 3.8V-3.6H-1.6V-1.8H-.9V-3.6H.9V-1.8H1.6V-3.6H3.4V3.8Z' // башня
}).map(([name,d])=>[name,new Path2D(d)]));
const SHAPES={
 flag:new Path2D('M-4.5 -8H7.5L4.8 -4L7.5 0H-4.5Z'),
 shield:new Path2D('M-7 -8H7V0C7 4.5 3 7 0 8.5C-3 7 -7 4.5 -7 0Z'),
 hull:new Path2D('M-10 1H10L6.5 8.5H-6.5Z'),
 sail:new Path2D('M-1 -9.5V-.5H-7.5C-5 -3 -3 -6 -1 -9.5ZM1 -9.5C5 -7.5 7 -4 7.5 -.5H1Z'),
 tower:new Path2D('M-7 8V-8H-3.6V-5H-1.7V-8H1.7V-5H3.6V-8H7V8Z'),
 ore:new Path2D('M0 -9L9 0L0 9L-9 0Z'),
 disc:new Path2D('M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0Z'),
 board:new Path2D('M-12 -7H12V7H-12Z')
};
const SCAFFOLD=new Path2D('M-10 11V-15M0 11V-17M10 11V-15M-12.500 -10.500H12.500M-12.500 -2H12.500M-10 -2L0 -10.500M10 -2L0 -10.500M-10 7L0 -2L10 7');
function plate(shape,color){
 ctx.lineWidth=3.4;ctx.strokeStyle=INK;ctx.stroke(shape);
 ctx.lineWidth=1.5;ctx.strokeStyle=PAPER;ctx.stroke(shape);
 ctx.fillStyle=color;ctx.fill(shape)
}
function glyph(name){
 const path=GLYPHS[name];if(!path)return;
 ctx.strokeStyle='#0008';ctx.lineWidth=2.9;ctx.stroke(path);
 ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke(path)
}
function text(value,x,y,size=10){
 ctx.font='bold '+size+'px sans-serif';
 ctx.strokeStyle='#000b';ctx.lineWidth=2.2;ctx.strokeText(value,x,y);
 ctx.fillStyle='#fff';ctx.fillText(value,x,y)
}
const PAINT={
 owner(s){
  ctx.strokeStyle=INK;ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(-5.5,-9);ctx.lineTo(-5.5,9);ctx.stroke();
  plate(SHAPES.flag,s.color)
 },
 army(s){plate(SHAPES.shield,s.color);text(s.count,0,3)},
 fleet(s){plate(SHAPES.sail,'#f4ecd8');plate(SHAPES.hull,s.color);text(s.count,0,7.5,9)},
 badge(s){plate(SHAPES.disc,s.color);text(s.count,0,3.6)},
 unit(s){plate(SHAPES.disc,s.color);glyph(s.unit)},
 lot(s){plate(SHAPES.disc,s.color);glyph('lot')},
 fort(s){plate(SHAPES.tower,'#75695d');text(s.count,0,5.5)},
 deposit(s){const [color,sign]=ORES[s.ore]||['#666','?'];plate(SHAPES.ore,color);text(sign,0,3,8)},
 // Стройка из черновика: леса и доски за спиной отряда. Срок — в карточке.
 plan(s){
  for(const [color,width] of [['#2b1a0c',3.6],['#b98246',2],['#e8bd7c',.7]]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(SCAFFOLD)}
  for(const [x,y,w] of [[-13,11.5,15],[-11,9,13],[-12,6.5,11]]){
   ctx.fillStyle='#2b1a0c';ctx.fillRect(x-.7,y-.7,w+1.4,3.4);ctx.fillStyle='#c8924f';ctx.fillRect(x,y,w,2);ctx.fillStyle='#ecc68a';ctx.fillRect(x,y,w,.6)
  }
 },
 work(s){
  plate(SHAPES.board,'#d96f00');
  ctx.save();ctx.translate(-5.5,0);glyph(s.work);ctx.restore();
  text(s.count,6,3.6)
 }
};
let board,signs=[],bands=[],tints=[];
// Заливка страны по четвертям клеток: видна издали, где флаги и полосы уже мелкие.
function tintPaths(active){
 const {W,H,K}=live,paths=new Map(),of=sign=>board.owners?.[provinceNumber(sign)];
 for(let j=0;j<2*H;j++){
  const row=active.provinceSquares[j];
  for(let i=0;i<=2*W;){
   const owner=of(row[i]);let end=i+1;
   while(end<=2*W&&of(row[end])===owner)end++;
   if(owner){
    if(!paths.has(owner))paths.set(owner,new Path2D());
    paths.get(owner).rect(i*S/2,j*S*K/2,(end-i)*S/2,S*K/2)
   }
   i=end
  }
 }
 return [...paths].map(([owner,path])=>[active.colors.get(owner),path])
}
// Полоса идёт по обе стороны границы, только там, где владельцы разные.
function refresh(active){
 board=active.board;signs=placeSigns(active);bands=tints=[];
 if(!board)return;
 const L=active.grid.cellSize??128,k=S/L,{K}=live,paths=new Map();
 active.borders.forEach((points,n)=>{
  const owners=active.borderSides[n].map(sign=>board.owners?.[provinceNumber(sign)]);
  if(owners[0]===owners[1])return;
  owners.forEach((owner,side)=>{
   if(!owner)return;
   if(!paths.has(owner))paths.set(owner,new Path2D());
   const path=paths.get(owner),gap=side?-2.7:2.7;
   points.forEach(([x,y],i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const dx=b[0]-a[0],dy=(b[1]-a[1])*K,d=Math.hypot(dx,dy)||1;
    path[i?'lineTo':'moveTo'](x*k-dy/d*gap,y*k*K+dx/d*gap)
   })
  })
 });
 bands=[...paths].map(([owner,path])=>[active.colors.get(owner),path]);
 tints=tintPaths(active)
}
function current(){
 const {active}=live;
 if(active.board!==board)refresh(active);
 return !!board
}
// Серая краска кладётся плотнее: иначе сквозь неё видна трава и страна кажется зелёной.
const isGrey=color=>{const c=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));return Math.max(...c)-Math.min(...c)<16}
function drawBands(){
 if(!current())return;
 const far=Math.min(1,Math.max(0,(.85-live.zoom)/.4));
 ctx.save();
 if(far)for(const [color,path] of tints){ctx.globalAlpha=(isGrey(color)?.6:.42)*far;ctx.fillStyle=color;ctx.fill(path)}
 ctx.globalAlpha=.8;ctx.lineWidth=4.2;
 for(const [color,path] of bands){ctx.strokeStyle=color;ctx.stroke(path)}
 ctx.restore()
}
// Середина и размер каждого знака при масштабе zoom: по ним рисуются знаки и обходят их имена стран.
function spots(zoom){
 if(!current())return [];
 const {K}=live,size=max=>Math.min(max,Math.max(.6,1/zoom)),small=size(1.25),large=size(2.2);
 const pictured=new Set(signs.filter(s=>s.kind==='army'&&figures.shown(s,zoom)).map(s=>s.x+','+s.y)); // здесь полк фигурой
 return signs.flatMap(s=>{
  const sign={s,x:(s.x+shift(s.y)+.5+s.dx)*S,y:(s.y+.5)*S*K+s.dy*S,k:(s.kind==='owner'?large:small)*(s.ordered?.8:s.kind==='plan'?1.25:1)};
  const beside=pictured.has(s.x+','+s.y);
  if(beside&&s.kind==='owner')sign.y-=.3*S; // флаг — над головой полка, а не на лице
  if(!figures.shown(s,zoom))return [sign];
  const [x,y,w,h]=figures.box(s),picture={s,picture:true,x:x+w/2,y:y+h/2,k:h/20};
  if(s.kind==='unit')return [picture];
  if(s.kind==='army')return [picture,{...sign,x:x+w/2-.3*S,y:y+h-.06*S,k:small*.85}]; // щит с числом у ног
  // Число кораблей: дома — на клетке столицы, в море — у кормы.
  const badge={...sign,s:{...s,kind:'badge'}};
  return [picture,s.home?{...badge,x:beside?badge.x+(.33-s.dx)*S:badge.x}:{...badge,x:x+.25*S,y:y+h-.11*S}]
 })
}
function drawSigns(visible){
 if(!current())return;
 ctx.save();ctx.lineCap=ctx.lineJoin='round';ctx.textAlign='center';
 const list=spots(live.zoom).filter(({x,y})=>visible(x,y));
 const sign=({s,x,y,k})=>{ctx.save();ctx.translate(x,y);ctx.scale(k,k);PAINT[s.kind](s);ctx.restore()};
 for(const p of list)if(p.s.kind==='plan')sign(p);
 for(const p of list)if(p.picture)figures.draw(p.s);
 for(const p of list)if(!p.picture&&p.s.kind!=='plan')sign(p);
 ctx.restore()
}
// Картинка выбранного: kind — вид отряда, 'army' или 'fleet'. Нет такого на клетке — null.
const signOf=({x,y,owner,kind})=>current()?signs.find(s=>s.x===x&&s.y===y&&s.owner===owner&&(s.kind===kind||s.kind==='unit'&&s.unit===kind)):null;
function portrait(at,look){
 const s=signOf(at);
 return s?figures.portrait(s,look):null
}
// Где стоит фигура: овал {x,y,rx,ry} в клетках; издали — круг простого знака.
function foot(at){
 const s=signOf(at),{K,zoom}=live;
 if(!s)return null;
 if(figures.shown(s,zoom))return figures.foot(s);
 const {x,y,k}=spots(zoom).find(p=>p.s===s);
 return {x:x/S,y:y/(S*K),rx:9.5*k/S,ry:9.5*k/(S*K),flat:false}
}
// Тот же отряд на клетке, откуда он уходит: серый силуэт и где он стоял.
function ghost(at,from,look={grow:1,glow:false,grey:true}){
 const s=signOf(at);
 if(!s)return null;
 const old={...s,x:from.x,y:from.y,dx:0,small:false,ordered:false};
 if(s.kind==='fleet')[old.berth]=shipBerths({...live.active,board:{...board,fleets:[{...from,owner:s.owner}]}});
 const picture=figures.portrait(old,look);
 return picture&&{...picture,foot:figures.foot(old)}
}
// Флот, чей корабль нарисован под точкой; издали корабля нет.
function shipAt(u,v){
 if(!current())return null;
 const s=signs.findLast(s=>s.kind==='fleet'&&figures.shown(s,live.zoom)&&figures.hit(s,u,v));
 return s?{x:s.x,y:s.y,owner:s.owner}:null
}
// Отряд или полк, чья фигура под точкой (запас pad, в точках рисунка); из нескольких — чья середина ближе. Издали фигур нет.
function figureAt(u,v,pad=0){
 if(!current())return null;
 let best=null,near=1;
 for(const s of signs)if((s.kind==='army'||s.kind==='unit')&&figures.shown(s,live.zoom)){
  const d=figures.reach(s,u,v,pad);
  if(d<near){near=d;best=s}
 }
 return best?{x:best.x,y:best.y,owner:best.owner,kind:best.kind==='army'?'army':best.unit}:null
}
return {drawBands,drawSigns,spots,portrait,foot,ghost,shipAt,figureAt,townGlow:figures.townGlow};
}
