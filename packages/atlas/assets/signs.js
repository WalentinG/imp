'use strict';
// Знаки партии поверх карты: предметы из placeSigns (things.js) и заливка стран издали.
// Корабли, полки и отряды вблизи — картинками (figures.js). Издали значок растёт, но не выходит к соседям; флаг области растёт сильнее и лежит под остальными.
function createSigns({ctx,S,shift,live,placeSigns,provinceNumber,figures,shipBerths,sprite,spriteAt}){
const things=createThings({ctx,sprite,spriteAt,live});
const INK='#1c1710',PAPER='#fff8e4';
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
 shield:new Path2D('M-7 -8H7V0C7 4.5 3 7 0 8.5C-3 7 -7 4.5 -7 0Z'),
 hull:new Path2D('M-10 1H10L6.5 8.5H-6.5Z'),
 sail:new Path2D('M-1 -9.5V-.5H-7.5C-5 -3 -3 -6 -1 -9.5ZM1 -9.5C5 -7.5 7 -4 7.5 -.5H1Z'),
 tower:new Path2D('M-7 8V-8H-3.6V-5H-1.7V-8H1.7V-5H3.6V-8H7V8Z'),
 disc:new Path2D('M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0Z')
};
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
 owner(s,k){things.flag(s.color,k)},
 army(s){plate(SHAPES.shield,s.color);text(s.count,0,3)},
 fleet(s){plate(SHAPES.sail,'#f4ecd8');plate(SHAPES.hull,s.color);text(s.count,0,7.5,9)},
 badge(s,k){things.pennant(s.color,s.count,k)},
 unit(s){plate(SHAPES.disc,s.color);glyph(s.unit)},
 lot(s,k){things.stake(s.color,k)},
 fort(s){plate(SHAPES.tower,'#75695d');text(s.count,0,5.5)},
 deposit(s,k){things.ore(s.ore,k)},
 plan(s,k){things.work(s.work,k)},
 work(s,k){things.work(s.work,k)}
};
let board,signs=[],tints=[];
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
 return [...paths].map(([owner,path])=>[active.colors.get(owner),path,!!board.foes?.includes(board.colonies?.[owner]??owner)])
}
function refresh(active){
 board=active.board;signs=placeSigns(active);tints=board?tintPaths(active):[]
}
function current(){
 const {active}=live;
 if(active.board!==board)refresh(active);
 return !!board
}
// Серая краска кладётся плотнее: иначе сквозь неё видна трава и страна кажется зелёной.
const isGrey=color=>{const c=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));return Math.max(...c)-Math.min(...c)<16}
// Издали земля страны залита её краской, а земля врага (board.foes) слегка подкрашена и вблизи; саму границу рисует frontier.js.
function drawTints(){
 if(!current())return;
 const far=Math.min(1,Math.max(0,(.55-live.zoom)/.35));
 if(!far&&!board.foes?.length)return;
 ctx.save();
 for(const [color,path,foe] of tints){
  const near=foe?.17:0,full=isGrey(color)?.6:.42;
  if(!(ctx.globalAlpha=near+(full-near)*far))continue;
  ctx.fillStyle=color;ctx.fill(path)}
 ctx.restore()
}
// Середина и размер каждого знака при масштабе zoom: по ним рисуются знаки и обходят их имена стран.
const onSlot=s=>s.work==='level'; // леса постройки: место в ряду (slots.js), размер домика при любом масштабе
function spots(zoom){
 if(!current())return [];
 const {K}=live,size=max=>Math.min(max,Math.max(.6,1/zoom)),small=size(1.25),ore=size(1.6)*.85,large=size(2.2);
 const pictured=new Set(signs.filter(s=>s.kind==='army'&&figures.shown(s,zoom)).map(s=>s.x+','+s.y)); // здесь полк фигурой
 return signs.flatMap(s=>{
  const sign={s,x:(s.x+shift(s.y)+.5+s.dx)*S,y:(s.y+.5)*S*K+s.dy*S*(onSlot(s)?K:1),k:onSlot(s)?1:(s.kind==='owner'?large:s.kind==='deposit'?ore:small)*(s.ordered?.8:s.kind==='plan'?1.25:1)};
  const beside=pictured.has(s.x+','+s.y);
  if(beside&&s.kind==='owner')sign.y-=.3*S; // флаг — над головой полка, а не на лице
  if(!figures.shown(s,zoom))return [sign];
  const [x,y,w,h]=figures.box(s),picture={s,picture:true,x:x+w/2,y:y+h/2,k:h/20};
  if(s.kind==='unit')return [picture];
  if(s.kind==='army')return [picture,{...sign,s:{...s,kind:'badge'},x:x+w/2-.27*S,y:y+h-.02*S,k:small*.85}]; // вымпел с числом у ног
  // Вымпел с числом кораблей: дома — на клетке столицы, в море — у кормы.
  const badge={...sign,s:{...s,kind:'badge'}};
  return [picture,s.home?{...badge,x:beside?badge.x+(.33-s.dx)*S:badge.x}:{...badge,x:x+.25*S,y:y+h-.11*S}]
 })
}
function drawSigns(visible){
 if(!current())return;
 ctx.save();ctx.lineCap=ctx.lineJoin='round';ctx.textAlign='center';
 const list=spots(live.zoom).filter(({x,y})=>visible(x,y));
 const sign=({s,x,y,k})=>{ctx.save();ctx.translate(x,y);ctx.scale(k,k);PAINT[s.kind](s,k);ctx.restore()};
 for(const p of list)if(p.s.kind==='plan'||onSlot(p.s))sign(p);
 for(const p of list)if(p.picture)figures.draw(p.s);
 for(const p of list)if(!p.picture&&p.s.kind!=='plan'&&!onSlot(p.s))sign(p);
 ctx.restore()
}
// Картинка выбранного: kind — вид отряда, 'army' или 'fleet'. Нет такого на клетке — null.
const signOf=({x,y,owner,kind})=>current()?signs.find(s=>s.x===x&&s.y===y&&s.owner===owner&&(s.kind===kind||s.kind==='unit'&&s.unit===kind)):null;
function portrait(at,look){
 const s=signOf(at);
 return s?figures.portrait(s,look):null
}
// Кадры работающего отряда: кто работает, сказано в снимке (units.pose).
function frames(at,glow){
 const s=signOf(at);
 return s?figures.frames(s,glow):null
}
// Куда падает якорь: под нос, а где там суша — левее, под борт, чтобы обе лапы были в воде. Кольцо якоря, клетки.
function dropOf({x,y}){
 const {cells,w:W,h:H}=live.active.grid;
 const sea=(u,v)=>{const j=Math.floor(v);return j<0||j>=H||cells[j][((Math.floor(u-shift(j))%W)+W)%W]==='~'};
 const wet=dx=>[-.35,.12].every(u=>[.25,.5].every(v=>sea(x+dx+u,y+.16+v)));
 return {x:x+([-.08,-.2,-.32,-.44,-.56].find(wet)??-.08),y:y+.16}
}
// Где стоит фигура: овал {x,y,rx,ry} в клетках; издали — круг простого знака.
function foot(at){
 const s=signOf(at),{K,zoom}=live;
 if(!s)return null;
 if(figures.shown(s,zoom)){const at=figures.foot(s);return at.bow?{...at,drop:dropOf(at.bow)}:at}
 const {x,y,k}=spots(zoom).find(p=>p.s===s);
 return {x:x/S,y:y/(S*K),rx:9.5*k/S,ry:9.5*k/(S*K),flat:false}
}
// Тот же отряд на клетке, откуда он уходит: серый силуэт и где он стоял.
function ghost(at,from,look={grow:1,glow:false,grey:true}){
 const s=signOf(at);
 if(!s)return null;
 const old={...s,x:from.x,y:from.y,dx:0,small:false,ordered:false,pose:undefined};
 if(s.kind==='fleet')[old.berth]=shipBerths({...live.active,board:{...board,fleets:[{...from,owner:s.owner}]}});
 const picture=figures.portrait(old,look);
 return picture&&{...picture,foot:figures.foot(old)}
}
// Найденная руда без шахты: {ore,x,y,width} в клетках, x,y — середина рисунка.
const finds=()=>spots(live.zoom).filter(p=>p.s.kind==='deposit').map(({s,x,y,k})=>({ore:s.ore,x:x/S,y:y/(S*live.K),width:things.ORE*k/S}));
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
return {drawTints,drawSigns,spots,portrait,frames,finds,foot,ghost,shipAt,figureAt,townGlow:figures.townGlow};
}
