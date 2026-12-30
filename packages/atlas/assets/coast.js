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
  const img=spriteAt(stones[k],w*live.zoom*live.dpr),[tile,left,top]=joined(img,k,9),side=img.width
  ctx.drawImage(tile,x-w*(.5+left/side),y-h*(FOOT[k>>2]+top/side),w*tile.width/side,h*tile.height/side)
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
 // Камень вместе со своей тенью — одной картинкой на кадр; у камня в воде (way 9) под ними ещё и пена.
 // Камень лежит в ней точка в точку, поля — целое число точек: рисунок прежний. way 0–7 — край, тающий к суше.
 const FOOT=[.66,.78,.69,.78],joins=new WeakMap()
 function joined(img,k,way){
  let tiles=joins.get(img)
  if(!tiles)joins.set(img,tiles=[])
  if(tiles[way])return tiles[way]
  const s=img.width,foot=FOOT[k>>2],sea=way===9
  const left=sea?Math.ceil(.34*s):0,top=sea?Math.max(0,Math.ceil((.69-foot)*s)):0
  const tile=document.createElement('canvas')
  tile.width=left+s+Math.ceil((sea?.34:.05)*s);tile.height=top+s+(sea?Math.max(0,Math.ceil((foot-.53)*s)):0)
  const c=tile.getContext('2d')
  if(sea)c.drawImage(wash[k%4]??=foam(k%4+1),left-.34*s,top+(foot-.69)*s,1.68*s,1.16*s)
  c.drawImage(shadow,left+.09*s,top+(foot-.17)*s,.96*s,.38*s)
  c.drawImage(way<8?blend(img,way):img,left,top)
  return tiles[way]=[tile,left,top]
 }
 // Fade the landward side only, leaving the seaward silhouette sharp.
 function blend(img,index){
  const tile=document.createElement('canvas'),s=img.width
  tile.width=tile.height=s
  const c=tile.getContext('2d')
  c.drawImage(img,0,0)
  const dx=Math.cos(index*Math.PI/4),dy=Math.sin(index*Math.PI/4)
  const mask=c.createLinearGradient(s*(.5-.14*dx),s*(.5-.14*dy),s*(.5+.29*dx),s*(.5+.29*dy))
  mask.addColorStop(0,'#000');mask.addColorStop(.41,'rgba(0,0,0,.92)');mask.addColorStop(1,'transparent')
  c.globalCompositeOperation='destination-in'
  c.fillStyle=mask;c.fillRect(0,0,s,s)
  return tile
 }
 function place(x,y,k,w,h,angle){
  const img=spriteAt(stones[k],w*live.zoom*live.dpr)
  const [tile]=joined(img,k,angle===undefined?8:(Math.round(angle*4/Math.PI)+8)%8)
  ctx.drawImage(tile,x-w*.5,y-h*FOOT[k>>2],w*tile.width/img.width,h)
 }
// Камень пляжа с тенью под ним — тоже одной картинкой.
const shore=[]
function strandTile(atlas,side,kind){
 const tile=document.createElement('canvas'),top=kind%2?.81:.93
 tile.width=side+Math.ceil(.18*side);tile.height=side+Math.ceil((top-.67)*side)
 const c=tile.getContext('2d')
 c.drawImage(shadow,.04*side,(top-.19)*side,1.14*side,.52*side)
 c.drawImage(atlas,(kind%2)*side,Math.floor(kind/2)*side,side,side,0,0,side,side)
 return {name:'strand-'+kind,image:tile} // мельче его делает spriteAt, как и прочие картинки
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
  const h=w*(kind===2?.95:.78),full=shore[kind]??=strandTile(atlas,side,kind),wide=w*full.image.width/side
  ctx.drawImage(spriteAt(full,wide*live.zoom*live.dpr),u-w*.5,v-h*(kind%2?.81:.93),wide,h*full.image.height/side)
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
  if(active.grid.art?.theme==='central'&&t>.69&&depth>.26&&Math.sin(u*.052+v*.031)>.05){
   // A broken spur follows the outward shore normal. Leave sheltered bays open.
   for(let j=0;j<2;j++){
    const bend=Math.sin(u*.81+v*.47+j*3.4)
    const d=w*(.42+j*.34+.18*bend),l=w*.32*bend
    const x=u-dx*d-dy*l,y=v-dy*d+dx*l
    if(world.coast(x/S,y/S)>-.04)continue
    const size=w*(.65-.15*j+.12*bend)
    const surf=wash[k]??=foam(k+1)
    ctx.drawImage(surf,x-size*1.23,y*K-size*.61,size*2.46,size*1.32)
    skerry(x,y*K,8+(k+j)%4,size,size*(.84+.3*bend))
   }
  }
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
