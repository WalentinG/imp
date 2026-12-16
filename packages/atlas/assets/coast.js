'use strict';
// Keep the light fixed. The shore normal moves the stones, never the camera.
function createCoastPainter({ctx,sprite,spriteAt,shadow,S,live}){
 const stones=[]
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
 for(const [u,v,theta,id,len,rock,depth,t] of rocks){
  if(!visible(u,v*K))continue
  const dx=Math.cos(theta),dy=Math.sin(theta)
  const front=Math.max(0,-dy)
  const w=len*(.41+.30*t+.085*rock)
  const h=w*(.80+.39*front+.09*depth)
  const k=(id+Math.floor(t*19))%4
  const row=id>=4?8:Math.abs(dx)>.61?4:0
  const r=-w*.09,base=v-world.height(u/S,v/S)
  place(u-dx*r,(base-dy*r)*K,row+k,w,h,theta)
  if(t>.34){
   const x=u+dx*w*.27,y=v+dy*w*.27
   const z=(y-world.height(x/S,y/S))*K
   if(world.coast(x/S,y/S)>.04){
    const size=w*(.53+t*.32)
    ctx.drawImage(atlas,side,0,side,side,x-size*.5,z-size*.48,size,size*.65)
   }
  }
  if(t>.35){
   const gap=w*(.32+.15*t),size=w*(.24+.27*t)
   place(u-dx*gap-dy*r,(base-dy*gap+dx*r)*K,12+(id%4),size,size*.71)
  }
  if(t>.975&&depth>.45){
   const x=u-dx*len*.51,y=v-dy*len*.51
   if(live.world.coast(x/S,y/S)<-.58)place(x,y*K,8+(id%4),w*.48,w*.41)
  }
 }
}
return {prepare,drawCliffs}
}
