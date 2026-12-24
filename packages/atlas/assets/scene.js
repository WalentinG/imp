let landscape;
let W,H,K=1,objects,rocks,marshes,borders,channels,showBorders=true,labels=false,active;
const S=64;
function install(data){
 ranges.forget();active=data;active.landToken??=Symbol();active.projection=K;
 const g=data.grid,L=g.cellSize??128;
 landscape=createLandscape(g,sprite,S);
 W=g.w;H=g.h;
 world=terrainSampler(data);
 rocks=data.mesh.rocks;terrain();
 objects=[];marshes=[];channels=[];borders=[];
 const placements=data.overlayPlots?data.objects.concat(data.overlayPlots):data.objects
 for(const o of placements){
  if(o.kind==='cliff')continue;
  const kind=g.cells[o.cell[1]][o.cell[0]]
  if(isCrop(kind)&&kind!=='g'&&['tree','shrub','scrub','willow'].includes(o.kind))continue
  const [u,v]=project(o.x/L,o.y/L);
  if(o.kind==='field'){
   const [A,B,D,E]=o.axes.map(q=>q*o.scale*S),[u,v]=project(o.x/L,o.y/L-o.scale*.246);
   objects.push({light:lightAt(data.mesh,o.x/L,o.y/L-o.scale*.246),id:-2,kind:o.kind,cell:o.cell,u,v,...landscape.plot(kind,o,u,v,project),A,B:B*K,D,E:E*K,variant:o.variant,layer:0});continue
  }
  if(o.kind==='marsh')marshes.push([u,v]);
  else {
   // Test the crown footprint against nearby field edges in grid space.
   const farmEdge=o.kind==='tree'&&neighbors(...o.cell).some(([x,y])=>{
    if(!isCrop(g.cells[y]?.[x]))return false
    const dx=Math.max(0,Math.abs(o.x/L-x-shift(y)-.5)-.5)
    const dy=Math.max(0,Math.abs(o.y/L-y-.5)-.5)
    return Math.hypot(dx,dy)<o.scale*.31
   })
   const anchor=o.anchor||(['rock','spur'].includes(o.kind)?[o.x/L,o.y/L-.44]:null)
   objects.push({anchor,kind:o.kind,cell:o.cell,pasture:(o.kind==='cow'||o.kind==='sheep')?o.cell:null,light:lightAt(active.mesh,o.x/L,o.y/L),id:o.variant,u,v,w:o.scale*S*((o.kind==='cow'||o.kind==='sheep') ? .75 : 1),h:o.ratio,...landscape.nature(o,spriteFor(o.variant)),layer:o.layer,farmEdge})
  }
 }
 landscape.addGround(objects,project,K,data.mesh);
 objects.sort((a,b)=>a.layer-b.layer||a.v-b.v);
 naturalSprites=objects;
 function line(points){
  const path=new Path2D();points.forEach(([u,v],i)=>path[i?'lineTo':'moveTo'](...project(u/L,v/L)));
  path.points=points.map(([u,v])=>project(u/L,v/L));path.center=path.points[0];return path
 }
 // Borders belong to the same plane as the selectable grid.
 borders=data.borders.map(points=>{
  const path=new Path2D();
  points.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x*S/L,y*S*K/L));
  path.center=[points[0][0]*S/L,points[0][1]*S*K/L];
  return path
 });
 // Extend outgoing channels through the same two-cell apron as the mesh.
 // Keep render-only samples out of the game river and crossing data.
 function visibleReach(river){
  if(!data.extendY||!river.points.length)return river
  const [x,y]=river.points.at(-1),edge=y<0?-1:y>H*L?1:0
  if(!edge)return river
  const points=river.points.slice(),width=river.width.slice()
  const distance=2*L-Math.abs(y-(edge>0?H*L:0))
  const count=Math.ceil(distance/(L*.05))
  for(let i=1;i<=count;i++){
   const t=i/count
   points.push([x+.072*L*t*Math.sin(t*6+x/L),y+edge*distance*t])
   width.push(river.width.at(-1))
  }
  return {points,width}
 }
 for(const [index,river] of data.rivers.entries()){
  const valley=g.art?.valleyRiver===index
  const end=river.cells.at(-1)
  const outlet=valley&&end&&g.cells[end[1]][end[0]]==='~'
  const {points,width}=visibleReach(river)
  let length=0,nextShelf=0
  for(let i=1;i<points.length;i++){
   const path=line(points.slice(i-1,i+1)),[u,v]=path.center;
   const h=width[i]*S/L,glint=Math.sin(u*371+v*291);
   const baseWidth=h*(.81+.115*Math.sin(u*.14+v*.08)+.065*glint);
   const current=1+.22*Math.sin(length*.091)+.16*Math.sin(length*.21)
   const span=valley?Math.min(15,baseWidth*(1.32+2.85*smooth(clamp(i/65)))*current):baseWidth
   const fade=outlet?smooth(clamp((points.length-1-i)/13)):1
   const [x,y]=project(points[i][0]/L,points[i][1]/L),angle=Math.atan2(y-v,x-u),a=angle+(glint>0?1:-1)*Math.PI/2;

   // Place shelves by distance, independent of river sampling and tile edges.
   const shelf=valley&&length>=nextShelf
   if(shelf)nextShelf=length+19+glint*8
   length+=Math.hypot(x-u,y-v)
   channels.push({path,u,v,valley,shelf,fade,width:span,glint,angle,x:u+Math.cos(a)*span*.48,y:v+Math.sin(a)*span*.48})
  }
 }
 bakeWater();refreshGame();
}
function project(x,y){return [x*S,(y*S-world.height(x,y))*K]}
let naturalSprites,sceneRevision;
// A capital extends beyond its grid cell. Keep nearby cattle and their shadows
// clear of its walls and caption, without modifying the generated terrain.
function clearPastures(g){
 const capitals=(g.towns||[]).filter(t=>t.type==='capital')
 if(!capitals.length&&!tracks.length)return
 const near=corridor([...tracks,...accessTracks])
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
  const routes=near(x*S,project(x,y)[1])
  if((!nearby.length||objects[group[0]].sprite.name.startsWith('sheep'))&&!routes.length)continue
  const walls=nearby.map(t=>project(t.x+shift(t.y)+.5+(t.dx||0),t.y+.88+(t.dy||0)))
  const taken=[]
  for(const index of group){
   const o=objects[index]
   if(routes.length&&!nearby.length&&!overlapsRoad(routes,o)){taken.push(o);continue}
   let best=Infinity,choice=null
   const count=routes.length?13:11
   for(let a=0;a<count;a++)for(let b=0;b<count;b++){
    const gx=x+(a-(count-1)/2)*(routes.length?.076:.087),gy=y+(routes.length?-.41:-.36)+b*(routes.length?.074:.078)
    if(world.coast(gx,gy)<.33)continue
    const [u,v]=project(gx,gy)
    let cost=(routes.length ? .12 : .055)*Math.hypot(o.u-u,o.v-v)
    if(routes.length&&overlapsRoad(routes,{...o,u,v}))continue
    if(routes.length)cost+=Math.max(0,world.field(gx,gy,'scree')-.23)*9
    for(const [cx,cy] of walls){
     const dx=Math.abs(cx-u)/S,dy=(v-cy)/S
     const overlap=Math.min(1.05-dx,dy+1.13,.22-dy)
     cost+=S*(3*Math.max(0,overlap)+2*Math.max(0,Math.min(.70-dx,.64-dy,dy+.08)))
    }
    for(const p of taken)cost+=3*Math.max(0,.45*S-Math.hypot(u-p.u,1.34*(v-p.v)))
    if(cost<best){best=cost;choice={...o,u,v}}
   }
   objects[index]=choice||o;taken.push(choice||o)
  }
 }
}
// Lower the crest facing a cutting, retaining the foot and the lighting
// anchor. Never mutate the natural sprite used by the next routing pass.
function roadSlope(o,roads){
 const cuts=roads.filter(p=>p.banks)
 if(!cuts.length||!overlapsRoad(cuts,o))return o
 const box=roadSpriteBox(o),height=o.v-box.y
 if(height<10)return o
 let lower=0
 for(const path of cuts)for(const [x,y] of path.points){
  const weight=clamp(1-Math.abs(x-o.u)/(box.w*.38))
  if(y<o.v-height*.34){
   // Give a crest immediately below the road space for the outer wall.
   const shelf=clamp(1-Math.abs(y-box.y)/(.42*height))
   lower=Math.max(lower,(y+9+6*shelf-box.y)*weight)
  }
 }
 if(lower<=0)return o
 const slope={...o,h:o.h*(1-Math.min(.38,lower/height))}
 return overlapsRoad(roads.filter(p=>!p.banks),slope)?o:slope
}
// Дороги и постройки те же — заново встают только фигуры: приказ в черновике дорог не пересчитывает.
let laid=null,laidObjects=[]
function refreshGame(){
 const g=active.grid,key=JSON.stringify([g.cells,g.towns,g.levels,g.roads,g.forts,active.board?.forts])
 if(laid?.key!==key||laid.nature!==naturalSprites){layRoads(g);laid={key,nature:naturalSprites};laidObjects=objects}
 planRoads()
 objects=laidObjects.slice()
 addFigures(g)
 sceneRevision=active.revision
}
// Reserve the middle before routing. Use the same space even before construction
// so adding a link cannot displace a previous road or move an existing building.
function reserveRoadSpace(sites){
 const water=new Map()
 for(const p of channels){
  const k=roadKey(p.u,p.v)
  if(!water.has(k))water.set(k,[])
  water.get(k).push(p)
 }
 const count=new Map()
 for(const o of sites){
  const key=o.cell.join(',')
  count.set(key,(count.get(key)||0)+1)
 }
 for(const o of sites){
  if(o.layer!==3||count.get(o.cell.join(','))!==1)continue
  const [i,j]=o.cell,x=i+shift(j)+.5,y=j+.5
  const box=roadSpriteBox(o)
  if(box.w>S*.66||box.h>S*K*.62)continue
  const [ax,ay]=o.sprite.anchor
  const dx=Math.min(.28,.47-box.w/(2*S))
  const dy=Math.min(.31,.47-box.h/(2*S*K))
  const nearby=[]
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const bin=water.get(roadKey(o.u+a*S,o.v+b*S))
   if(bin)nearby.push(...bin)
  }
  // A plot fits beside the centre line only on dry ground, clear of river banks.
  for(const side of [1,-1]){
   const cx=x+side*dx,cy=y+dy
   if(world.coast(cx,cy)<.13||world.coast(cx+side*.14,cy+.12)<.08)continue
   const [u,v]=project(cx,cy)
   if(nearby.some(p=>Math.abs(p.u-u)<box.w/2+p.width+2&&Math.abs(p.v-v)<box.h/2+p.width+2))continue
   o.u=u+(ax-.5)*box.w;o.v=v+(ay-.5)*box.h
   break
  }
 }
}
function layRoads(g){
 const L=g.cellSize??128;
 world.cities=(g.towns||[]).map(t=>({city:t.name,x:t.x+shift(t.y)+.5+(t.dx||0),y:t.y+.5+(t.dy||0)}))
 const sites=[]
 const seats=new Map((g.towns||[]).map(t=>[[t.x,t.y].join(','),t]))
 const forts=new Map((active.board?.forts??g.forts??[]).map(t=>[[t.x,t.y].join(','),t.level??1]))
 for(const o of siteSprites(g,L,(type,level)=>buildingSprite[type+level]?.name)){
  const [u,v]=project(o.x/L,o.y/L)
  const key=o.cell.join(','),seat=o.layer===4&&seats.get(key)
  const base=landscape.site(o,spriteFor(o.variant))
  const art=seat&&['capital','town'].includes(base.name)?towns.city(seat,forts.get(key)??seat.fortLevel??0,base):base
  sites.push({cell:o.cell,light:lightAt(active.mesh,o.x/L,o.y/L),id:o.variant,sprite:art,u,v,w:art.cityKey?1.28*art.cityScale*S:o.scale*S*(art.mapScale??1)*(o.layer===3 ? .73 : 1),h:1,layer:o.layer})
 }
 reserveRoadSpace(sites)
 tracks=planTracks(g,sites)
 accessTracks=planAccess(tracks)
 const all=[...tracks,...accessTracks]
 roadBridges=planRoadBridges(all)
 pavement=roadJunctions(tracks,accessTracks,roadBridges)
 prepareRoadPasses(pavement)
 const near=corridor(all)
 objects=[]
 for(const o of naturalSprites){
  const roads=near(o.u,o.v)
  if(!roads.length){objects.push(o);continue}
  if(o.id===-2){
   const r=Math.hypot(o.A,o.B)+Math.hypot(o.D,o.E)
   const edges=pavement.fields(o.u,o.v)
   objects.push(roadDistance(edges,o.u,o.v)<r/2+8?{...o,roads:edges}:o)
  }else if(o.anchor)objects.push(roadSlope(o,roads))
  else if(o.pasture)objects.push(o)
  else{
   // Opaque artwork contour, not merely its placement point.
   if(!overlapsRoad(roads,o))objects.push(o)
  }
 }
 clearPastures(g)
 for(const site of sites){
  const lake=landscape.lake(site,K)
  if(!lake)continue
  lake.roads=pavement.fields(lake.u,lake.v)
  objects.push(lake)
 }
 objects.push(...sites)
 objects.sort((a,b)=>a.layer-b.layer||a.v-b.v)
}
function addFigures(g){
 for(const t of g.units||[]){ // фигуры редактора; отряды партии рисует figures.js
  const s=sprite[{wood:'unit-builder',farm:'unit-engineer',scout:'unit-explorer'}[t.kind]],w=.76*S*s.image.width/s.image.height
  const u=(t.x+shift(t.y)+.5)*S,v=(t.y+.5)*S*K
  objects.push({light:lightAt(active.mesh,u/S,v/(S*K)),id:s.id,sprite:s,u,v:v+.27*S,w,h:1,layer:5})
 }
}
