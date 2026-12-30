let landscape;
let W,H,K=1,objects,rocks,marshes,borders,channels,showBorders=true,labels=false,active;
const S=64;
// Ширина одного животного в долях клетки, до и после постройки. В натуре корова и конь длиной около 2,4 м, овца — 1,3.
const HERD={cow:.19,sheep:.115,horse:.2};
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
  if(o.kind==='horse'){
   for(const [n,[dx,dy]] of [[-.24,-.3],[.05,-.36],[.27,-.22],[-.08,-.12],[-.3,-.02]].entries()){
    const x=o.x/L+dx,y=o.y/L+dy,[a,b]=project(x,y)
    objects.push({kind:o.kind,cell:o.cell,pasture:o.cell,light:lightAt(active.mesh,x,y),id:o.variant,u:a,v:b,w:HERD.horse*S*(n%2?1:.93),h:1,sprite:sprite['horse-'+'abc'[n%3]],layer:o.layer})
   }
   continue
  }
  if(o.kind==='marsh')marshes.push([u,v]);
  else {
   const anchor=o.anchor||(['rock','spur'].includes(o.kind)?[o.x/L,o.y/L-.44]:null)
   objects.push({anchor,kind:o.kind,cell:o.cell,pasture:(o.kind==='cow'||o.kind==='sheep')?o.cell:null,light:lightAt(active.mesh,o.x/L,o.y/L),id:o.variant,u,v,w:S*(HERD[o.kind]?HERD[o.kind]*(.94+.12*(o.scale*97%1)):o.scale),h:o.ratio,...landscape.nature(o,spriteFor(o.variant)),layer:o.layer})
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
  const xs=points.map(p=>p[0]*S/L),ys=points.map(p=>p[1]*S*K/L);
  path.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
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
   const gorge=g.art?.theme==='central'&&!valley
    ? smooth(clamp((world.field(points[i][0]/L,points[i][1]/L,'scree')-.06)*2.7)):0
   channels.push({path,u,v,valley,shelf,gorge,fade,width:span,glint,angle,x:u+Math.cos(a)*span*.48,y:v+Math.sin(a)*span*.48})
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
 const near=corridor(tracks)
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
// Дороги и постройки те же — заново встают только фигуры: приказ в черновике дорог не пересчитывает. Ответ — пересчитаны ли.
let laid=null,laidObjects=[]
function refreshGame(){
 const g=active.grid,key=JSON.stringify([g.cells,g.towns,g.levels,g.roads,g.ports,g.forts,active.board?.forts,active.board?.deposits])
 const relaid=laid?.key!==key||laid.nature!==naturalSprites
 if(relaid){layRoads(g);laid={key,nature:naturalSprites};laidObjects=objects}
 planRoads()
 objects=laidObjects.slice()
 addFigures(g)
 sceneRevision=active.revision
 return relaid
}
function layRoads(g){
 const L=g.cellSize??128;
 world.cities=(g.towns||[]).map(t=>({city:t.name,x:t.x+shift(t.y)+.5+(t.dx||0),y:t.y+.5+(t.dy||0)}))
 const sites=[]
 const seats=new Map((g.towns||[]).map(t=>[[t.x,t.y].join(','),t]))
 const forts=new Map((active.board?.forts??g.forts??[]).map(t=>[[t.x,t.y].join(','),t.level??1]))
 for(const o of siteSprites(active,L,(type,ore)=>(buildingSprite[type+'/'+ore]??buildingSprite[type])?.name)){
  const [u,v]=o.layer===3?[o.x/L*S,o.y/L*S*K]:project(o.x/L,o.y/L) // ряд домиков — в плоскости сетки, одной линией
  const key=o.cell.join(','),seat=o.layer===4&&seats.get(key)
  // Селение племени рисует его народ, в колонии тоже: там форт ставит вокруг него стены. Взяла держава (taken) — обычный город.
  const plain=spriteFor(o.variant),base=seat?.taken?plain:landscape.site(o,plain),level=seat?forts.get(key)??seat.fortLevel??0:0
  const art=!seat?base:['capital','town'].includes(base.name)?towns.city(seat,level,base):towns.walled(base,level)
  sites.push({cell:o.cell,light:lightAt(active.mesh,o.x/L,o.y/L),id:o.variant,sprite:art,u,v,w:art.cityKey?1.28*art.cityScale*S:o.scale*S*(art.mapScale??1),h:1,layer:o.layer})
 }
 tracks=planTracks(g.roads);piers=planPiers(g)
 const all=[...tracks,...piers],near=corridor(all)
 roadBridges=planRoadBridges(all)
 // Под полотном нет деревьев и камней; поле и гора остаются под дорогой, скот отойдёт сам.
 objects=naturalSprites.filter(o=>{
  if(o.id===-2||o.anchor||o.pasture)return true
  const roads=near(o.u,o.v)
  return !roads.length||!overlapsRoad(roads,o)
 })
 clearPastures(g)
 houseRows=groupHouses(sites)
 const onRoad=o=>{const roads=near(o.u,o.v);return roads.length>0&&overlapsRoad(roads,o)}
 objects=addPaddocks(clearHouseRows(objects,houseRows,onRoad),houseRows,onRoad,near)
 countCrowds(objects)
 for(const site of sites){
  const lake=landscape.lake(site,K)
  if(!lake)continue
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
