'use strict';
// Корабли и отряды знаков картинками: корабль — сильнейший во флоте, отряд — на подставке цвета державы.
// Издали картинку не прочесть: там signs.js рисует простой знак.
function createFigures({ctx,S,sprite,spriteAt,live}){
const NEAR=.375; // корабль от 36 точек экрана
const imageOf=s=>sprite[s.kind==='fleet'?'ship-'+s.ship:s.kind==='unit'?'unit-'+s.unit:''];
const shown=(s,zoom)=>zoom>=NEAR&&!!imageOf(s);
// Отряд со светлой каймой, с приказом — серый. Копия одна на каждый размер картинки; поля шириной в EDGE высоты.
const EDGE=.04,copies={plain:new WeakMap(),grey:new WeakMap(),ship:new WeakMap(),bare:new WeakMap()};
function edged(source,look){
 const known=copies[look];
 if(known.has(source))return known.get(source);
 const gap=look==='ship'||look==='bare'?0:Math.round(source.height*EDGE),r=source.height*.013;
 const layer=()=>{const tile=document.createElement('canvas');tile.width=source.width+2*gap;tile.height=source.height+2*gap;return [tile,tile.getContext('2d')]};
 const [shape,a]=layer();a.drawImage(source,gap,gap);
 a.globalCompositeOperation='source-in';a.fillStyle='#fff4d6';a.fillRect(0,0,shape.width,shape.height);
 const [figure,b]=layer();b.drawImage(source,gap,gap);
 if(look==='grey'||look==='ship'){
  const pixels=b.getImageData(0,0,figure.width,figure.height),rgba=pixels.data;
  for(let j=0;j<rgba.length;j+=4)rgba[j]=rgba[j+1]=rgba[j+2]=75+.6*(.3*rgba[j]+.59*rgba[j+1]+.11*rgba[j+2]);
  b.putImageData(pixels,0,0)
 }
 if(look==='ship'||look==='bare'){known.set(source,figure);return figure} // корабль с приказом: серый, без каймы
 const [tile,c]=layer();
 for(let n=0;n<12;n++)c.drawImage(shape,r*Math.cos(n*Math.PI/6),r*Math.sin(n*Math.PI/6));
 c.drawImage(figure,0,0);known.set(source,tile);return tile
}
// Прямоугольник картинки: [левый край, верх, ширина, высота].
function box(s){
 const {image}=imageOf(s),{K}=live;
 if(s.kind==='fleet'){
  const w=SHIP_WIDTH*S,h=w*image.height/image.width;
  return [s.berth[0]*S-w/2,s.berth[1]*S*K-h*.87,w,h]
 }
 const h=s.small?.8*S:.98*S,w=h*image.width/image.height;
 return [(s.x+(s.y&1)/2+.5+s.dx)*S-w/2,(s.y+.5)*S*K+.27*S-h,w,h]
}
function base(x,y,color){ // подставка
 ctx.beginPath();ctx.ellipse(x,y,.25*S,.1*S,0,0,7);
 ctx.lineWidth=4;ctx.strokeStyle='#1c1710';ctx.stroke();
 ctx.lineWidth=2;ctx.strokeStyle='#fff8e4';ctx.stroke();
 ctx.fillStyle=color;ctx.fill()
}
function draw(s){
 const [x,y,w,h]=box(s),{zoom,dpr}=live,image=spriteAt(imageOf(s),w*zoom*dpr);
 if(s.kind==='fleet'){ctx.drawImage(s.ordered?edged(image,'ship'):image,x,y,w,h);return}
 base(x+w/2,y+h-.04*S,s.color);
 const tile=edged(image,s.ordered?'grey':'plain'),gx=w*(tile.width/image.width-1)/2,gy=h*(tile.height/image.height-1)/2;
 ctx.drawImage(tile,x-gx,y-gy,w+2*gx,h+2*gy)
}
// Выбранный отряд или корабль для слоя страницы: крупнее, с золотой обводкой и сиянием. Размеры — в клетках, низ фигуры на прежнем месте.
const GROW=1.4,HIGH=240,portraits=new Map();
function portrait(s){
 if(!imageOf(s))return null;
 const ship=s.kind==='fleet',{image:full}=imageOf(s),[x,y,w,h]=box(s),key=[ship?s.ship:s.unit,s.ordered?'':s.color,!!s.ordered].join('/');
 const gap=HIGH*.14,wide=HIGH*full.width/full.height;
 if(!portraits.has(key)){
  const layer=()=>{const tile=document.createElement('canvas');tile.width=Math.ceil(wide+2*gap);tile.height=Math.ceil(HIGH+2*gap);return [tile,tile.getContext('2d')]};
  const figure=edged(full,ship?(s.ordered?'ship':'bare'):s.ordered?'grey':'plain'),ex=(figure.width/full.width-1)/2*wide,ey=(figure.height/full.height-1)/2*HIGH;
  const [body,a]=layer();
  if(!ship){ // подставка цвета державы, как на карте
   a.beginPath();a.ellipse(gap+wide/2,gap+HIGH*.96,HIGH*.255,HIGH*.1,0,0,7);a.fillStyle=s.color;a.fill();a.lineWidth=HIGH*.02;a.strokeStyle='#fff8e4';a.stroke()
  }
  a.drawImage(figure,gap-ex,gap-ey,wide+2*ex,HIGH+2*ey);
  const [gold,b]=layer();b.drawImage(body,0,0);b.globalCompositeOperation='source-in';b.fillStyle='#ffd23f';b.fillRect(0,0,gold.width,gold.height);
  const [tile,c]=layer();
  c.shadowColor='#ffe680';c.shadowBlur=gap*.75;
  for(let n=0;n<3;n++)c.drawImage(gold,0,0);
  c.shadowBlur=0;c.shadowColor='transparent';
  for(let n=0;n<16;n++)c.drawImage(gold,HIGH*.022*Math.cos(n*Math.PI/8),HIGH*.022*Math.sin(n*Math.PI/8));
  c.drawImage(body,0,0);portraits.set(key,tile.toDataURL())
 }
 const k=GROW*h/HIGH,W=(wide+2*gap)*k,H=(HIGH+2*gap)*k,{K}=live;
 return {image:portraits.get(key),x:(x+w/2-W/2)/S,y:(y+h+gap*k-H)/(S*K),width:W/S,height:H/(S*K)}
}
return {shown,box,draw,portrait};
}
