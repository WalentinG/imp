// Часть map.cjs: корабли, полки и отряды картинками — где стоят корабли и что меняет кадр.
const assert=require('node:assert/strict'),{generateWorld,setBoard,placeSigns}=require('./dist/world')
module.exports=async(view,map,{grid,all})=>{
 const shot=async(board,x,y,zoom)=>{map.show(board);map.look(x,y,zoom);const frame=view.paint();await new Promise(setImmediate);return frame}
 const near=.68,far=.3
 // Корабль стоит на воде, не закрывает ни город, ни порт, ни другой корабль.
 const ships=board=>placeSigns(setBoard(generateWorld(grid),board)).filter(s=>s.kind==='fleet')
 const area=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
 const boxes=ships(all).map(({berth:[x,y],owner})=>{
  const j=Math.floor(y),i=Math.floor(x-(j&1)/2)
  assert.equal(grid.cells[j]?.[i],'~','корабль на суше: '+owner)
  return [x-.7,y-1.6,x+.7,y+.2]
 })
 assert.equal(boxes.length,all.fleets.length)
 boxes.forEach((box,n)=>{
  for(const o of [...all.towns,...all.ports]){
   const x=o.x+(o.y&1)/2+.5,y=o.y+.5
   assert(area(box,[x-.4,y-.4,x+.4,y+.4])<.1,'корабль закрыл '+(o.name??'порт'))
  }
  for(const other of boxes.slice(n+1))assert(area(box,other)<.35,'корабли слились')
 })
 // Сменился сильнейший — сменилась картинка; издали остаётся один и тот же простой знак.
 const at=all.fleets.findIndex(f=>f.x===43&&f.y===21),as=kind=>({...all,fleets:all.fleets.map((f,n)=>n===at?{...f,kind}:f)})
 const [a,b]=[as('carrack'),as('shipOfTheLine')]
 assert(!(await shot(a,43,20,near)).equals(await shot(b,43,20,near)),'картинка корабля не сменилась')
 assert((await shot(a,43,20,far)).equals(await shot(b,43,20,far)),'издали должен быть простой знак')
 // Паруса в цвет державы: у другой краски другой корабль — и на карте, и выбранный; каждому виду своя маска.
 {
  const fleet=all.fleets[at],dyed=color=>({...all,colors:{...all.colors,[fleet.owner]:color}}),look=async color=>[await shot(dyed(color),43,20,near),map.portrait({...fleet,kind:'fleet'}).image]
  const [red,blue]=[await look('#c8102e'),await look('#2a52be')]
  assert(!red[0].equals(blue[0]),'корабль не сменил краску');assert.notEqual(red[1],blue[1],'выбранный корабль не сменил краску')
  const names=require('./assets/sprites.json').filter(s=>s.name.startsWith('ship-')).map(s=>s.name)
  for(const name of names.filter(n=>!n.endsWith('-sail')))assert(names.includes(name+'-sail'),'нет маски парусов: '+name)
 }
 // Полки: фигура сильнейшего вблизи, издали щит; выбранные — крупной картинкой.
 {
  const n=all.armies.findIndex(a=>a.x===39&&a.y===16),army=all.armies[n<0?0:n],troop=kind=>({...all,armies:all.armies.map(a=>a===army?{...a,kind}:a)})
  const [a,b]=[troop('levies'),troop('siegeArtillery')]
  assert(!(await shot(a,army.x,army.y,near)).equals(await shot(b,army.x,army.y,near)),'картинка полка не сменилась')
  assert((await shot(a,army.x,army.y,far)).equals(await shot(b,army.x,army.y,far)),'издали у полков должен быть щит')
  assert(map.portrait({...army,kind:'army'}).image.startsWith('data:image/png'))
 }
 // Выбранный — отдельной картинкой для слоя страницы: крупнее клетки, кадр карты тот же; чужого и пустого места нет.
 {
  map.show(all);map.look(39,20,near);view.paint()
  const unit=all.units.find(u=>u.x===39&&u.y===20),frames=map.paintCount(),big=map.portrait(unit)
  assert(big.image.startsWith('data:image/png')&&big.height>1)
  assert(big.x<39&&big.x+big.width>40,'картинка не на своей клетке')
  assert(map.portrait({...all.fleets[0],kind:'fleet'}))
  assert.equal(map.portrait({...unit,owner:'nobody'}),null)
  const old=map.ghost(unit,{x:35,y:20}),foot=map.foot(unit);assert(Math.abs(old.foot.x-35.5)<.1&&Math.abs(foot.x-39.5)<.5&&foot.flat);assert.equal(map.foot({...unit,owner:'nobody'}),null)
  view.paint();assert.equal(map.paintCount(),frames)
 }
 // Работающий строитель: карта его не рисует, четыре разных кадра отдаёт слою страницы; спящий — своя картинка.
 {
  const n=all.units.findIndex(u=>u.x===39&&u.y===20),pose=pose=>({...all,units:all.units.map((u,i)=>i===n?{...u,kind:'builder',pose}:u)}),unit={...all.units[n],kind:'builder'}
  assert(!(await shot(pose(),39,20,near)).equals(await shot(pose('sleep'),39,20,near)),'спящий стоит, как ждущий')
  assert.equal(map.frames(unit),null)
  assert(!(await shot(pose(),39,20,near)).equals(await shot(pose('work'),39,20,near)))
  assert.equal(new Set(map.frames(unit).map(f=>f.image)).size,4)
  await shot(pose('work'),39,20,far);assert.equal(map.frames(unit),null)
 }
 // Отряд с приказом меньше и вблизи, и издали.
 const waiting=all.units.findIndex(u=>u.x===39&&u.y===20),busy={...all,units:all.units.map((u,n)=>n===waiting?{...u,ordered:true}:u)}
 for(const zoom of [near,far])assert(!(await shot(all,39,20,zoom)).equals(await shot(busy,39,20,zoom)),'отряд с приказом не изменился при '+zoom)
}
