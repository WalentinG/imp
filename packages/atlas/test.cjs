const assert=require('node:assert/strict')
const w=require('./dist/world'),fs=require('fs')
const old=process.argv[2]?require(process.argv[2]):null
const pt=JSON.parse(require('fs').readFileSync('Portugal-75.json'))
global.portugalGrid=new Function(require("fs").readFileSync("assets/portugal.js","utf8")+";return portugalGrid")()
for(const input of [pt,w.randomInput(1055),...Array.from({length:13},(_,i)=>w.sampleScene(i))]){
 const copy=structuredClone(input)
 const a=w.generateWorld(input)
 assert.equal(a.mesh.hardnessMap.length,a.mesh.verts.length/10)
 for(const piece of a.mesh.rocks)assert(piece.every(Number.isFinite))
 for(const [u,v,kind,size] of a.mesh.strand){
  assert(Number.isFinite(u+v+size)&&size>0&&kind>=0&&kind<4)
 }
 if(input===pt)assert(a.mesh.rocks.length>0&&a.mesh.strand.length>0)
 if(old)assert.deepEqual(a,old.generateWorld(input))
 const b=w.updateCell(a,4,3,'M')
 assert.deepEqual(b,w.generateWorld(b.grid))
 assert.deepEqual(input,copy)
 assert.deepEqual(a.grid,copy)
}
assert.throws(()=>w.generateWorld({...pt,riverSquares:[[[0,0],[4,4]]]}))
console.log('15 worlds passed')
const grid=portugalGrid(),world=w.generateWorld(grid)
const land=structuredClone(world.land),count=w.buildCount()
assert.equal(grid.cells[4][5],'g')
assert.equal(grid.levels['5,4'],1)
w.setBuilding(world,5,4,4)
assert.equal(world.grid.levels['5,4'],4)
for(const invalid of [-1,1.1,5,NaN])assert.throws(()=>w.setBuilding(world,5,4,invalid))
for(const on of [true,false]){
 w.setCity(world,3,3,on?{type:'town',name:'Test'}:null)
 w.setRoad(world,3,3,4,3,on)
 w.setPort(world,3,3,on)
 w.setFort(world,3,3,on)
 assert.equal(world.grid.towns.length,on?4:3)
 for(const key of ['ports','forts','roads'])assert.equal(world.grid[key].length,Number(on))
 assert.deepEqual(world.land,land)
}
assert.equal(w.buildCount(),count)
const reopened=w.generateWorld(JSON.parse(JSON.stringify(world.grid)))
assert.deepEqual(reopened.land,land)
assert.equal(reopened.grid.levels['5,4'],4)
w.setBuilding(world,5,4,0)
assert.equal(world.grid.levels['5,4'],undefined)
assert.deepEqual(world.land,land)
const m={version:1,layout:'staggered',w:6,h:6,seed:1055,cells:Array(6).fill('MMMMMM')}
const dry=w.generateWorld(m),wet=w.generateWorld({...m,riverSquares:[Array.from({length:12},(_,i)=>[5,i])]})
for(let row=8;row<40;row++){
 const k=row*48+26-4*((row>>3)&1)
 assert(wet.height[k]<dry.height[k]&&wet.height[k]<wet.height[k+4]&&wet.height[k]<wet.height[k-4])
 assert(wet.moisture[k]>dry.moisture[k])
 assert.equal(wet.height[k+10],dry.height[k+10])
}
for(const a of [dry,wet,world,reopened])assert(a.mesh.verts.every(Number.isFinite))
// Земля Нового Света строится как знакомый вид, в сетке остаётся своей.
{
 const cells=['~utcnid~','~ddnntt~'],look=['~....s.~','~......~'],grid={version:1,layout:'staggered',w:8,h:2,seed:3,cells}
 const a=w.generateWorld(grid),b=w.generateWorld({...grid,cells:look})
 assert.deepEqual(a.land,b.land);assert.deepEqual(a.grid.cells,cells)
}
// Parcel geometry must not depend on the selected artwork or crop material.
{
 const base={version:1,layout:'staggered',w:8,h:5,seed:1512,cells:['........','..ggg...','..ggg...','...g....','........']}
 const grain=w.generateWorld(base).objects.filter(o=>o.kind==='field')
 assert(grain.length>7)
 for(const kind of 'utci'){
  const grid={...base,cells:base.cells.map(row=>row.replaceAll('g',kind))}
  const a=w.generateWorld(grid),b=w.generateWorld({...grid,art:{theme:'south'}})
  assert.deepEqual(a.overlayPlots,grain)
  assert.deepEqual(a.overlayPlots,b.overlayPlots)
  assert.deepEqual(a.land,b.land)
  const plots=a.overlayPlots
  w.setRoad(a,2,1,3,1);w.setRoad(a,2,1,3,1,false)
  assert.equal(a.overlayPlots,plots)
 }
 for(const name of ['North','Central','South']){
  const grid=require('./Nw-'+name+'.json'),world=w.generateWorld(grid)
  assert(world.overlayPlots.length)
  assert(grid.towns.every(t=>grid.art.tribes[t.province]))
  for(const p of world.overlayPlots)assert('utci'.includes(grid.cells[p.cell[1]][p.cell[0]]))
 }
}
console.log('layers, persistence and mountain valley passed')
// A planar surface should have uniform exposure, and a blocking ridge
// should shade the south-east side only.
const {lightField,terrainSampler}=new Function(require("fs").readFileSync("dist/world.js","utf8")+";return {lightField,terrainSampler}")()
const e=new Float32Array(43*43).fill(3)
const plane=lightField(e,43,40,40,8)
assert(plane.light.every(x=>x===plane.light[0]))
assert(plane.cavity.every(x=>x===0))
for(let i=0;i<43;i++)e[i*43+21]=22
const ridge=lightField(e,43,40,40,8)
assert(ridge.horizon[20*41+22]>.9)
assert.equal(ridge.horizon[20*41+18],0)
assert(ridge.light[20*41+22]<ridge.light[20*41+18])
const s=terrainSampler(world)
let checks=0,max=0
for(let i=1;i<world.grid.w;i++)for(let j=1;j<world.grid.h;j++){
 for(let t=0;t<8;t++){
  const x=i+(j%2)*.5,y=j+t/8,eps=1e-6
  max=Math.max(max,Math.abs(s.height(x-eps,y)-s.height(x+eps,y)),Math.abs(s.height(i+t/8,j-eps)-s.height(i+t/8,j+eps)))
  checks+=2
 }
}
assert(max<.001)
console.log({checks,max})
const {projectedHeight}=new Function(require('fs').readFileSync('dist/world.js','utf8')+';return {projectedHeight}')()
function verifyRanges(a){
 const {summits,links}=a.ranges
 const peaks=a.objects.filter(o=>o.kind==='peak')
 assert.equal(peaks.length,summits.length)
 assert.equal(new Set(peaks.map(o=>String(o.cell))).size,peaks.length)
 assert.equal(a.objects.filter(o=>o.kind==='ridge').length,links.length)
 const {verts,cols}=a.mesh
 assert(verts.every(Number.isFinite))
 for(let k=2;k<verts.length-10*cols;k+=10)assert(verts[k+cols*10]-verts[k]<8)
 for(const {u,v} of summits)assert(Number.isFinite(projectedHeight(a.mesh,u,v)))
}
for(const [scene,n,links] of [[0,1,0],[1,5,4],[2,9,16]]){
 const a=w.generateWorld(w.sampleScene(scene))
 verifyRanges(a)
 assert.equal(a.ranges.summits.length,n)
 assert.equal(a.ranges.links.length,links)
}
for(const a of [world,dry,wet,w.generateWorld(w.randomInput(1055))])verifyRanges(a)
assert(wet.ranges.links.length<dry.ranges.links.length)
console.log('ranges, projection, valley breaks passed')

// The summit south of Alex projects into the grazing cell at (8,4).
{
 const g=portugalGrid(), S=g.cellSize
 const flock=w.generateWorld(g).objects.filter(o=>o.kind==='sheep'&&String(o.cell)==='8,4')
 assert.equal(flock.length,5)
 for(const [i,o] of flock.entries()){
  const x=o.x/S,y=o.y/S
  assert.ok(x>=8&&x<9&&y>=4&&y<5)
  assert.ok(y<4.62||x>8.69,'sheep on snowy summit near Alex')
  for(const p of flock.slice(0,i))assert.ok(Math.hypot(x-p.x/S,y-p.y/S)>.12,'crowded flock near Alex')
 }
}

// Low-yield scrub stays open even when surrounded by dense forest.
{
 const g=portugalGrid()
 for(const inland of [false,true]){
  const input=structuredClone(g)
  if(inland)input.cells=input.cells.map((row,y)=>Array.from(row,(c,x)=>y===3&&x===1?'s':'F').join(''))
  const a=w.generateWorld(input)
  const stand=(i,j)=>a.objects.filter(o=>String(o.cell)===i+','+j&&['tree','shrub'].includes(o.kind))
  const scrub=stand(1,3),crowns=scrub.filter(o=>o.kind==='tree')
  assert.ok(crowns.length>=1&&crowns.length<=2)
  assert.ok(crowns.every(o=>o.variant===6))
  assert.ok(scrub.length<=7)
  assert.ok(stand(3,1).length>scrub.length)
 }
}

// Check the river centreline against the actual parallelogram, not its bounding box.
for(const [input,expected] of [[portugalGrid(),31],[w.randomInput(1055),692],[w.randomInput(1056),259],[w.randomInput(1057),674]]){
 const g=w.generateWorld(input), S=input.cellSize||128
 const plots=g.objects.filter(o=>o.kind==='field')
 assert.equal(plots.length,expected,'lost parcels on seed '+input.seed)
 for(const p of plots){
  const [a,b,d,e]=p.axes,halfDet=Math.abs(a*e-b*d)*.5
  for(const river of g.rivers)for(const [x,y] of river.points){
   const u=(x-p.x)/(S*p.scale),v=(y-p.y)/(S*p.scale)+.246
   assert.ok(Math.abs(u*e-v*d)>=halfDet||Math.abs(v*a-u*b)>=halfDet,
    'river inside plot on seed '+input.seed+' cell '+p.cell)
  }
 }
}
// A rocky rim rises above sea level, with coves between the eastern spurs.
{
 const {verts,cols,hardnessMap}=w.generateWorld(portugalGrid()).mesh
 let raised=0
 for(let k=0;k<verts.length;k+=10){
  const height=verts[k+2],shore=verts[k+3]
  if(shore<0)assert.equal(height,0,'water vertex above sea level')
  if(shore>.35&&shore<1.2&&hardnessMap[k/10]>190&&height>6)raised++
 }
 assert(raised>8,'missing cliff relief')
 const east=[]
 for(let j=0;j<=26;j++){
  let i=9*8
  while(i>5*8&&verts[10*((j+16)*cols+i+16)+3]<0)i--
  east.push(i)
 }
 let turns=0,sign=0
 for(let i=1;i<east.length;i++){
  const direction=Math.sign(east[i]-east[i-1])
  if(!direction)continue
  if(sign&&sign!==direction)turns++
  sign=direction
 }
 assert(turns>=3,'eastern shoreline lost its coves')
}

// An empty ocean has seeded depth even where no shore is in the frame.
{
 const sea=seed=>w.generateWorld({version:1,layout:'staggered',w:16,h:12,seed,cells:Array(12).fill('~'.repeat(16))}).mesh.verts
 const a=sea(31),b=sea(32)
 assert.deepEqual(a,sea(31))
 let light=-Infinity,deep=0,changed=false
 for(let k=3;k<a.length;k+=10){
  assert(a[k]<0 && Number.isFinite(a[k]))
  assert.equal(a[k-1],0)
  changed ||= a[k]!==b[k]
  light=Math.max(light,a[k]);deep=Math.min(deep,a[k])
 }
 assert(changed && light-deep>2,'offshore basins lost depth variation')
}

// Области, чьи знаки отличаются регистром, — разные: между n и N (23 и 49) есть граница, как между n и m.
{
 const edges=sign=>w.generateWorld({version:1,layout:'staggered',w:6,h:4,seed:7,cells:Array(4).fill('......'),provinces:Array(4).fill('nnn'+sign.repeat(3))})
 const a=edges('N'),b=edges('m')
 assert(a.borders.length>0);assert.deepEqual(a.borders,b.borders)
 assert.equal(a.borderSides.length,a.borders.length)
 assert(a.borderSides.every(pair=>String([...pair].sort())==='N,n'))
 assert.deepEqual(a.provinces,Array(4).fill('nnnNNN'))
 assert.equal(edges('n').borders.length,0)
}
// Домики клетки: улучшение и дорога прежних не двигают, стоят вплотную своей раскладкой, все крыши видны, место сухое.
{
 const {houseSlots,groundRow,meshSample,shift}=new Function(fs.readFileSync('dist/world.js','utf8')+';return {houseSlots,groundRow,meshSample,shift}')()
 const world=w.generateWorld(portugalGrid()),g=world.grid
 let cells=0,moved=0
 g.cells.forEach((row,y)=>[...row].forEach((kind,x)=>{
  if('~?.'.includes(kind)||g.towns.some(t=>t.x===x&&t.y===y))return
  w.setBuilding(world,x,y,4)
  const full=houseSlots(world,x,y)
  for(const level of [1,2,3]){w.setBuilding(world,x,y,level);assert.deepEqual(houseSlots(world,x,y),full.slice(0,level))}
  w.setRoad(world,x,y,...w.neighbors(x,y).find(([i,j])=>g.cells[j]?.[i]));assert.deepEqual(houseSlots(world,x,y),full.slice(0,3))
  const xs=full.map(p=>p[0]),wide=Math.max(...xs)-Math.min(...xs)
  assert(wide<.36,'домики разошлись: '+[x,y])
  for(const [n,a] of full.entries())for(const b of full.slice(0,n))assert(Math.hypot(a[0]-b[0],a[1]-b[1])>.1,'домики закрыли друг друга: '+[x,y])
  for(const [dx,dy] of full){
   const u=x+shift(y)+.5+dx,v=y+.5+dy
   assert(meshSample(world.mesh,u,groundRow(world.mesh,u,v),3)>.2,'домик в воде: '+[x,y])
  }
  cells++;if(Math.max(...full.map(p=>p[1]))<.43-1e-9)moved++
 }))
 assert(cells>20&&moved>0)
}
