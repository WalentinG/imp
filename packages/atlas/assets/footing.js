'use strict';
// Земля под домиками: ряд одной клетки стоит на общей утоптанной полосе, у стен — узкая тень.
// Ряд: {cell,kind,left,right,base,top,feet} в точках рисунка; base — линия низа стен, top — крыши, feet — низ каждого домика [u,v,ширина].
let houseRows=[]
function groupHouses(sites){
 const rows=new Map()
 for(const {cell,u,v,w,layer,sprite} of sites){
  if(layer!==3)continue
  const key=cell.join(),row=rows.get(key)??{cell,kind:sprite.type,left:Infinity,right:-Infinity,base:-Infinity,top:Infinity,feet:[]}
  row.left=Math.min(row.left,u-w/2);row.right=Math.max(row.right,u+w/2)
  row.base=Math.max(row.base,v);row.top=Math.min(row.top,v-w*.9);row.feet.push([u,v,w])
  rows.set(key,row)
 }
 return [...rows.values()]
}
function createFooting({ctx,clamp,smooth,randomField}){
// Краска полосы: земля своей клетки, но суше и светлее; stones — каменная осыпь.
const TRODDEN=[206,176,116],GROUND={
 g:[204,166,100],F:[196,170,108],s:[202,174,112],p:TRODDEN,h:TRODDEN,r:TRODDEN,w:[196,170,120],
 b:[160,150,130],M:[158,152,140],d:[214,184,128],n:[176,172,150]
},STONES='bM'
const SCALE=3,EDGE=9,HIGH=15 // точек картинки в точке рисунка; поля; полувысота картинки
const {rand,noise}=randomField(517),tiles=new Map()
// Пиксельная картинка вокруг 0,0: paint(x,y) → [r,g,b,a от 0 до 1].
function plate(key,half,paint){
 if(tiles.has(key))return tiles.get(key)
 const image=document.createElement('canvas');image.width=2*Math.ceil(half*SCALE);image.height=2*HIGH*SCALE
 const c=image.getContext('2d'),frame=c.createImageData(image.width,image.height),p=frame.data
 for(let j=0,k=0;j<image.height;j++)for(let i=0;i<image.width;i++,k+=4){
  const [r,g,b,a]=paint((i+.5-image.width/2)/SCALE,(j+.5)/SCALE-HIGH)
  p[k]=r;p[k+1]=g;p[k+2]=b;p[k+3]=255*a
 }
 c.putImageData(frame,0,0)
 const made={image,w:image.width/SCALE,h:2*HIGH};tiles.set(key,made);return made
}
const put=({image,w,h},u,v)=>ctx.drawImage(image,u-w/2,v-h/2,w,h)
// Плотность полосы: 1 внутри, рваный мягкий край; grow — насколько шире.
function cover(x,y,half,n,grow){
 const d=Math.hypot(Math.max(0,Math.abs(x)-half+4)/(8+grow),y/(7.4+grow))
 return smooth(clamp((1.08-d+.34*noise(x,y*1.6,5,n)+.24*noise(x,y,1.7,n))*2.2))
}
function strip(row){
 const half=(row.right-row.left)/2,n=(row.cell[0]*3+row.cell[1])%4,rocky=STONES.includes(row.kind),tone=GROUND[row.kind]??TRODDEN
 const key=[row.feet.length,n].join()
 return {
  bare:plate('bare'+key,half+EDGE,(x,y)=>[0,0,0,cover(x,y,half,n,2.6)]),
  soil:plate(row.kind+key,half+EDGE,(x,y)=>{
   const i=Math.floor(x/1.5+.5*(Math.floor(y/1.1)&1)),j=Math.floor(y/1.1),stone=rocky&&rand(i,j,n)>.62
   const grain=11*noise(x,y*1.5,3.2,n+9)+9*(rand(Math.floor(x*2),Math.floor(y*2),n)-.5)+(stone?46*(rand(i,j,n+5)-.35)-14*(y/1.1-j-.5):0)
   return [...tone.map(v=>v+grain),(rocky?.85:.92)*cover(x,y,half,n,0)]
  })
 }
}
// Сперва полоса стирает нарисованное под собой — поле с забором, склон, береговые камни, — потом ложится на открывшуюся землю.
function draw(rows,visible){
 for(const row of rows){
  const u=(row.left+row.right)/2,v=row.base-.5
  if(!visible(u,v))continue
  const {bare,soil}=strip(row)
  ctx.save();ctx.globalCompositeOperation='destination-out';put(bare,u,v);ctx.restore()
  put(soil,u,v)
  for(const foot of row.feet)shade(...foot)
 }
}
// Тень домика: тёмная кайма вокруг подошвы и короткий косяк вправо-вниз.
function shade(u,v,width){
 const near=(x,y,ax,ay,bx,by,r)=>{
  const t=clamp(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2))
  return smooth(clamp(1-Math.hypot(x-ax-t*(bx-ax),(y-ay-t*(by-ay))*1.4)/r))
 }
 put(plate('shade'+width,width*.5+EDGE,(x,y)=>[24,18,8,Math.max(.7*near(x,y,-.27*width,-2.6,.29*width,-2.6,5.6),.5*near(x,y,.2*width,-2,.62*width,1.2,5.4))]),u,v)
}
return {draw}
}
