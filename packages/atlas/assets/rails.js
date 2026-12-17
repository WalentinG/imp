'use strict';
// Рельсы снимка поверх своей дороги: шпалы и два светлых рельса. Линия дороги берётся готовой.
function drawRails(ctx,tracks,g,rails){
 if(!rails?.length)return
 const key=([a,b,c,d])=>[a+','+b,c+','+d].sort().join('/'),laid=new Set(rails.map(key))
 ctx.save();ctx.lineCap='butt'
 g.roads.forEach((road,n)=>{
  const path=tracks[n]
  if(!path||!laid.has(key(road)))return
  ctx.strokeStyle='#6f6a62';ctx.lineWidth=8.5;ctx.stroke(path)
  ctx.setLineDash([1.7,2.1]);ctx.strokeStyle='#3a2616';ctx.lineWidth=8;ctx.stroke(path);ctx.setLineDash([])
  for(const side of [-1,1]){
   const rail=new Path2D(),p=path.points
   p.forEach(([x,y],i)=>{
    const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1
    rail[i?'lineTo':'moveTo'](x-dy/d*2*side,y+dx/d*2*side)
   })
   ctx.strokeStyle='#15181b';ctx.lineWidth=1.7;ctx.stroke(rail)
   ctx.strokeStyle='#e3e9ee';ctx.lineWidth=.9;ctx.stroke(rail)
  }
 })
 ctx.restore()
}
