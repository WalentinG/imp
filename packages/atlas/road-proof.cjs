// Real engine frames with invariant terrain and deterministic routes.
// node road-proof.cjs [Portugal|1055|1056|ridge99|all]
const mode=process.argv[2]||'Portugal'
require('./harness.cjs')(`
initialize().then(()=>{
 const assert=require('node:assert/strict')
 const mode=${JSON.stringify(mode)}
 const snap=name=>{
  draw();fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
  require('child_process').execFileSync('python',['gles.py',name])
 }
 for(const scenario of mode==='all'?['Portugal','1055','1056','ridge99']:[mode]){
  let g,route,branch
  if(scenario==='Portugal'){
   g=portugalGrid();g.levels['5,4']=3;g.levels['4,3']=2
   route=[[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[5,1]]
   branch=[[4,3],[5,3],[5,4],[4,5],[4,6],[3,6],[3,5],[3,4]]
  }else{
   g=emptyGrid(10,8,scenario==='ridge99'?99:Number(scenario))
   g.cells=['..........','..FFF.....','..gFbbM...','..ggMMMb..','..ggbMMb..','..ppbhh...','..ppggg...','..........']
   g.levels={'2,2':1,'2,3':2,'3,4':3,'4,6':4}
   g.towns=[{x:1,y:4,name:'Capital',type:'capital',dx:.12},{x:7,y:5,name:'Town',type:'town',dy:-.12}]
   route=[[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[7,5]]
   branch=[[3,4],[3,3],[3,2],[3,1]]
  }
  install(generateWorld(g));cx=(scenario==='Portugal'?4.97:4.7)*S;cy=4.06*S;zoom=2.25;resize()
  const prefix=scenario==='Portugal'?'roads':'roads-'+scenario
  snap(prefix+'-before')
  const land=active.land,builds=landBuilds,started=performance.now()
  for(const path of [route,branch])for(let n=1;n<path.length;n++)setRoad(active,...path[n-1],...path[n])
  refreshGame()
  console.log(scenario,'road refresh ms:',Math.round(performance.now()-started),'bridges:',roadBridges.length,'edges:',tracks.length)
  snap(prefix+'-after')
  assert.equal(active.land,land);assert.equal(landBuilds,builds)
  assert.equal(tracks.length,route.length+branch.length-2)
  assert(tracks.every(p=>p.points.every(q=>q.every(Number.isFinite))))
  const nodes=new Map()
  active.grid.roads.forEach(([a,b,c,d],n)=>{
   if(b>d||b===d&&a>c){[a,b,c,d]=[c,d,a,b]}
   for(const [key,point] of [[a+','+b,tracks[n].points[0]],[c+','+d,tracks[n].points.at(-1)]]){
    if(nodes.has(key))assert.deepEqual(point,nodes.get(key),'shared road node '+key)
    else nodes.set(key,point)
   }
  })
  assert(accessTracks.every(p=>p.apron||p.width<ROAD_WIDTH))
  const animalOverlaps=objects.filter(o=>o.pasture&&overlapsRoad([...tracks,...accessTracks],o)).length
  assert.equal(animalOverlaps,0,'livestock intersects road corridor')
  for(const path of tracks)for(let i=1;i<path.points.length;i++)assert(Math.hypot(path.points[i][0]-path.points[i-1][0],path.points[i][1]-path.points[i-1][1])<S*.4,'unexpected road chord')
  console.log('access:',accessTracks.length,'remaining animal overlaps:',animalOverlaps)

 }
})
`)
