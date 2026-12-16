'use strict';
// Берег: скалы вдоль кромки, шхеры, свет на обрывах. Куски берега — записи таблицы с use: coast.
function createCoastPainter({ctx,sprite,spriteAt,shadow,clamp,smooth,shift,SUN,S,live}){
let cliffs;
// Isolated skerries use the same stone as their parent cliff. Reject
// points in narrow channels and keep a gap of open water behind each rock.
function drawSkerry(u,v,theta,len,depth){
 const {zoom,dpr,K,world}=live;
 const phase=Math.sin(u*13.73+v*7.91)*43758.5453
 const t=phase-Math.floor(phase)
 if(t<.855||depth<.12)return
 const r=len*(.071+.081*Math.abs(Math.sin(phase)))
 if(r*zoom<2)return
 const distance=len*(.49+2.45*(t-.855))
 const x=u-distance*Math.cos(theta),y=v-distance*Math.sin(theta)
 if(world.coast(x/S,y/S)>-.35||world.coast((u+x)/(2*S),(v+y)/(2*S))>-.18)return
 ctx.save()
 ctx.translate(x,y*K)
 ctx.scale(r*(1+.23*Math.cos(phase)),r*K*(.82+.23*Math.sin(phase)))
 ctx.drawImage(shadow,-1.2,-.88,3.2,2.6)
 ctx.rotate(theta)
 ctx.strokeStyle='#d6ffff'
 for(let i=0;i<17;i++){
  const a=1.08+i*.244+.11*Math.sin(phase+i)
  const radius=1.03+.34*Math.cos(phase+7*i)
  ctx.globalAlpha=.58+.34*Math.sin(i*4+phase)
  ctx.lineWidth=.085+.095*Math.cos(i)**2
  ctx.beginPath()
  ctx.arc(0,0,radius,a,a+.12+.25*Math.sin(phase+i)**2)
  ctx.stroke()
 }
 ctx.rotate(-theta)
 const img=spriteAt(t>.93?sprite.saddle:sprite.spur,r*zoom*dpr*3)
 ctx.globalAlpha=1
 ctx.beginPath()
 ctx.ellipse(0,-.53,1.02,1.12,0,0,Math.PI*2)
 ctx.clip()
 ctx.drawImage(img,t>.93?-1.42:-1.94,t>.93?-1.57:-2.02,2.84,t>.93?2.35:3.28)
 ctx.restore()
}
function drawCliffs(rocks,visible){
 const {zoom,dpr,K,active}=live;
 for(const [u,v,theta,id,len,rock,depth] of rocks)if(visible(u,v*K)){
  drawSkerry(u,v,theta,len,depth)
  ctx.save();ctx.translate(u,v*K);ctx.scale(1,K);ctx.rotate(theta);
  const high=id<4
  // The back of a promontory hides part of the cliff below its grass lip.
  const front=Math.max(0,-Math.sin(theta))
  const span=len*(high?1.5:1.21)
  const width=span*((high?.61+.155*front:.45)+.07*rock+.044*depth);
  // Shift the lip seaward next to cultivated land, leaving the field intact.
  const gx=u/S+.31*Math.cos(theta),gy=v/S+.31*Math.sin(theta)
  const row=Math.floor(gy),col=Math.floor(gx-shift(row))
  const farm=active.grid.cells[row]?.[col]==='g'
  ctx.translate(-width*(farm?.125:.032),0)
  const image=spriteAt(cliffs[id],width*zoom*dpr)
  // Local -X faces the sea. Project the fixed sun onto that face,
  // independent of the rotation used to follow the coast.
  const sunward=-(Math.cos(theta)*SUN.x+Math.sin(theta)*SUN.y)
  const rise=span*((high?.067:.043)+.036*rock+.021*depth)
  if(width*zoom>12){
   ctx.save()
   ctx.rotate(-theta)
   ctx.translate(.56*rise,rise)
   ctx.rotate(theta)
   ctx.globalAlpha=.52
   ctx.drawImage(cliffFace(image,0),-width*.51,-span*.62,width,span*1.24)
   ctx.restore()
  }
  ctx.drawImage(cliffFace(image,sunward>.24?3:sunward<-.24?1:2),-width*.49,-span*.63,width,span*1.26);
  ctx.restore()
 }
}
// Taper overlapping cliff ends and fade the inland grass into the ground.
// Cache by source mip and exposure, never by world position.
const shoreLighting=new WeakMap()
function cliffFace(src,level){
 let levels=shoreLighting.get(src)
 if(!levels)shoreLighting.set(src,levels=[])
 if(levels[level])return levels[level]
 const tile=document.createElement('canvas')
 tile.width=src.width;tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const w=tile.width,h=tile.height
 const frame=c.getImageData(0,0,w,h),d=frame.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(x+y*w)
  if(!d[k+3])continue
  // Preserve white spray, grass and transparent fringes. Only the opaque
  // mineral face beneath the turf receives the directional contrast.
  const face=smooth(clamp((x/w-.12)*6))*smooth(clamp((.66-x/w)*6))
  const rock=face*clamp((230-d[k+1])/65)*clamp((d[k+3]-85)/120)
  if(!level){
   d[k+3]*=rock;d[k]*=.28;d[k+1]*=.32;d[k+2]*=.4
  }else{
   const lip=smooth(clamp((x/w-.26)*5))
   const gain=((level-2)*.18+.35*lip-.23)*rock
   d[k]*=1+gain;d[k+1]*=1+.89*gain;d[k+2]*=1+.57*gain
  }
 }
 c.putImageData(frame,0,0)
 return levels[level]=tile
}
function featherShore(src){
 const tile=document.createElement('canvas')
 const w=tile.width=src.width,h=tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const frame=c.getImageData(0,0,w,h),p=frame.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(y*w+x)
  const edge=smooth(clamp(Math.min(y,h-1-y)/(.135*h)))
  const turf=smooth(clamp((x/w-.48)/.36))
  // The fine spray comes from the shader. Thin the baked
  // surf and remove the blue fringe left by the atlas matte.
  const sea=smooth(clamp((p[k+2]-p[k]+2)/19))*smooth(clamp((.47-x/w)*6))
  const white=smooth(clamp((Math.min(p[k],p[k+1],p[k+2])-151)/80))
  p[k+3]*=edge*(1-turf)*(1-.51*sea)*(1-.31*white*clamp((.43-x/w)*5))
  if(p[k+2]>p[k+1]&&p[k]>p[k+1])p[k+2]=p[k+1]
  p[k]*=1.06;p[k+1]*=1.02;p[k+2]*=.9
 }
 c.putImageData(frame,0,0)
 return tile
}
function prepare(list){
 cliffs=list;
 for(const s of cliffs)s.image=featherShore(s.image);
}
return {drawCliffs,prepare};
}
