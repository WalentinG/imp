// Города слоями (assets/cities) на мире партии, с настоящими картинками: какой город чей,
// уровни форта, улучшение, падение столицы, обновление по снимку, дороги под стеной, Новый Свет.
const fs=require('fs')
global.cityParty=new Function(fs.readFileSync(__dirname+'/dist/party.js','utf8')+';return party')()
global.cityNewWorld=JSON.parse(fs.readFileSync(__dirname+'/Nw-Central.json','utf8'))
require('./harness.cjs')(`
initialize().then(()=>{
 const assert=require('node:assert/strict'),party=global.cityParty,base=party.boards.at(-1)
 const CAPITALS={Lisbon:'portugal',Madrid:'spain',London:'england',Paris:'france',Amsterdam:'holland',Stockholm:'sweden',
  Edinburgh:'alba',Bern:'bern',Bastia:'corsica',Copenhagen:'denmark',Ghent:'flanders',Genoa:'genoa'}
 const near=(x,y)=>{const a=x+(y&1)-1;return [[x-1,y],[x+1,y],[a,y-1],[a+1,y-1],[a,y+1],[a+1,y+1]]}
 const ground=(x,y)=>(party.grid.cells[y]?.[x]??'~')!=='~'
 // Снимок как у экрана игры: подпись переведена, исходное имя в id. К каждому городу — дороги со всех сторон.
 const board=(fort,change=t=>t)=>{
  const b=structuredClone(base),have=new Set(b.roads.map(r=>r.join()))
  for(const t of b.towns)for(const [u,v] of near(t.x,t.y))
   if(ground(u,v)&&!have.has([t.x,t.y,u,v].join())&&!have.has([u,v,t.x,t.y].join()))b.roads.push([t.x,t.y,u,v])
  b.forts=fort?b.towns.map(({x,y})=>({x,y,level:fort})):[]
  b.towns=b.towns.map(t=>change({...t,id:t.name,name:'«'+t.name+'»'}))
  return b
 }
 install(generateWorld(structuredClone(party.grid)))
 const show=b=>{setBoard(active,b);refreshGame();return new Map(objects.filter(o=>o.layer===4).map(o=>[o.cell.join(','),o]))}
 const at=name=>{const t=base.towns.find(t=>t.name===name);return t.x+','+t.y}
 const upgraded=new Set(base.towns.filter((t,i)=>t.type==='town'&&i%2).map(t=>t.name))
 const shots=[0,1,2,3].map(f=>({f,cities:show(board(f,t=>upgraded.has(t.id)?{...t,upgraded:true}:t)),tracks}))

 // Чей город: столица по исходному имени, хотя подпись переведена; город — улучшенный или нет; уровень 0–3.
 for(const {f,cities} of shots)for(const t of base.towns){
  const kind=CAPITALS[t.name]?'capital-'+CAPITALS[t.name]:upgraded.has(t.name)?'town-up':'town'
  assert.equal(cities.get(t.x+','+t.y).sprite.cityKey,kind+'/f'+f,t.name)
 }
 // Форт не двигает город и не меняет его размер; ядро на всех уровнях одно (слои в одной рамке).
 for(const t of base.towns){
  const key=t.x+','+t.y,[a,...rest]=shots.map(s=>s.cities.get(key))
  for(const o of rest)for(const k of ['u','v','w','h'])assert.equal(o[k],a[k],t.name+' '+k)
  for(const o of rest)assert.deepEqual([o.sprite.anchor,o.sprite.cityScale,o.sprite.name],[a.sprite.anchor,a.sprite.cityScale,a.sprite.name])
 }
 // Дорога кончается под картинкой города, поэтому дыры у стены нет; форт дорог не двигает.
 for(const {f,cities,tracks} of shots){
  active.grid.roads.forEach(([a,b,c,d],i)=>{for(const [key,n] of [[a+','+b,0],[c+','+d,-1]]){
   const o=cities.get(key);if(!o)continue
   const [u,v]=tracks[i].points.at(n),box=roadObstacle(o)
   assert(box.rows.some(([x,y,X,Y])=>u>=x&&u<=X&&v>=y&&v<=Y),'дорога не доходит до города '+key+' f'+f)
  }})
  assert.deepEqual(tracks.map(p=>p.points),shots[0].tracks.map(p=>p.points),'форт сдвинул дорогу')
 }
 // Пала страна: столица в снимке — town, а картинка, место и посадка прежние.
 const fallen=show(board(2,t=>t.id==='Madrid'?{...t,type:'town'}:t)).get(at('Madrid')),standing=shots[2].cities.get(at('Madrid'))
 assert.equal(fallen.sprite,standing.sprite)
 for(const k of ['u','v','w'])assert.equal(fallen[k],standing[k])
 // Снимок за снимком: построили, улучшили, разрушили — город обновляется без пересборки земли.
 const land=active.land,london=at('London'),bristol=at('Bristol')
 assert.equal(show(board(1)).get(london).sprite.fortLevel,1)
 assert.equal(show(board(3)).get(london).sprite.fortLevel,3)
 assert.equal(show(board(3,t=>t.id==='Bristol'?{...t,upgraded:true}:t)).get(bristol).sprite.cityKey,'town-up/f3')
 assert.equal(show(board(0)).get(london).sprite.cityKey,'capital-england/f0')
 assert.equal(active.land,land)
 // Без id (редактор, эталоны) столица узнаётся по name; незнакомая столица остаётся прежней картинкой.
 install(generateWorld(structuredClone(party.grid)))
 refreshGame()
 assert.equal(objects.find(o=>o.layer===4&&o.cell.join(',')===at('Genoa')).sprite.cityKey,'capital-genoa/f0')
 // Новый Свет: у городов племён свои картинки, слоёв там нет.
 install(generateWorld(structuredClone(global.cityNewWorld)))
 refreshGame()
 const tribes=objects.filter(o=>o.layer===4)
 assert.equal(tribes.length,global.cityNewWorld.towns.length)
 for(const o of tribes)assert(o.sprite.name.startsWith('nw-')&&!o.sprite.cityKey,'Новый Свет: '+o.sprite.name)
 // Форт в колонии не превращает селение в европейский город.
 for(const f of [1,2,3]){
  active.grid.forts=active.grid.towns.map(({x,y})=>({x,y,level:f}))
  refreshGame()
  const names=new Map(tribes.map(o=>[o.cell.join(','),o.sprite.name]))
  for(const o of objects.filter(o=>o.layer===4))assert.equal(o.sprite.cityKey,names.get(o.cell.join(','))+'/f'+f)
 }
 // Взяла держава — обычный город; столица приходит улучшенной.
 active.grid.forts=[]
 active.grid.towns=active.grid.towns.map(t=>({...t,type:'town',taken:true,...(t.type==='capital'&&{upgraded:true})}))
 const seats=active.grid.towns.filter(t=>t.upgraded).length
 refreshGame()
 const kinds=objects.filter(o=>o.layer===4).map(o=>o.sprite.cityKey)
 assert(seats>0);assert.equal(kinds.filter(k=>k==='town-up/f0').length,seats)
 assert.equal(kinds.filter(k=>k==='town/f0').length,kinds.length-seats)
 console.log('cities: 14 cities × 4 forts, roads, fall, refresh, New World passed')
})
`)
