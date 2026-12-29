'use strict';
// Загон: первая постройка на клетке со скотом ставит ограду. Она обходит пастбище и обоими концами приходит
// к домикам: усадьба замкнута, домики стоят в её нижней стороне. Там, где проходит дорога, — проём.
// Ограда по местности: на лугу плетень, на холмах стенка из камня, у коней светлые жерди.
// Стоит в плоскости домиков, без подъёма рельефа, иначе на склоне уехала бы в чужую клетку.
const HERD_KIND={p:'cow',h:'sheep',r:'horse'},HERD_SIZE={p:6,h:9,r:5}
const FENCE={name:'fence',image:document.createElement('canvas'),anchor:[.5,1]} // для проверки дороги: сплошной столбик
FENCE.image.width=FENCE.image.height=8;FENCE.image.getContext('2d').fillRect(0,0,8,8)
// Готовые загоны помнятся, пока тот же мир, те же домики и дороги рядом: после приказа строить заново только изменившиеся.
let paddockWorld=null,paddocks=new Map()
function addPaddocks(objects,rows,onRoad,roadsNear){
 if(paddockWorld!==naturalSprites){paddockWorld=naturalSprites;paddocks=new Map()}
 const {rand}=randomField(733),built=new Map()
 // У берега и под городом домики подняты на место загона: тогда стадо пасётся свободно.
 for(const r of rows)if(HERD_KIND[r.kind]&&r.top>=(r.cell[1]+.5)*S*K-7)built.set(r.cell.join(),r)
 if(!built.size)return objects
 const herds=new Map(),yards=new Map([...built].map(([key,row])=>[key,outline(row,rand)]))
 const result=objects.filter(o=>{
  if(o.id===-2||o.anchor)return true
  const key=o.cell?.join()
  if(o.layer===2){if(!built.has(key))return true;herds.set(key,[...herds.get(key)||[],o]);return false}
  const j=Math.floor(o.v/(S*K)),yard=yards.get(Math.floor(o.u/S-shift(j))+','+j)
  return !yard||!within(yard.corners,o.u,o.v) // кустов и деревьев в загоне нет
 })
 for(const [key,row] of built){
  const {cell,kind}=row,[i,j]=cell,yard=yards.get(key),cu=(i+shift(j)+.5)*S,cv=(j+.5)*S*K,dry=(u,v)=>meshSample(active.mesh,u/S,v/(S*K),3)>.42
  const sign=[kind,...row.feet,...roadsNear(cu,cv).map(p=>p.bounds)].join(),ready=paddocks.get(key)
  if(ready?.sign===sign){result.push(...ready.made);continue}
  const made=[],herd=herds.get(key)||[],taken=[]
  while(herd.length<HERD_SIZE[kind])herd.push(animal(kind,cell,herd.length,rand))
  for(const o of herd.slice(0,HERD_SIZE[kind])){
   let best=-Infinity,place
   for(let t=0;t<90;t++){
    const u=cu+S*.8*(rand(i*7+t,j,taken.length+20)-.5),v=cv+S*K*(-.27+.72*rand(i*7+t,j,taken.length+50))
    const side=o.w*.5+2
    if(!dry(u,v)||![[-side,-o.w*.5-1],[side,-o.w*.5-1],[-side,2],[side,2]].every(([a,b])=>within(yard.corners,u+a,v+b)))continue
    if(v>row.top+1&&u>row.left-o.w/2-1&&u<row.right+o.w/2+1)continue
    const next={...o,u,v,light:lightAt(active.mesh,u/S,v/(S*K))}
    if(onRoad(next))continue
    const room=Math.min(40,...taken.map(p=>Math.hypot(u-p.u,1.25*(v-p.v))))
    if(room>best){best=room;place=next}
   }
   if(place&&best>o.w*.6)taken.push(place)
  }
  made.push(...taken)
  const line=yard.map(([u,v])=>({u,v,far:v<cv,free:dry(u,v)&&!onRoad({u,v,w:1.5,h:1,sprite:FENCE,layer:2})}))
  // Обрывки короче четырёх точек не рисуются. Дальняя дуга — за стадом, концы у двора — перед ним.
  const runs=[]
  for(const [n,p] of line.entries())if(p.free){if(!n||!line[n-1].free||line[n-1].far!==p.far)runs.push(n&&line[n-1].free?[line[n-1],p]:[p]);else runs.at(-1).push(p)}
  for(const run of runs)if(run.length>3)made.push({cell,layer:2,sprite:FENCE,fence:fencePaths(kind,run,(n,m)=>rand(Math.round(run[0].u)*31+n,j,m)),u:cu,v:run.at(-1).far?Math.min(...run.map(p=>p.v)):Math.max(...run.map(p=>p.v)),w:1,h:1,light:1})
  paddocks.set(key,{sign,made});result.push(...made)
 }
 return result
}
// Загон ставили на глаз: хотели ровный четырёхугольник, вышло чуть косо. Углы — в долях клетки от её середины:
// нижний левый, верхний левый, верхний правый, нижний правый. Соседям по ряду и столбцу достаются разные, половина отражена.
// Низ сторон задают домики, поэтому здесь только края: низ левой, верх левой, верх правой, низ правой.
const SHAPES=[
 [-.385,[-.37,-.33],[.38,-.31],.39],
 [-.39,[-.395,-.27],[.38,-.3],.395],
 [-.36,[-.38,-.31],[.35,-.34],.37],
 [-.395,[-.365,-.34],[.37,-.32],.39],
 [-.37,[-.39,-.33],[.39,-.28],.38]
]
// Линия ограды точками через 1,3 единицы: от домиков влево к углу, вверх, вокруг пастбища и обратно к домикам справа.
// Стороны прямые, лишь чуть гуляют, как у ограды, поставленной без шнура.
function outline(row,rand){
 const [i,j]=row.cell,cu=(i+shift(j)+.5)*S,cv=(j+.5)*S*K,last=row.feet.reduce((a,b)=>b[0]>a[0]?b:a),first=row.feet.reduce((a,b)=>b[0]<a[0]?b:a)
 const low=first[1]-3,end=last[1]-3,[a,[b,c],[d,e],f]=SHAPES[(i+2*j)%5],flip=rand(i,j,40)<.5
 const corners=(flip?[[-f,0],[-d,e],[-b,c],[-a,0]]:[[a,0],[b,c],[d,e],[f,0]])
  .map(([x,y],n)=>[cu+S*(x+.02*(rand(i,j,n)-.5)),(n===0?low:n===3?end:cv+S*K*y)+1.6*(rand(i,j,n+9)-.5)])
 corners[0][0]=Math.min(corners[0][0],row.left-2);corners[3][0]=Math.max(corners[3][0],row.right+2)
 const knots=[[row.left+1,first[1]-3],...corners,[row.right-1,last[1]-3]],points=[]
 for(let n=0;n<knots.length-1;n++){
  const [a,b]=knots[n],[c,d]=knots[n+1],long=Math.hypot(c-a,d-b),steps=Math.max(1,Math.round(long/1.3)),sag=Math.min(1,long/30)*.9*(rand(i,j,n+20)-.5)
  for(let t=n?1:0;t<=steps;t++){
   const k=t/steps,off=sag*Math.sin(Math.PI*k)+.25*Math.sin(k*long*.35+n*2)*Math.sin(Math.PI*k)
   points.push([mix(a,c,k)-off*(d-b)/(long||1),mix(b,d,k)+off*(c-a)/(long||1)])
  }
 }
 points.corners=knots // проверка «внутри» — по углам, а не по сотне точек линии
 return points
}
function within(points,u,v){
 let odd=false
 for(let n=0,m=points.length-1;n<points.length;m=n++){
  const [a,b]=points[n],[c,d]=points[m]
  if(b>v!==d>v&&u<(c-a)*(v-b)/(d-b)+a)odd=!odd
 }
 return odd
}
function animal(kind,cell,n,rand){
 const s=kind==='p'?sprite[n%3?'cow-a':'cow-b']:kind==='h'?sprite[n%4?'sheep-a':'sheep-b']:sprite['horse-'+'abc'[n%3]]
 return {kind:HERD_KIND[kind],cell,pasture:cell,id:s.id,sprite:s,w:HERD[HERD_KIND[kind]]*S*(.94+.12*rand(...cell,n+90)),h:1,layer:2}
}
// Слои ограды снизу вверх: [путь, цвет, толщина]; толщина 0 — заливка.
function fencePaths(kind,run,rand){
 const layers=[],layer=(color,width)=>{const path=new Path2D();layers.push([path,color,width]);return path}
 const follow=(path,dx,dy)=>run.forEach((p,n)=>path[n?'lineTo':'moveTo'](p.u+dx,p.v+dy(n)))
 follow(layer('#14180a59',1.3),.9,()=>.35)
 const stakes=[],step=kind==='h'?4:5
 for(let n=0;n<run.length;n+=step)stakes.push(run[n])
 if((run.length-1)%step)stakes.push(run.at(-1))
 if(kind==='h'){ // овечий загон: внизу навал валунов разной величины, над ним колья с жердью
  const under=layer('#3b362c',0),tones=['#5c5648','#6f6858','#837b69','#968d79'].map(c=>layer(c,0)),lit=layer('#c9c0a666',0)
  run.forEach((p,n)=>{
   for(const row of [0,1]){
    if(rand(n,row+8)<(row?.35:.12))continue
    const a=.6+.42*rand(n,row),b=.42+.28*rand(n,row+2),u=p.u+1.1*(rand(n,row+4)-.5),v=p.v-.3-row*.8,t=tones[4*rand(n,row+6)|0]
    for(const [path,x,y,k] of [[under,.12,.22,1.18],[t,0,0,1],[lit,-.2*a,-.35*b,.45]]){path.moveTo(u+x+a*k,v+y);path.ellipse(u+x,v+y,a*k,b*k,0,0,7)}
   }
  })
  follow(layer('#2f2112',.7),0,()=>-3);follow(layer('#77592f',.3),0,()=>-3.12)
 }
 if(kind==='p'){ // плетень: прутья волной между кольями
  for(const [color,width,up,swing] of [['#2f2011',1.05,1.1,0],['#5f4526',.36,.7,.12],['#7a5a33',.34,1.2,-.12],['#6a4d2a',.34,1.65,.1]])follow(layer(color,width),0,n=>-up+swing*(n%4<2?1:-1))
 }else if(kind==='r')for(const up of [1.4,3]){ // жерди светлого дерева
  follow(layer('#33271a',.7),0,()=>-up);follow(layer('#8f7a55',.32),0,()=>-up-.12)
 }
 const tall=kind==='p'?3.1:kind==='h'?3.9:3.7,posts=layer(kind==='r'?'#33271a':'#291b0d',.85),caps=layer(kind==='r'?'#a28b62':'#7b5b32',.3)
 for(const {u,v} of stakes){posts.moveTo(u,v+.2);posts.lineTo(u,v-tall);caps.moveTo(u-.15,v-.6);caps.lineTo(u-.15,v-tall)}
 return layers
}
// Издали волоски светлой кромки меньше точки экрана — их не рисуем.
function drawFence(ctx,layers,scale){
 for(const [path,color,width] of layers)if(width&&width*scale<.45)continue;else if(width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path)}else{ctx.fillStyle=color;ctx.fill(path)}
}
