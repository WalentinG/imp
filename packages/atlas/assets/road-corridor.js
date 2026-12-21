// Shared projected road geometry and cached sprite silhouettes.
function roadKey(a,b){return Math.floor(a/S)+','+Math.floor(b/S)}
function indexRoad(bins,path,pad=S){
  const [a,b,c,d]=path.bounds
  for(let j=Math.floor((b-pad)/S);j<=Math.floor((d+pad)/S);j++)
   for(let i=Math.floor((a-pad)/S);i<=Math.floor((c+pad)/S);i++){
    const k=i+','+j
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(path)
   }
}
function corridor(paths){
 const bins=new Map()
 for(const path of paths)indexRoad(bins,path)
 return (u,v)=>bins.get(roadKey(u,v))||[]
}
function segmentDistance(x,y,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1))
 return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)
}
function roadDistance(paths,u,v){
 let d=Infinity
 for(const p of paths)for(let i=1;i<p.points.length;i++)d=Math.min(d,segmentDistance(u,v,p.points[i-1],p.points[i]))
 return d
}
// Use the same anchor, size and town corrections as the painter. Alpha
// contours are cached per artwork, not per object or road.
const roadMasks=new WeakMap()
function roadSpriteBox(o){
 const s=o.sprite,t=towns.TOWN[s.name],w=o.w*(t?t.widen:1)
 const h=w*s.image.height/s.image.width*o.h*(t?1.065:1)
 return {x:o.u-w*s.anchor[0],y:o.v+(t?t.drop*S:0)-h*s.anchor[1],w,h}
}
function roadMask(s){
 if(roadMasks.has(s.image))return roadMasks.get(s.image)
 const tile=document.createElement('canvas'),n=24
 tile.width=tile.height=n
 const c=tile.getContext('2d');c.drawImage(s.image,0,0,n,n)
 const pixels=c.getImageData(0,0,n,n).data,rows=[]
 for(let j=0;j<n;j++){
  let start=-1
  for(let i=0;i<=n;i++){
   const opaque=i<n&&pixels[(j*n+i)*4+3]>55
   if(opaque&&start<0)start=i
   if(!opaque&&start>=0){rows.push([start/n,j/n,i/n,(j+1)/n]);start=-1}
  }
 }
 if(!rows.length)rows.push([0,0,1,1])
 roadMasks.set(s.image,rows);return rows
}
function roadObstacle(o){
 const {x,y,w,h}=roadSpriteBox(o)
 return {o,x,y,w,h,rows:roadMask(o.sprite).map(([a,b,c,d])=>[x+a*w,y+b*h,x+c*w,y+d*h])}
}
function obstacleDistance(o,x,y,square=false){
 if(x<o.x-14||x>o.x+o.w+14||y<o.y-14||y>o.y+o.h+14)return 14
 let d=14
 for(const [a,b,c,e] of o.rows){
  const dx=Math.max(a-x,0,x-c),dy=Math.max(b-y,0,y-e)
  d=Math.min(d,square?Math.max(dx,dy):Math.hypot(dx,dy))
  if(!d)break
 }
 return d
}
// Expanded occupied strips vs. segments: conservative clearance, including
// pixel-sized branches, with bounds checks before the narrow phase.
function segmentHitsBox(a,b,x,y,u,v){
 let lo=0,hi=1
 for(const [start,delta,min,max] of [[a[0],b[0]-a[0],x,u],[a[1],b[1]-a[1],y,v]]){
  if(!delta){if(start<min||start>max)return false;continue}
  const l=(min-start)/delta,h=(max-start)/delta
  lo=Math.max(lo,Math.min(l,h));hi=Math.min(hi,Math.max(l,h))
  if(lo>hi)return false
 }
 return true
}
function roadClearance(path){return path.clearWidth??CLEAR_WIDTH}
function overlapsRoad(paths,o){
 const box=roadObstacle(o)
 for(const p of paths){
  const r=roadClearance(p)/2,[a,b,c,d]=p.bounds
  if(a>box.x+box.w+r||c<box.x-r||b>box.y+box.h+r||d<box.y-r)continue
  for(let i=1;i<p.points.length;i++){
   const a=p.points[i-1],b=p.points[i]
   if(!segmentHitsBox(a,b,box.x-r,box.y-r,box.x+box.w+r,box.y+box.h+r))continue
   if(box.rows.some(([x,y,u,v])=>segmentHitsBox(a,b,x-r,y-r,u+r,v+r)))return true
  }
 }
 return false
}
function roadPath(points,width=ROAD_WIDTH){
 const p=new Path2D()
 points.forEach((xy,n)=>p[n?'lineTo':'moveTo'](...xy))
 p.points=points;p.width=width;p.clearWidth=width+(CLEAR_WIDTH-ROAD_WIDTH)
 p.bounds=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]
 return p
}

// Pavement only. Keep the original edges for routing, bridges, rails and saves.
function roadJunctions(paths,lanes,bridges){
 const nodes=new Map(),trim=new Map(),curves=[],fans=[],wear=[]
 function arm(path,center,start,direction,radius){
  const p=path.points
  let i=start
  while(i+direction>=0&&i+direction<p.length){
   const q=p[i+direction]
   if(Math.hypot(q[0]-center[0],q[1]-center[1])>radius)break
   i+=direction
  }
  const dx=p[i][0]-center[0],dy=p[i][1]-center[1]
  return {path,i,end:start,point:p[i],angle:Math.atan2(dy,dx),reach:Math.hypot(dx,dy)}
 }
 for(const path of paths){
  const p=path.points
  let length=0
  for(let i=1;i<p.length;i++)length+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
  for(const direction of [1,-1]){
   const end=direction===1?0:p.length-1,center=p[end],key=center.join(',')
   if(!nodes.has(key))nodes.set(key,{center,arms:[]})
   nodes.get(key).arms.push(arm(path,center,end,direction,Math.min(10,length*.32)))
  }
 }
 // A drive may meet the middle of a segment. It can widen that junction,
 // but never trim the road it joins.
 for(const lane of lanes)if(lane.join){
  const {main,i}=lane.join,center=lane.points[0],key=center.join(',')
  if(!nodes.has(key))nodes.set(key,{center,arms:[
   arm(main,center,i-1,-1,9),arm(main,center,i,1,9)
  ]})
  const node=nodes.get(key)
  node.drive=true
  node.arms.push(arm(lane,center,0,1,8))
 }
 const nearby=corridor(bridges.map(b=>({bounds:[b.u,b.v,b.u,b.v],b})))
 const nearBridge=c=>nearby(...c).some(({b})=>Math.hypot(b.u-c[0],b.v-c[1])<b.length*.5+9)
 for(const {center,arms,drive} of nodes.values()){
  if(arms.length<2||nearBridge(center))continue
  arms.sort((a,b)=>a.angle-b.angle)
  const turn=arms.length===2
  if(!turn)wear.push([center,drive?4.4:6.5])
  for(let j=0;j<(turn?1:arms.length);j++){
   const a=arms[j],b=arms[(j+1)%arms.length]
   const gap=(b.angle-a.angle+2*Math.PI)%(2*Math.PI)
   const angle=turn?Math.min(gap,2*Math.PI-gap):gap
   if(a.reach<4||b.reach<4||angle<.72||angle>2.94)continue
   if(drive&&a.path===b.path)continue
   const points=[]
   for(let n=0;n<=12;n++){
    const t=n/12
    points.push(center.map((v,k)=>v+(a.point[k]-v)*(1-t)**2+(b.point[k]-v)*t*t))
   }
   points[0]=a.point;points[12]=b.point
   // Never pull the bend outside the old road surface or into a building.
   const pair=[a.path,b.path]
   if(points.some(q=>roadDistance(pair,...q)>2.55||
    paths.near(...q).some(s=>!(s.o.anchor&&(a.path.banks||b.path.banks))&&obstacleDistance(s,...q)<6.3)))continue
   const curve=roadPath(points,Math.min(a.path.width,b.path.width))
   if(!turn){fans.push(curve);continue}
   for(const arm of pair){
    if(!trim.has(arm))trim.set(arm,[0,arm.points.length-1])
   }
   for(const arm of [a,b])trim.get(arm.path)[arm.end?1:0]=arm.i
   if(a.path.banks||b.path.banks){
    const left=a.path.banks?.[a.i]||[0,0],right=b.path.banks?.[b.i]||[0,0]
    curve.banks=points.map((_,n)=>[0,1].map(k=>mix(left[a.end?k:1-k],right[b.end?1-k:k],n/12)))
   }
   curves.push(curve)
  }
 }
 const roads=paths.map(path=>{
  if(!trim.has(path))return path
  const [a,b]=trim.get(path),part=roadPath(path.points.slice(a,b+1))
  if(path.banks)part.banks=path.banks.slice(a,b+1)
  return part
 })
 const surface=[...roads,...curves,...lanes]
 return {roads:surface,fans,wear,curves,fields:corridor([...surface,...fans])}
}
