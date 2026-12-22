'use strict';
// Предметы партии на карте вместо значков: флаг, вымпел с числом, руда, межевой столб, начатая стройка. Руда и стройка используют спрайты.
// Точка 0,0 — середина предмета, рост около 20–30 точек при клетке 64. Свет сверху слева, тень — справа внизу.
function createThings({ctx,sprite,spriteAt,live}){
const INK='#23170c';
const path=(d,fill,width=.8)=>{const p=new Path2D(d);ctx.fillStyle=fill;ctx.fill(p);if(width){ctx.strokeStyle=INK;ctx.lineWidth=width;ctx.stroke(p)}};
const line=(d,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(new Path2D(d))};
const pole=(d,width=1.7)=>{line(d,INK,width+1.3);line(d,'#a5743f',width);line(d,'#d9ab6d',width*.3)};
const shade=(x,y,rx,ry)=>{ctx.fillStyle='#1c120855';ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill()};
// Полотнище с волной: свет на гребне, тень в складке.
function cloth(d,color){
 path(d,color,1);
 const p=new Path2D(d);ctx.save();ctx.clip(p);
 const fold=ctx.createLinearGradient(-5,0,11,0);
 for(const [at,tone] of [[0,'#0003'],[.22,'#fff4'],[.5,'#0004'],[.75,'#fff3'],[1,'#0003']])fold.addColorStop(at,tone);
 ctx.fillStyle=fold;ctx.fillRect(-8,-20,26,30);ctx.restore()
}
const knob=(x,y)=>{ctx.fillStyle='#d9a441';ctx.strokeStyle=INK;ctx.lineWidth=.6;ctx.beginPath();ctx.arc(x,y,1.4,0,7);ctx.fill();ctx.stroke()};
// Флаг владельца области.
function flag(color){
 shade(-4,9.5,4,1.4);pole('M-5.5 9.500V-10');knob(-5.5,-10.5);
 cloth('M-5 -9.500Q-1.500 -11.500 2 -9.500T9.500 -9.500Q8 -6 9.500 -1.800Q5.500 .2 2 -1.700T-5 -1.700Z',color)
}
// Вымпел полков и кораблей; один — без числа.
function pennant(color,count){
 pole('M-7 9V-9.500',1.5);knob(-7,-10);
 cloth('M-6.500 -9Q-2 -10.800 2 -9T9.500 -9L6.500 -4L9.500 1Q5.500 2.600 2 1T-6.500 1Z',color);
 if(!(count>1))return;
 ctx.font='bold 9px sans-serif';ctx.strokeStyle='#000b';ctx.lineWidth=2.2;ctx.strokeText(count,.3,-.8);
 ctx.fillStyle='#fff';ctx.fillText(count,.3,-.8)
}
// Найденная руда — та же иконка товара, что в «Хозяйстве» (лист packages/app/icons.webp, 7 в ряду; порядок — ICONS в app/src/icons.ts), в светлой кайме с тонким тёмным краем.
const ORES={iron:5,coal:6,copper:7,tin:8,silver:24,gold:25,gems:26,diamonds:27},ORE=35;
const ores=new Map();
function outlinedOre(kind){
 if(ores.has(kind))return ores.get(kind);
 const sheet=sprite.goods.image,side=sheet.width/7,gap=side*.12,n=ORES[kind];
 const layer=()=>{const tile=document.createElement('canvas');tile.width=tile.height=Math.ceil(side+2*gap);return [tile,tile.getContext('2d')]};
 const [icon,a]=layer();a.drawImage(sheet,n%7*side,Math.floor(n/7)*side,side,side,gap,gap,side,side);
 const [tile,c]=layer();
 for(const [color,r] of [['#1c1710',.062],['#fff6da',.04]]){
  const [shape,b]=layer();b.drawImage(icon,0,0);b.globalCompositeOperation='source-in';b.fillStyle=color;b.fillRect(0,0,shape.width,shape.height);
  for(let i=0;i<24;i++)c.drawImage(shape,side*r*Math.cos(i*Math.PI/12),side*r*Math.sin(i*Math.PI/12))
 }
 c.drawImage(icon,0,0);
 const made={name:'ore-'+kind,image:tile};ores.set(kind,made);return made
}
// k — во сколько раз знак крупнее при нынешнем масштабе: от него зависит, какую копию брать.
function ore(kind,k=1){
 if(!(kind in ORES))return;
 shade(1,ORE*.36,ORE*.36,ORE*.1);
 ctx.drawImage(spriteAt(outlinedOre(kind),ORE*k*live.zoom*live.dpr),-ORE/2,-ORE/2,ORE,ORE)
}
// Купленная земля: межевой столб с лентой цвета владельца.
function stake(color){
 shade(1,9,6,1.8);path('M-2.500 9V-7L0 -10L2.500 -7V9Z','#a5743f');path('M-2 8.500V-6.800L-.3 -9V8.500Z','#cb9a5e',0);
 cloth('M-3.300 -4.800H3.300L10.500 -3.500L8 -1.500L10.500 .8L3.300 -.6H-3.300Z',color)
}
// Размер ограничен прежним рисунком, низ остаётся на прежней высоте.
function drawWork(name,width,height,bottom,k){
 const item=sprite['thing-'+name],img=item.image;
 const scale=Math.min(width/img.width,height/img.height);
 const w=img.width*scale,h=img.height*scale;
 ctx.drawImage(spriteAt(item,w*k*live.zoom*live.dpr),-w/2,bottom-h,w,h)
}
const WORKS={
 road(k){shade(0,8,13,3);drawWork('roadwork',28,24,8,k)},
 port(k){shade(0,8,13,3);drawWork('portwork',27,21,10,k)},
 prospect(k){shade(1,8.500,13,3);drawWork('camp',27,21,10,k)}
};
function scaffold(k){
 shade(0,12,15,3.500);
 drawWork('scaffold',28,32,14,k)
}
const work=(kind,k=1)=>(WORKS[kind==='rail'?'road':kind]||scaffold)(k);
return {flag,pennant,ore,stake,work};
}
