// Реки: русло поверх земли и материал воды, запечённый плитками.
// Rasterize river material once per projection. Allocate only occupied tiles.
let waterTiles
function bakeWater(){
 waterTiles=new Map()
 for(const s of channels){
  for(let i=Math.floor((s.u-16)/256);i<=Math.floor((s.u+16)/256);i++)
   for(let j=Math.floor((s.v-16)/256);j<=Math.floor((s.v+16)/256);j++){
    const key=i+','+j
    if(waterTiles.has(key))continue
    const tile=document.createElement('canvas');tile.width=tile.height=768
    const c=tile.getContext('2d'),x=i*256,y=j*256
    c.scale(3,3);c.translate(-x,-y);c.lineCap='round'
    drawChannels(c,(u,v)=>Math.abs(u-x-128)<148&&Math.abs(v-y-128)<148)
    waterTiles.set(key,{tile,x,y})
   }
 }
}
function drawChannels(ctx,visible){
 const reach=channels.filter(s=>visible(s.u,s.v));
 // Lit outer lip and a recessed channel. Keep all offsets in map units
 // so adjacent cached tiles sample the same stretch at their common edge.
 for(const [color,extra,offset] of [['#281f1480',3.1,0],['#c0a76cbd',1.6,.49],
   ['#392f1fc9',.86,-.23],['#112c32',.46,0],['#296478',-.25,.12]]){
  ctx.save();ctx.translate(offset,.68*offset)
  ctx.strokeStyle=color;
  for(const s of reach){
   ctx.lineWidth=Math.max(.18,s.width+extra);ctx.stroke(s.path);
  }
  ctx.restore()
 }
 // A short, broken reflection along the current leaves the banks dark.
 for(const s of reach){
  if(s.width<1.25||s.glint<.25)continue
  const len=Math.min(2.2,s.width*.67)
  ctx.save()
  ctx.translate(s.u,s.v)
  ctx.rotate(s.angle)
  ctx.fillStyle=s.glint>.85?'#cbe4dcb8':'#96ccc282'
  ctx.beginPath()
  ctx.ellipse(0,s.width*.11*s.glint,len,.16+.08*s.glint,0,0,Math.PI*2)
  ctx.fill()
  ctx.restore()
 }
 // Sky reflection follows the channel and breaks up behind bends.
 for(const s of reach){
  const light=.5+.5*Math.sin(s.u*.23+s.v*.17+Math.sin(s.angle*2));
  if(light<.34)continue;
  ctx.strokeStyle=light>.81?'#b7dad4be':'#679fb58a';
  ctx.lineWidth=Math.max(.22,s.width*(.16+.28*light));
  ctx.stroke(s.path)
 }
 for(const s of reach)if(Math.abs(s.glint)>.59){
  ctx.fillStyle=Math.abs(s.glint)>.965?'#ffeac5cc':'#90b5b1aa';
  ctx.beginPath();ctx.ellipse(s.x,s.y,.47+.55*Math.abs(Math.sin(s.v)),.36,s.angle+s.glint*.36,0,Math.PI*2);ctx.fill()
 }
}
