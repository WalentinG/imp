// Рисунок дорог: полотно, порты, форты, мосты и приказ инженеру.
let tracks=[],piers=[],roadBridges=[]
// Дорогу видно целиком: горы над полотном расступаются узким проходом до самой земли.
function cutRoadPasses(pen){
 pen.save();pen.globalCompositeOperation='destination-out'
 for(const [width,alpha] of [[CLEAR_WIDTH+3,.5],[CLEAR_WIDTH,1]]){
  pen.lineWidth=width;pen.globalAlpha=alpha
  for(const path of tracks)pen.stroke(path)
 }
 pen.restore()
}
function drawInfrastructure(){
 const g=active.grid
 ctx.save()
 // Сначала весь край, потом вся середина: в узле полосы сходятся без шва.
 for(const [color,width] of [['#4a2f16b0',ROAD_WIDTH+1.2],['#c99f63',ROAD_WIDTH],['#e6c48a',ROAD_WIDTH-1.1]]){
  ctx.strokeStyle=color;ctx.lineWidth=width
  for(const path of [...tracks,...piers])ctx.stroke(path)
 }
 drawRails(ctx,tracks,g,active.board?.rails)
 for(const {x,y} of g.forts||[]){
  const [u,v]=roadNode(x,y);ctx.fillStyle='#635345';ctx.fillRect(u-10,v-9,20,13)
  for(const i of [-10,5]){ctx.fillStyle='#c8ae87';ctx.fillRect(u+i,v-13,6,16)}
 }
 for(const port of g.ports||[]){
  const spot=pierSpot(g,port)
  if(!spot)continue
  const [side,dx,u,v]=spot,s=sprite['port-'+side],{image,anchor:[ax,ay]}=s
  const w=S*(dx ? .82 : .28),h=w*image.height/image.width
  castShadow(s,u,v,w,h,ax,ay,1)
  ctx.drawImage(image,u-w*ax,v-h*ay,w,h)
 }
 ctx.restore()
}

function drawCrossings(visible){
 for(const {u,v,a,length,half} of roadBridges){
  if(!visible(u,v))continue
  ctx.save();ctx.translate(u,v);ctx.rotate(a)
  const end=length/2,planks=Math.ceil(length/1.5),pitch=length/planks
  ctx.fillStyle='#30271998';ctx.fillRect(-end,1-half,length,half*2+.8)
  for(const x of [-end,end]){
   ctx.fillStyle='#625744';ctx.fillRect(x-1.3,-half-.5,2.6,2*half+1)
   ctx.fillStyle='#b19976';ctx.fillRect(x-1.2,-half-.45,2.4,.9)
  }
  ctx.fillStyle='#5f4a34';ctx.fillRect(-end,-half,length,half*2)
  for(let i=0;i<planks;i++){
   ctx.fillStyle=Math.sin(i*39+u)>.1?'#b08a59':'#98754b'
   ctx.fillRect(-end+i*pitch,-half,pitch-.13,half*2)
  }
  const spans=Math.ceil(length/5)
  for(const y of [-half,half]){
   ctx.strokeStyle=y<0?'#e8c48c':'#6a4b30';ctx.lineWidth=.8
   ctx.beginPath();ctx.moveTo(-end,y);ctx.lineTo(end,y);ctx.stroke()
   for(let i=0;i<=spans;i++){
    const x=-end+length*i/spans
    ctx.fillStyle='#65472d';ctx.fillRect(x-.5,y-1,1,2)
    ctx.fillStyle='#d2ae7c';ctx.fillRect(x-.5,y-1,1,.5)
   }
  }
  ctx.restore()
 }
}

// Atlas does not resolve game turns. Validate/submit are supplied by the game host.
function canDrawRoad(a,b,x,y,board){
 if(!neighbors(a,b).some(([i,j])=>i===x&&j===y))return false
 if(!board.cells?.[y]?.[x]||'~?'.includes(board.cells[y][x]))return false
 return !(board.roads||[]).some(([i,j,k,l])=>i===a&&j===b&&k===x&&l===y||k===a&&l===b&&i===x&&j===y)
}
function roadOrder(unit,x,y,board){
 if(!unit||unit.kind!=='engineer'||!canDrawRoad(unit.x,unit.y,x,y,{...active.grid,roads:board.roads}))return null
 return {power:unit.owner,unit:unit.id,order:'road',x,y}
}
function drawRoadPlans(){
 if(!roadPlans.length)return
 ctx.save();ctx.lineCap='butt'
 for(const [color,width,dash] of [['#2b1c0ce0',ROAD_WIDTH+1.2,[]],['#fff1a5',ROAD_WIDTH-.4,[5,4]]]){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash)
  for(const path of roadPlans)ctx.stroke(path)
 }
 ctx.restore()
}
