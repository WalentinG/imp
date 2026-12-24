'use strict';
// Рельсы снимка поверх своей дороги: шпалы и два светлых рельса. Линия дороги берётся готовой.
function drawRails(ctx,tracks,g,rails){
 if(!rails?.length)return
 const key=([a,b,c,d])=>[a+','+b,c+','+d].sort().join('/'),laid=new Set(rails.map(key))
 ctx.save();ctx.lineCap='butt'
 g.roads.forEach((road,n)=>{
  const path=tracks[n]
  if(!path||!laid.has(key(road)))return
  const a=path.points[0],b=path.points.at(-1),d=Math.hypot(b[0]-a[0],b[1]-a[1])
  ctx.strokeStyle='#6f6a62';ctx.lineWidth=5;ctx.stroke(path)
  ctx.setLineDash([1.5,2.2]);ctx.strokeStyle='#2c1c10';ctx.lineWidth=7;ctx.stroke(path);ctx.setLineDash([])
  for(const side of [-1,1]){
   const u=(a[1]-b[1])/d*1.5*side,v=(b[0]-a[0])/d*1.5*side
   ctx.beginPath();ctx.moveTo(a[0]+u,a[1]+v);ctx.lineTo(b[0]+u,b[1]+v)
   ctx.strokeStyle='#15181b';ctx.lineWidth=1.4;ctx.stroke()
   ctx.strokeStyle='#e3e9ee';ctx.lineWidth=.8;ctx.stroke()
  }
 })
 ctx.restore()
}
