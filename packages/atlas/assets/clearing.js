'use strict';
// Природа вокруг ряда домиков: лес — опушкой сзади, гора — за рядом или ниже его, скот — выше в своей клетке.
// Работает с готовым списком предметов и отдаёт новый: без домиков всё стоит как было.
function clearHouseRows(objects,rows,onRoad){
 if(!rows.length)return objects
 const byCell=new Map(rows.map(r=>[r.cell.join(),r]))
 const boxOf=o=>{const h=o.w*o.sprite.image.height/o.sprite.image.width*o.h,[ax,ay]=o.sprite.anchor;return {x:o.u-o.w*ax,y:o.v-h*ay,w:o.w,h,tall:h*ay}}
 // Ряды, чьё место (крыши, стены, полоса) задевает прямоугольник.
 function touched({x,y,w,h}){
  const found=[]
  for(let j=Math.floor(y/(S*K))-1;j<=(y+h)/(S*K)+1;j++)for(let i=Math.floor(x/S)-1;i<=(x+w)/S;i++){
   const r=byCell.get(i+','+j)
   if(r&&x<r.right+3&&x+w>r.left-3&&y<r.base+5&&y+h>r.top)found.push(r)
  }
  return found
 }
 // Своя гора отодвигается за ряд. Вершина из нижней клетки становится ниже и уже: её гребень не выше низа стен.
 function mountain(o){
  const off=r=>Math.max(0,r.left-o.u,o.u-r.right)/(o.w/2)
  let v=o.v,low=1
  for(const r of touched(boxOf(o)))if(o.v<r.base+14&&(off(r)<.2||String(r.cell)===String(o.cell)))v=Math.min(v,Math.max(r.base-6,o.v-22))
  const box=boxOf({...o,v})
  for(const r of touched(box))if(v>=r.base+14)low=Math.min(low,(v-r.base+2)/(box.tall*Math.max(.05,1-off(r))))
  if(v===o.v&&low===1)return o
  low=Math.max(.5,low)
  return {...o,v,h:o.h*low/(.4+.6*low),w:o.w*(.4+.6*low)}
 }
 // Дерево с полосы уходит за домики; растущее перед ними — ниже ростом и дальше вперёд, чтобы не закрыть стен; негде — его нет.
 const crown=o=>{const box=boxOf(o);return {...box,x:box.x+box.w*.15,w:box.w*.7}}
 const hides=(o,r)=>o.v>r.base-9&&crown(o).y<r.base-1
 function tree(o){
  const r=touched(crown(o)).find(r=>hides(o,r))
  if(!r)return o
  const {tall}=boxOf(o),k=clamp((o.v-r.base-1)/tall,.6),low={...o,w:o.w*k,v:Math.max(o.v,r.base+1+tall*k)}
  const back={...o,v:r.base-10-5*Math.abs(Math.sin(o.u*7))}
  const fits=t=>Math.abs(t.v-o.v)<20&&!touched(crown(t)).some(q=>hides(t,q))&&!onRoad(t)
  return (o.v<=r.base+11?[back,low]:[low,back]).find(fits)
 }
 const result=[],herds=new Map()
 for(const o of objects){
  if(o.id===-2)result.push(o)
  else if(o.anchor)result.push(mountain(o))
  else if(o.layer===2){const key=o.cell.join();herds.set(key,[...herds.get(key)||[],o])}
  else{const moved=tree(o);if(moved)result.push(moved)}
 }
 // Скот: кому домики мешают, тот встаёт на ближайшее свободное место своей клетки; тесно — стадо меньше.
 for(const herd of herds.values()){
  const free=herd.filter(o=>!touched(boxOf(o)).length),[x,y]=herd[0].cell,cx=(x+shift(y)+.5)*S,cy=(y+.5)*S*K
  for(const o of herd){
   if(free.includes(o))continue
   let best=Infinity,place=null
   for(const size of [1,.8,.65]){
    for(let a=-8;a<=8;a++)for(let b=-5;b<=5;b++){
     const next={...o,w:o.w*size,u:cx+a*S*.05,v:cy+b*S*.05}
     let cost=Math.hypot(next.u-o.u,next.v-o.v)*.3
     for(const p of free)cost+=2*Math.max(0,.36*S-Math.hypot(next.u-p.u,1.6*(next.v-p.v)))
     if(cost<best&&!touched(boxOf(next)).length&&!onRoad(next)&&meshSample(active.mesh,next.u/S,next.v/(S*K),3)>.42){best=cost;place=next}
    }
    if(place)break
   }
   if(place)free.push(place)
  }
  result.push(...free)
 }
 return result
}
