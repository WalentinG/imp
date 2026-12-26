'use strict';
// Земля под домиками: ряд одной клетки стоит на общей утоптанной полосе, у стен — узкая тень.
// Ряд: {cell,kind,left,right,base,top,feet} в точках рисунка; base — линия низа стен, top — крыши, feet — низ каждого домика [u,v,ширина], sites — сами домики.
let houseRows=[]
function groupHouses(sites){
 const rows=new Map()
 for(const site of sites){
  const {cell,u,v,w,layer,sprite}=site
  if(layer!==3)continue
  const key=cell.join(),row=rows.get(key)??{cell,kind:sprite.type,left:Infinity,right:-Infinity,base:-Infinity,top:Infinity,feet:[],sites:[]}
  row.left=Math.min(row.left,u-w/2);row.right=Math.max(row.right,u+w/2)
  row.base=Math.max(row.base,v);row.top=Math.min(row.top,v-w*.9);row.feet.push([u,v,w]);row.sites.push(site)
  rows.set(key,row)
 }
 return [...rows.values()]
}
function createFooting({ctx,castShadow,clamp,smooth,randomField}){
// Краска полосы: земля своей клетки, но суше и светлее; stones — каменная осыпь.
const TRODDEN=[178,156,98],GROUND={
 g:[190,158,98],F:[166,148,92],s:[176,156,98],p:TRODDEN,h:TRODDEN,r:TRODDEN,w:[196,170,120],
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
   return [...tone.map(v=>v+grain),(rocky?.8:.62+.3*noise(x,y*1.4,4.5,n+3))*cover(x,y,half,n,0)]
  })
 }
}
// Сперва полоса стирает нарисованное под собой — поле с забором, склон, береговые камни, — потом ложится на открывшуюся землю.
function draw(rows,visible){
 for(const row of rows){
  const u=(row.left+row.right)/2,v=row.base-.5
  if(!visible(u,v))continue
  const {bare,soil}=strip(row)
  ctx.globalCompositeOperation='destination-out';put(bare,u,v);ctx.globalCompositeOperation='source-over'
  put(soil,u,v)
  for(const site of row.sites){
   const {u,v,w,sprite:s,light}=site,h=w*s.image.height/s.image.width
   shade(u,v,w);castShadow(s,u,v,w,h,...s.anchor,light);ctx.globalAlpha=1
  }
 }
}
// Тёмная кайма вокруг подошвы; падающую тень даёт силуэт домика (castShadow).
function shade(u,v,width){
 const near=(x,y,ax,ay,bx,by,r)=>{
  const t=clamp(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2))
  return smooth(clamp(1-Math.hypot(x-ax-t*(bx-ax),(y-ay-t*(by-ay))*1.4)/r))
 }
 put(plate('shade'+width,width*.5+EDGE,(x,y)=>[24,18,8,.75*near(x,y,-.3*width,-2.2,.34*width,-2.6,5.2)]),u,v)
}
// Перед стенами: земля заходит на низ стены, из неё растёт трава, на скале лежат камни — дом стоит в земле, а не на ней.
// Линия низа берётся с картинки домика; скаты крыши (верхние две трети) не трогаем.
const GRASS=['#46602a','#5a7530','#6f8638','#3a5122'],STRAW=['#86753a','#a08a48','#6a7a36','#5a6430'],ROCKS=['#6f6a60','#8f897c','#aaa395']
function front(s,kind,n,w){
 const h=w*s.image.height/s.image.width,key='front'+s.name+kind+n
 if(tiles.has(key))return tiles.get(key)
 const pad=4,k=5,image=document.createElement('canvas');image.width=Math.ceil((w+2*pad)*k);image.height=Math.ceil((h+2*pad)*k)
 const c=image.getContext('2d'),probe=document.createElement('canvas'),q=48;probe.width=probe.height=q
 const p=probe.getContext('2d');p.drawImage(s.image,0,0,q,q)
 const alpha=p.getImageData(0,0,q,q).data,rocky=STONES.includes(kind),tone=GROUND[kind]??TRODDEN
 c.scale(k,k);c.translate(pad,pad);c.lineCap='round'
 for(let i=0;i<q;i++){
  let j=q-1;while(j>0&&alpha[4*(j*q+i)+3]<150)j--
  if(j<q*.64)continue
  const x=(i+.5)/q*w,y=(j+1)/q*h,r=m=>rand(i,m,n+31)
  c.fillStyle=`rgba(${tone.map(v=>v*.8|0)},.8)`;c.beginPath();c.ellipse(x,y+.25,.55+.5*r(1),.3+.65*r(2),0,0,7);c.fill()
  if(noise(x,y,2.6,n+40)<-.12)continue // трава пучками, а не бахромой
  if(rocky){
   if(r(3)<.5)continue
   const a=.45+.75*r(4);c.fillStyle='#3a352c';c.beginPath();c.ellipse(x+.2,y+.5,a,a*.62,0,0,7);c.fill()
   c.fillStyle=ROCKS[3*r(5)|0];c.beginPath();c.ellipse(x,y+.2,a*.9,a*.55,0,0,7);c.fill();continue
  }
  for(let b=0;b<2;b++){
   const X=x+r(6+b)-.5,Y=y+.5+.5*r(8+b),tall=.7+1.3*r(10+b)
   c.strokeStyle=(kind==='g'?STRAW:GRASS)[4*r(12+b)|0];c.lineWidth=.34
   c.beginPath();c.moveTo(X,Y);c.quadraticCurveTo(X,Y-tall*.6,X+(r(14+b)-.5)*1.7,Y-tall);c.stroke()
  }
 }
 const made={image,w:w+2*pad,h:h+2*pad,pad};tiles.set(key,made);return made
}
function drawFront({sprite:s,cell,u,v,w}){
 const h=w*s.image.height/s.image.width,{image,pad,...size}=front(s,s.type,(cell[0]*5+cell[1]*3+Math.round(u))&3,w)
 ctx.drawImage(image,u-w*s.anchor[0]-pad,v-h*s.anchor[1]-pad,size.w,size.h)
}
return {draw,drawFront}
}
