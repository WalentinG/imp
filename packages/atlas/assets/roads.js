// Геометрия коридора общая для колеи, полей, растительности, скота и мостов.
let tracks=[],accessTracks=[],roadBridges=[],pavement={roads:[],fans:[],wear:[]}
const ROAD_WIDTH=6.2,CLEAR_WIDTH=8.8
// Crossings are intersections of the actual drawn road and river, not cell centres.
let indexedChannels=null,channelCorridor=null
// Use both banks, not the direction of one short sample at the crossing.
// Reject a chord that leaves the track or makes the crossing more oblique.
function bridgeDeck(path,i,u,v,rx,ry,width){
 const pts=path.points,p=pts[i-1],q=pts[i]
 const angle=Math.atan2(q[1]-p[1],q[0]-p[0])
 const sine=a=>Math.abs(Math.cos(a)*ry-Math.sin(a)*rx)/(Math.hypot(rx,ry)||1)
 const length=clamp(width/Math.max(.35,sine(angle))+8,15,32)
 function bank(k,step){
  let left=length/2,x=u,y=v
  for(;k>=0&&k<pts.length;k+=step){
   const [a,b]=pts[k],d=Math.hypot(a-x,b-y)
   if(d>=left)return [x+(a-x)*left/d,y+(b-y)*left/d]
   left-=d;x=a;y=b
  }
  return [x,y]
 }
 const [x,y]=bank(i-1,-1),[a,b]=bank(i,1)
 const bearing=Math.atan2(b-y,a-x)
 const fits=Math.hypot(a-x,b-y)>.85*length&&sine(bearing)+.015>=sine(angle)&&
  [-.5,-.25,.25,.5].every(t=>roadDistance([path],u+t*length*Math.cos(bearing),v+t*length*Math.sin(bearing))<1.35)
 return {u,v,a:fits?bearing:angle,length,half:path.width/2+.48}
}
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
   result.push(bridgeDeck(p,i,u,v,rx,ry,c.width))
  }
 }
 return result
}
// A short stone arch follows the perspective of each front wall.
function drawRoadGates(o){
 for(const {town,gate,side} of tracks.entrances||[]){
  if(town!==o||!side)continue
  ctx.save();ctx.translate(...gate);ctx.transform(side,-.32,0,1,0,0)
  ctx.beginPath();ctx.moveTo(-2.1,0);ctx.lineTo(-2.1,-3.4)
  ctx.arc(0,-3.4,2.1,Math.PI,2*Math.PI);ctx.lineTo(2.1,0)
  ctx.fillStyle='#211b15';ctx.fill()
  ctx.lineWidth=1.15;ctx.strokeStyle=side>0?'#76604a':'#b79770';ctx.stroke()
  ctx.fillStyle='#d0b58a';ctx.fillRect(-.55,-6.5,1.1,1.4)
  ctx.restore()
 }
}
// Remove only the local strip from the mountain overlay, exposing
// terrain beneath it. The original sprites survive road removal.
function cutRoadPasses(pen,paths){
 pen.save()
 pen.globalCompositeOperation='destination-out'
 pen.lineCap=pen.lineJoin='round'
 pen.strokeStyle='#000'
 for(const path of paths)if(path.banks&&path.banks.some(([a,b])=>a||b)){
  pen.lineWidth=roadClearance(path)
  pen.stroke(path)
 }
 pen.restore()
}
function drawRoadBeds(roads){
 // Soft grass fringe, compacted earth, darker grass between the tracks.
 for(const [color,width] of [['#49311e50',8.7],['#7050369a',7.3],['#92613e',5.9],['#ac7951',4.6]]){
  ctx.strokeStyle=color
  for(const path of roads){ctx.lineWidth=width*path.width/ROAD_WIDTH;ctx.stroke(path)}
 }
}
// Grade the retaining lip once per refresh. A drop toward the viewer
// exposes masonry; level stretches and the uphill side keep natural rock.
function roadWall(path){
 const p=path.points
 const drop=p.map(([u,v],i)=>{
  if(!path.banks[i]?.some(Boolean))return 0
  const x=u/S,y0=v/(S*K)
  let y=y0
  for(let j=0;j<3;j++)y=y0+world.height(x,y)/S
  return world.height(x,y)-world.height(x,y+.26)
 })
 return drop.map((z,i)=>clamp(((drop[i-1]??z)+2*z+(drop[i+1]??z)-8)/10))
}
function drawWall(samples,depths){
 for(let i=1;i<samples.length;i++){
  const [x,y]=samples[i-1],[u,v]=samples[i],dx=u-x,dy=v-y,d=Math.hypot(dx,dy)
  if(d<.01)continue
  const slope=clamp((Math.abs(dx)/d-.48)*2.5)
  const a=depths[i-1]*slope,b=depths[i]*slope
  if(Math.max(a,b)<.08)continue
  const side=Math.sign(dx),ox=-dy/d*side*3.78,oy=Math.abs(dx)/d*3.78
  const overlap=side*.22
  const h=3.7*a,k=3.7*b
  function face(lo,hi,color){
   ctx.fillStyle=color;ctx.beginPath()
   ctx.moveTo(x+ox-overlap,y+oy+h*lo);ctx.lineTo(u+ox+overlap,v+oy+k*lo)
   ctx.lineTo(u+ox+overlap,v+oy+k*hi);ctx.lineTo(x+ox-overlap,y+oy+h*hi);ctx.fill()
  }
  face(-.12,1.32,'#2e211ab8')
  for(let j=0;j<2;j++){
   const block=Math.floor((x+j*1.7)/3.5)
   face(j*.5,j*.5+.44,Math.sin(block*27+j)>0?'#947b5b':'#6c5b48')
   if(block!==Math.floor((u+j*1.7)/3.5)){
    ctx.strokeStyle='#322719ac';ctx.lineWidth=.27
    ctx.beginPath();ctx.moveTo(u+ox,v+oy+k*j*.5);ctx.lineTo(u+ox,v+oy+k*(j*.5+.44));ctx.stroke()
   }
  }
  face(-.16,.04,'#c9b189')
 }
}
function drawDirt(path){
 const scale=path.width/ROAD_WIDTH
 const sides=[[],[]],samples=[],banks=[],depths=[]
 for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.1))
  for(let j=0;j<n;j++){
   samples.push([mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)])
   if(path.banks){
    banks.push(path.banks[i-1]||path.banks[i])
    depths.push(mix(path.wall[i-1],path.wall[i],j/n))
   }
  }
 }
 samples.push(path.points.at(-1))
 samples.forEach(([x,y],i)=>{
  const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)]
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1
  const n=Math.sin(x*43.19+y*21.73),q=Math.sin(x*19.7-y*35.3)
  for(let j=0;j<2;j++){
   const offset=(j?1:-1)*scale*(1.35+.19*Math.sin(x*.29+y*.23))
   sides[j].push([x-dy/d*offset,y+dx/d*offset])
   const cut=banks[i]?.[j]||0
   if(cut>.12){
    // The uphill face casts a narrow shadow. The opposite lip catches
    // the light. Vary the depth in patches rather than outlining the road.
    const side=j?1:-1,lit=side*dx>0
    const rise=cut*(.65+.35*Math.sin(.24*x+.19*y+side))
    const r=side*(3.9+rise*(1.5+.7*q)),u=x-dy/d*r,v=y+dx/d*r
    ctx.fillStyle=lit?'#9e8c6f68':'#37281968'
    ctx.beginPath();ctx.ellipse(u,v,1.5,.52+rise*1.25,Math.atan2(dy,dx),0,Math.PI*2);ctx.fill()
    if(n>.12){
     const size=.33+rise*1.5*Math.abs(q)
     ctx.fillStyle=q>0?'#857863':'#625749'
     ctx.beginPath();ctx.moveTo(u-size,v+.4*size);ctx.lineTo(u-.4*size,v-size)
     ctx.lineTo(u+.64*size,v-.54*size);ctx.lineTo(u+size,v+.5*size);ctx.fill()
     ctx.fillStyle=lit?'#d7bb90c0':'#b7a17ea0'
     ctx.beginPath();ctx.moveTo(u-size,v+.4*size);ctx.lineTo(u-.4*size,v-size)
     ctx.lineTo(u+.64*size,v-.54*size);ctx.fill()
    }
   }
   if(!path.apron&&cut<.12&&n>.32&&i%2===0){
    const edge=(j?1:-1)*scale*(3.65+.42*q)
    const u=x-dy/d*edge,v=y+dx/d*edge
    ctx.fillStyle=q>0?'#89833c89':'#5b612b75'
    ctx.beginPath();ctx.ellipse(u,v,.56+.42*n,.28,Math.atan2(dy,dx),0,Math.PI*2);ctx.fill()
   }
   if(i%2===0){
    const edge=(j?1:-1)*scale*(3.1+.64*q)
    ctx.fillStyle=n>0?'#c99b7080':'#70432c88'
    ctx.fillRect(x-dy/d*edge,y+dx/d*edge,.45+.55*Math.abs(n),.38)
   }
  }
  if(i%2===0){
   ctx.fillStyle=n>0?'#693e2598':'#deb182a0'
   ctx.fillRect(x+n*scale*1.3,y+q*.8,.4+.55*Math.abs(n),.42)
  }
 })
 if(path.wall){
  depths.push(path.wall.at(-1))
  drawWall(samples,depths)
 }
 for(const side of sides){
  const rut=roadPath(side)
  ctx.strokeStyle='#dfab7875';ctx.lineWidth=1.48*scale;ctx.stroke(rut)
  ctx.strokeStyle='#75472d99';ctx.lineWidth=.71*scale;ctx.stroke(rut)
 }
}
function drawInfrastructure(){
 const g=active.grid,pt=(x,y)=>project(x+shift(y)+.5,y+.5)
 ctx.save()
 for(const path of [...tracks,...accessTracks])if(path.apron){
  ctx.strokeStyle='#9c895b75';ctx.lineWidth=9;ctx.stroke(path)
 }
 const {roads,fans}=pavement
 drawRoadBeds([...roads,...fans])
 for(const path of roads)drawDirt(path)
 // Short courses of worn threshold stones fade into the clay apron.
 for(const path of accessTracks)if(path.apron){
  const [x,y]=path.points[0],[u,v]=path.points.at(-1)
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(v-y,u-x))
  for(let row=0;row<3;row++){
   ctx.globalAlpha=.84-row*.21
   for(let j=0;j<4;j++){
    ctx.fillStyle=(row+j)%2?'#ad9776':'#89765b'
    ctx.fillRect(row*1.34,j*1.4-2.8,1.21,1.27)
   }
  }
  ctx.restore()
 }
 // Faint turning tracks in the inside wedges of a fork.
 ctx.strokeStyle='#78472b55';ctx.lineWidth=.8
 for(const path of fans)ctx.stroke(path)
 function wear([x,y],r){
  const wash=ctx.createRadialGradient(x,y,0,x,y,r)
  wash.addColorStop(0,'#ab7751fa');wash.addColorStop(1,'#a36b4800')
  ctx.fillStyle=wash;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 for(const [point,r] of pavement.wear)wear(point,r)
 drawRails(ctx,tracks,g,active.board?.rails)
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
function canDrawRoad(a,b,x,y,board){
 if(!neighbors(a,b).some(([i,j])=>i===x&&j===y))return false
 if(!board.cells?.[y]?.[x]||'~?'.includes(board.cells[y][x]))return false
 return !(board.roads||[]).some(([i,j,k,l])=>i===a&&j===b&&k===x&&l===y||k===a&&l===b&&i===x&&j===y)
}
function roadOrder(unit,x,y,board){
 if(!unit||unit.kind!=='engineer'||!canDrawRoad(unit.x,unit.y,x,y,{...active.grid,roads:board.roads}))return null
 return {power:unit.owner,unit:unit.id,order:'road',x,y}
}
// Дороги черновика: те же пути, что построятся; участок зависит только от своих концов и земли.
let roadPlans=[]
function planRoads(){
 const roads=active.board?.plans?.roads
 roadPlans=roads?.length?planTracks({...active.grid,roads},objects.filter(o=>o.layer===3||o.layer===4)):[]
}
function drawRoadPlans(){
 if(!roadPlans.length)return
 ctx.save();ctx.lineCap='butt'
 for(const [color,width,dash] of [['#2b1c0ce0',ROAD_WIDTH+2.4,[]],['#fff1a5',ROAD_WIDTH-1,[5,4]]]){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash)
  for(const path of roadPlans)ctx.stroke(path)
 }
 ctx.restore()
}
let roadPreview=null,roadStart=null
function previewRoad(unit,x,y){
 roadPreview=null
 if(!unit)return
 const g=active.grid
 if(!g.cells[y]?.[x]||'~?'.includes(g.cells[y][x])||!neighbors(unit.x,unit.y).some(([a,b])=>a===x&&b===y))return
 const sites=objects.filter(o=>o.layer===3||o.layer===4)
 roadPreview=planTracks({...g,roads:[...(g.roads||[]),[unit.x,unit.y,x,y]]},sites).at(-1)
}
