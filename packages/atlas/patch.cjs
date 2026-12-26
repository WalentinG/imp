// Частичный кадр совпадает с полным: полосы при сдвиге (и через шов карты по кругу), изменившиеся места после снимка.
// Ноля отличий не бывает и у двух полных кадров, сдвинутых на целую точку: края линий и уменьшенных картинок Skia сглаживает
// по-разному в зависимости от места на канве и отсечения. Поэтому мерка — этот шум: мало точек, каждая отличается слабо, пятен нет.
const assert=require('node:assert/strict'),fs=require('fs')
const NOISE=.006,EDGE=80,SPOT=16 // доля разных точек; насколько разная одна точка; средняя разница в квадрате 4×4 — пропавший знак или шов дают десятки
module.exports=async function patch(page,{grid,all}){
 const view=page(),{canvas}=view,box={left:0,top:0,width:390,height:600}
 const timers=[],styles=[{},{}]
 canvas.style=styles[0]
 canvas.parentElement={getBoundingClientRect:()=>box,get clientWidth(){return box.width},get clientHeight(){return box.height}}
 const gl=new Proxy({},{get:()=>()=>true}),land={getContext:()=>gl,style:styles[1]}
 const map=await view.run(fs.readFileSync('dist/map.js','utf8')+';return Atlas',{setTimeout:fn=>timers.push(fn),clearTimeout:()=>{timers.length=0}},land).openMap({spare:192})
 const rest=()=>{for(const fn of timers.splice(0))fn();view.paint()}
 const shot=()=>Buffer.from(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data)
 const wheel=(deltaX,deltaY)=>{canvas.onwheel({preventDefault(){},x:100,y:200,deltaX,deltaY,deltaMode:0});view.paint()}
 // Картинка, собранная по частям, против полного кадра при той же камере: после остановки камера лежит на картинке, zoomBy(1) рисует всё заново.
 const exact=name=>{
  rest();const parts=shot(),full=map.paintCount()
  map.zoomBy(1);view.paint();assert.equal(map.paintCount(),full+1)
  const whole=shot(),W=canvas.width,blocks=new Float32Array(Math.ceil(W/4)*Math.ceil(canvas.height/4));let differ=0,most=0
  // Точки сравниваются как на экране, с прозрачностью: у почти прозрачной цвет не значит ничего.
  for(let i=0;i<whole.length;i+=4){
   let d=Math.abs(whole[i+3]-parts[i+3]);for(let j=0;j<3;j++)d=Math.max(d,Math.abs(whole[i+j]*whole[i+3]-parts[i+j]*parts[i+3])/255)
   if(d<1)continue
   differ++;most=Math.max(most,d);blocks[(i/4/W>>2)*Math.ceil(W/4)+(i/4%W>>2)]+=d/16
  }
  const spot=Math.max(...blocks)
  assert(differ<=NOISE*whole.length/4&&most<=EDGE&&spot<=SPOT,name+': не как в полном кадре — точек '+differ+', самая разная на '+most.toFixed(0)+', пятно на '+spot.toFixed(1))
 }
 // Только частями: полных кадров за шаг нет.
 const partly=(name,step)=>{
  const full=map.paintCount(),parts=map.patchCount()
  step();view.paint()
  assert.equal(map.paintCount(),full,name+': полный кадр');assert(map.patchCount()>parts,name+': ничего не дорисовано')
  exact(name)
 }
 const names={england:['Англия','Тюдоры'],france:['Франция'],spain:['Испания'],holland:['Голландия'],portugal:['Португалия'],sweden:['Швеция']}
 const start={...structuredClone(all),names,me:'england'}
 for(const [world,zoom] of [[grid,1],[{...grid,edgeX:'wrap'},1.25],[grid,.4]]){
  const round=!!world.edgeX,at=' при масштабе '+zoom+(round?' по кругу':'')
  map.open(world);map.show(start);map.look(40,18,zoom);view.paint()
  // Сдвиги: мелкие, по диагонали, крупные, туда и обратно; по кругу — через шов.
  partly('мелкие шаги'+at,()=>{for(let n=0;n<40;n++)wheel(7+n%7,n%3?-9:11)})
  partly('диагональ'+at,()=>{for(let n=0;n<12;n++)wheel(-45,-38)})
  partly('крупные шаги'+at,()=>{for(const [x,y] of [[300,0],[0,300],[-250,-200],[280,-190]])wheel(x,y)})
  if(round)partly('шов'+at,()=>{for(let n=0;n<grid.w*64*zoom/250+3;n++)wheel(250,n%2?6:-6)})
  // Снимки: меняются только знаки и фигуры.
  map.look(40,18,zoom);view.paint();rest()
  const board=structuredClone(start),unit=board.units.find(u=>u.x===40&&u.y===18),army=board.armies.find(a=>a.x>=36&&a.y>12)||board.armies[0],fleet=board.fleets[0]
  const order=(name,change,x,y)=>{
   if(x!==undefined){map.look(x,y,zoom);view.paint();rest()}
   change();partly(name+at,()=>map.show(structuredClone(board)))
  }
  order('отряд ушёл на соседнюю клетку',()=>{unit.x++;unit.ordered=true})
  order('отряд спит',()=>{unit.pose='sleep';unit.ordered=false})
  order('дорога и стройка в черновике',()=>{board.plans={roads:[[unit.x,unit.y,unit.x+1,unit.y]],works:[{x:unit.x,y:unit.y,kind:'level',turns:2},{x:unit.x-2,y:unit.y,kind:'port',turns:3}]}})
  order('черновик снят',()=>{delete board.plans})
  order('полк вырос и получил приказ',()=>{army.size+=3;army.ordered=true},army.x,army.y)
  order('полк ушёл',()=>{army.x--;army.y--})
  order('флот ушёл в море',()=>{fleet.x+=fleet.x>2?-2:2;fleet.kind='carrack'},fleet.x,fleet.y)
  order('имя страны другое',()=>{board.names={...names,england:['Британия']}},40,18)
  // Снимок и сдвиг в одном кадре.
  unit.y++;partly('приказ со сдвигом'+at,()=>{map.show(structuredClone(board));canvas.onwheel({preventDefault(){},x:100,y:200,deltaX:90,deltaY:70,deltaMode:0})})
  // Тот же снимок — рисовать нечего; сменились владельцы — полный кадр.
  let full=map.paintCount(),parts=map.patchCount()
  map.show(structuredClone(board));view.paint();assert.deepEqual([map.paintCount(),map.patchCount()],[full,parts],'тот же снимок перерисован')
  const town=board.towns.find(t=>board.owners[t.province]);board.owners[town.province]=board.owners[town.province]==='france'?'spain':'france'
  map.show(structuredClone(board));view.paint();assert.equal(map.paintCount(),full+1,'смена владельца — полный кадр')
 }
}
