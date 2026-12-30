'use strict';
// Города: доводка стен, контактная тень, поправки посадки.
function createTowns({sprite,clamp,smooth}){
// Recover the visible wall base and exclude background left inside the atlas cutout.
// Coordinates are sprite-local, independent of the town's map position.
// Поправки размера и посадки городов на карте.
const TOWN={capital:{widen:1.015,drop:.055},town:{widen:1.035,drop:0}}
const silhouettesForTown=new Map()
// Local coordinates on the existing island. Bake masonry and quays once,
// before generating contact shadows and the reduced zoom levels.
function lakeDistrict(c,w,h){
 c.save();c.scale(w/520,h/446)
 function poly(fill,...p){
  c.beginPath()
  for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
  c.closePath();c.fillStyle=fill;c.fill()
 }
 function stroke(col,size,...p){
  c.beginPath()
  for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
  c.strokeStyle=col;c.lineWidth=size;c.stroke()
 }
 function block(x,y,a,b,d){
  poly('#6c3922',x+a,y,x+a+d,y-d*.53,x+a+d,y-b-d*.53,x+a,y-b)
  poly('#efd29a',x,y,x+a,y,x+a,y-b,x,y-b)
  poly('#ffc581',x,y-b,x+d,y-b-d*.53,x+a+d,y-b-d*.53,x+a,y-b)
  poly('#ac3821',x+2,y-b,x+d,y-b-d*.53+2,x+a+d-3,y-b-d*.53+2,x+a-2,y-b+1)
  stroke('#932718',2,x,y-b+2,x+a,y-b+2,x+a+d,y-b-d*.53+2)
  c.fillStyle='#421918'
  for(let i=3;i<a-2;i+=6)c.fillRect(x+i,y-b*.65,3,b*.65)
  stroke('#612a16a0',1.5,x,y-b+4,x+a,y-b+4)
  stroke('#fff3c5',1.4,x,y-b,x+a,y-b)
 }
 // Narrow stepped quays frame the canals between the residential compounds.
 for(const p of [[191,270,211,229,242,212,258,180],[302,323,325,279,309,259,330,222],[374,221,404,203,444,198]]){
  stroke('#74522d',15,...p);stroke('#dfb477',12,...p)
  stroke('#123c39',9,...p);stroke('#117074',6,...p);stroke('#589b82',1,...p)
 }
 for(const [x,y] of [[213,262],[234,247],[258,224],[337,277],[362,285],[346,252],[389,248],[413,254],[117,136],[87,153],[409,139],[432,174],[155,107],[188,118],[244,293],[270,301]]){
  block(x,y,17+3*Math.sin(x),11+2*Math.cos(y),10)
 }
 for(const [x,y] of [[227,222],[319,289],[409,202]]){
  stroke('#50301e',8,x-10,y-1,x+11,y+3);stroke('#e6bf82',5,x-10,y-3,x+11,y+1)
 }
 for(const [x,y] of [[109,110],[191,92],[205,94],[369,103],[397,149],[441,200],[321,234],[215,278],[288,299],[120,229],[99,238],[380,290],[364,154],[246,196],[267,196],[174,238],[233,310],[301,326]]){
  for(let j=0;j<3;j++){
   const a=x+j*6,b=y+Math.sin(x+j)*5,t=13+8*Math.sin(a)
   poly('#1a300f',a-5,b,a,b-t,a+5,b,a,b+2)
   poly('#7b8d24',a-4,b-2,a,b-t,a,b-5)
  }
 }
 // Twin neighbourhood shrines, set back behind their stair landings.
 function shrine(x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale)
  poly('#27170888',-41,0,20,7,67,-5,48,-21,0,-17)
  for(let j=0;j<4;j++){
   const a=40-6*j,b=-10*j
   poly('#6e3b24',a-15,b+5,a+9,b-8,a+4,b-18,a-21,b-6)
   poly('#e5bf8b',-a,b,a-15,b+5,a-21,b-6,-a+5,b-11)
   stroke('#fff2c2',2,-a+4,b-10,a-20,b-5,a+4,b-17)
   stroke(j%2?'#ab3820':'#8e593a',2,-a,b,a-15,b+5,a+9,b-8)
  }
  poly('#ffedc9',-25,4,-10,-42,4,-40,-5,6)
  for(let j=0;j<12;j++)stroke('#925e3d',1.7,-22+j*1.21,3-j*3.7,-8+j*.84,4-j*3.7)
  block(-13,-40,19,17,10)
  stroke('#a72c18',4,-13,-57,6,-57,15,-62)
  stroke('#ffe0ae',2,-14,-60,5,-60,15,-65)
  c.restore()
 }
 shrine(127,183,.92);shrine(394,209,.88)
 // The sanctuary has a sunlit western stair and a recessed eastern wall.
 for(let k=0;k<5;k++){
  const y=134-k*17,l=219+k*9,m=296+k*2,z=366-k*9
  poly('#563426',l,y,m,y+9,z,y-20,z-6,y-36,m,y-8,l+7,y-17)
  poly('#e1b985',l,y-3,m,y+6,m-1,y-8,l+6,y-17)
  poly('#946543',m,y+6,z,y-23,z-7,y-37,m-1,y-8)
  stroke('#fff0bb',2,l+4,y-15,m,y-6,z-6,y-35)
  stroke(k%2?'#aa3921':'#924e2a',2.6,l,y-3,m,y+6,z,y-23)
  stroke('#4a251abd',3,m,y-3,z-6,y-32)
  for(let j=1;j<7;j++){
   const t=(j-.46*(k%2))/7
   stroke('#70432b88',.95,m+(z-m)*t,y+1-29*t,m+(z-m)*t-3,y-7-29*t)
   stroke('#a1744e82',1,l+(m-l)*t,y-4+9*t,l+(m-l)*t+2,y-15+9*t)
  }
 }
 poly('#fbe1af',251,53,299,58,333,43,284,38)
 for(const x of [255,285]){
  block(x,53,22,25,12)
  block(x+2,28,18,13,10)
  stroke('#a22e16',4,x,33,x+22,33,x+33,27)
  stroke('#fff6cd',2,x,31,x+22,31,x+33,25)
  c.fillStyle='#391c13';c.fillRect(x+7,39,8,14)
  for(let j=0;j<4;j++)stroke('#fff2c3',2,x+3+j*6,15,x+3+j*6,9)
 }
 poly('#f9db9d',229,147,260,52,298,57,278,154)
 poly('#8c5936',235,147,265,54,292,57,272,152)
 for(let k=0;k<27;k++){
  const t=k/27
  stroke('#efce98',1.8,235+30*t,147-93*t,272+20*t,152-95*t)
 }
 stroke('#fff1bc',2,230,147,261,52);stroke('#653123',3,279,154,299,57)
 // Raised processional street over the front canal.
 stroke('#4d301e',18,198,305,222,264,235,234)
 stroke('#f4d39a',14,197,304,221,263,234,233)
 stroke('#bd8852',9,197,304,221,263,234,233)
 for(let j=0;j<10;j++)stroke('#805431',1.3,193+j*2.4,302-j*4,201+j*2.4,307-j*4)
 block(177,304,15,17,8);block(206,313,15,17,8)
 // Break up long faces with fine stone grain at the source resolution.
 c.restore()
 const patch=c.getImageData(0,0,w,h),pixels=patch.data
 for(let y=0;y<h*.35;y++)for(let x=Math.floor(.41*w);x<.72*w;x++){
  const i=4*(y*w+x)
  if(pixels[i+3]<200)continue
  const grain=13*Math.sin(317*x+237*y)+7*Math.cos(31*x-14*y)
  for(let j=0;j<3;j++)pixels[i+j]+=grain
 }
 c.putImageData(patch,0,0)
}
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
  // Sun catches the limestone facades above the Maya canopy.
  const limestone=s.name.startsWith('nw-temple-')&&s.name.endsWith('-2')
   ? clamp((raw[k]-raw[k+2]-3)/19)*clamp((raw[k]-58)/70):0
  const light=1.08+.32*limestone-.14*x/w-.085*smooth(clamp((y/h-.69)/.22))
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
 if(LAKE_TOWNS.has(s.name))lakeDistrict(c,w,h)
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
  if(LAKE_TOWNS.has(s.name))s.mapScale=1.18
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
