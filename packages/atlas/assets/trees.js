'use strict';
// Деревья: вырезка одиночных елей и самозатенение крон.
function createTreePrep({sprite,clamp,smooth}){
// Individual firs fill narrow gaps between the forest and open terrain.
function cutCrown(s){
 const [from,left,top,width,height]=s.cut;
 const tile=document.createElement('canvas');
 tile.width=width;tile.height=height;
 const c=tile.getContext('2d');
 c.drawImage(sprite[from].image,left,top,width,height,0,0,width,height);
 const cut=c.getImageData(0,0,width,height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=(y*width+x)*4;
  const depth=y/height,side=Math.abs(x/width-.5);
  const limit=depth>.86 ? .14 : depth*.52+.12;
  cut.data[k+3]*=clamp((limit-side)*14);
 }
 c.putImageData(cut,0,0);
 s.image=tile;
}
// Bake crown self-shading once, before the zoom cache samples the sprites.
function shadeCanopy(s){
 const source=s.image,tile=document.createElement('canvas')
 const w=tile.width=source.width,h=tile.height=source.height
 const c=tile.getContext('2d')
 c.drawImage(source,0,0)
 const pixels=c.getImageData(0,0,w,h),d=pixels.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(y*w+x)
  if(!d[k+3])continue
  const depth=smooth(clamp(.72*y/h+.28*x/w))
  const sun=smooth(clamp((d[k+1]-80)/120))
  // Scrub has sun-bleached foliage and visible woody stems.
  if(s.canopy==='scrub'){
   const leaf=smooth(clamp((d[k+1]-d[k+2])/55))
   const light=.98-.42*depth+.14*sun
   d[k]=(d[k]+leaf*(14+24*sun))*light
   d[k+1]*=light*.93
   d[k+2]*=light*.74
   continue
  }
  const shade=.94-.48*depth+.11*sun
  d[k]*=shade*.93
  d[k+1]*=shade
  d[k+2]=d[k+2]*shade+depth*5
 }
 c.putImageData(pixels,0,0)
 s.image=tile
}
return {cutCrown,shadeCanopy};
}
// Сколько теней деревьев ложится рядом с каждым: по этому числу их делят (treeShade), чтобы в чаще они не чернели.
let crowds=new Map() // растение → число
function countCrowds(objects){
 const PLANTS=['tree','shrub','scrub','willow'],bins=new Map(),bin=(i,j)=>i+','+j,step=S/2
 const plants=objects.filter(o=>PLANTS.includes(o.kind))
 for(const o of plants){
  const key=bin(Math.floor(o.u/step),Math.floor(o.v/step))
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(o)
 }
 crowds=new Map(plants.map(o=>{
  const i=Math.floor(o.u/step),j=Math.floor(o.v/step)
  let crowd=1
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const p of bins.get(bin(i+a,j+b))||[])
   if(p!==o)crowd+=clamp(1.25-Math.hypot(p.u-o.u,p.v-o.v)/(.32*(p.w+o.w)))
  return [o,crowd]
 }))
}
