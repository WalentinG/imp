// Места в клетке. Дорога идёт по прямой через середину клетки к шести соседям, домики стоят перед ней плотным рядом у нижнего края, слева направо.
// Уровень N — N одинаковых домиков, размер у всех один: ряд короче клетки, поэтому виден счёт и видно, чьи домики.
// От дороги места не зависят: дорога не обходит дома, а дома не двигаются из-за дороги.
// dx — от середины клетки, dy — низ домика от середины; доли ширины и высоты клетки. Плоскость та же, что у сетки: высота рельефа ряд не поднимает.
const HOUSE_WIDTH=.3
const SLOTS=[[-.33,.37],[-.145,.41],[.04,.37],[.225,.41]]
// Место в воде, у самого берега, на реке или под городом — сдвигается весь ряд, порядок и шаг прежние.
// Сдвиг выбран сразу для всех четырёх мест и зависит только от земли и города: улучшение добавляет домик, а прежние стоят, где стояли.
const DRY=.5,RIVER=.17 // запас от воды (мера берега сетки) и от середины реки (клетки)
const CITY={capital:{half:.56,top:.72},town:{half:.37,top:.3}} // город: полширины и верх над серединой его клетки
const rowShifts=new WeakMap()
function houseRow(w,x,y){
 if(!rowShifts.has(w.mesh))rowShifts.set(w.mesh,new Map())
 const known=rowShifts.get(w.mesh),cities=(w.grid.towns||[]).filter(t=>Math.abs(t.x-x)<2&&t.y>=y&&t.y<=y+1)
 const key=[x,y,...cities.flatMap(t=>[t.x,t.y,t.type,t.dx,t.dy])].join()
 if(!known.has(key))known.set(key,findRow(w,x,y,cities))
 return known.get(key)
}
function findRow(w,x,y,cities){
 const cx=x+shift(y)+.5,cy=y+.5,L=w.grid.cellSize??128
 const river=w.rivers.flatMap(r=>r.points).map(([u,v])=>[u/L,v/L]).filter(([u,v])=>Math.abs(u-cx)<1.2&&Math.abs(v-cy)<1.2)
 // Чего не хватает точке подошвы до сухого места; 0 — годится.
 function lack(u,v){
  const ground=groundRow(w.mesh,u,v)
  let need=Math.max(0,DRY-meshSample(w.mesh,u,ground,3))
  for(const [a,b] of river)need=Math.max(need,3*(RIVER-Math.hypot(a-u,b-ground)))
  for(const t of cities){
   const {half,top}=CITY[t.type]??CITY.town,side=half-Math.abs(u-t.x-shift(t.y)-.5-(t.dx||0)),deep=v-(t.y+.5-top+(t.dy||0))
   need=Math.max(need,Math.min(side,deep))
  }
  return need
 }
 let best=Infinity,place=[0,0]
 for(let up=0;up<=6;up++)for(const side of [0,.06,-.06,.12,-.12,.18,-.18]){
  const dy=-.08*up
  let cost=-dy+Math.abs(side)
  for(const [a,b] of SLOTS)for(const edge of [-.12,0,.12])cost+=10*lack(cx+a+side+edge,cy+b+dy)
  if(cost<best-1e-9){best=cost;place=[side,dy]}
 }
 return place
}
// Строка земли, которая на экране видна в точке (u,v): рельеф поднимает её на свою высоту.
function groundRow(mesh,u,v){
 let low=v,high=v+1
 for(let n=0;n<8;n++){
  const middle=(low+high)/2
  if(middle-projectedHeight(mesh,u,middle)/64<v)low=middle;else high=middle
 }
 return low
}
// Место номер n (с нуля) в клетке: занятые домиками — первые, следующее ждёт стройку.
function houseSlot(w,x,y,n){
 const [dx,dy]=houseRow(w,x,y),[a,b]=SLOTS[Math.min(n,SLOTS.length-1)]
 return [a+dx,b+dy]
}
const houseSlots=(w,x,y)=>SLOTS.slice(0,w.grid.levels?.[x+','+y]||0).map((_,n)=>houseSlot(w,x,y,n))
