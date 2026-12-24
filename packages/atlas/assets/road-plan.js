// Дорога — прямая на экране от середины клетки до середины соседней. Узел у всех рёбер клетки один,
// поэтому новое ребро не меняет старых; высоту между узлами линия не повторяет, иначе она дрожит на склоне.
const roadNode=(x,y)=>project(x+shift(y)+.5,y+.5)
const planTracks=roads=>(roads||[]).map(([x,y,u,v])=>roadLine(roadNode(x,y),roadNode(u,v)))
// Куда смотрит причал и где под ним уровень моря: [сторона, dx, u, v]; без моря рядом — null.
function pierSpot(g,{x,y}){
 const sea=(a,b)=>g.cells[b]?.[a]==='~',ring=neighbors(x,y)
 let best=-1,dx=0,dy=0
 for(const [a,b] of ring){
  if(!sea(a,b))continue
  // Шире там, где море продолжается с обеих сторон от соседа.
  const width=neighbors(a,b).filter(([i,j])=>sea(i,j)&&ring.some(([c,r])=>i===c&&j===r)).length
  if(width<=best)continue
  best=width;dx=b===y?a-x:0;dy=b-y
 }
 if(best<0)return null
 // Идём по склону до уровня моря, даже если берег выступает за грань клетки.
 const X=x+shift(y)+.5,Y=y+.5
 let d=.18
 for(;d<1;d+=.02)if(project(X+dx*d,Y+dy*d)[1]>=(Y+dy*d)*S*K-.5)break
 return [dx>0?'east':dx<0?'west':dy>0?'south':'north',dx,...project(X+dx*d,Y+dy*d)]
}
// Подъезд от середины клетки к причалу — у портов, до которых дошла дорога.
function planPiers(g){
 const reached=new Set((g.roads||[]).flatMap(([x,y,u,v])=>[x+','+y,u+','+v]))
 return (g.ports||[]).filter(p=>reached.has(p.x+','+p.y)).flatMap(p=>{
  const spot=pierSpot(g,p)
  return spot?[roadLine(roadNode(p.x,p.y),spot.slice(2))]:[]
 })
}
// Мост — там, где нарисованная дорога пересекает нарисованную реку.
let indexedChannels=null,channelCorridor=null
function planRoadBridges(paths){
 if(!paths.length)return []
 if(indexedChannels!==channels){
  indexedChannels=channels
  channelCorridor=corridor(channels.map(channel=>{
   const [p,q]=channel.path.points
   return {channel,p,q,bounds:[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])]}
  }))
 }
 const result=[]
 for(const path of paths)for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dy=b[1]-a[1]
  for(const {channel,p,q} of channelCorridor(...a)){
   const rx=q[0]-p[0],ry=q[1]-p[1],den=dx*ry-dy*rx
   if(Math.abs(den)<.001)continue
   const t=((p[0]-a[0])*ry-(p[1]-a[1])*rx)/den,r=((p[0]-a[0])*dy-(p[1]-a[1])*dx)/den
   if(t<0||t>1||r<0||r>1)continue
   const u=a[0]+dx*t,v=a[1]+dy*t,sine=Math.abs(den)/(Math.hypot(dx,dy)*Math.hypot(rx,ry))
   const length=clamp(channel.width/Math.max(.35,sine)+5,9,26)
   if(result.some(o=>Math.hypot(o.u-u,o.v-v)<Math.max(9,o.length*.7)))continue
   result.push({u,v,a:Math.atan2(dy,dx),length,half:ROAD_WIDTH/2+.6})
  }
 }
 return result
}
// Дороги черновика и предпросмотр — те же прямые, что построятся.
let roadPlans=[],roadPreview=null,roadStart=null
function planRoads(){roadPlans=planTracks(active.board?.plans?.roads)}
function previewRoad(unit,x,y){
 const cell=active.grid.cells[y]?.[x]
 const open=unit&&cell&&!'~?'.includes(cell)&&neighbors(unit.x,unit.y).some(([a,b])=>a===x&&b===y)
 roadPreview=open?planTracks([[unit.x,unit.y,x,y]])[0]:null
}
