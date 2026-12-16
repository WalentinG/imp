// Геометрия коридора общая для колеи, полей, растительности, скота и мостов.
let tracks=[],roadBridges=[]
const ROAD_WIDTH=6.2,CLEAR_WIDTH=8.8
function roadKey(a,b){return Math.floor(a/S)+','+Math.floor(b/S)}
function corridor(paths){
 const bins=new Map()
 for(const path of paths){
  const [a,b,c,d]=path.bounds
  for(let j=Math.floor((b-S)/S);j<=Math.floor((d+S)/S);j++)
   for(let i=Math.floor((a-S)/S);i<=Math.floor((c+S)/S);i++){
    const k=i+','+j
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(path)
   }
 }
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
// Sample the lower silhouette; a crown may cast shade beside a road but
// its trunk and lower branches must not conceal the travelled surface.
function spriteRoadDistance(paths,o,fraction){
 const h=o.w*o.sprite.image.height/o.sprite.image.width*o.h
 let d=Infinity
 for(const x of [-.36,0,.36])for(const y of [0,.5,1]){
  d=Math.min(d,roadDistance(paths,o.u+x*o.w,o.v-h*fraction*y))
 }
 return d
}
function roadPath(points){
 const p=new Path2D()
 points.forEach((xy,n)=>p[n?'lineTo':'moveTo'](...xy))
 p.points=points
 p.bounds=[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))]
 return p
}
function planTracks(g,sites=[]){
 const nodes=new Map(),links=new Map()
 for(const [i,j,k,l] of g.roads||[]){
  for(const [a,b,c,d] of [[i,j,k,l],[k,l,i,j]]){
   const key=a+','+b
   if(!links.has(key))links.set(key,[])
   links.get(key).push([c,d])
  }
 }
 function junction(i,j){
  const id=i+','+j
  if(nodes.has(id))return nodes.get(id)
  let x=i+shift(j)+.5,y=j+.5
  const town=(g.towns||[]).find(t=>t.x===i&&t.y===j)
  // The front of the settlement, rather than the middle of its rooftops.
  if(town){x+=town.dx||0;y+=(town.dy||0)+.60}
  const p=[x,y];nodes.set(id,p);return p
 }
 // A degree-two node has a shared tangent: both adjoining edges ease
 // into the same curve. Branch nodes retain a distinct common centre.
 function tangent(i,j,k,l){
  const a=junction(i,j),b=junction(k,l),other=links.get(i+','+j)
  if(other?.length!==2)return [b[0]-a[0],b[1]-a[1]]
  const c=junction(...other.find(([x,y])=>x!==k||y!==l))
  const dx=b[0]-c[0],dy=b[1]-c[1],d=Math.hypot(dx,dy)||1,dist=Math.hypot(b[0]-a[0],b[1]-a[1])
  return [dx/d*dist,dy/d*dist]
 }
 function cost(a,b,ends,nearby){
  const [u,v]=project(a,b)
  let score=world.coast(a,b)<.07?12:0
  for(const o of nearby){
   if(ends.some(t=>t[0]===o.cell[0]&&t[1]===o.cell[1])&&o.layer===4)continue
   const dx=Math.abs(u-o.u),dy=Math.abs(v-o.v+o.w*.07)
   score+=Math.max(0,Math.min(o.w*.43+5-dx,o.w*.21+5-dy))*.8
  }
  return score
 }
 return (g.roads||[]).map(([i,j,k,l])=>{
  // Canonical orientation keeps the same geometry after reversing an edge.
  if(j>l||j===l&&i>k){[i,j,k,l]=[k,l,i,j]}
  const [x,y]=junction(i,j),[u,v]=junction(k,l)
  const [tx,ty]=tangent(i,j,k,l),[sx,sy]=tangent(k,l,i,j)
  const nearby=sites.filter(o=>Math.abs(o.cell[0]-i)<=3&&Math.abs(o.cell[1]-j)<=3||Math.abs(o.cell[0]-k)<=3&&Math.abs(o.cell[1]-l)<=3)
  let best=Infinity,points
  for(const bend of [0,.08,-.08,.16,-.16,.24,-.24,.32,-.32]){
   const path=[]
   let score=Math.abs(bend)*15
   for(let n=0;n<=32;n++){
    const t=n/32,h=t*t*(3-2*t),f=t*(1-t)*(1-t),e=t*t*(1-t)
    const q=16*t*t*(1-t)*(1-t)*bend
    const a=mix(x,u,h)+tx*f+sx*e+(v-y)*q,b=mix(y,v,h)+ty*f+sy*e-(u-x)*q
    const p=project(a,b)
    score+=cost(a,b,[[i,j],[k,l]],nearby)
    if(path.length)score+=Math.hypot(p[0]-path.at(-1)[0],p[1]-path.at(-1)[1])*.025
    path.push(p)
   }
   if(score<best){best=score;points=path}
  }
  return roadPath(points)
 })
}
// Crossings are intersections of the actual drawn road and river, not cell centres.
let indexedChannels=null,channelCorridor=null
function planRoadBridges(paths){
 if(!paths.length)return []
 if(indexedChannels!==channels){
  indexedChannels=channels;channelCorridor=corridor(channels.map(c=>{
  const p=c.path,p0=p.points[0],p1=p.points[1]
  p.bounds=[Math.min(p0[0],p1[0]),Math.min(p0[1],p1[1]),Math.max(p0[0],p1[0]),Math.max(p0[1],p1[1])]
  p.channel=c;return p
  }))
 }
 const result=[]
 for(const p of paths)for(let i=1;i<p.points.length;i++){
  const a=p.points[i-1],b=p.points[i],dx=b[0]-a[0],dy=b[1]-a[1]
  for(const path of channelCorridor(a[0],a[1])){
   const c=path.channel
   if(Math.hypot(c.u-a[0],c.v-a[1])>16)continue
   const e=c.path.points
   if(!e)continue
   const [x,y]=e[0],rx=e[1][0]-x,ry=e[1][1]-y,den=dx*ry-dy*rx
   if(Math.abs(den)<.001)continue
   const t=((x-a[0])*ry-(y-a[1])*rx)/den,r=((x-a[0])*dy-(y-a[1])*dx)/den
   if(t<0||t>1||r<0||r>1)continue
   const u=a[0]+dx*t,v=a[1]+dy*t
   if(result.some(o=>Math.hypot(o.u-u,o.v-v)<Math.max(13,o.length*.7)))continue
   result.push({u,v,a:Math.atan2(dy,dx),length:clamp(c.width/Math.max(.35,Math.abs(den)/Math.hypot(dx,dy)/Math.hypot(rx,ry))+8,15,32)})
  }
 }
 return result
}
function drawDirt(path){
 // A feathered verged earth bed and two independent worn wheel ruts.
 for(const [c,w] of [['#493c2350',ROAD_WIDTH+2.2],['#78664480',ROAD_WIDTH+1],['#ad925e',5.0],['#8c814e',2.6]]){
  ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(path)
 }
 const sides=[[],[]]
 path.points.forEach(([x,y],i)=>{
  const a=path.points[Math.max(0,i-1)],b=path.points[Math.min(path.points.length-1,i+1)]
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1
  for(let j=0;j<2;j++){
   const q=(j?1:-1)*(1.34+.25*Math.sin(x*.29+y*.23))
   sides[j].push([x-dy/d*q,y+dx/d*q])
  }
 })
 for(let i=2;i<path.points.length-2;i+=2){
  const [x,y]=path.points[i],n=Math.sin(x*43.19+y*21.73)
  ctx.fillStyle=n>0?'#897b467f':'#d1b2789c'
  ctx.fillRect(x+n*.6,y+n*.35,.45+Math.abs(n)*.65,.45)
 }
 for(const side of sides){
  const rut=roadPath(side)
  ctx.strokeStyle='#c6ab76';ctx.lineWidth=1.55;ctx.stroke(rut)
  ctx.strokeStyle='#79634491';ctx.lineWidth=.42;ctx.stroke(rut)
 }
}
function drawInfrastructure(){
 const g=active.grid,pt=(x,y)=>project(x+shift(y)+.5,y+.5)
 ctx.save()
 for(const path of tracks)drawDirt(path)
 for(const {x,y} of g.forts||[]){
  const [u,v]=pt(x,y);ctx.fillStyle='#635345';ctx.fillRect(u-10,v-9,20,13)
  for(const i of [-10,5]){ctx.fillStyle='#c8ae87';ctx.fillRect(u+i,v-13,6,16)}
 }
 for(const {x,y} of g.ports||[]){
  const [u,v]=pt(x,y)
  for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#aa7950':'#745034';ctx.fillRect(u-6,v+i*2,12,2)}
 }
 ctx.restore()
}

function drawCrossings(visible){
 for(const {u,v,a,length} of roadBridges){
  if(!visible(u,v))continue
  ctx.save();ctx.translate(u,v);ctx.rotate(a)
  ctx.fillStyle='#302719a0';ctx.fillRect(-length/2,-3,length,8.5)
  ctx.fillStyle='#665340';ctx.fillRect(-length/2-1,-4,length+2,8)
  for(let x=-length/2;x<length/2;x+=1.45){
   ctx.fillStyle=Math.sin(x*39)>.1?'#b08a59':'#98754b';ctx.fillRect(x,-3.3,1.3,6.6)
  }
  for(const y of [-3.6,3.6]){
   ctx.strokeStyle=y<0?'#e8c48c':'#6a4b30';ctx.lineWidth=.9
   ctx.beginPath();ctx.moveTo(-length/2,y);ctx.lineTo(length/2,y);ctx.stroke()
   for(let x=-length/2;x<=length/2;x+=5){ctx.fillStyle='#65472d';ctx.fillRect(x-.5,y-1,1,2)}
  }
  ctx.restore()
 }
 const L=active.grid.cellSize||128;
 for(const {from,to,angle} of active.crossings){
  const [x,y]=project(from[0]/L,from[1]/L),[u,v]=project(to[0]/L,to[1]/L);
  if(!visible(u,v))continue;
  const sign=(u-x)*Math.cos(angle)+(v-y)*Math.sin(angle)<0?-1:1;
  const a=Math.atan2(Math.sin(angle)*K*sign,Math.cos(angle)*sign);
  ctx.save();ctx.translate(u,v);ctx.rotate(a);
  const dx=x-u,dy=y-v;
  ctx.beginPath();ctx.moveTo(dx*Math.cos(a)+dy*Math.sin(a),dy*Math.cos(a)-dx*Math.sin(a));
  ctx.quadraticCurveTo(-18,0,-6,0);ctx.moveTo(7,0);ctx.lineTo(15,1);
  for(const [col,w] of [['#35230980',5],['#b2955eaf',3],['#726038',1.1]]){
   ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()
  }
  // Bridge shadow falls southeast in world space regardless of deck angle.
  ctx.save()
  ctx.translate(2.5*Math.cos(a)+1.7*K*Math.sin(a),1.7*K*Math.cos(a)-2.5*Math.sin(a))
  ctx.fillStyle='#170e09aa';ctx.fillRect(-11,-3.5,22,7)
  ctx.restore()
  for(const side of [-1,1]){
   for(let i=0;i<4;i++){
    const y=-4+i*2
    ctx.fillStyle='#51483c';ctx.fillRect(side*10-1.6,y,3.5,2)
    ctx.fillStyle=i%2?'#b5a077':'#938469';ctx.fillRect(side*10-1.6,y,3.1,1.54)
   }
  }
  // Recess the deck between stone abutments, with a sunlit upstream rail.
  ctx.fillStyle='#332219';ctx.fillRect(-11,-3.65,22,7.8)
  ctx.fillStyle='#907657';ctx.fillRect(-10,3.45,20,.48)
  for(let n=0;n<16;n++){
   ctx.fillStyle=['#926741','#b18b5b','#866444','#a08561'][n%4];
   ctx.fillRect(-11+1.375*n,-3,1.18,6)
  }
  for(const side of [-1,1]){
   ctx.fillStyle=side<0?'#ffe3a6':'#b89262';ctx.fillRect(-11,side*3-.27,22,.54);
   for(let i=-10;i<=10;i+=5){
    ctx.fillStyle='#40291c';ctx.fillRect(i-.45,side*3-1.6,.9,2.4);
    ctx.fillStyle='#fadca6';ctx.fillRect(i-.45,side*3-1.6,.9,.6)
   }
  }
  ctx.restore()
 }
}


// Atlas does not resolve game turns. Validate/submit are supplied by the game host.
function roadOrder(unit,x,y,board){
 if(!unit||unit.kind!=='engineer'||!neighbors(unit.x,unit.y).some(([a,b])=>a===x&&b===y))return null
 if(!active.grid.cells[y]?.[x]||'~?'.includes(active.grid.cells[y][x]))return null
 if((board.roads||[]).some(([a,b,c,d])=>a===unit.x&&b===unit.y&&c===x&&d===y||c===unit.x&&d===unit.y&&a===x&&b===y))return null
 return {power:unit.owner,unit:unit.id,order:'road',x,y}
}
let roadPreview=null
function previewRoad(unit,x,y){
 roadPreview=null
 if(!unit)return
 const g=active.grid
 if(!g.cells[y]?.[x]||'~?'.includes(g.cells[y][x])||!neighbors(unit.x,unit.y).some(([a,b])=>a===x&&b===y))return
 const sites=objects.filter(o=>o.layer===3||o.layer===4)
 roadPreview=planTracks({...g,roads:[...(g.roads||[]),[unit.x,unit.y,x,y]]},sites).at(-1)
}
