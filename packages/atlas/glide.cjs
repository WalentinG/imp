// Карта с запасом: сдвиг едет готовой картинкой и дорисовывается полосами, слои не расходятся, прокрутка двигает, щипок масштабирует под курсором.
const assert=require('node:assert/strict'),fs=require('fs')
module.exports=async function glide(page,{grid,boards}){
 const view=page(),{canvas}=view,box={left:0,top:0,width:390,height:600}
 const timers=[],styles=[{},{}]
 canvas.style=styles[0]
 canvas.parentElement={getBoundingClientRect:()=>box,get clientWidth(){return box.width},get clientHeight(){return box.height}}
 const gl=new Proxy({},{get:()=>()=>true}),seen=[];let camera
 const land={getContext:()=>gl,style:styles[1]}
 const map=await view.run(fs.readFileSync('dist/map.js','utf8')+';return Atlas',{setTimeout:fn=>timers.push(fn),clearTimeout:()=>{timers.length=0}},land)
  .openMap({onCell:c=>seen.push(c),onView:at=>{camera=at},spare:192})
 const rest=()=>{for(const fn of timers.splice(0))fn();view.paint()}
 map.open(grid);map.show(boards.at(-1));map.look(23,16,1);view.paint()
 assert.equal(canvas.width,390+384);assert.equal(canvas.height,600+384)
 const together=()=>{
  assert.equal(styles[0].transform,styles[1].transform)
  const [x,y,k]=styles[0].transform.match(/-?[\d.]+/g).map(Number)
  assert(x<=0&&y<=0&&x+canvas.width*k>=box.width&&y+canvas.height*k>=box.height,'картинка не закрывает окно')
  return x
 }
 const wheel=(more)=>{canvas.onwheel({preventDefault(){},x:100,y:200,deltaX:0,deltaY:0,deltaMode:0,...more});view.paint()}
 const frames=()=>map.paintCount(),parts=()=>map.patchCount(),centred='translate(-192px,-192px) scale(1)'
 // Два пальца: карта едет за ними готовой картинкой — ни полного кадра, ни полос.
 let n=frames(),m=parts(),from={...camera},x=together()
 wheel({deltaX:40,deltaY:10})
 assert.deepEqual([camera.left-from.left,camera.top-from.top],[-40,-10]);assert.equal(together(),x-40);assert.deepEqual([frames(),parts()],[n,m])
 // Встала: запас дорисован полосой, слой хозяина на месте.
 from={...camera};rest();assert.deepEqual([frames(),parts()],[n,m+1],'после остановки дорисована полоса, а не полный кадр')
 assert.equal(styles[0].transform,centred);assert.deepEqual(camera,from)
 // Камера ушла от середины картинки — полоса вместо полного кадра; слой хозяина едет без скачка.
 from={...camera};wheel({deltaX:180});assert.deepEqual([frames(),parts()],[n,m+2]);assert.equal(camera.left-from.left,-180);assert.equal(styles[0].transform,centred)
 wheel({deltaX:150});rest();assert.equal(frames(),n,'сдвиг на ширину окна обошёлся без полного кадра');assert.equal(styles[0].transform,centred)
 // Прыжок дальше картинки — полный кадр.
 map.look(5,5);view.paint();assert.equal(frames(),n+1);map.look(23,16);view.paint();rest()
 // Щипок: точка под курсором на месте.
 from={...camera};wheel({ctrlKey:true,deltaY:-10})
 assert(camera.cell>from.cell)
 for(const [side,p] of [['left',100],['top',200]])assert(Math.abs((p-from[side])/from.cell-(p-camera[side])/camera.cell)<1e-6)
 together();rest();assert.equal(styles[0].transform,'translate(-192px,-192px) scale(1)')
 // Касание после сдвига — та клетка, что на экране.
 wheel({deltaX:33,deltaY:21})
 const at=type=>({type,x:120,y:300,pointerType:'touch',button:0,pointerId:1})
 canvas.setPointerCapture=()=>{};canvas.onpointerdown(at('pointerdown'));canvas.onpointerup(at('pointerup'))
 const row=Math.floor((300-camera.top)/camera.cell)
 assert.deepEqual([seen[0].x,seen[0].y],[Math.floor((120-camera.left)/camera.cell-(row&1)/2),row])
 // Карточка под картой выросла: окно ниже, картинка та же.
 rest();n=frames();from={...camera};box.height=520;view.place({});view.paint()
 assert.equal(frames(),n);assert(Math.abs(camera.top-from.top)<1e-6)
 // Щипок вчетверо мельче мелкими шагами: окно закрыто на каждом шаге, а полных кадров мало — картинка жеста рисуется на ступени масштаба с запасом вперёд.
 rest();n=frames()
 for(let i=0;i<35;i++){wheel({ctrlKey:true,deltaY:4});together()}
 assert(frames()-n<=3,'щипок: полных кадров '+(frames()-n))
 // Встала — точный кадр: тот же, что нарисованный заново целиком.
 rest();assert.equal(styles[0].transform,centred)
 const settled=view.paint();map.zoomBy(1);assert(settled.equals(view.paint()),'после щипка кадр не тот, что полный')
 // Плавный переезд хозяина: камера встаёт, как велено, а масштаб полного кадра на каждый шаг не просит.
 map.look(23,16,1);view.paint();rest();n=frames();from={...camera}
 for(let i=1;i<=20;i++){
  const to={left:from.left-i*6,top:from.top-i*4,cell:from.cell*(1-i*.014)}
  map.camera(to);view.paint();together()
  for(const side of ['left','top','cell'])assert(Math.abs(camera[side]-to[side])<1,'камера не там: '+side)
 }
 assert(frames()-n<=3,'переезд: полных кадров '+(frames()-n))
 rest();n=frames()
 // Кадр цели нарисован до отъезда: по пути и на месте полных кадров нет.
 map.look(23,16,1);view.paint();rest();from={...camera}
 const goal={left:195+(from.left-195)*.72+20,top:box.height/2+(from.top-box.height/2)*.72-20,cell:from.cell*.72}
 n=frames();assert.equal(map.ready(goal),true);assert.equal(frames(),n+1);together()
 for(let i=0;i<=20;i++){
  map.camera(Object.fromEntries(Object.keys(goal).map(k=>[k,from[k]+(goal[k]-from[k])*i/20])));view.paint();together()
 }
 rest();assert.equal(frames(),n+1,'по пути рисовали заново')
 assert.equal(map.ready({...from,left:from.left-5000,cell:from.cell*.5}),false)
 rest();n=frames()
 // Снимок с другими дорогами и постройками — полный кадр; что делает снимок, где сменились только фигуры, — patch.cjs.
 map.show(boards[0]);view.paint();assert.equal(frames(),n+1)
}
