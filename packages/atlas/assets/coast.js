'use strict';
// Keep the light fixed. The shore normal moves the stones, never the camera.
function createCoastPainter({ctx,sprite,spriteAt,shadow,S,live,shift}){
 const stones=[],wash=[]
 // Broken wash against the waterline of outlying rocks. Build four
 // small transparent masks once, away from the per-frame draw loop.
 function foam(seed){
  const image=document.createElement('canvas')
  image.width=96;image.height=64
  const c=image.getContext('2d')
  const point=a=>{
   const r=1+.17*Math.cos(3*a+seed)+.09*Math.sin(7*a+2*seed)+.07*Math.sin(14*a)
   return [48+25*r*Math.cos(a),32+14*r*Math.sin(a)]
  }
  for(let i=0;i<95;i++){
   const a=i*.06614,weight=.5+.5*Math.sin(a*5+seed+Math.cos(a*9))
   const [x,y]=point(a),[u,v]=point(a+.11)
   for(let layer=0;layer<3;layer++){
    c.strokeStyle=['#329da7','#96e5dc','#fbfffa'][layer]
    c.lineWidth=[15,6,2.8][layer]
    c.globalAlpha=[.24,.43,.96][layer]*weight
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
   }
   c.fillStyle='#e6fffb'
   c.fillRect(x+8*Math.sin(i*71),y+6*Math.cos(i*37),1.5,1.5)
  }
  return image
 }
 function skerry(x,y,k,w,h){
  const m=k%4
  wash[m]??=foam(m+1)
  ctx.drawImage(wash[m],x-.84*w,y-.69*h,1.68*w,1.16*h)
  place(x,y,k,w,h)
 }
 function prepare(sheet){
  const side=sheet.width/4
  for(let i=0;i<16;i++){
   const image=document.createElement('canvas')
   image.width=image.height=side
   image.getContext('2d').drawImage(sheet,i%4*side,(i>>2)*side,side,side,0,0,side,side)
   stones[i]={name:'granite-'+i,image}
  }
 }
 // Fade the landward side only, leaving the seaward silhouette sharp.
 const edges=new WeakMap()
 function blend(img,angle){
  let tiles=edges.get(img)
  if(!tiles)edges.set(img,tiles=[])
  const index=(Math.round(angle*4/Math.PI)+8)%8
  if(tiles[index])return tiles[index]
  const tile=document.createElement('canvas'),s=img.width
  tile.width=tile.height=s
  const c=tile.getContext('2d')
  c.drawImage(img,0,0)
  const dx=Math.cos(index*Math.PI/4),dy=Math.sin(index*Math.PI/4)
  const mask=c.createLinearGradient(s*(.5-.14*dx),s*(.5-.14*dy),s*(.5+.29*dx),s*(.5+.29*dy))
  mask.addColorStop(0,'#000');mask.addColorStop(.41,'rgba(0,0,0,.92)');mask.addColorStop(1,'transparent')
  c.globalCompositeOperation='destination-in'
  c.fillStyle=mask;c.fillRect(0,0,s,s)
  return tiles[index]=tile
 }
 function place(x,y,k,w,h,angle){
  const img=spriteAt(stones[k],w*live.zoom*live.dpr)
  const foot=[.66,.78,.69,.78][k>>2]
  ctx.drawImage(shadow,x-w*.41,y-h*.17,w*.96,h*.38)
  ctx.drawImage(angle===undefined?img:blend(img,angle),x-w*.5,y-h*foot,w,h)
 }
// Cache waterline crossings at the foot of coastal mountain cells.
const headlands=new WeakMap()
function drawHeadlands(visible){
 const {active,world,K}=live
 if(active.grid.art?.theme!=='south')return
 let line=headlands.get(active)
 if(!line){
  line=[]
  const {cells,w,h}=active.grid
  for(let j=0;j<h*12;j++){
   const y=(j+.5)/12,row=Math.floor(y)
   for(let col=0;col<w;col++){
    if(cells[row][col]!=='M'||cells[row][col-1]!=='~')continue
    const mid=col+shift(row)+.5
    let x=mid-1.12
    while(x<mid&&world.coast(x,y)<0)x+=.025
    if(x>=mid||x===mid-1.12)continue
    // A near slope hides the inner part of a small inlet in this projection.
    for(const d of [.1,.2,.3]){
     while(x>mid-1.3&&world.coast(x,y+d)>.05)x-=.025
    }
    line.push([x*S,(y*S-world.height(x,y)),j])
   }
  }
  headlands.set(active,line)
 }
 for(const [u,v,j] of line){
  if(!visible(u,v*K))continue
  const t=Math.sin(j*34.13),b=Math.cos(j*13.21)
  const w=S*(.23+.08*t+.05*b)
  const x=u-w*(.45+.19*b),y=v*K
  const washId=j%4
  wash[washId]??=foam(washId+1)
  ctx.drawImage(wash[washId],x-w*1.12,y-w*.62,w*2.22,w*1.31)
  // Breakers fan out on the seaward side, with quieter gaps in the lee.
  if(b>-.68){
   const surf=wash[washId]
   ctx.save()
   ctx.translate(x-w*.63,y+w*.05)
   ctx.rotate(.46*t)
   ctx.drawImage(surf,-w*.73,-w*.62,w*1.52,w*1.31)
   ctx.globalAlpha=.5+.24*b
   ctx.drawImage(surf,-w*(1.02+.18*t),-w*.61,w*1.18,w*1.12)
   ctx.restore()
  }
  if(t>-.25)place(x+w*.82,y-w*.11,8+j%4,w*1.72,w*(1.18+.52*b))
  if(t>-.16)skerry(x-w*.61,y+w*.16,12+j%4,w*.51,w*.42)
  place(x+w*.3,y,4+j%4,w*1.4,w*(1.12+.26*t))
 }
}
function drawCliffs(rocks,visible){
 const {K,active,world}=live;
 const atlas=sprite.strand.image,side=atlas.width/2
 for(const [x,y,kind,size] of active.mesh.strand){
  const u=x*S,v=(y*S-live.world.height(x,y))*K,w=size*S
  if(!visible(u,v))continue
  const h=w*(kind===2?.95:.78)
  ctx.drawImage(shadow,u-.46*w,v-.19*h,w*1.14,h*.52)
  ctx.drawImage(atlas,(kind%2)*side,Math.floor(kind/2)*side,side,side,u-w*.5,v-h*(kind%2?.81:.93),w,h)
 }
 for(const [u,v,theta,id,len,rock,depth,t,ledge] of rocks){
  if(!visible(u,v*K))continue
  const dx=Math.cos(theta),dy=Math.sin(theta)
  const front=Math.max(0,-dy)
  const w=len*(.46+.36*t+.085*rock+.13*ledge)
  // Project the rise behind the waterline onto the exposed face.
  const base=v-world.height(u/S,v/S)
  const rise=world.height(u/S+.19*dx,v/S+.19*dy)-(v-base)
  const exposed=1-Math.max(0,dy)*.61
  const h=w*(.69+.29*front)+Math.min(w*.45,Math.max(0,rise))*(.37+.54*front+.33*Math.abs(dx))*K*exposed
  const k=(id+Math.floor(t*19))%4
  const row=id>=4?8:Math.abs(dx)>.61?4:0
  const r=-w*(.055+.08*(1-exposed))
  place(u-dx*r,(base-dy*r)*K,row+k,w,h,theta)
  if(t>.40){
   const x=u+dx*w*.27,y=v+dy*w*.27
   const z=(y-world.height(x/S,y/S))*K
   if(meshSample(active.mesh,x/S,y/S,3)>.04){
    const size=w*(.53+t*.32)
    ctx.drawImage(atlas,side,0,side,side,x-size*.5,z-size*.48,size,size*.65)
   }
  }
  if(t>.53){
   const gap=w*(.32+.15*t),size=w*(.24+.27*t)
   skerry(u-dx*gap-dy*r,(base-dy*gap+dx*r)*K,12+(id%4),size,size*.71)
  }
  if(t>.93&&depth>.45){
   const x=u-dx*len*.51,y=v-dy*len*.51
   if(meshSample(active.mesh,x/S,y/S,3)<-.58)skerry(x,y*K,8+(id%4),w*.48,w*.41)
  }
 }
}
return {prepare,drawCliffs,drawHeadlands}
}
