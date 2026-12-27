'use strict';
// Города: доводка стен, контактная тень, поправки посадки.
function createTowns({sprite,clamp,smooth}){
// Recover the visible wall base and exclude background left inside the atlas cutout.
// Coordinates are sprite-local, independent of the town's map position.
// Поправки размера и посадки городов на карте.
const TOWN={capital:{widen:1.015,drop:.055},town:{widen:1.035,drop:0}}
const silhouettesForTown=new Map()
function finishTown(s){
 const src=s.image,tile=document.createElement('canvas')
 const w=tile.width=src.width,h=tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const frame=c.getImageData(0,0,w,h),d=frame.data,raw=d.slice()
 // Restrict relief sharpening to opaque masonry and roof details.
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const k=4*(y*w+x)
  if(raw[k+3]<215)continue
  // Separate terracotta from stone. Warm sun catches the upper edges
  // of cornices, leaving the recesses immediately below in shade.
  const roof=clamp((raw[k]-raw[k+1]-30)/50)
  const edge=clamp((raw[k+4*w+1]-raw[k-4*w+1])*.13,-8,8)
  // Patchy grass and exposed soil on the Inca terraces, below the masonry.
  const turf=s.name==="nw-stone-capital-1"&&y>h*.42
   ? clamp((raw[k+1]-raw[k]+6)/22)*clamp((raw[k+1]-raw[k+2]-20)/42):0
  const soil=turf*(.54+.23*Math.sin(43*x/w+11*y/h)+.16*Math.cos(56*y/h-17*x/w)+.18*Math.sin(x*17+y*43))
  const light=1.08-.14*x/w-.085*smooth(clamp((y/h-.69)/.22))
  for(let n=0;n<3;n++){
   const i=k+n
   const avg=(raw[i-8]+raw[i+8]+raw[i-8*w]+raw[i+8*w])*.25
   const relief=clamp((raw[i]-avg)*.47,-19,19)
   d[i]=(raw[i]+relief+(raw[i]-108)*.073+edge*.59+soil*[-19,-32,8][n]+roof*[7,-3,-6][n])*light
  }
 }
 // Break up the straight cut at the foot of each wall. Follow the
 // alpha contour so tower roofs and openings retain their sharp edges.
 for(let x=0;x<w;x++){
  let y=h-1
  while(y>h*.54&&raw[4*(y*w+x)+3]<96)y--
  const depth=h*(.026+.012*Math.sin(x*.71)+.006*Math.sin(x*.16))
  for(let n=0;y>h*.54&&n<depth;n++){
   const i=4*((y-n)*w+x)
   d[i+3]*=smooth(n/depth)
  }
 }
 // Feather the lake into surrounding ground without clipping the central pyramid.
 if(LAKE_TOWNS.has(s.name)){
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const r=Math.hypot(x/w-.5,y/h-.5)
   const k=4*(y*w+x)
   const water=d[k+1]>d[k]*1.14&&d[k+2]>d[k]*1.09
   if(water){
    d[k]*=.43;d[k+1]*=1.06;d[k+2]*=1.17
   }
   else{
    const stone=clamp((d[k+1]-32)/96)
    d[k]=d[k]*1.17+stone*26
    d[k+1]=d[k+1]*1.14+stone*18
    d[k+2]=d[k+2]*1.1+stone*12
   }
   // Feather water into the lagoon, preserving the temple against the sky.
   const temple=smooth(clamp((.19-Math.abs(x/w-.5))/.105))*smooth(clamp((.39-y/h)/.16))
   const fade=smooth(clamp((.51-r)/.13))
   const opacity=water?fade*smooth(clamp((.41-r)/.13)):fade*1.21+temple*(1-fade)*1.38
   d[k+3]=Math.min(255,d[k+3]*opacity)
  }
 }
 c.putImageData(frame,0,0)
 s.image=tile
 const contact=document.createElement('canvas')
 contact.width=w;contact.height=h
 const shadow=contact.getContext('2d')
 shadow.drawImage(tile,0,0)
 shadow.globalCompositeOperation='source-in'
 shadow.fillStyle='#201909';shadow.fillRect(0,0,w,h)
 silhouettesForTown.set(s,contact)
}
function prepareCapital(){
 const src=sprite.capital.image,tile=document.createElement('canvas');
 tile.width=540;tile.height=410;
 const c=tile.getContext('2d');c.drawImage(src,0,0,540,410);
 const rgba=c.getImageData(0,0,540,410),p=rgba.data;
 // Continue the last masonry courses along the wall's projected baseline.
 for(let x=160;x<335;x++){
  const floor=x<308?351:356;
  const bottom=x<197?348:Math.min(368,347+(x-197)*.155)+(x>228&&x<270?5:0);
  for(let y=floor;y<bottom;y++){
   const to=4*(540*y+x),from=4*(540*(floor-1-(y-floor)%6)+x);
   for(let i=0;i<3;i++)p[to+i]=p[from+i]*(1-.37*(y-floor)/(bottom-floor));
   p[to+3]=p[from+3]*clamp((bottom-y)/2)
  }
 }
 c.putImageData(rgba,0,0);
 const outline=[[30,217],[44,184],[70,178],[78,158],[124,148],[146,121],[182,116],[211,121],[210,94],[239,54],[243,25],[249,27],[249,52],[278,94],[279,135],[314,144],[315,73],[325,75],[390,97],[378,120],[389,140],[353,134],[325,116],[324,144],[402,166],[403,183],[451,205],[443,237],[463,257],[443,276],[449,343],[374,382],[280,374],[226,364],[149,343],[76,306],[34,276]];
 c.globalCompositeOperation='destination-in';c.beginPath();
 for(const [x,y] of outline)c.lineTo(x,y);
 c.closePath();c.fill();
 sprite.capital.image=tile
}
function prepare(){
 prepareCapital();
 finishTown(sprite.capital);finishTown(sprite.town);
 for(const s of Object.values(sprite)){
  const type=/^nw-.+-(capital|town)-\d+$/.exec(s.name)?.[1]
  if(!type)continue
  TOWN[s.name]={...TOWN[type],regional:true}
  s.cast='town'
  if(s.name==='nw-stone-capital-1'){s.mapScale=1.40;s.shade=.44;s.front=.41}
  finishTown(s)
 }
}
// Город узнаётся по исходному имени (`id`; экран подписывает переведённым `name`), а не по типу:
// пала страна — столица в снимке становится `town`, но картинка, размер и посадка у неё прежние.
// Поправки посадки (TOWN) и контактная тень берутся по виду картинки; ключ cityKey — для уменьшенных копий.
const capitals=new Map(Object.entries({
 Lisbon:'portugal',Madrid:'spain',London:'england',Paris:'france',Amsterdam:'holland',Stockholm:'sweden',
 Edinburgh:'alba',Bern:'bern',Bastia:'corsica',Copenhagen:'denmark',Ghent:'flanders',Genoa:'genoa'
}))
const POWERS=new Set(['portugal','spain','england','france','holland','sweden'])
const cityCache=new Map()
const WALLS={town:.8,'town-up':.92}
// Двор форта в долях рамки: наибольшие ширина и высота селения и его низ (за передней стеной), по уровням.
const YARD=[,{w:.86,h:.74,foot:.75},{w:.84,h:.72,foot:.74},{w:.8,h:.7,foot:.7}]
// Только сочетания, что есть на карте. Слои лежат в одной квадратной рамке (256 или 512; числа ниже — в точках рамки 256): уровень форта не двигает ядро.
function city(t,level,base){
 const country=capitals.get(t.id??t.name)
 if(!country&&t.type==='capital')return base
 const kind=country?'capital-'+country:t.upgraded?'town-up':'town'
 const like=country?'capital':'town'
 if(!sprite['city/'+kind]||!sprite[like])return base
 const f=Number.isInteger(level)?Math.max(0,Math.min(3,level)):0
 const cityKey=kind+'/f'+f
 if(cityCache.has(cityKey))return cityCache.get(cityKey)
 const N=sprite['city/'+kind].image.width
 const core=(c,N)=>c.drawImage(sprite['city/'+kind].image,0,0,N,N)
 return layers(cityKey,like,f,N,WALLS[kind]??1,core,kind==='town'?178:kind==='town-up'?202:POWERS.has(country)?256:222)
}
// Селение племени с фортом: те же стены, внутри — рисунок своего народа, по ширине двора.
function walled(base,level){
 const f=Math.max(0,Math.min(3,level|0)),back=sprite['city/back-f'+f]
 if(!f||!back)return base
 const cityKey=base.name+'/f'+f
 if(cityCache.has(cityKey))return cityCache.get(cityKey)
 const {image:img}=base,like=base.name.includes('-capital-')?'capital':'town'
 const core=(c,N)=>{
  const k=Math.min(YARD[f].w*N/img.width,YARD[f].h*N/img.height)
  c.drawImage(img,N/2-img.width*k/2,YARD[f].foot*N-img.height*k,img.width*k,img.height*k)
 }
 return layers(cityKey,like,f,back.image.width,1,core,like==='capital'?256:212)
}
function layers(cityKey,like,f,N,k,core,size){
 const R=N/256,image=document.createElement('canvas')
 image.width=image.height=N
 const c=image.getContext('2d')
 c.imageSmoothingQuality='high'
 // Стены нарисованы под столицу; у города меньше ядро — стены с пушками ужимаются к воротам (низ ядра, 128;203),
 // чтобы кольцо облегало дома, а не оставляло пустой двор. Ядро на месте при любом уровне.
 const wall=name=>c.drawImage(sprite['city/'+name].image,128*R*(1-k),203*R*(1-k),N*k,N*k)
 if(f)wall('back-f'+f)
 core(c,N)
 if(f){wall('front-f'+f);wall('guns-f'+f)}
 const s={...sprite[like],image,cityKey,anchor:[.5,.87],cityScale:size/256,fortLevel:f}
 const contact=document.createElement('canvas')
 contact.width=contact.height=N
 const shadow=contact.getContext('2d')
 shadow.drawImage(image,0,0)
 shadow.globalCompositeOperation='source-in'
 shadow.fillStyle='#201909';shadow.fillRect(0,0,N,N)
 silhouettesForTown.set(s,contact)
 cityCache.set(cityKey,s)
 return s
}
return {TOWN,contact:silhouettesForTown,prepare,city,walled};
}
