// Road routing, common junctions, terrain search and access lanes.
// A landing point is chosen on the actual front silhouette. In the
// capital the visible gate is on the right-hand front wall.
function roadEntrance(o,side=0,front=.5){
 const box=roadSpriteBox(o),capital=o.sprite.name==='capital'
 const center=capital?.65:o.sprite.name==='town'?.53:front
 const f=side<0?.17:side>0?(capital?.79:.83):center
 const u=box.x+box.w*f
 let v=box.y+box.h*.75
 for(const [a,b,c,d] of roadMask(o.sprite))if(a<=f&&c>=f)v=Math.max(v,box.y+box.h*d)
 return [u,v-(side>0&&capital?box.h*.055:0)]
}
// Invert the rendered terrain projection locally, not the flat grid.
function roadGround(u,v,guess){
 const x=u/S
 let best=Infinity,y=guess
 for(let i=-24;i<=24;i++){
  const q=guess+i/32,d=Math.abs(project(x,q)[1]-v)
  if(d<best){best=d;y=q}
 }
 for(let i=0;i<5;i++)y+=(v-project(x,y)[1])/(S*K)*.65
 return [x,y]
}
function planTracks(g,sites=[],nature=naturalSprites||[]){
 if(!g.roads?.length)return []
 const nodes=new Map(),links=new Map(),entrances=[]
 // Large rocks and mountain sprites are solid visible obstacles; ordinary
 // vegetation can be removed from the finished corridor instead.
 const relevant=new Set()
 for(const [a,b,c,d] of g.roads)for(const [x,y] of [[a,b],[c,d]])
  for(let i=x-3;i<=x+3;i++)for(let j=y-3;j<=y+3;j++)relevant.add(i+','+j)
 const obstacles=[...sites,...nature.filter(o=>o.anchor||['peak','ridge','saddle'].includes(o.kind))].filter(o=>relevant.has(o.cell.join(',')))
 for(const {x,y} of g.forts||[]){
  const [u,v]=project(x+shift(y)+.5,y+.5)
  obstacles.push({cell:[x,y],fort:[u-10,v-13,u+10,v+4]})
 }
 const solid=obstacles.map(o=>o.fort?{o,x:o.fort[0],y:o.fort[1],w:20,h:17,rows:[o.fort]}:roadObstacle(o))
 // Projected bins cover the entire search window, including long detours.
 const bins=new Map(),townsByCell=new Map(),occupied=new Set()
 for(const o of sites){
  occupied.add(o.cell.join(','))
  if(o.layer===4)townsByCell.set(o.cell.join(','),o)
 }
 for(const box of solid){
  const {x,y,w,h}=box
  for(let i=Math.floor((x-7)/16);i<=Math.floor((x+w+7)/16);i++)
   for(let j=Math.floor((y-7)/16);j<=Math.floor((y+h+7)/16);j++){
    const key=i+j*65536
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(box)
   }
 }
 const near=(u,v)=>bins.get(Math.floor(u/16)+65536*Math.floor(v/16))||[]
 for(const [i,j,k,l] of g.roads||[])for(const [a,b,c,d] of [[i,j,k,l],[k,l,i,j]]){
  const key=a+','+b
  if(!links.has(key))links.set(key,[])
  links.get(key).push([c,d])
 }
 function pointCost(x,y){
  const [u,v]=project(x,y),z=world.height(x,y)
  const coast=world.coast(x,y)
  let cost=coast<.09?65+Math.max(0,-coast)*60:0
  const slope=Math.hypot(world.height(x+.07,y)-world.height(x-.07,y),world.height(x,y+.07)-world.height(x,y-.07))/(.14*S)
  cost+=Math.max(0,slope-.14)*16+Math.max(0,z-8)*.24+world.field(x,y,'scree')*2
  for(const o of near(u,v)){
   const d=obstacleDistance(o,u,v)
   cost+=Math.max(0,6.5-d)*20+Math.max(0,5.8-d)*180
  }
  return cost
 }
 function routeCost(){
  const cached=new Map()
  return (a,b)=>{
   const key=Math.round(a*200)+','+Math.round(b*200)
   if(!cached.has(key))cached.set(key,pointCost(a,b))
   return cached.get(key)
  }
 }
 function junction(i,j,k=i,l=j){
  const key=i+','+j,town=townsByCell.get(key)
  const dx=k+shift(l)-i-shift(j)
  const side=town&&(l<=j||Math.abs(dx)>.7)?Math.sign(dx):0
  const id=key+'/'+side
  if(nodes.has(id))return nodes.get(id)
  const x=i+shift(j)+.5,y=j+.5
  let p=[x,y],best=Infinity
  if(town){
   const gate=roadEntrance(town,side)
   // Prefer a short outward approach, sliding along the wall if blocked.
   for(const [out,down] of side?[[12,4],[11,7],[8,10],[5,12],[1,13]]:[[0,8],[0,12]]){
    const q=roadGround(gate[0]+side*out,gate[1]+down,y+.6)
    const score=pointCost(...q)+down*.5
    if(score<best){best=score;p=q}
   }
   entrances.push({town,gate,side,node:p})
  }else{
   const span=g.cells[j]?.[i]==='M'?7:3
   for(let a=-span;a<=span;a++)for(let b=-span;b<=span;b++){
    const q=[x+a*.135,y+b*.135]
    const score=pointCost(...q)+Math.hypot(a,b)*2.1
    if(score<best){best=score;p=q}
   }
  }
  nodes.set(id,p);return p
 }
 // Canonical junctions and degree-two tangents retain the previous smooth
 // geometry where terrain permits it.
 function tangent(i,j,k,l){
  const a=junction(i,j,k,l),b=junction(k,l,i,j),other=links.get(i+','+j)
  if(other?.length!==2||townsByCell.has(i+','+j))return [b[0]-a[0],b[1]-a[1]]
  const c=junction(...other.find(([x,y])=>x!==k||y!==l),i,j)
  const dx=b[0]-c[0],dy=b[1]-c[1],d=Math.hypot(dx,dy)||1,dist=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [dx/d*dist,dy/d*dist]
 }
 // Treat degree-two mountain runs as a single pass, then split the
 // continuous geometry back into logical edges. Otherwise the same valley
 // can be approached from both sides leaving a doubled-back spur at each peak.
 const edgeKey=(a,b)=>[a.join(','),b.join(',')].sort().join('/')
 const mountain=p=>['M','b','h'].includes(g.cells[p[1]]?.[p[0]])&&links.get(p.join(','))?.length===2&&!occupied.has(p.join(','))
 const passes=new Map(),visited=new Set()
 for(const [i,j,k,l] of g.roads||[]){
  let a=[i,j],b=[k,l]
  if(mountain(a)&&!mountain(b))[a,b]=[b,a]
  if(mountain(a)||!mountain(b)||visited.has(edgeKey(a,b)))continue
  const chain=[a,b]
  while(mountain(chain.at(-1))&&chain.length<=links.size){
   const from=chain.at(-2),last=chain.at(-1)
   const next=links.get(last.join(',')).find(p=>p[0]!==from[0]||p[1]!==from[1])
   if(chain.some(p=>p[0]===next[0]&&p[1]===next[1]))break
   chain.push(next)
  }
  if(mountain(chain.at(-1))||chain.length<3||chain.length>18||!chain.some(([x,y])=>g.cells[y]?.[x]==='M'))continue
  const start=junction(...chain[0],...chain[1]),end=junction(...chain.at(-1),...chain.at(-2))
  const cost=routeCost()
  const detour=roadDetour(start,end,cost,1.75)
  if(!detour)continue
  const points=detour.map(p=>project(...p)),lengths=[0]
  // Sample the two banks once per pass. Only expose rock where the
  // hillside rises above the bed or loose scree reaches the verge.
  for(let n=1;n<points.length-1;n++){
   const [x,y]=detour[n],a=detour[n-1],b=detour[n+1]
   const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1
   const z=world.height(x,y),scree=world.field(x,y,'scree')
   points[n].banks=[-1,1].map(side=>{
    const rise=r=>world.height(x-side*dy/d*r,y+side*dx/d*r)-z
    return clamp((rise(.12)-.35)*.55+scree+Math.max(0,rise(.42)-2)*.09)
   })
  }
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]))
  const count=chain.length-1
  function cut(distance){
   if(distance<=0)return points[0]
   if(distance>=lengths.at(-1)-1e-8)return points.at(-1)
   const i=lengths.findIndex(d=>d>=distance)
   if(i<=0)return points[0]
   const t=(distance-lengths[i-1])/(lengths[i]-lengths[i-1]||1)
   return [mix(points[i-1][0],points[i][0],t),mix(points[i-1][1],points[i][1],t)]
  }
  for(let i=0;i<count;i++){
   const from=lengths.at(-1)*i/count,to=lengths.at(-1)*(i+1)/count
   const part=[cut(from),...points.filter((_,j)=>lengths[j]>from&&lengths[j]<to),cut(to)]
   const [a,b]=chain.slice(i,i+2),key=edgeKey(a,b)
   const reverse=a[1]>b[1]||a[1]===b[1]&&a[0]>b[0]
   if(reverse)part.reverse()
   const pass=roadPath(part.map(([x,y])=>[x,y]))
   pass.banks=part.map(p=>reverse?p.banks?.slice().reverse():p.banks)
   visited.add(key);passes.set(key,pass)
  }
 }
 const paths=(g.roads||[]).map(([i,j,k,l])=>{
  if(j>l||j===l&&i>k){[i,j,k,l]=[k,l,i,j]}
  const pass=passes.get(edgeKey([i,j],[k,l]));if(pass)return pass
  const start=junction(i,j,k,l),end=junction(k,l,i,j),[x,y]=start,[u,v]=end
  const [tx,ty]=tangent(i,j,k,l),[sx,sy]=tangent(k,l,i,j)
  const cost=routeCost()
  let best=Infinity,points,worst
  for(const bend of [0,.08,-.08,.16,-.16,.24,-.24,.32,-.32,.5,-.5]){
   const path=[];let score=Math.abs(bend)*15,peak=0
   for(let n=0;n<=32;n++){
    const t=n/32,h=t*t*(3-2*t),f=t*(1-t)*(1-t),e=t*t*(1-t),q=16*t*t*(1-t)*(1-t)*bend
    const a=mix(x,u,h)+tx*f+sx*e+(v-y)*q,b=mix(y,v,h)+ty*f+sy*e-(u-x)*q
    const p=project(a,b),c=cost(a,b)
    score+=c;peak=Math.max(peak,c)
    if(path.length)score+=Math.hypot(p[0]-path.at(-1)[0],p[1]-path.at(-1)[1])*.025
    if(score>=best)break
    path.push(p)
   }
   if(score<best){best=score;points=path;worst=peak}
  }
  if(worst>12){
   const detour=roadDetour(start,end,cost)
   if(detour)points=detour.map(p=>project(...p))
  }
  return roadPath(points)
 })
 paths.entrances=entrances
 paths.near=near
 return paths
}
// Bounded eight-direction terrain search, only for difficult edges.
// Slope and silhouette penalties favour valleys and gradual approaches.
function roadDetour(start,end,cost,margin=1.05){
 const step=.10,x0=Math.min(start[0],end[0])-margin,y0=Math.min(start[1],end[1])-margin
 const w=Math.ceil((Math.abs(start[0]-end[0])+2*margin)/step)+1,h=Math.ceil((Math.abs(start[1]-end[1])+2*margin)/step)+1
 const index=p=>Math.round((p[0]-x0)/step)+w*Math.round((p[1]-y0)/step)
 const a=index(start),b=index(end)
 if(a===b)return [start,end]
 const point=i=>i===a?start:i===b?end:[x0+(i%w)*step,y0+Math.floor(i/w)*step]
 const dist=new Float64Array(w*h).fill(Infinity),prev=new Int32Array(w*h).fill(-1)
 const closed=new Uint8Array(w*h),cache=new Float64Array(w*h).fill(NaN),height=new Float64Array(w*h).fill(NaN)
 const sample=(values,i,p,fn)=>Number.isNaN(values[i])?(values[i]=fn(...p)):values[i]
 // Binary min-heap. Euclidean heuristic is consistent, so stale entries
 // can be discarded as soon as their node has been settled.
 const heap=[]
 function push(i,f){
  let k=heap.length
  while(k){
   const parent=(k-1)>>1
   if(heap[parent].f<=f)break
   heap[k]=heap[parent];k=parent
  }
  heap[k]={i,f}
 }
 function pop(){
  const first=heap[0],last=heap.pop()
  if(heap.length){
   let k=0
   while(2*k+1<heap.length){
    let child=2*k+1
    if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++
    if(heap[child].f>=last.f)break
    heap[k]=heap[child];k=child
   }
   heap[k]=last
  }
  return first.i
 }
 dist[a]=0;push(a,0)
 while(heap.length){
  const current=pop()
  if(current===b)break
  if(closed[current])continue
  closed[current]=1
  const x=current%w,y=Math.floor(current/w),p=point(current)
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy||x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue
   const i=current+dx+dy*w
   if(closed[i])continue
   const q=point(i),mid=[(p[0]+q[0])/2,(p[1]+q[1])/2]
   const length=Math.hypot(q[0]-p[0],q[1]-p[1]),grade=Math.abs(sample(height,current,p,world.height)-sample(height,i,q,world.height))/(S*length||1)
   const d=dist[current]+length*(1+(sample(cache,current,p,cost)+sample(cache,i,q,cost)+2*cost(...mid))*.10+Math.max(0,grade-.12)*8+Math.max(0,grade-.22)**2*65)
   if(d<dist[i]){dist[i]=d;prev[i]=current;push(i,d+Math.hypot(q[0]-end[0],q[1]-end[1]))}
  }
 }
 if(prev[b]<0)return null
 const path=[]
 for(let i=b;i>=0;i=prev[i])path.unshift(point(i))
 // Simplify the lattice path using cost-tested line of sight, then round
 // the remaining bends. Preserve the exact shared endpoints.
 function segmentCost(a,b){
  let total=0,peak=0,z=world.height(...a)
  const distance=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(distance/.045))
  for(let i=0;i<=n;i++){
   const x=mix(a[0],b[0],i/n),y=mix(a[1],b[1],i/n),next=world.height(x,y)
   const c=cost(x,y)+Math.max(0,Math.abs(next-z)*n/(S*distance||1)-.12)*20
   z=next
   total+=c;peak=Math.max(peak,c)
  }
  return {total:total/(n+1)*distance,peak,distance}
 }
 const simple=[start]
 for(let i=0;i<path.length-1;){
  let chosen=i+1,acc=0,peak=0,length=0
  for(let j=i+1;j<Math.min(path.length,i+17);j++){
   const next=segmentCost(path[j-1],path[j])
   acc+=next.total;peak=Math.max(peak,next.peak);length+=next.distance
   const direct=segmentCost(path[i],path[j])
   if(direct.peak<=peak+2&&direct.total<=acc+length*1.3)chosen=j
  }
  simple.push(path[chosen]);i=chosen
 }
 const rounded=[start]
 for(let i=1;i<simple.length-1;i++){
  const p=simple[i],a=simple[i-1],b=simple[i+1]
  let curve=null
  for(const radius of [.28,.16,.07]){
   const qa=Math.min(.45,radius/Math.hypot(p[0]-a[0],p[1]-a[1])),qb=Math.min(.45,radius/Math.hypot(p[0]-b[0],p[1]-b[1]))
   const q=[mix(p[0],a[0],qa),mix(p[1],a[1],qa)],r=[mix(p[0],b[0],qb),mix(p[1],b[1],qb)]
   const points=Array.from({length:9},(_,n)=>{const t=n/8;return [(1-t)**2*q[0]+2*t*(1-t)*p[0]+t*t*r[0],(1-t)**2*q[1]+2*t*(1-t)*p[1]+t*t*r[1]]})
   const max= Math.max(segmentCost(q,p).peak,segmentCost(p,r).peak)
   if(points.every((q,i)=>!i||segmentCost(points[i-1],q).peak<=max+2)){curve=points;break}
  }
  rounded.push(...(curve||[p]))
 }
 rounded.push(end)
 // Re-project frequent world samples; straight screen chords can otherwise
 // bridge over small terrain folds.
 const result=[start]
 for(let i=1;i<rounded.length;i++){
  const a=rounded[i-1],b=rounded[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.05))
  for(let k=1;k<=n;k++)result.push([mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])
 }
 return result
}
function planAccess(paths,sites){
 if(!paths.length)return []
 const result=[],near=corridor(paths)
 for(const {gate,node,town} of paths.entrances){
  const end=project(...node)
  // A single approach can turn into the gate. Shared aprons stay straight.
  const directions=[]
  for(const path of near(...end))for(const sign of [1,-1]){
   const a=sign===1?path.points[0]:path.points.at(-1)
   if(Math.hypot(a[0]-end[0],a[1]-end[1])>1e-5)continue
   for(let i=1;i<path.points.length;i++){
    const b=sign===1?path.points[i]:path.points.at(-1-i)
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
    if(length>4){directions.push([dx/length,dy/length]);break}
   }
  }
  let points=[gate,end]
  if(directions.length===1){
   const [dx,dy]=directions[0]
   const curve=Array.from({length:11},(_,i)=>{
    const t=i/10,h=t*(2-t),k=12*t*(1-t)
    return [mix(gate[0],end[0],h)-dx*k,mix(gate[1],end[1],h)-dy*k]
   })
   if(curve.every(q=>paths.near(...q).every(s=>s.o===town||obstacleDistance(s,...q)>6.3)))points=curve
  }
  const p=roadPath(points,ROAD_WIDTH)
  p.apron=true;p.site=town;result.push(p)
 }
 const groups=new Map()
 for(const o of sites.filter(o=>o.layer===3)){
  const key=o.cell.join(',')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 }
 for(const group of groups.values()){
  let chosen=null,best=Infinity
  for(const front of [.5,.32,.68])for(const o of group){
   const gate=roadEntrance(o,0,front),landing=[gate[0],gate[1]+4]
   for(const main of near(...landing))for(let i=1;i<main.points.length;i++){
    const a=main.points[i-1],b=main.points[i],dx=b[0]-a[0],dy=b[1]-a[1]
    const t=clamp(((landing[0]-a[0])*dx+(landing[1]-a[1])*dy)/(dx*dx+dy*dy||1))
    const join=[a[0]+t*dx,a[1]+t*dy],d=Math.hypot(join[0]-landing[0],join[1]-landing[1])
    const score=d+Math.abs(front-.5)*44
    if(d>S*.94||d<1||score>=best)continue
    const controls=[join]
    // Leave the main road across its verge, then turn toward the door.
    const length=Math.hypot(dx,dy)||1,sign=Math.sign(dx*(landing[1]-join[1])-dy*(landing[0]-join[0]))
    const reach=Math.min(9,d*.34)*sign/length
    const x=join[0]-dy*reach,y=join[1]+dx*reach
    let blocked=false
    for(let n=1;n<=12;n++){
     const t=n/12,h=t*t*(3-2*t),f=3*t*(1-t)**2,e=3*t*t*(1-t)
     const p=[mix(join[0],landing[0],h)+(x-join[0])*f,mix(join[1],landing[1],h)+(y-join[1])*f+Math.min(6,d*.25)*e]
     if(paths.near(...p).some(s=>obstacleDistance(s,...p)<(s.o===o?2:3.5))){blocked=true;break}
     controls.push(p)
    }
    if(!blocked&&![gate,[gate[0],gate[1]+2]].some(p=>paths.near(...p).some(s=>s.o!==o&&obstacleDistance(s,...p)<3.5))){
     best=score;chosen=roadPath([...controls,gate],3.7);chosen.site=o
    }
   }
  }
  if(chosen)result.push(chosen)
 }
 return result
}
