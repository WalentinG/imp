// Карта без редактора на настоящей партии (dist/party.js): снимки viewFor, касания, счёт земли.
const fs=require('fs'),assert=require('node:assert/strict'),{createCanvas,GlobalFonts,Image,Path2D}=require('@napi-rs/canvas')
// Буквы не зависят от машины: на сервере GitHub шрифтов с буквами нет, и имена рисовались пустыми.
assert(GlobalFonts.registerFromPath(require('path').join(__dirname,'fonts/LiberationSerif-Bold.ttf'),'Georgia'),'не загружен шрифт для проверки')
// Жирная Georgia на iPhone шире этого шрифта на 20%: место под имена считается по её ширине.
const pen=Object.getPrototypeOf(createCanvas(1,1).getContext('2d')),measure=pen.measureText
pen.measureText=function(text){const size=measure.call(this,text);return this.font.includes('Georgia')?{width:size.width*1.2}:size}
const party=new Function(fs.readFileSync('dist/party.js','utf8')+';return party')()
const width=390,height=844
// Страница с телефонным окном. У карты на ней только две канвы: за любым другим элементом она обращаться не должна.
function page(elements={}){
 const canvas=createCanvas(width,height);canvas.setPointerCapture=()=>{}
 // Канва на странице: её место и размер, как в браузере.
 const box={left:0,top:0,width,height},watchers=[]
 canvas.getBoundingClientRect=()=>box
 Object.defineProperties(canvas,{clientWidth:{get:()=>box.width},clientHeight:{get:()=>box.height}})
 const gl=new Proxy({},{get:()=>()=>true}),frames=[]
 let land={getContext:()=>gl}
 const env={Image,Path2D,innerWidth:width,innerHeight:height,devicePixelRatio:1,window:{},
  addEventListener(){},ResizeObserver:class{constructor(fn){watchers.push(fn)}observe(){}},matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>frames.push(fn),
  document:{createElement:kind=>kind==='canvas'?createCanvas(96,96):elements.make(),querySelector(s){
   if(s==='#map')return canvas
   if(s==='#land')return land
   if(elements.find)return elements.find(s)
   throw Error('карта ищет на странице '+s)
  }}}
 return {canvas,place(next){Object.assign(box,next);for(const fn of watchers)fn()},run:(code,more={},ground=land)=>(land=ground,new Function(...Object.keys(env),...Object.keys(more),code)(...Object.values(env),...Object.values(more))),
  paint(){for(const fn of frames.splice(0))fn();return Buffer.from(canvas.getContext('2d').getImageData(0,0,width,height).data)}}
}
const at=(x,y,type)=>({type,x,y,pointerType:type==='pointermove'?'mouse':'touch',button:0,pointerId:1})
const touch=(canvas,x,y)=>{canvas.onpointerdown(at(x,y,'pointerdown'));canvas.onpointerup(at(x,y,'pointerup'))}

// Каждый знак виден: без него кадр над его клеткой другой. Снимок party.all — партия и знаки, которых в ней к концу нет.
function signsVisible(view,map,{grid,all}){
 const shot=(board,x,y)=>{map.show(board);map.look(x,y,.68);return view.paint()}
 const full=new Map() // полный кадр один на место; вся Англия помещается в кадр вокруг 40, 18
 const without=(x,y,drop,name)=>{
  const board=structuredClone(all);drop(board)
  const at=x>=36&&y>12?[40,18]:[x,y],key=String(at)
  if(!full.has(key))full.set(key,shot(all,...at))
  assert(!full.get(key).equals(shot(board,...at)),'не виден знак: '+name)
 }
 // По одному знаку каждого вида и оба отряда общей клетки: перебор всех двухсот не влезает в память.
 const tried=new Set(),fresh=name=>!tried.has(name)&&tried.add(name)
 for(const layer of ['units','armies','fleets','works','forts'])all[layer].forEach((o,i)=>{
  const name=layer+' '+(o.kind??o.level??'')+(layer==='units'&&o.x===40&&o.y===18?' '+o.owner:'')
  if(fresh(name))without(o.x,o.y,b=>b[layer].splice(i,1),name)
 })
 for(const [key,ore] of Object.entries(all.deposits))if(!all.levels[key]&&fresh(ore))without(...key.split(',').map(Number),b=>{delete b.deposits[key]},ore)
 for(const t of all.towns)if(fresh('owner '+all.owners[t.province]))without(t.x,t.y,b=>{delete b.owners[t.province]},'owner '+t.province)
 const kinds=(layer,key='kind')=>new Set(all[layer].map(o=>o[key])).size
 assert.deepEqual([kinds('units'),kinds('works'),new Set(Object.values(all.deposits)).size,kinds('forts','level')],[5,6,8,4])

 const {generateWorld,setBoard,placeSigns}=require('./dist/world'),world=setBoard(generateWorld(grid),all)
 const signs=placeSigns(world),seat=n=>all.towns.find(t=>t.province===n)
 // Построен рудник — иконки руды на клетке нет, остальные на месте.
 const shown=signs.filter(s=>s.kind==='deposit').map(s=>s.x+','+s.y),found=Object.keys(all.deposits)
 assert(found.some(k=>all.levels[k]));assert.deepEqual(shown.sort(),found.filter(k=>!all.levels[k]).sort())
 const flag=n=>signs.find(s=>s.kind==='owner'&&s.x===seat(n).x&&s.y===seat(n).y)
 assert.notEqual(flag(10).color,flag(36).color)
 const pair=signs.filter(s=>s.kind==='unit'&&s.x===40&&s.y===18)
 assert.equal(pair.length,2);assert(pair[0].color!==pair[1].color&&Math.abs(pair[0].dx-pair[1].dx)>.25)
 // Краска держится, когда страна исчезла с карты.
 const color=flag(36).color,gone=Object.fromEntries(Object.entries(all.owners).map(([n,o])=>[n,o==='alba'?'england':o]))
 setBoard(world,{...all,owners:gone})
 assert.equal(placeSigns(world).find(s=>s.kind==='owner'&&s.x===seat(36).x&&s.y===seat(36).y).color,color)
}

async function main(){
 const {grid,boards}=party,view=page(),seen=[],orders=[]
 let allowed=true,camera=null
 const map=await view.run(fs.readFileSync('dist/map.js','utf8')+';return Atlas')
  .openMap({onCell:cell=>seen.push(cell),onView:at=>{camera=at},validateRoad:()=>allowed,onRoadOrder:order=>orders.push(order)})
 map.open(grid)
 const frozen=structuredClone(boards),empty=view.paint(),builds=map.buildCount()

 // Снимок принят и нарисован; земля за 20 снимков не пересчитана; снимок движка не тронут.
 const [x,y]=boards.at(-1).roads.find(([a,b])=>!boards[0].roads.some(r=>r[0]===a&&r[1]===b))
 map.look(x,y,2)
 map.show(boards[0]);const before=view.paint()
 for(const board of boards.slice(1)){map.show(board);view.paint()}
 const after=view.paint()
 assert(!before.equals(empty)&&!after.equals(before),'новые дороги и уровни не видны')
 assert.equal(boards.length,21)
 assert.equal(map.buildCount(),builds)
 assert.deepEqual(boards,frozen)

 // Редактор на той же карте: клетка под курсором в тех же точках экрана.
 const fake=()=>({value:'0',children:[],setAttribute(){},append(...a){this.children.push(...a)},querySelectorAll(){return this.children},blur(){}})
 const found={},editor=page({make:fake,find:s=>found[s]??=fake()})
 const files=[...fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)">/g)].map(m=>m[1])
 const code=files.map(f=>fs.readFileSync(f,'utf8')).join('\n').split('if(!gl)get')[0]
 const desk=await editor.run(code+`
  return initialize().then(()=>{bind();loadGrid(grid);return {
   camera(x,y,z){cx=(x+shift(y)+.5)*S;cy=(y+.5)*S*K;zoom=z},
   cell(e){canvas.onpointermove(e);return hover}
  }})`,{grid})
 let inside=0,outside=0
 for(const [cx,cy,zoom] of [[23,16,.3],[23,16,1],[4,19,.7],[40,18,2.6],[0,0,1],[45,32,1.3]]){
  map.look(cx,cy,zoom);desk.camera(cx,cy,zoom);view.paint()
  for(let n=0;n<150;n++){
   const px=(n*97.3)%width,py=(n*211.7)%height,expected=desk.cell(at(px,py,'pointermove'))
   seen.length=0;touch(view.canvas,px,py)
   assert.deepEqual(seen.map(c=>[c.x,c.y]),expected?[expected]:[])
   if(expected)inside++;else outside++
  }
 }
 assert(inside>500&&outside>50)

 // Владелец области — из снимка: области 10 («a») и 36 («A») разные; у моря владельца нет.
 const board=boards.at(-1)
 const tap=(x,y)=>{map.look(x,y,1);view.paint();seen.length=0;touch(view.canvas,width/2,height/2);return seen[0]}
 for(const sign of ['a','A']){
  const y=grid.provinces.findIndex(row=>row.includes(sign)),x=grid.provinces[y].indexOf(sign),province=sign==='a'?10:36
  const {who:_,...cell}=tap(x,y) // кто стоит на клетке, решают боты
  assert.deepEqual(cell,{x,y,province,owner:board.owners[province]})
 }
 assert.notEqual(board.owners[10],board.owners[36])
 for(const t of board.towns)assert.equal(tap(t.x,t.y).province,t.province)
 assert.deepEqual(tap(0,0),{x:0,y:0,province:0,owner:null})

 // Preview and confirmation submit only a validated road order; the map
 // must not invent a game-state mutation or move the engineer.
 const works=board.units.filter(u=>u.kind==='engineer')
 const candidates=u=>{
  const a=u.x+(u.y&1)-1
  return [[u.x-1,u.y],[u.x+1,u.y],[a,u.y-1],[a+1,u.y-1],[a,u.y+1],[a+1,u.y+1]]
 }
 const exists=(u,x,y)=>board.roads.some(([a,b,c,d])=>a===u.x&&b===u.y&&c===x&&d===y||c===u.x&&d===u.y&&a===x&&b===y)
 const unit=works.find(u=>candidates(u).some(([x,y])=>grid.cells[y]?.[x]&&!['~','?'].includes(grid.cells[y][x])&&!exists(u,x,y)))
 const [tx,ty]=candidates(unit).find(([x,y])=>grid.cells[y]?.[x]&&!['~','?'].includes(grid.cells[y][x])&&!exists(unit,x,y))
 const selection={...unit,id:'test-engineer'}
 const tapRoad=()=>{map.look(tx,ty,1);view.paint();touch(view.canvas,width/2,height/2)}
 assert(map.selectEngineer(selection))
 allowed=false;tapRoad();tapRoad();assert.equal(orders.length,0)
 allowed=true;tapRoad();assert.equal(orders.length,0)
 tapRoad();assert.deepEqual(orders,[{power:unit.owner,unit:'test-engineer',order:'road',x:tx,y:ty}])
 assert.deepEqual(boards,frozen);assert.equal(map.buildCount(),builds)
 assert(map.selectEngineer(selection));tapRoad();map.cancelRoad();tapRoad();assert.equal(orders.length,1)

// Заливка стран видна только издали.
 {
  const full=boards.at(-1),bare={...full,owners:{}}
  const changed=zoom=>{
   map.look(23,16,zoom);map.show(full);const a=view.paint();map.show(bare);const b=view.paint();let n=0
   for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>12)n++
   return n/(width*height)
  }
  assert(changed(.4)>.4);assert(changed(1)<.15)
 }
 signsVisible(view,map,party);assert.equal(map.buildCount(),builds)
 await require('./glide.cjs')(page,party)
 await require('./patch.cjs')(page,party)
 await require('./figures.cjs')(view,map,party)
 await require('./plans.cjs')(page,party)
 await require('./hover.cjs')(page,party)
 await require('./round.cjs')(page,party)
 await require('./realm.cjs')(view,map,party,()=>camera);assert.equal(map.buildCount(),builds)

 // Канва меньше окна и не в его углу: касание даёт ту же клетку; сжатие снизу карту не сдвигает; скрытая канва камеру не сбивает.
 {
  const touched=(px,py)=>{seen.length=0;touch(view.canvas,px,py);return seen[0]&&[seen[0].x,seen[0].y]},cellUnder=(px,py)=>{view.paint();return touched(px,py)}
  map.look(23,16,.7)
  const corner=cellUnder(20,30),low=cellUnder(200,700)
  view.place({top:96,height:600})
  assert.deepEqual(cellUnder(20,126),corner)
  view.place({width:0,height:0});view.place({width,height:600})
  assert.deepEqual(cellUnder(20,126),corner)
  // Клетка ушла под карточку — reveal возвращает её в кадр, а видимую не двигает.
  view.place({height:400});map.reveal(...low);view.paint()
  const y=Array.from({length:400},(_,n)=>n).filter(n=>String(touched(200,96+n))===String(low))
  assert(y.length>25,'клетка не в кадре')
  const kept=cellUnder(20,126);map.reveal(...low);assert.deepEqual(cellUnder(20,126),kept)
  // Кнопки масштаба держат середину.
  const middle=cellUnder(195,296);map.zoomBy(1.25);assert.deepEqual(cellUnder(195,296),middle)
  // onView: по нему хозяин страницы попадает своим слоем в ту же клетку.
  const {left,top,cell}=camera,px=left+(middle[0]+(middle[1]&1)*.5+.5)*cell,py=top+(middle[1]+.5)*cell
  assert.deepEqual(cellUnder(px,96+py),middle)
  assert.equal(map.color('france'),'#2a52be');assert.equal(map.color('никто'),null)
  map.show({...party.boards[0],colors:{bern:'#888888'}});assert.equal(map.color('bern'),'#888888')
  view.place({top:0,height});assert.equal(map.buildCount(),builds)
 }

 // Перетаскивание — не касание.
 seen.length=0
 view.canvas.onpointerdown(at(100,100,'pointerdown'));view.canvas.onpointermove(at(140,100,'pointermove'));view.canvas.onpointerup(at(140,100,'pointerup'))
 assert.equal(seen.length,0)
 // Открылись новые клетки: земля другая, место на карте прежнее.
 {view.paint();const was={...camera};map.open(grid,{keepView:true});map.show(boards[0]);view.paint();assert.deepEqual(camera,was);assert.equal(map.buildCount(),builds+1)}
 console.log('map without editor passed')
}
main().catch(error=>{console.error(error.message.slice(0,600),(error.stack||'').split('\n').filter(l=>l.includes('map.cjs')).join('\n'));process.exit(1)})
