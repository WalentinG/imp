let W,H,K=1,objects,rocks,marshes,borders,channels,showBorders=true,labels=false,active;
const S=64;
function install(data){
 rockTiles.clear();active=data;active.landToken??=Symbol();active.projection=K;
 const g=data.grid,L=g.cellSize??128;
 W=g.w;H=g.h;
 world=terrainSampler(data);
 rocks=data.mesh.rocks;terrain();
 objects=[];marshes=[];channels=[];borders=[];
 for(const o of data.objects){
  const [u,v]=project(o.x/L,o.y/L);
  if(o.kind==='cliff')continue;
  if(o.kind==='field'){
   const [A,B,D,E]=o.axes.map(q=>q*o.scale*S),[u,v]=project(o.x/L,o.y/L-o.scale*.246);
   objects.push({light:lightAt(data.mesh,o.x/L,o.y/L-o.scale*.246),id:-2,u,v,A,B:B*K,D,E:E*K,variant:o.variant,layer:0});continue
  }
  if(o.kind==='marsh')marshes.push([u,v]);
  else {
   // Test the crown footprint against nearby field edges in grid space.
   const farmEdge=o.kind==='tree'&&neighbors(...o.cell).some(([x,y])=>{
    if(g.cells[y]?.[x]!=='g')return false
    const dx=Math.max(0,Math.abs(o.x/L-x-shift(y)-.5)-.5)
    const dy=Math.max(0,Math.abs(o.y/L-y-.5)-.5)
    return Math.hypot(dx,dy)<o.scale*.31
   })
   const anchor=o.anchor||(['rock','spur'].includes(o.kind)?[o.x/L,o.y/L-.44]:null)
   objects.push({anchor,pasture:o.kind==='cow'?o.cell:null,light:lightAt(active.mesh,o.x/L,o.y/L),id:o.variant,u,v,w:o.scale*S,h:o.ratio,layer:o.layer,farmEdge})
  }
 }
 objects.sort((a,b)=>a.layer-b.layer||a.v-b.v);
 naturalSprites=objects;refreshGame();
 function line(points){
  const path=new Path2D();points.forEach(([u,v],i)=>path[i?'lineTo':'moveTo'](...project(u/L,v/L)));
  path.center=project(points[0][0]/L,points[0][1]/L);return path
 }
 // Borders belong to the same plane as the selectable grid.
 borders=data.borders.map(points=>{
  const path=new Path2D();
  points.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x*S/L,y*S*K/L));
  path.center=[points[0][0]*S/L,points[0][1]*S*K/L];
  return path
 });
 for(const {points,width} of data.rivers)for(let i=1;i<points.length;i++){
  const path=line(points.slice(i-1,i+1)),[u,v]=path.center;
  const h=width[i]*S/L,glint=Math.sin(u*371+v*291),span=h*(.81+.115*Math.sin(u*.14+v*.08)+.065*glint);
  const [x,y]=project(points[i][0]/L,points[i][1]/L),angle=Math.atan2(y-v,x-u),a=angle+(glint>0?1:-1)*Math.PI/2;
  channels.push({path,u,v,width:span,glint,angle,x:u+Math.cos(a)*span*.48,y:v+Math.sin(a)*span*.48})
 }
 bakeWater();
}
function project(x,y){return [x*S,(y*S-world.height(x,y))*K]}
function drawChannels(ctx,visible){
 const reach=channels.filter(s=>visible(s.u,s.v));
 // Lit outer lip and a recessed channel. Keep all offsets in map units
 // so adjacent cached tiles sample the same stretch at their common edge.
 for(const [color,extra,offset] of [['#281f1480',3.1,0],['#c0a76cbd',1.6,.49],
   ['#392f1f',1.04,-.23],['#112c32',.46,0],['#28566a',-.38,.12]]){
  ctx.save();ctx.translate(offset,.68*offset)
  ctx.strokeStyle=color;
  for(const s of reach){
   ctx.lineWidth=Math.max(.18,s.width+extra);ctx.stroke(s.path);
  }
  ctx.restore()
 }
 // Sky reflection follows the channel and breaks up behind bends.
 for(const s of reach){
  const light=.5+.5*Math.sin(s.u*.23+s.v*.17+Math.sin(s.angle*2));
  if(light<.34)continue;
  ctx.strokeStyle=light>.81?'#b7dad4be':'#679fb58a';
  ctx.lineWidth=Math.max(.22,s.width*(.16+.28*light));
  ctx.stroke(s.path)
 }
 for(const s of reach)if(Math.abs(s.glint)>.59){
  ctx.fillStyle=Math.abs(s.glint)>.965?'#ffeac5cc':'#90b5b1aa';
  ctx.beginPath();ctx.ellipse(s.x,s.y,.47+.55*Math.abs(Math.sin(s.v)),.36,s.angle+s.glint*.36,0,Math.PI*2);ctx.fill()
 }
}
function drawCrossings(visible){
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
  ctx.fillStyle='#392518';ctx.fillRect(-11,-3.4,22,6.8);
  for(let n=0;n<16;n++){
   ctx.fillStyle=['#926741','#b18b5b','#866444','#a08561'][n%4];
   ctx.fillRect(-11+1.375*n,-3,1.18,6)
  }
  for(const side of [-1,1]){
   ctx.fillStyle='#dfbf82';ctx.fillRect(-11,side*3-.27,22,.54);
   for(let i=-10;i<=10;i+=5){
    ctx.fillStyle='#40291c';ctx.fillRect(i-.45,side*3-1.6,.9,2.4);
    ctx.fillStyle='#fadca6';ctx.fillRect(i-.45,side*3-1.6,.9,.6)
   }
  }
  ctx.restore()
 }
}

let naturalSprites,sceneRevision;
// A capital extends beyond its grid cell. Keep nearby cattle and their shadows
// clear of its walls and caption, without modifying the generated terrain.
function clearPastures(g){
 const capitals=(g.towns||[]).filter(t=>t.type==='capital')
 if(!capitals.length)return
 const groups=new Map()
 objects.forEach((o,index)=>{
  if(!o.pasture)return
  const [i,j]=o.pasture,key=j*g.w+i
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(index)
 })
 for(const group of groups.values()){
  const [i,j]=objects[group[0]].pasture,x=i+shift(j)+.5,y=j+.5
  const nearby=capitals.filter(t=>Math.abs(x-t.x-shift(t.y)-.5)<1.55&&Math.abs(y-t.y-.5)<1.55)
  if(!nearby.length)continue
  const walls=nearby.map(t=>project(t.x+shift(t.y)+.5+(t.dx||0),t.y+.88+(t.dy||0)))
  const taken=[]
  for(const index of group){
   const o=objects[index]
   let best=Infinity,choice=o
   for(let a=0;a<9;a++)for(let b=0;b<8;b++){
    const gx=x+(a-4)*.09,gy=y-.19+b*.086
    if(world.coast(gx,gy)<.33)continue
    const [u,v]=project(gx,gy)
    let cost=.055*Math.hypot(o.u-u,o.v-v)
    for(const [cx,cy] of walls){
     const dx=Math.abs(cx-u)/S,dy=(v-cy)/S
     const overlap=Math.min(1.05-dx,dy+1.13,.22-dy)
     cost+=S*(3*Math.max(0,overlap)+2*Math.max(0,Math.min(.70-dx,.64-dy,dy+.08)))
    }
    for(const p of taken)cost+=3*Math.max(0,.45*S-Math.hypot(u-p.u,1.34*(v-p.v)))
    if(cost<best){best=cost;choice={...o,u,v}}
   }
   objects[index]=choice;taken.push(choice)
  }
 }
}
function refreshGame(){
 const g=active.grid,L=g.cellSize??128;
 world.cities=(g.towns||[]).map(t=>({city:t.name,x:t.x+shift(t.y)+.5+(t.dx||0),y:t.y+.5+(t.dy||0)}))
 objects=naturalSprites.slice()
 clearPastures(g)
 for(const o of siteSprites(g,L)){
  const [u,v]=project(o.x/L,o.y/L)
  objects.push({light:lightAt(active.mesh,o.x/L,o.y/L),id:o.variant,u,v,w:o.scale*S,h:1,layer:o.layer})
 }
 objects.sort((a,b)=>a.layer-b.layer||a.v-b.v)
 for(const t of g.units||[]){
  const id={wood:77,farm:29,scout:79}[t.kind],w=Math.min(.96,.98*images[id+4].width/images[id+4].height)*S*(id===29?.74:1);
  const u=(t.x+shift(t.y)+.5)*S,v=(t.y+(id===29?.46:.5))*S*K;
  const sprite=images[id+4],height=w*sprite.height/sprite.width;
  const [ax,ay]=sources[id+4];
  objects.push({light:lightAt(active.mesh,u/S,v/(S*K)),id,u:u+(ax-.5)*w,v:v+(ay-.5)*height,w,h:1,layer:5})
  
  
 }

 sceneRevision=active.revision
}
function drawInfrastructure(){
 const g=active.grid,pt=(x,y)=>project(x+shift(y)+.5,y+.5)
 ctx.save()
 for(const [x,y,u,v] of g.roads||[]){
  // Sample the same terrain triangles as the sprites. The center stays
  // grassy between wheel tracks, including where segments meet.
  const start=x+shift(y)+.5,end=u+shift(v)+.5
  ctx.beginPath();ctx.moveTo(...pt(x,y))
  for(let n=1;n<=12;n++){
   const t=n/12
   ctx.lineTo(...project(mix(start,end,t),mix(y,v,t)+.5))
  }
  for(const [c,w] of [['#35231187',5.4],['#89673f',4],['#cfaa6d',3.1],['#947841',1.16]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
 }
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

// Rasterize river material once per projection. Allocate only occupied tiles.
let waterTiles
function bakeWater(){
 waterTiles=new Map()
 for(const s of channels){
  for(let i=Math.floor((s.u-16)/256);i<=Math.floor((s.u+16)/256);i++)
   for(let j=Math.floor((s.v-16)/256);j<=Math.floor((s.v+16)/256);j++){
    const key=i+','+j
    if(waterTiles.has(key))continue
    const tile=document.createElement('canvas');tile.width=tile.height=768
    const c=tile.getContext('2d'),x=i*256,y=j*256
    c.scale(3,3);c.translate(-x,-y);c.lineCap='round'
    drawChannels(c,(u,v)=>Math.abs(u-x-128)<148&&Math.abs(v-y-128)<148)
    waterTiles.set(key,{tile,x,y})
   }
 }
}
