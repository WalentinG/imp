'use strict';
// Общие приёмы для спрайтов: уменьшенные копии, подсветка, пятно и падающая тень.
// live — текущие значения камеры и мира (zoom, dpr, K, world, active).
function createSpritePainter({ctx,clamp,SUN,live}){
// Downsample oversized assets in stages to preserve fine foliage at map scale.
const reduced=new Map();
function spriteAt(s,span){
 let image=s.image,step=0;
 while(image.width>span*2.15&&image.width>60){
  const key=(s.cityKey||s.name)+'/'+(++step);
  if(!reduced.has(key)){
   const tile=document.createElement('canvas');
   tile.width=Math.ceil(image.width/2);
   tile.height=Math.ceil(image.height/2);
   tile.getContext('2d').drawImage(image,0,0,tile.width,tile.height);
   reduced.set(key,tile);
  }
  image=reduced.get(key);
 }
 return image;
}

// Enhance the final mip only. Never feed sharpened pixels back into the pyramid.
const farmDetail=new WeakMap()
function farmImage(source){
 if(farmDetail.has(source))return farmDetail.get(source)
 const tile=document.createElement('canvas')
 const w=tile.width=source.width,h=tile.height=source.height
 const c=tile.getContext('2d')
 c.drawImage(source,0,0)
 const frame=c.getImageData(0,0,w,h),p=frame.data,src=p.slice()
 const gain=w<=112 ? .46 : .2
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=(y*w+x)*4
  if(!src[i+3])continue
  // Ignore transparent neighbours to keep the roofline free of bright fringes.
  let weight=0,sum=0
  for(const j of [i-4,i+4,i-w*4,i+w*4]){
   weight+=src[j+3]
   sum+=src[j+3]*(src[j]*.3+src[j+1]*.6+src[j+2]*.1)
  }
  const l=src[i]*.3+src[i+1]*.6+src[i+2]*.1
  const detail=weight?clamp((l-sum/weight)*gain,-32,32):0
  for(let k=0;k<3;k++)p[i+k]=l+(src[i+k]-l)*1.14+(l-94)*.11+detail+5
 }
 c.putImageData(frame,0,0)
 farmDetail.set(source,tile)
 return tile
}

// Local paving follows the front wall. Leave the middle open for the access track.
const forecourts=new Map()
const shadow=document.createElement('canvas');
shadow.width=shadow.height=96;
const pen=shadow.getContext('2d'),shade=pen.createRadialGradient(48,48,0,48,48,48);
shade.addColorStop(0,'#110d05bf');shade.addColorStop(1,'#15110300');
pen.fillStyle=shade;pen.fillRect(0,0,96,96);
// Cache a soft alpha silhouette per sprite, shared by all instances and zooms.
const silhouettes=new Map();
const litCache=new WeakMap()
function illuminate(source,light){
 const level=Math.round(clamp(1.1-light,-.42,.6)*10)
 if(!level)return source
 let cache=litCache.get(source)
 if(!cache){cache=new Map();litCache.set(source,cache)}
 if(cache.has(level))return cache.get(level)
 const tile=document.createElement('canvas')
 tile.width=source.width;tile.height=source.height
 const c=tile.getContext('2d');c.drawImage(source,0,0)
 c.globalCompositeOperation='source-atop'
 c.globalAlpha=level>0?level*.048:-level*.024
 c.fillStyle=level>0?'#142234':'#ffe0a0'
 c.fillRect(0,0,tile.width,tile.height)
 cache.set(level,tile)
 return tile
}
const REACH={town:.32,tree:.54,herd:.69,unit:.68,building:.44};
function castShadow(s,u,v,w,h,ax,ay,light){
 const {K}=live;
 const kind=s.cast;
 if(!kind)return;
 const tree=kind==='tree',herd=kind==='herd',unit=kind==='unit',field=kind==='field';
 if(!silhouettes.has(s)){
  const tile=document.createElement('canvas');
  tile.width=tile.height=96;
  const c=tile.getContext('2d');
  const source=spriteAt(s,84);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    c.globalAlpha=.15/(1+.24*(i*i+j*j));
    c.drawImage(source,5+i,5+j,86,86)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-in';
  c.fillStyle='#10100b';c.fillRect(0,0,96,96);silhouettes.set(s,tile)
 }
 ctx.save();
 ctx.translate(u,v);
 if(field){
  ctx.globalAlpha=.55;
  ctx.translate(w*.029,h*.065)
 }else{
  const reach=s.reach??REACH[kind];
  ctx.globalAlpha=(herd?.60:tree?.47:.49)*clamp(light,.47,1.12);
  ctx.transform(1,0,-reach,-reach*SUN.y/SUN.x*K,0,0)
 }
 ctx.drawImage(silhouettes.get(s),-w*(ax+5/86),-h*(ay+5/86),w*96/86,h*96/86);
 ctx.restore();
 if(herd||unit||tree){
  ctx.globalAlpha=.88;
  ctx.drawImage(shadow,u-w*.49,v-h*.12,w*1.07,h*.26);
  ctx.globalAlpha=1
 }
}
return {spriteAt,illuminate,castShadow,shadow,farmImage};
}
