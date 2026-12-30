// Реки: русло поверх земли и материал воды, запечённый плитками.
// Rasterize river material once per projection. Allocate only occupied tiles.
let waterTiles
function bakeWater(){
 waterTiles=new Map()
 const pad=channels.some(s=>s.valley)?96:16
 for(const s of channels){
  for(let i=Math.floor((s.u-pad)/256);i<=Math.floor((s.u+pad)/256);i++)
   for(let j=Math.floor((s.v-pad)/256);j<=Math.floor((s.v+pad)/256);j++){
    const key=i+','+j
    if(waterTiles.has(key))continue
    const tile=document.createElement('canvas');tile.width=tile.height=768
    const c=tile.getContext('2d'),x=i*256,y=j*256
    c.scale(3,3);c.translate(-x,-y);c.lineCap='round'
    drawChannels(c,(u,v)=>Math.abs(u-x-128)<132+pad&&Math.abs(v-y-128)<132+pad)
    waterTiles.set(key,{tile,x,y})
   }
 }
}
function drawChannels(ctx,visible){
 const reach=channels.filter(s=>visible(s.u,s.v));
 const valley=reach.filter(s=>s.valley)
 // Anchor a continuous scarp above the water. More of the west face is
 // visible from this angle. Vary the ledge width at rapids and bends.
 for(const s of valley){
  if(!s.shelf||s.fade<.98)continue
  for(const side of [-1,1]){
   const k=Math.floor(Math.abs(s.u*31+s.v*13))
   // The bank on the outside of a bend rises above its neighbours.
   const bend=Math.sin(s.u*.083+s.v*.052)
   const w=side<0?63+10*bend:42-9*bend
   const h=w*(.81+.18*Math.sin(k)+.19*Math.abs(Math.sin(s.angle)))
   const x=s.u+side*(.32*w+.42*s.width)
   const img=sprite['nw-scarp-'+(1+k%4)].image
   ctx.save()
   ctx.translate(x,s.v)
   ctx.rotate(.51*Math.cos(s.angle)+.32*s.glint)
   if(side>0)ctx.scale(-1,1)
   ctx.drawImage(img,-w*.5,-h*.84,w,h)
   if(bend*side<.3){
    const grove=sprite['nw-yunga-'+(1+k%4)].image
    ctx.drawImage(grove,-w*.38,-h*.91,w*.66,h*.46)
   }
   const shade=ctx.createRadialGradient(0,-h*.08,0,0,-h*.08,w*.47)
   shade.addColorStop(0,'#0c121ac4')
   shade.addColorStop(.6,'#0d1618ac')
   shade.addColorStop(1,'#11181600')
   ctx.fillStyle=shade
   ctx.fillRect(-w*.5,-h*.6,w,h*.85)
   ctx.restore()
  }
 }
 // Broken rock shelves and vegetation sit below the water, including at bends.
 for(const s of valley){
  if(s.fade<.98)continue
  const a=s.angle+Math.PI/2
  for(const side of [-1,1]){
   const seed=Math.sin(s.u*17+s.v*43+side*3)
   const r=side*(s.width*.5+1.3+seed*1.4)
   const u=s.u+r*Math.cos(a),v=s.v+r*Math.sin(a)
   const size=10+5*s.glint+seed
   const stone=sprite['nw-andes-hill-'+(seed>0?1:2)].image
   ctx.drawImage(stone,u-size*.55,v-size*.41,size*1.1,size*.81)
   if(seed>.62&&s.width<14){
    const w=10+7*seed
    const x=u+side*7*Math.cos(a),y=v+side*7*Math.sin(a)
    ctx.drawImage(sprite['nw-jungle-'+(s.glint>0?4:5)].image,x-w*.5,y-w*.74,w,w*.85)
   }
  }
 }
 // A stepped bank follows the real path through the red escarpment.
 // All strokes remain in the river tile padding, under roads and bridges.
 const gorge=reach.filter(s=>s.gorge>0)
 if(gorge.length){
  ctx.save()
  for(const [color,extra] of [['#351c1859',15],['#402721ac',9],['#2c251dd1',5]]){
   ctx.strokeStyle=color
   for(const s of gorge){
    ctx.globalAlpha=s.gorge
    ctx.lineWidth=s.width+extra*(.91+.19*s.glint)
    ctx.stroke(s.path)
   }
  }
  for(const s of gorge){
   ctx.globalAlpha=s.gorge
   for(const side of [-1,1]){
    const offset=side*(s.width*.5+3.6+1.6*s.glint)
    const x=s.u-offset*Math.sin(s.angle),y=s.v+offset*Math.cos(s.angle)
    const size=6+3*side*s.glint
    ctx.drawImage(sprite['nw-red-hill-'+(s.glint>0?1:2)].image,x-size*.5,y-size*.63,size,size*.81)
   }
  }
  ctx.restore()
 }
 // Lit outer lip and a recessed channel. Keep all offsets in map units
 // so adjacent cached tiles sample the same stretch at their common edge.
 for(const [color,extra,offset] of [['#281f1480',3.1,0],['#c0a76cbd',1.6,.49],
   ['#392f1fc9',.86,-.23],['#112c32',.46,0],['#296478',-.25,.12]]){
  ctx.save();ctx.translate(offset,.68*offset)
  ctx.strokeStyle=color;
  for(const s of reach){
   if(valley.length){
    ctx.globalAlpha=s.fade
    ctx.strokeStyle=s.valley&&extra<0?(s.glint>.77?'#307976':'#0c4846'):color
   }
   ctx.lineWidth=Math.max(.18,s.width+extra*(s.valley?.4:1));ctx.stroke(s.path);
  }
  ctx.restore()
 }
 // Whitewater breaks against scattered rocks. Keep the middle navigable visually.
 for(const s of valley){
  if(s.fade<.9||s.glint<.25)continue
  ctx.save();ctx.translate(s.u,s.v);ctx.rotate(s.angle)
  const side=Math.sin(s.u*28+s.v*13)>0?1:-1
  ctx.translate(0,side*s.width*(.18+.25*s.glint))
  ctx.fillStyle='#d5ffface';ctx.beginPath()
  for(let j=0;j<4;j++){
   ctx.beginPath()
   ctx.ellipse(4*Math.sin(j*7+s.u),1.9*Math.cos(j*4+s.v),1.1,.46,j*.3,0,Math.PI*2);ctx.fill()
  }
  if(s.glint>.68){
   ctx.fillStyle='#433726';ctx.beginPath()
   ctx.ellipse(-.55,.24,1.48,1.12,.4,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#e9d7a6';ctx.fillRect(-1.4,-.52,1.25,.6)
  }
  ctx.restore()
 }
 // A short, broken reflection along the current leaves the banks dark.
 for(const s of reach){
  if(s.fade<.6||s.width<1.25||s.glint<.25)continue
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
  if(s.fade<.6||light<.34||s.valley&&s.glint<.34)continue;
  ctx.strokeStyle=light>.81?'#b7dad4be':'#679fb58a';
  ctx.lineWidth=Math.max(.22,s.width*(s.valley?.16:.16+.28*light));
  ctx.stroke(s.path)
 }
 for(const s of reach)if(Math.abs(s.glint)>.59){
  ctx.fillStyle=Math.abs(s.glint)>.965?'#ffeac5cc':'#90b5b1aa';
  ctx.beginPath();ctx.ellipse(s.x,s.y,.47+.55*Math.abs(Math.sin(s.v)),.36,s.angle+s.glint*.36,0,Math.PI*2);ctx.fill()
 }
}
