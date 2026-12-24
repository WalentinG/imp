// Дороги на земле партии: прямая от середины к середине, рёбра независимы, мост ровно на реке, под полотном пусто.
// node road-proof.cjs — проверка и кадр world-roads.png
const fs=require('fs')
global.roadParty=new Function(fs.readFileSync(__dirname+'/dist/party.js','utf8')+';return party')()
require('./harness.cjs')(`
initialize().then(()=>{
 const assert=require('node:assert/strict'),{grid}=global.roadParty
 install(generateWorld({...structuredClone(grid),roads:[]}))
 const wild=naturalSprites.slice(),land=active.land,ground=(x,y)=>(grid.cells[y]?.[x]??'~')!=='~'
 // Все соседние пары клеток суши в западной части карты: горы, холмы, лес, пашня, реки, города.
 const edges=[]
 for(let y=6;y<26;y++)for(let x=0;x<20;x++)if(ground(x,y))for(const [u,v] of neighbors(x,y))
  if((v>y||v===y&&u>x)&&ground(u,v))edges.push([x,y,u,v])
 const show=roads=>{active.grid.roads=roads;active.revision++;refreshGame();return tracks.map(p=>p.points)}
 const all=show(edges)
 all.forEach((points,i)=>{
  const [x,y,u,v]=edges[i],a=project(x+shift(y)+.5,y+.5),b=project(u+shift(v)+.5,v+.5),len=Math.hypot(b[0]-a[0],b[1]-a[1])
  assert.deepEqual([points[0],points.at(-1)],[a,b],'узел не в середине клетки '+edges[i])
  for(const [p,q] of points)assert(Math.abs((p-a[0])*(b[1]-a[1])-(q-a[1])*(b[0]-a[0]))/len<.01,'дорога не прямая '+edges[i])
 })
 for(const o of objects)if(o.sprite&&o.layer<3&&o.id!==-2&&!o.anchor&&!o.pasture)assert(!overlapsRoad(tracks,o),'на дороге '+o.sprite.name)
 // Мост стоит на реке и вдоль своей дороги.
 assert(roadBridges.length>10,'нет мостов')
 for(const b of roadBridges){
  assert(channels.some(c=>Math.hypot(c.u-b.u,c.v-b.v)<6),'мост не на реке')
  assert(b.half*2<ROAD_WIDTH+2&&b.length>b.half*2,'мост шире дороги')
 }
 // Любая часть сети, в любом порядке — те же рёбра.
 const part=edges.map((_,i)=>i).filter(i=>i%3===0).reverse()
 assert.deepEqual(show(part.map(i=>edges[i])),part.map(i=>all[i]),'ребро зависит от других')
 cx=9*S;cy=15*S*K;zoom=1.2;resize();draw();fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
 require('child_process').execFileSync('python',['gles.py','roads'],{env:{...process.env,ATLAS_SIZE:innerWidth+'x'+innerHeight}})
 // Дороги убрали — природа прежняя, земля не пересчитывалась.
 show([])
 assert.equal(roadBridges.length,0);assert.equal(active.land,land)
 assert(wild.filter(o=>!o.pasture).every(o=>objects.includes(o)),'природа не вернулась')
 console.log('дороги:',edges.length,'рёбер, прямые и независимые')
})
`)
