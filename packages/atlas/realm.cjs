// Часть map.cjs: своя страна, имена стран, купленная земля и рельсы — по кадрам окна телефона.
const assert=require('node:assert/strict'),{placeNames,namePlans,nameSpots}=require('./dist/world')
const width=390,height=844
// Имена как в игре: русские длиннее.
const russian={england:'Англия',france:'Франция',holland:'Голландия',portugal:'Португалия',spain:'Испания',sweden:'Швеция',alba:'Шотландия',bern:'Берн',corsica:'Корсика',denmark:'Дания',flanders:'Фландрия',genoa:'Генуя'}
module.exports=async(view,map,{all},camera)=>{
 // Пауза после кадра: без неё холсты кадров не освобождаются и память кончается.
 const shot=async(board,x,y,zoom)=>{map.show(board);map.look(x,y,zoom);const frame=view.paint();await new Promise(setImmediate);return frame}
 const points=(a,b)=>{const list=[];for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])list.push([i/4%width,Math.floor(i/4/width)]);return list}
 const owners=[...new Set(Object.values(all.owners))],names=Object.fromEntries(owners.map(id=>[id,[russian[id]]]))
 const at=(x,y)=>{const {left,top,cell}=camera();return [left+(x+(y&1)/2+.5)*cell,top+(y+.5)*cell,cell]}

 // Граница держав: краска каждой страны — на её стороне, по обе стороны от линии; видна и издали.
 const seat=all.towns.find(t=>t.type==='capital'&&all.owners[t.province]==='france'),grey={...all,me:'france',colors:Object.fromEntries(owners.map(id=>[id,'#808080']))}
 await shot(all,seat.x,seat.y,.7)
 const usual=Object.fromEntries(owners.map(id=>[id,map.color(id)]))
 for(const zoom of [.7,.36]){
  const bare=await shot(grey,seat.x,seat.y,zoom)
  const own=points(await shot({...grey,colors:{...grey.colors,france:'#ff0000'}},seat.x,seat.y,zoom),bare).length
  const both=points(await shot({...grey,colors:Object.fromEntries(owners.map(id=>[id,'#ff0000']))},seat.x,seat.y,zoom),bare).length
  assert(own>width*height*.002&&both>own*1.3,'граница не двухцветная при '+zoom+': '+[own,both])
 }
 // Краски карта помнит всю партию: вернуть прежние.
 await shot({...all,colors:usual},seat.x,seat.y,.7)
 // Своя страна плотнее чужих.
 assert(points(await shot({...all,me:'france'},seat.x,seat.y,.7),await shot(all,seat.x,seat.y,.7)).length>300,'своя граница не отличается')
 // Англия здесь одна на острове: по берегу линии нет, и кадр тот же.
 assert.equal(points(await shot({...all,me:'england'},40,18,.36),await shot(all,40,18,.36)).length,0,'граница по берегу')

 // Война (foes): с кем воюют у этой столицы, у того граница и земля резче, а на фронте есть красная черта; без войны её нет.
 {
  const red=frame=>{let n=0;for(let i=0;i<frame.length;i+=4)if(frame[i]>200&&frame[i+1]<70&&frame[i+2]<60)n++;return n}
  const peace=await shot({...all,me:'france',colors:usual},seat.x,seat.y,.36),calm=red(peace)
  assert.equal(points(await shot({...all,me:'france',foes:[],colors:usual},seat.x,seat.y,.36),peace).length,0,'мир рисуется как война')
  const fronts=[];
  for(const foe of owners.filter(id=>id!=='france'))fronts.push(red(await shot({...all,me:'france',foes:[foe],colors:usual},seat.x,seat.y,.36))-calm)
  assert(Math.max(...fronts)>60,'не виден фронт: '+fronts);assert(Math.min(...fronts)<10,'фронт там, где врага нет: '+fronts)
 }

 // Ни одно имя не лежит на городе, отряде, полках и кораблях; издали названы все страны.
 const things=['towns','units','armies','fleets'].flatMap(k=>all[k])
 for(const [x,y,zoom] of [[10,10,.7],[34,24,.7],[40,18,.7],[34,18,.36],[23,16,.2]]){
  const marked=points(await shot({...all,names},x,y,zoom),await shot(all,x,y,zoom)),spots=things.map(o=>at(o.x,o.y))
  assert(marked.length>50,'нет имён при '+zoom)
  for(const [px,py] of marked)for(const [cx,cy,cell] of spots)assert(Math.abs(px-cx)>cell*.3||Math.abs(py-cy)>cell*.3,'имя закрыло клетку при '+[zoom,px,py,cx,cy,cell])
 }
 const far=[23,16,.13],bare=await shot(all,...far) // вся карта в окне
 for(const id of owners)assert(points(await shot({...all,names:{[id]:names[id]}},...far),bare).length>20,'нет имени: '+id)

 // Купленная клетка и рельсы.
 const lot={x:38,y:17,owner:'france'},road=all.roads[0]
 assert(points(await shot({...all,lots:[lot]},38,17,.7),await shot({...all,lots:[]},38,17,.7)).length>150,'не видна купленная земля')
 assert(points(await shot({...all,rails:[road]},road[0],road[1],.7),await shot({...all,rails:[]},road[0],road[1],.7)).length>60,'не видны рельсы')

 // Расчёт места: имя целиком на своей земле, мимо занятого; занято всё — имени нет.
 const land=Array.from({length:8},()=>Array.from({length:20},(_,i)=>i<12?'a':'b')),ask=taken=>placeNames(land,[10,10],[{owner:'a',sizes:[[60,20],[30,10]]}],taken,[500,500])
 assert.deepEqual(ask([]),[{owner:'a',size:0,x:60,y:40}])
 const [moved]=ask([[50,30,70,50]]);assert(moved.size===0&&moved.x>=30&&moved.x<=90&&(moved.y<=20||moved.y>=60))
 assert.deepEqual(ask([[0,0,200,80]]),[])
 // Заготовки мест живут между снимками: по одним и тем же ответ при любых отрядах тот же, что при расчёте с нуля.
 const plans=namePlans(land,[10,10],[{owner:'a',sizes:[[60,20],[30,10]]}])
 for(const taken of [[],[[50,30,70,50]],[[0,0,200,80]],[[40,0,80,80]],[]])assert.deepEqual(nameSpots(plans,taken,[500,500]),ask(taken))
}
