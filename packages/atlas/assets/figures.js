'use strict';
// Корабли, полки и отряды знаков картинками: корабль и полк — сильнейший из своих, полк и отряд — на подставке цвета державы.
// Издали картинку не прочесть: там signs.js рисует простой знак.
function createFigures({ctx,S,sprite,spriteAt,live}){
const dyed=createDye({sprite});
const NEAR=.5; // отряд от 24 точек экрана: мельче фигуру не прочесть
// Занятие отряда (pose): 'sleep' — своя картинка, 'work' — кадры unit-<вид>-work-<n>; их нет — картинка обычная.
const FRAMES=4,posed=s=>'unit-'+s.unit+(s.pose==='work'?'-work-'+(s.frame||1):s.pose?'-'+s.pose:'');
const nameOf=s=>s.kind==='unit'?sprite[posed(s)]?posed(s):'unit-'+s.unit:({fleet:'ship-'+s.ship,army:'army-'+s.troop})[s.kind],imageOf=s=>sprite[nameOf(s)];
const moves=s=>s.kind==='unit'&&s.pose==='work'&&!!sprite[posed(s)]; // работает и есть кадры: фигуру рисует слой страницы
const shown=(s,zoom)=>zoom>=NEAR&&!!imageOf(s);
const ARMY_HIGH=.65,ARMY_LEFT=-.45,ARMY_FOOT=.4;
// Отряд с тонкой песочной каймой и мягкой тенью; серый (grey, у корабля ship) — только силуэт там, откуда он ушёл. Копия одна на каждый размер картинки; поля шириной в EDGE высоты.
const EDGE=.04,copies={plain:new WeakMap(),grey:new WeakMap(),ship:new WeakMap(),bare:new WeakMap()};
function edged(source,look){
 const known=copies[look];
 if(known.has(source))return known.get(source);
 const gap=look==='ship'||look==='bare'?0:Math.round(source.height*EDGE),r=source.height*.009;
 const layer=()=>{const tile=document.createElement('canvas');tile.width=source.width+2*gap;tile.height=source.height+2*gap;return [tile,tile.getContext('2d')]};
 const [shape,a]=layer();a.drawImage(source,gap,gap);
 a.globalCompositeOperation='source-in';a.fillStyle='#ead9b0';a.fillRect(0,0,shape.width,shape.height);
 const [figure,b]=layer();b.drawImage(source,gap,gap);
 if(look==='grey'||look==='ship'){
  const pixels=b.getImageData(0,0,figure.width,figure.height),rgba=pixels.data;
  for(let j=0;j<rgba.length;j+=4)rgba[j]=rgba[j+1]=rgba[j+2]=75+.6*(.3*rgba[j]+.59*rgba[j+1]+.11*rgba[j+2]);
  b.putImageData(pixels,0,0)
 }
 if(look==='ship'||look==='bare'){known.set(source,figure);return figure} // корабль без каймы
 const [tile,c]=layer();
 // Мягкая тень отделяет фигуру от леса, кайма поверх неё полупрозрачная: яркая превращала людей в наклейки.
 c.shadowColor='#1c120899';c.shadowBlur=source.height*.025;c.drawImage(figure,0,0);c.shadowColor='transparent';c.shadowBlur=0;
 const [ring,d]=layer();
 for(let n=0;n<12;n++)d.drawImage(shape,r*Math.cos(n*Math.PI/6),r*Math.sin(n*Math.PI/6));
 c.globalAlpha=.6;c.drawImage(ring,0,0);c.globalAlpha=1;
 c.drawImage(figure,0,0);known.set(source,tile);return tile
}
// Прямоугольник картинки: [левый край, верх, ширина, высота]. Кому приказ отдан, тот чуть меньше: заметнее те, кто ждёт.
const DONE=.86;
function box(s){
 const b=full(s);if(!s.ordered)return b;
 const [x,y,w,h]=b;return [x+w*(1-DONE)/2,y+h*(1-DONE),w*DONE,h*DONE]
}
function full(s){
 const {image}=imageOf(s),{K}=live;
 if(s.kind==='fleet'){
  const w=SHIP_WIDTH*S*.8,h=w*image.height/image.width;
  return [s.berth[0]*S-w/2,s.berth[1]*S*K-h*.87,w,h]
 }
 if(s.kind==='army'){ // слева от города, ногами у нижнего края клетки
  const h=ARMY_HIGH*S,w=h*image.width/image.height;
  return [(s.x+(s.y&1)/2+.5+ARMY_LEFT)*S-w/2,(s.y+.5)*S*K+ARMY_FOOT*S-h,w,h]
 }
 const h=(s.small?.63:.76)*(imageOf(s).high||1)*S,w=h*image.width/image.height;
 return [(s.x+(s.y&1)/2+.5+s.dx+(s.right||0))*S-w/2,(s.y+.5)*S*K+(.27-(s.lift||0))*S-h,w,h]
}
function base(x,y,color,k=1){ // подставка
 ctx.beginPath();ctx.ellipse(x,y,.25*S*k,.1*S*k,0,0,7);
 ctx.lineWidth=4;ctx.strokeStyle='#1c1710';ctx.stroke();
 ctx.lineWidth=2;ctx.strokeStyle='#fff8e4';ctx.stroke();
 ctx.fillStyle=color;ctx.fill()
}
function draw(s){
 if(moves(s))return;
 const [x,y,w,h]=box(s),{zoom,dpr}=live,image=spriteAt(s.kind==='fleet'?dyed(imageOf(s),s.color):imageOf(s),w*zoom*dpr);
 if(s.kind==='fleet'){ctx.drawImage(image,x,y,w,h);return}
 base(x+w/2,y+h-.04*S,s.color,.78*(s.ordered?DONE:1));
 const tile=edged(image,'plain'),gx=w*(tile.width/image.width-1)/2,gy=h*(tile.height/image.height-1)/2;
 ctx.drawImage(tile,x-gx,y-gy,w+2*gx,h+2*gy)
}
// Картинки для слоя страницы. Размеры — в клетках.
const HIGH=240,GAP=HIGH*.14,pictures=new Map();
const layer=wide=>{const tile=document.createElement('canvas');tile.width=Math.ceil(wide+2*GAP);tile.height=Math.ceil(HIGH+2*GAP);return [tile,tile.getContext('2d')]};
// Тонкая белая кайма вокруг картинки, как у выбранного в оригинале, и слабая тень за ней; hollow — без самой картинки, чтобы не закрыть то, что нарисовано на ней.
function outlined(body,wide,hollow){
 const [white,b]=layer(wide);b.drawImage(body,0,0);b.globalCompositeOperation='source-in';b.fillStyle='#fffef6';b.fillRect(0,0,white.width,white.height);
 const [tile,c]=layer(wide),ring=r=>{for(let n=0;n<24;n++)c.drawImage(white,r*Math.cos(n*Math.PI/12),r*Math.sin(n*Math.PI/12))};
 c.shadowColor='#1c1710';c.shadowBlur=HIGH*.012;c.drawImage(white,0,0);
 c.shadowBlur=0;c.shadowColor='transparent';ring(HIGH*(hollow?.011:.015));
 if(hollow)c.globalCompositeOperation='destination-out';
 c.drawImage(body,0,0);return tile
}
// Отряд, полк или корабль крупнее в grow раз, низ на прежнем месте; glow — выбранный, в белой кайме; grey — серый силуэт.
function portrait(s,{grow=1.4,glow=true,grey=false}={}){
 if(!imageOf(s))return null;
 const ship=s.kind==='fleet',{image:full}=ship&&!grey?dyed(imageOf(s),s.color):imageOf(s),[x,y,w,h]=box(s),wide=HIGH*full.width/full.height;
 const key=[nameOf(s),grey?'':s.color,grey,glow].join('/');
 if(!pictures.has(key)){
  const figure=edged(full,ship?(grey?'ship':'bare'):grey?'grey':'plain'),ex=(figure.width/full.width-1)/2*wide,ey=(figure.height/full.height-1)/2*HIGH;
  const [body,a]=layer(wide);
  if(!ship){ // подставка цвета державы, как на карте
   a.beginPath();a.ellipse(GAP+wide/2,GAP+HIGH*.96,HIGH*.255,HIGH*.1,0,0,7);a.fillStyle=grey?'#85827b':s.color;a.fill();a.lineWidth=HIGH*.02;a.strokeStyle='#fff8e4';a.stroke()
  }
  a.drawImage(figure,GAP-ex,GAP-ey,wide+2*ex,HIGH+2*ey);
  pictures.set(key,(glow?outlined(body,wide):body).toDataURL())
 }
 const k=grow*h/HIGH;
 return placed(pictures.get(key),x+w/2,y+h,wide,k)
}
// Кадры работающего отряда для слоя страницы, все одного размера; не работает — null.
const frames=(s,glow=false)=>moves(s)&&shown(s,live.zoom)?Array.from({length:FRAMES},(_,n)=>portrait({...s,frame:n+1},{grow:1,glow})):null;
const placed=(image,middle,bottom,wide,k)=>{
 const w=(wide+2*GAP)*k,h=(HIGH+2*GAP)*k,{K}=live;
 return {image,x:(middle-w/2)/S,y:(bottom+GAP*k-h)/(S*K),width:w/S,height:h/(S*K)}
};
// Кайма вокруг города того же размера; сам город остаётся на карте.
function townGlow(o,town){
 const {image,anchor:[ax,ay],name}=o.sprite,wide=HIGH*image.width/image.height;
 const w=o.w*town.widen,h=w*image.height/image.width*o.h*1.065;
 if(!pictures.has(name)){const [body,a]=layer(wide);a.drawImage(image,GAP,GAP,wide,HIGH);pictures.set(name,outlined(body,wide,true).toDataURL())}
 return placed(pictures.get(name),o.u+w*(.5-ax),o.v+town.drop*S+h*(1-ay),wide,h/HIGH)
}
// Тончайшая кайма вокруг домиков клетки, общая на весь ряд; сами домики остаются на карте. Ключ — вид и расстановка: одинаковые клетки берут одну картинку.
const rims=new Map();
function houseGlow(sites){
 const boxes=sites.map(({sprite:{image,anchor:[ax,ay]},u,v,w})=>{const h=w*image.height/image.width;return [u-w*ax,v-h*ay,w,h]});
 const left=Math.min(...boxes.map(b=>b[0])),top=Math.min(...boxes.map(b=>b[1])),wide=Math.max(...boxes.map(b=>b[0]+b[2]))-left,high=Math.max(...boxes.map(b=>b[1]+b[3]))-top;
 const Q=6,gap=3,key=sites[0].sprite.name+boxes.map(b=>[b[0]-left,b[1]-top].map(n=>n.toFixed(1))).join(';');
 if(!rims.has(key)){
  const sheet=()=>{const tile=document.createElement('canvas');tile.width=Math.ceil((wide+2*gap)*Q);tile.height=Math.ceil((high+2*gap)*Q);return [tile,tile.getContext('2d')]};
  const [body,a]=sheet();sites.forEach((s,n)=>{const [x,y,w,h]=boxes[n];a.drawImage(s.sprite.image,(x-left+gap)*Q,(y-top+gap)*Q,w*Q,h*Q)});
  const [cream,b]=sheet();b.drawImage(body,0,0);b.globalCompositeOperation='source-in';b.fillStyle='#fff3cf';b.fillRect(0,0,cream.width,cream.height);
  const [tile,c]=sheet();c.shadowColor='#ffe6a0';c.shadowBlur=Q*1.6;c.drawImage(cream,0,0);c.shadowBlur=0;c.shadowColor='transparent';
  for(let n=0;n<16;n++)c.drawImage(cream,Q*.85*Math.cos(n*Math.PI/8),Q*.85*Math.sin(n*Math.PI/8));
  c.globalCompositeOperation='destination-out';c.drawImage(body,0,0);c.drawImage(body,0,0);
  if(rims.size>120)rims.clear();
  rims.set(key,tile.toDataURL())
 }
 const {K}=live;return {image:rims.get(key),x:(left-gap)/S,y:(top-gap)/(S*K),width:(wide+2*gap)/S,height:(high+2*gap)/(S*K)}
}
// Корабль под точкой карты (в точках рисунка): середина картинки, без пустых углов.
const hit=(s,u,v)=>{const [x,y,w,h]=box(s);return Math.hypot((u-x-w/2)/(w*.42),(v-y-h*.52)/(h*.46))<1};
// Далеко ли точка от середины фигуры отряда или полка: меньше 1 — попали; pad — запас вокруг.
const reach=(s,u,v,pad=0)=>{const [x,y,w,h]=box(s);return Math.hypot((u-x-w/2)/(Math.max(w*.42,.2*S)+pad),(v-y-h/2)/(h*.5+pad))};
// Клюз — откуда у корабля идёт якорный канат: доли ширины и высоты картинки. Все корабли смотрят вправо.
const BOW={carrack:[.82,.79],clipper:[.84,.88],fluyte:[.84,.81],frigate:[.81,.86],galleon:[.78,.84],indiaman:[.82,.87],ironclad:[.92,.84],raider:[.9,.92],shipOfTheLine:[.82,.85],sloop:[.67,.83],steamship:[.79,.84],trader:[.83,.84]};
// Где стоит: подставка или ватерлиния корабля, у корабля ещё и клюз (bow). Клетки.
function foot(s){
 const [x,y,w,h]=box(s),{K}=live,k=h/(.98*S);
 const [v,rx,ry]=s.kind==='fleet'?[y+h*.84,w*.42,h*.1]:[y+h-.04*S,.25*S*Math.max(.52,k),.1*S*Math.max(.52,k)];
 const bow=s.kind==='fleet'&&BOW[s.ship];
 return {x:(x+w/2)/S,y:v/(S*K),rx:rx/S,ry:ry/(S*K),flat:true,...bow&&{bow:{x:(x+w*bow[0])/S,y:(y+h*bow[1])/(S*K)}}}
}
return {shown,box,draw,portrait,frames,townGlow,houseGlow,hit,reach,foot};
}
