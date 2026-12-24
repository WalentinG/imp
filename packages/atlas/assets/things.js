'use strict';
// Предметы партии на карте вместо значков: флаг, вымпел с числом, руда, межевой столб, начатая стройка.
// Точка 0,0 — середина предмета, рост около 20–30 точек при клетке 64. Свет сверху слева, тень — справа внизу.
function createThings({ctx,sprite,spriteAt,live}){
const shade=(x,y,rx,ry)=>{ctx.fillStyle='#1c120855';ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill()};
// На исходниках ткань нейтрально-белая, дерево и металл тёплые.
// Красим один раз для каждого владельца, сохраняя складки и блики.
const tinted=new Map();
function ownerSprite(kind,color){
 const name='thing-'+kind+'-'+color;
 if(tinted.has(name))return tinted.get(name);
 const src=sprite['thing-'+kind].image,image=document.createElement('canvas');
 image.width=src.width;image.height=src.height;
 const c=image.getContext('2d');
 c.fillStyle=color;c.fillRect(0,0,1,1);
 const rgb=c.getImageData(0,0,1,1).data;
 c.clearRect(0,0,1,1);c.drawImage(src,0,0);
 const frame=c.getImageData(0,0,image.width,image.height),p=frame.data;
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue;
  const light=(p[i]+p[i+1]+p[i+2])/3;
  const chroma=Math.max(p[i],p[i+1],p[i+2])-Math.min(p[i],p[i+1],p[i+2]);
  const cloth=Math.max(0,Math.min(1,(48-chroma)/28,(light-45)/45));
  // У вымпела подол темнее подставки полка того же цвета.
  const y=Math.floor(i/4/image.width)/image.height;
  const fold=kind==="pennant"?1-.36*Math.min(1,Math.max(0,(y-.19)/.18)):1;
  for(let j=0;j<3;j++){
   const tone=rgb[j]*Math.min(1,light/211)+Math.max(0,light-211)*1.25;
   p[i+j]+=(tone*fold-p[i+j])*cloth
  }
 }
 c.putImageData(frame,0,0);
 const item={name,image};tinted.set(name,item);return item
}
function marker(kind,color,k,x,y,w,h){
 ctx.drawImage(spriteAt(ownerSprite(kind,color),w*k*live.zoom*live.dpr),x,y,w,h)
}
function stake(color,k=1){
 shade(1,9,6,1.8);marker('stake',color,k,-3.5,-11,15,21)
}
function flag(color,k=1){
 shade(-4,9.5,4,1.4);marker('flag',color,k,-7,-13,17,23)
}
// Вымпел полков и кораблей; один — без числа.
function pennant(color,count,k=1){
 marker('pennant',color,k,-8.5,-13,19,22.5);
 if(!(count>1))return;
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 9px sans-serif';ctx.strokeStyle='#000c';ctx.lineWidth=2.2;
 ctx.strokeText(count,-.6,-5.3,10);
 ctx.fillStyle='#fff';ctx.fillText(count,-.6,-5.3,10);ctx.restore()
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
// Размер ограничен прежним рисунком, низ остаётся на прежней высоте.
function drawWork(name,width,height,bottom,k){
 const item=sprite['thing-'+name],img=item.image;
 const scale=Math.min(width/img.width,height/img.height);
 const w=img.width*scale,h=img.height*scale;
 ctx.drawImage(spriteAt(item,w*k*live.zoom*live.dpr),-w/2,bottom-h,w,h)
}
const WORKS={
 level,
 road(k){shade(0,8,13,3);drawWork('roadwork',28,24,8,k)},
 port(k){shade(0,8,13,3);drawWork('portwork',27,21,10,k)},
 prospect(k){shade(1,8.500,13,3);drawWork('camp',27,21,10,k)}
};
function scaffold(k){
 shade(0,12,15,3.500);
 drawWork('scaffold',28,32,14,k)
}
// Леса начатой постройки: место и размер домика, 0,0 — середина низа.
function level(k){
 shade(1,-.5,8,2);
 drawWork('scaffold',16,19,1,k)
}
const work=(kind,k=1)=>(WORKS[kind==='rail'?'road':kind]||scaffold)(k);
return {flag,pennant,ore,stake,work};
}
