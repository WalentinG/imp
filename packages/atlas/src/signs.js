// Знаки партии: что и в какой клетке показать. Чистые данные из world.board, рисует assets/signs.js.
// Краски из снимка (board.colors) главнее; без них своя у шести держав, остальным — по порядку появления, и до конца партии она не меняется.
const POWER_COLORS={england:'#c8102e',france:'#2a52be',holland:'#f28c28',portugal:'#1e8f4e',spain:'#e6bf00',sweden:'#2f95ec'}
const OTHER_COLORS=['#8e44ad','#7f5539','#d6589f','#4a7c59','#5c6bc0','#a1887f','#00897b','#9aa32b','#6d4c41','#ef6c00','#546e7a','#ad1457']
function ownerColors(w){
 const b=w.board,known=w.colors??=new Map(Object.entries(POWER_COLORS))
 const names=[...Object.values(b.owners||{}),...['units','armies','fleets'].flatMap(k=>(b[k]||[]).map(o=>o.owner))]
 for(const name of [...new Set(names)].sort())if(!known.has(name))known.set(name,OTHER_COLORS[(known.size-6)%OTHER_COLORS.length])
 for(const [name,color] of Object.entries(b.colors||{}))known.set(name,color)
 return known
}
// Клетка знака области: её город, без города — первая клетка по ряду.
function provinceSeats(w){
 const seats=new Map()
 w.grid.provinces?.forEach((row,y)=>[...row].forEach((sign,x)=>{
  const id=provinceNumber(sign)
  if(id&&!seats.has(id))seats.set(id,[x,y])
 }))
 for(const t of w.board.towns||[])seats.set(t.province,[t.x,t.y])
 return seats
}
// Знак: {kind,x,y,dx,dy,...}; dx, dy — смещение от центра клетки в долях её ширины.
// Верх клетки: флаг области, стройка, форт или купленная земля. Середина: отряды. Низ: полки слева, флоты справа.
// У флота есть ещё место корабля berth (berths.js): вблизи рисуется картинка ship, а от знака остаётся кружок с числом. У полков troop — вид сильнейшего: вблизи его фигура и щит с числом.
// Без полков и флотов отряды стоят внизу. Знаки одной клетки не накрывают друг друга.
function placeSigns(w){
 const b=w.board,cells=new Map(),signs=[]
 if(!b)return signs
 const colors=ownerColors(w)
 function put(x,y,row,sign){
  const key=x+','+y
  if(!cells.has(key))cells.set(key,{x,y,flag:[],middle:[],plan:[],fort:[],units:[],force:[]})
  cells.get(key)[row].push(sign)
 }
 const seats=provinceSeats(w)
 for(const [id,owner] of Object.entries(b.owners||{})){
  const seat=seats.get(Number(id))
  if(seat)put(...seat,'flag',{kind:'owner',owner})
 }
 // Находка лежит у подножия, где встанет первый домик шахты: видно, где строить. С постройкой её нет: руду показывает сама шахта.
 for(const [key,ore] of Object.entries(b.deposits||{}))if(!b.levels?.[key]){
  const [x,y]=key.split(',').map(Number),[dx,dy]=houseSlot(w,x,y,0)
  signs.push({kind:'deposit',ore,x,y,dx:dx+.08,dy:dy-.17})
 }
 // Леса постройки — на месте следующего домика, остальные работы — предметом в своём ряду знаков.
 const work=(o,row,sign)=>{
  if(o.kind!=='level')return put(o.x,o.y,row,sign)
  const [dx,dy]=houseSlot(w,o.x,o.y,b.levels?.[o.x+','+o.y]||0)
  signs.push({...sign,x:o.x,y:o.y,dx,dy})
 }
 for(const o of b.works||[])work(o,'middle',{kind:'work',work:o.kind,count:o.turnsLeft})
 for(const o of b.plans?.works||[])work(o,'plan',{kind:'plan',work:o.kind,count:o.turns})
 for(const o of b.lots||[])put(o.x,o.y,'fort',{kind:'lot',owner:o.owner})
 for(const o of b.units||[])put(o.x,o.y,'units',{kind:'unit',unit:o.kind,owner:o.owner,ordered:o.ordered,pose:o.pose})
 for(const o of b.armies||[])put(o.x,o.y,'force',{kind:'army',owner:o.owner,count:o.size,ordered:o.ordered,troop:o.kind})
 const berths=shipBerths(w)
 for(const [n,o] of (b.fleets||[]).entries()){
  const berth=berths[n],home=w.grid.cells[o.y]?.[o.x]!=='~'
  put(o.x,o.y,'force',{kind:'fleet',owner:o.owner,count:o.size,ordered:o.ordered,ship:o.kind,berth,home,left:home&&berth[0]<o.x+shift(o.y)+.5})
 }
 for(const c of cells.values()){
  const place=(list,from,step,dy)=>list.forEach((s,i)=>signs.push({...s,color:colors.get(s.owner),x:c.x,y:c.y,dx:from+i*step,dy}))
  const row=(list,step,dy)=>{step=Math.min(step,.8/Math.max(1,list.length-1));place(list,-step*(list.length-1)/2,step,dy)}
  place(c.flag,-.37,0,-.23)
  if(c.units.length&&!c.fort.length)place(c.middle,.4-.41*(c.middle.length-1),.41,-.23) // справа от фигуры, а не поверх неё
  else row(c.middle,.41,-.23)
  place(c.plan,c.flag.length?0:-.36,0,-.06) // сбоку от отряда: начатую работу видно
  place(c.fort,.37,0,-.23)
  if(c.units.length>1)for(const u of c.units)u.small=true
  // Одиночный отряд на клетке с домиками стоит правее и выше: ряд перед ним виден.
  if(c.units.length===1&&b.levels?.[c.x+','+c.y])Object.assign(c.units[0],{lift:.2,right:.28})
  row(c.units,.26,c.force.length?0:.21)
  const low=c.units.length>1?.23:.12 // выше, пока есть место: ниже стоит имя города
  if(c.force[1]?.left)c.force.reverse() // число флота — на той стороне города, где корабль
  if(c.force.length===1)place(c.force,c.force[0].kind==='army'||c.force[0].left?-.33:.33,0,low)
  else row(c.force,.66,low)
 }
 return signs.sort((a,b)=>(b.kind==='owner')-(a.kind==='owner')||a.y-b.y)
}
