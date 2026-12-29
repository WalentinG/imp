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
const STONES='bM' // у скал перед стеной камни вместо травы
const SCALE=3,EDGE=25,HIGH=34 // точек картинки в точке рисунка; поля; полувысота картинки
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
// Расстояние до подошв домиков в долях ширины двора: 0 у стен, 1 у края. Двор повторяет раскладку — ряд, лесенку, квадрат.
function reach(x,y,feet){
 let best=Infinity
 for(const [a,b,w] of feet)best=Math.min(best,Math.hypot(Math.max(0,Math.abs(x-a)-w*.36)/10,Math.max(0,Math.abs(y-b+2)-2.5)/7))
 return best
}
// Двор по местности: у каждой постройки своё простое основание. Одно покрытие, мягкий край, без каменной рамки.
// лес и болото — дощатый настил, пашня — земля в соломе, луг — утоптанная земля, холмы и горы — плоский камень,
// выгон — песок, угольная печь — зола. Новый Свет: пряности — настил, пустыня — камень, прочее — земля.
const YARD={
 F:['planks',[172,128,76]],w:['planks',[142,118,84]],i:['planks',[186,142,92]],n:['planks',[150,130,106]],
 g:['straw',[142,108,62]],p:['earth',[152,122,76]],r:['earth',[208,184,132]],s:['ash',[84,76,66]],
 h:['slabs',[158,152,132]],b:['slabs',[146,138,124]],M:['slabs',[146,140,130]],d:['slabs',[212,180,126]],
 u:['earth',[168,118,78]],t:['earth',[140,108,68]],c:['earth',[176,146,98]]
}
const PAINT={
 // Доски вдоль стены; ряд сдвинут, у каждой доски свой тон, шов тёмный.
 planks(x,y,n){
  const j=Math.floor(y/1.7),along=x+9*rand(j,n,71),i=Math.floor(along/8),t=y/1.7-j,end=along/8-i
  return (rand(i,j,n+72)-.5)*34+7*noise(x*.6,y*4,1,n+73)-(t>.8||end<.05?52:0)+(t<.2?12:0)
 },
 straw:(x,y,n)=>9*noise(x,y,3,n)+(noise(x+y*1.6,y*3-x*.4,.8,n+74)>.25?30:0),
 earth:(x,y,n)=>11*noise(x,y*1.5,3.2,n)+7*(rand(Math.floor(x*2),Math.floor(y*2),n)-.5),
 ash:(x,y,n)=>14*noise(x,y*1.5,2.4,n)+(rand(Math.floor(x*1.6),Math.floor(y*1.8),n)>.93?34:0),
 // Крупные плоские камни вровень с землёй.
 slabs(x,y,n){
  const i=Math.floor(x/4),j=Math.floor(y/2.6);let near=9,next=9,tone=0
  for(let b=j-1;b<=j+1;b++)for(let a=i-1;a<=i+1;a++){
   const d=Math.hypot(x/4-a-.2-.6*rand(a,b,n+61),y/2.6-b-.2-.6*rand(a,b,n+62))
   if(d<near){next=near;near=d;tone=rand(a,b,n+63)}else if(d<next)next=d
  }
  return (tone-.5)*26-34*(1-smooth(clamp((next-near)*5)))+5*noise(x,y,1.2,n)
 }
}
function strip(row){
 const u=(row.left+row.right)/2,v=row.base,feet=row.feet.map(([a,b,w])=>[a-u,b-v,w].map(q=>Math.round(q*10)/10))
 const half=(row.right-row.left)/2,n=(row.cell[0]*3+row.cell[1])%2,[cloth,tone]=YARD[row.kind]??YARD.p,key=[feet.join(';'),n].join()
 // Настил и камень кончаются чётко, земля сходит в траву рвано.
 const hard=cloth==='planks'||cloth==='slabs',edge=hard?.72:.92,sharp=hard?9:2.6
 const cover=(x,y)=>{
  const wave=cloth==='planks'?.2*(rand(Math.floor(y/1.7),x>0?1:0,n+75)-.5):cloth==='slabs'?.16*noise(x,y,3.4,n+7):.34*noise(x,y*1.5,6,n)+.2*noise(x,y,2.2,n)
  return smooth(clamp((edge-reach(x,y,feet)-wave)*sharp+.5))
 }
 return {
  bare:plate('bare'+cloth+key,half+15,(x,y)=>[0,0,0,cover(x,y)]),
  // Тень вокруг двора и сам двор — одной картинкой: на кадр уходит один рисунок вместо двух.
  soil:plate(row.kind+key,half+EDGE,(x,y)=>{
   const a=cover(x,y),halo=.4*smooth(clamp((2-reach(x,y,feet))/1.3))*(1-a),top=(hard?1:.9)*a,all=top+halo*(1-top)
   if(!all)return [0,0,0,0]
   const shade=top&&PAINT[cloth](x,y,n)+12*clamp(-(x/half+y/9)*.5,1)
   return [...tone.map((c,m)=>(top*(c+shade)+(all-top)*[18,24,6][m])/all),all]
  })
 }
}
// Сперва полоса стирает нарисованное под собой — поле с забором, склон, береговые камни, — потом ложится на открывшуюся землю.
function draw(rows,visible){
 for(const row of rows){
  const u=(row.left+row.right)/2,v=row.base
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
 const alpha=p.getImageData(0,0,q,q).data,rocky=STONES.includes(kind),[,tone]=YARD[kind]??YARD.p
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
