// Real engine frames with invariant terrain and deterministic routes.
// node road-proof.cjs [Portugal|1055|1056|ridge99|pass|newWorld|cusco|all]
const mode=process.argv[2]||'Portugal'
require('./harness.cjs')(`
initialize().then(()=>{
 const assert=require('node:assert/strict')
 const mode=${JSON.stringify(mode)}
 // Both turn directions, T, Y and four arms, including bridge exclusion.
 const fork=(angles,bridges=[])=>{
  const roads=angles.map(a=>roadPath(Array.from({length:41},(_,i)=>[i*Math.cos(a),i*Math.sin(a)])))
  roads.near=()=>[]
  const points=structuredClone(roads.map(p=>p.points))
  const junction=roadJunctions(roads,[],bridges)
  assert.deepEqual(roads.map(p=>p.points),points)
  for(const arc of [...junction.curves,...junction.fans])for(const q of arc.points)
   assert(roadDistance(roads,...q)<=2.55,'excessive corner offset')
  return junction
 }
 const half=Math.PI/2
 for(let i=0;i<4;i++)assert.equal(fork([i*half,(i+1)*half]).curves.length,1)
 assert.equal(fork([0,Math.PI]).curves.length,0)
 assert.equal(fork([0,half],[{u:0,v:0,length:14}]).curves.length,0)
 assert.equal(fork([0,half,Math.PI]).fans.length,2)
 assert.equal(fork([0,2*Math.PI/3,4*Math.PI/3]).fans.length,3)
 assert.equal(fork([0,half,Math.PI,-half]).fans.length,4)
 // Bridge geometry must leave the original route untouched.
 const crossing=roadPath([[-18,0],[-1,0],[1,.4],[18,.4]])
 const original=structuredClone(crossing.points)
 const deck=bridgeDeck(crossing,2,0,.2,0,10,8)
 assert(Math.abs(deck.a)<.06,'deck follows a single noisy sample')
 assert.deepEqual(crossing.points,original)
 const narrow=bridgeDeck(roadPath(crossing.points,3.7),2,0,.2,0,10,8)
 assert(narrow.half<deck.half&&narrow.half>1.85,'farm bridge width')
 const bend=roadPath([[-15,0],[0,0],[0,15]])
 assert.equal(bridgeDeck(bend,1,0,0,0,10,8).a,0,'bridge cuts across bend')
 const snap=name=>{
  draw();fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
  require('child_process').execFileSync('python',['gles.py',name])
 }
 for(const scenario of mode==='all'?['Portugal','1055','1056','ridge99','pass','newWorld','cusco']:[mode]){
  let g,route,branch
  if(scenario==='Portugal'){
   g=portugalGrid();g.levels['5,4']=3;g.levels['4,3']=2
   route=[[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[5,1]]
   branch=[[4,3],[5,3],[5,4],[4,5],[4,6],[3,6],[3,5],[3,4]]
  }else if(scenario==='cusco'){
   g=JSON.parse(fs.readFileSync('Nw-South.json'))
   route=[[4,8],[4,9],[5,9],[5,10]]
   branch=[[5,10],[5,11],[6,11]]
  }else if(scenario==='newWorld'){
   g=emptyGrid(10,8,1512)
   g.art={theme:'central',tribes:{1:'pueblo',2:'maya'}}
   g.provinces=Array(g.h).fill('1111122222')
   g.cells=['..........','..FF......','..ttbbM...','..iiMMMb..','..uuMMMb..','..ccbhh...','..ddnnn...','..........']
   g.levels={'2,2':1,'3,4':2}
   g.towns=[{x:1,y:4,name:'Taos',type:'capital'},{x:7,y:5,name:'Uxmal',type:'town'}]
   route=[[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[7,5]]
   branch=[[3,6],[3,5],[3,4],[3,3],[3,2],[3,1]]
  }else if(scenario==='pass'){
   // A long diagonal climb and a fork inside a continuous ridge.
   g=emptyGrid(10,8,731)
   g.cells=['..........','...bMMMb..','..bMMMMb..','..MMMMMM..','..MMMMMM..','..bMMMMb..','...bMMMb..','..........']
   route=[[1,5],[2,5],[3,5],[4,4],[4,3],[5,3],[6,3],[7,2],[8,2]]
   branch=[[5,3],[6,4],[6,5],[7,6],[8,6]]
  }else{
   g=emptyGrid(10,8,scenario==='ridge99'?99:Number(scenario))
   g.cells=['..........','..FFF.....','..gFbbM...','..ggMMMb..','..ggbMMb..','..ppbhh...','..ppggg...','..........']
   g.levels={'2,2':1,'2,3':2,'3,4':3,'4,6':4}
   g.towns=[{x:1,y:4,name:'Capital',type:'capital',dx:.12},{x:7,y:5,name:'Town',type:'town',dy:-.12}]
   route=[[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[7,5]]
   branch=[[3,4],[3,3],[3,2],[3,1]]
  }
  install(generateWorld(g));cx=(scenario==='Portugal'?4.97:4.7)*S;cy=4.06*S;zoom=2.25
  if(scenario==='cusco'){cx=6*S;cy=9.5*S;zoom=2.12}
  resize()
  const prefix=scenario==='Portugal'?'roads':'roads-'+scenario
  snap(prefix+'-before')
  const land=active.land,builds=landBuilds
  const built=[]
  for(const path of [route,branch])for(let n=1;n<path.length;n++){
   setRoad(active,...path[n-1],...path[n])
   refreshGame()
   for(const [i,points] of built.entries())assert.deepEqual(tracks[i].points,points,'existing road moved')
   built.push(structuredClone(tracks.at(-1).points))
  }
  const started=performance.now()
  refreshGame()
  console.log(scenario,'road refresh ms:',Math.round(performance.now()-started),'bridges:',roadBridges.length,'edges:',tracks.length)
  snap(prefix+'-after')
  if(scenario==='cusco'){
   assert(objects.some(o=>o.slopes?.length&&o.roadTile),'missing hillside cotton road cut')
   const gates=tracks.entrances.filter(e=>e.town.sprite.name==='nw-stone-capital-1')
   assert.deepEqual(new Set(gates.map(e=>e.side)),new Set([-1,0]))
  }
  if(scenario==='newWorld'){
   for(const family of ['cotton','cane','tobacco','spice','dune']){
    assert(objects.some(o=>o.material?.name.startsWith('nw-'+family)&&o.roadTile),'missing road cut: '+family)
   }
   assert(tracks.entrances.some(e=>e.town.sprite.name==='nw-pueblo-capital-1'))
  }
  assert.equal(active.land,land);assert.equal(landBuilds,builds)
  assert.equal(tracks.length,route.length+branch.length-2)
  assert(tracks.every(p=>p.points.every(q=>q.every(Number.isFinite))))
  const sites=objects.filter(o=>o.layer===3||o.layer===4)
  const reverse=planTracks({...active.grid,roads:active.grid.roads.slice().reverse()},sites)
  assert.deepEqual(reverse.reverse().map(p=>p.points),built,'route depends on construction order')
  const nodes=new Map()
  active.grid.roads.forEach(([a,b,c,d],n)=>{
   if(b>d||b===d&&a>c){[a,b,c,d]=[c,d,a,b]}
   for(const [key,point] of [[a+','+b,tracks[n].points[0]],[c+','+d,tracks[n].points.at(-1)]]){
    const gates=tracks.entrances.filter(e=>e.town.cell.join(',')===key)
    if(gates.length){
     assert(gates.some(e=>Math.hypot(...project(...e.node).map((v,i)=>v-point[i]))<1e-6),'detached gate '+key)
     continue
    }
    if(nodes.has(key))assert.deepEqual(point,nodes.get(key),'shared road node '+key)
    else nodes.set(key,point)
   }
  })
  assert(accessTracks.every(p=>p.apron&&p.site.layer===4),'only city gates may add approaches')
  const animalOverlaps=objects.filter(o=>o.pasture&&overlapsRoad([...tracks,...accessTracks],o)).length
  assert.equal(animalOverlaps,0,'livestock intersects road corridor')
  for(const path of tracks)for(let i=1;i<path.points.length;i++)assert(Math.hypot(path.points[i][0]-path.points[i-1][0],path.points[i][1]-path.points[i-1][1])<S*.4,'unexpected road chord')
  // Verify the actual cut in a solid rock mask, not just the path flag.
  if(scenario!=='Portugal'){
   const mask=document.createElement('canvas')
   mask.width=g.w*S;mask.height=g.h*S
   const pen=mask.getContext('2d')
   pen.fillRect(0,0,mask.width,mask.height)
   cutRoadPasses(pen,pavement.roads)
   for(const [x,y] of [...route,...branch].filter(([x,y])=>g.cells[y][x]==='M')){
    const [u,v]=project(x+shift(y)+.5,y+.5)
    assert(roadDistance(tracks,u,v)<S*.4,'road left mountain cell')
    assert.equal(pen.getImageData(Math.round(u),Math.round(v),1,1).data[3],0,'uncut mountain')
   }
   if(scenario==='pass'){
    const banks=pavement.roads.filter(p=>p.pass)
    assert(banks.length>0,'no pass in the ridge')
    // Compare against the ordinary constant-width corridor. A mountainside
    // must open out beyond it locally, with untouched rock further away.
    const pixels=()=>pen.getImageData(0,0,mask.width,mask.height).data
    const carved=pixels()
    pen.fillRect(0,0,mask.width,mask.height)
    pen.save();pen.globalCompositeOperation='destination-out';pen.lineCap=pen.lineJoin='round'
    for(const p of banks){pen.lineWidth=roadClearance(p);pen.stroke(p)}
    pen.restore()
    const plain=pixels()
    let extra=0
    for(let i=3;i<plain.length;i+=4)if(plain[i]===255&&carved[i]===0){
     extra++
     const pos=(i-3)/4
     assert(roadDistance(banks,pos%mask.width,Math.floor(pos/mask.width))<12,'cut too wide')
    }
    assert(extra>0,'no local cutting')
    // A deep pass clears both shoulders at the same station. Measure
    // across the local tangent away from the ordinary road footprint.
    assert(banks.some(p=>p.points.some(([x,y],i,points)=>{
     if(!i||i===points.length-1||!p.banks[i].every(v=>v>.8))return false
     const [u,v]=points[i-1],[a,b]=points[i+1],len=Math.hypot(a-u,b-v)
     if(!len)return false
     return [-6,6].every(r=>{
      const col=Math.floor(x-r*(b-v)/len),row=Math.floor(y+r*(a-u)/len)
      const j=(row*mask.width+col)*4+3
      return plain[j]===255&&carved[j]===0
     })
    })),'ridge still covers one shoulder')
    assert.equal(carved[3],255,'off-road rock lost')
   }
  }
  for(const arc of pavement.curves)for(const q of arc.points)
   assert(roadDistance(tracks,...q)<=2.55,'turn left original corridor')
  assert.equal(accessTracks.length,tracks.entrances.length,'one approach per city entrance')
  const uncut=tracks.filter(p=>!p.banks||!p.banks.some(([a,b])=>a||b))
  const rounded=[...pavement.curves,...pavement.fans]
  const fixed=objects.filter(o=>o.sprite&&o.layer<5)
  for(const o of fixed){
   if(!o.anchor)assert(!overlapsRoad(rounded,o),'junction hits '+o.sprite.name)
   const solid=o.anchor?uncut:tracks
   assert(!overlapsRoad(solid,o),'main road under '+o.sprite.name)
   for(const lane of accessTracks)if(o!==lane.site)assert(!overlapsRoad([lane],o),'access under '+o.sprite.name)
  }
  for(const e of tracks.entrances)assert(accessTracks.some(p=>p.site===e.town&&Math.hypot(p.points[0][0]-e.gate[0],p.points[0][1]-e.gate[1])<1e-5),'disconnected gate')
  if(scenario==='Portugal'){
   // The layered capital has one painted front gate. The legacy sprite still has two side entries.
   const capital=sites.find(o=>o.sprite.name==='capital')
   assert(capital.sprite.cityKey)
   const entries=tracks.entrances.filter(e=>e.town===capital)
   assert.deepEqual(entries.map(e=>e.side),[0])
   const box=roadSpriteBox(capital)
   assert.deepEqual(entries[0].gate,[box.x+box.w*.5,box.y+box.h*.78])
   const legacy={...capital,sprite:sprite.capital,w:1.91*S}
   const routes=planTracks(active.grid,sites.map(o=>o===capital?legacy:o))
   assert.deepEqual(new Set(routes.entrances.filter(e=>e.town===legacy).map(e=>e.side)),new Set([-1,1]))
  }
  console.log('gates',tracks.entrances.map(e=>e.side))
  console.log('access:',accessTracks.length,'remaining animal overlaps:',animalOverlaps)
  for(const edge of active.grid.roads.slice())setRoad(active,...edge,false)
  refreshGame()
  assert.equal(tracks.length,0)
  if(scenario==='newWorld'||scenario==='cusco'){
   assert(!objects.some(o=>o.roadTile||o.roads?.length),'stale cut after road removal')
   assert(naturalSprites.filter(o=>o.material).every(o=>objects.includes(o)))
  }
  assert.equal(pavement.roads.length+pavement.fans.length,0)
  assert(naturalSprites.filter(o=>o.anchor).every(o=>objects.includes(o)),'mountain not restored')

 }
})
`)
