// Где нарисовать корабль флота, чтобы он стоял на воде и не закрывал город, порт, отряд и другой корабль.
// Точка — середина ватерлинии: x в клетках со сдвигом ряда, y в рядах. Картинка: 1,5 клетки в ширину, вверх от точки — 1,6 ряда.
const SHIP_WIDTH=1.5
const shipBox=(x,y)=>[x-.72,y-1.6,x+.72,y+.2]
function overlap(a,b){
 return Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
}
// Город с подписью под ним, порт и отряд: картинка столицы почти вдвое шире клетки.
function shoreBoxes(b){
 const middle=o=>[o.x+shift(o.y)+.5,o.y+.5]
 return [
  ...(b.towns||[]).map(t=>{const [x,y]=middle(t),cap=t.type==='capital',box=cap?[x-.95,y-.85,x+.95,y+.7]:[x-.5,y-.6,x+.5,y+.7];box.at=t.x+','+t.y;return box}),
  ...(b.ports||[]).map(p=>{const [x,y]=middle(p);return [x-.5,y-.5,x+.5,y+.5]}),
  ...(b.units||[]).map(u=>{const [x,y]=middle(u);return [x-.3,y-.9,x+.3,y+.5]})
 ]
}
// Флоты по очереди: каждый занимает самое дешёвое место рядом со своей клеткой. Ответ — точки в порядке board.fleets.
function shipBerths(w){
 const {cells,w:W,h:H,edgeX}=w.grid,b=w.board,hidden=new Set(b.hidden),shore=shoreBoxes(b),ships=[]
 const cellOf=(x,y)=>{const j=Math.floor(y);return [Math.floor(x-shift(j)),j]}
 function ground(x,y){
  const [col,j]=cellOf(x,y),i=edgeX==='wrap'?(col+W)%W:col
  if(i<0||j<0||i>=W||j>=H)return .7
  return cells[j][i]!=='~'?1.2:hidden.has(i+','+j)?.1:0
 }
 // Флот дома (на клетке столицы) жмётся к своему городу: край картинки он может задеть, а середину (core) не закрывает.
 function price(x,y,home,core){ // near и fleet — берег и корабли рядом с этим флотом
  let sum=0
  for(const dx of [-.6,-.2,.2,.6])for(const dy of [-.5,-.2,.1])sum+=ground(x+dx,y+dy)
  for(const dy of [-.2,.2])sum+=ground(x-.8,y+dy) // у кормы кружок с числом
  const box=shipBox(x,y)
  for(const other of near)sum+=7*overlap(box,other.at===home?core:other)
  for(const other of fleet)sum+=6*overlap(box,other)
  return sum
 }
 let near=shore,fleet=ships
 return (b.fleets||[]).map(o=>{
  const x0=o.x+shift(o.y)+.5,y0=o.y+.5,sea=cells[o.y]?.[o.x]==='~',home=sea?null:o.x+','+o.y,core=[x0-.45,y0-.45,x0+.45,y0+.45]
  // Место ищется не дальше трёх клеток: остальной берег и чужие корабли картинку задеть не могут.
  const close=box=>box[2]>x0-4&&box[0]<x0+4&&box[3]>y0-5&&box[1]<y0+4
  near=shore.filter(close);fleet=ships.filter(close)
  let best=Infinity,at=null
  for(let j=-12;j<=14;j++)for(let i=-12;i<=12;i++){
   const x=x0+i/4,y=y0+j/4,far=Math.hypot(i/4,j/4-(sea?.6:0))
   if(far>3||far>=best)continue
   const cost=far+price(x,y,home,core)
   if(cost<best-1e-9){best=cost;at=[x,y]}
  }
  ships.push(shipBox(...at))
  return at
 })
}
