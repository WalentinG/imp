'use strict';
// Горы: гряды и вершины с местным светом, деревья у подножия, сведение подошвы с землёй.
function createRangePainter({ctx,sprite,spriteAt,illuminate,shadow,clamp,smooth,mix,lightAt,SUN,S,live}){
// Keep the alpha and fine detail of the atlas. A local light map spans the
// summit, flanks and foot. Only visible ranges need a composited texture.
const rockTiles=createTileStore(24*1048576),mask=document.createElement('canvas') // предел — по памяти (tiles.js)
mask.width=mask.height=32
const pen=mask.getContext('2d')
function rockTile(o){
 const {zoom,dpr,active}=live;
 const source=o.sprite.image,[ax,ay]=o.sprite.anchor
 // Reuse shared atlas levels at strategic zoom, avoiding cache churn.
 if(zoom<.95||o.w*zoom<54||o.sprite.lit==='flat')return illuminate(spriteAt(o.sprite,o.w*zoom*dpr),o.light)
 const cap=zoom<1.7?192:432
 const width=Math.min(source.width,cap)
 const key=rockTiles.id(o)+'/'+width,ready=rockTiles.get(key) // обе ширины живут рядом: переход через масштаб 1,7 туда и обратно ничего не строит
 if(ready)return ready
 const tile=document.createElement('canvas')
 tile.width=width;tile.height=Math.ceil(width*source.height/source.width)
 const c=tile.getContext('2d')
 c.drawImage(source,0,0,width,tile.height)
 const pixels=pen.createImageData(32,32)
 const [cx,cy]=o.anchor
 const span=o.w/S
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
  const tx=(i+.5)/32-ax,ty=(j+.5)/32/ay
  const x=cx+tx*span*.82,y=cy+(ty-.34)*span*.51
  const direct=lightAt(active.mesh,x,y)
  const face=clamp(tx*2*SUN.x+.52*SUN.y*(ty-.45),-.48,.48)
  const top=clamp((.56-ty)*2.7)
  const exposure=o.foothills
   ? mix(direct,1.38,top*.76)+face*1.21-.21*ty
   : mix(direct,1.25,top*.8)+face*.77
  const k=(j*32+i)*4,lit=exposure>1
  pixels.data.set(lit?[255,207,129,Math.min(29,(exposure-1)*44)]:[16,24,33,Math.min(76,(1-exposure)*110)],k)
 }
 pen.putImageData(pixels,0,0)
 c.globalCompositeOperation='source-atop'
 c.drawImage(mask,0,0,width,tile.height)
 if(o.foothills&&o.sprite.name.startsWith('nw-red-')){
  const {noise,rand}=randomField(Math.round(cx*381+cy*617))
  for(let i=0;i<810;i++){
   const a=rand(i,1),b=.23+.76*i/810
   const band=b+.31*noise(a,b,.21,814)+.16*noise(a,b,.08,41)+.11*Math.abs(a-.5)
   if(band<.47)continue
   const size=width*(.018+.121*rand(i,3)**2)*clamp((band-.45)*2.6)
   c.globalAlpha=.81*clamp((band-.46)*2.7)
   c.drawImage(spriteAt(i%3?sprite['flora-scrub']:sprite['nw-yunga-'+(1+i%4)],size),a*width-size*.5,b*tile.height-size*.65,size,size*.78)
  }
  c.globalAlpha=1
 }
 c.globalCompositeOperation='source-over'
 return rockTiles.put(key,tile)
}
// Draw foothill trees with their parent slope, before nearer ridges and water.
function drawTreeline(o){
 const {zoom,dpr,K,world}=live;
 if(o.foothills&&o.sprite.name.startsWith('nw-red-'))return
 if(o.foothills){
  // Follow the toe and each shoulder. Trees share the mountain layer so
  // passes, streams and fields can cut across the whole slope together.
  const [x,y]=o.anchor
  const h=o.w*o.sprite.image.height/o.sprite.image.width*o.h
  for(let i=0;i<19;i++){
   const t=Math.sin(x*57+y*37+i*17),f=Math.sin(y*19+i*31+x)
   const a=(i+.5)/19-.5
   const u=o.u+o.w*(a+.028*t),v=o.v-h*(.09+.085*f+.36*Math.abs(a))
   if(world.coast(u/S,v/(S*K))<.15||t<-.81)continue
   const w=S*(.195+.10*t+.09*Math.abs(a))
   const img=spriteAt(sprite['nw-yunga-'+(1+i%4)],w*zoom*dpr)
   ctx.drawImage(shadow,u-.54*w,v-.23*w,w*1.18,.42*w)
   ctx.drawImage(illuminate(img,o.light*.94),u-w*.5,v-w*.75,w,w*.81)
  }
  return
 }
 if(!o.sprite.treeline||o.w*zoom<68)return
 const firs=[sprite['fir-a'],sprite['fir-b'],sprite['fir-c']]
 const [x,y]=o.anchor
 const phase=Math.sin(x*83+y*119)
 const flank=phase>0?1:-1
 const base=o.v-o.w*(.07+.035*Math.abs(phase))
 for(let i=0;i<5;i++){
  const jitter=Math.sin(i*53+x*16+y*7)
  const u=o.u+flank*o.w*(.16+.041*i+.025*jitter)
  const v=base+i*.016*o.w+jitter*.034*o.w
  const gx=u/S,gy=v/(S*K)
  if(world.coast(gx,gy)<.34||world.field(gx,gy,'scree')<.28)continue
  const w=S*(.082+.049*(1-jitter)),img=spriteAt(firs[(i+Math.floor(2+phase))%3],w*zoom*dpr)
  const h=w*img.height/img.width
  ctx.drawImage(shadow,u-w*.6,v-h*.24,w*1.45,h*.38)
  ctx.drawImage(illuminate(img,o.light*.8),u-w*.5,v-h*.96,w,h)
 }
}
function drawRanges(naturalSprites,visible){
 for(const o of naturalSprites){
  if(!o.anchor||!visible(o.u,o.v))continue
  const tile=rockTile(o),[ax,ay]=o.sprite.anchor
  const h=o.w*tile.height/tile.width*o.h
  ctx.drawImage(tile,o.u-o.w*ax,o.v-h*ay,o.w,h)
  drawTreeline(o)
 }
}
// Blend the bottom of each cutout into its actual ground. Keep summit silhouettes crisp.
function blendFootprint(s){
 const source=s.image;
 const tile=document.createElement('canvas');
 tile.width=source.width;tile.height=source.height;
 const c=tile.getContext('2d');
 c.drawImage(source,0,0);
 const pixels=c.getImageData(0,0,tile.width,tile.height);
 const data=pixels.data;
 const forest=s.foot==='forest',low=s.foot==='low',summit=s.foot==='summit';
 for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++){
  const k=(x+tile.width*y)*4;
  if(!data[k+3])continue;
  const u=x/tile.width,v=y/tile.height;
  const rough=.035*Math.sin(u*38)+.02*Math.sin(u*89+y*.08);
  const edge=(s.edge??.94)+rough;
  const blend=smooth(clamp((edge-v)/(forest ? .18 : low ? .31 : .24)));
  data[k+3]*=blend;
  if(low||summit){
   const foot=smooth(clamp((v-.43+rough)/.48))
   const luma=.25*data[k]+.62*data[k+1]+.13*data[k+2]
   // Lift snow and sunlit facets, keeping fissures dark and mossy feet soft.
   const snow=summit?smooth(clamp((luma-111)/92))*(1-foot):0
   const delta=summit?(luma-97)*.085+snow*17:(91-luma)*.13
   data[k]+=delta+foot*6;data[k+1]+=delta+foot*9;data[k+2]+=delta-foot*7
   data[k+3]*=1-(summit?.24:.52)*foot
  }
  const warmth=low ? .23 : forest ? .055 : summit ? .025 : .086;
  const shade=1-warmth*(.6+.4*v);
  data[k]*=shade;data[k+1]*=shade;data[k+2]*=shade;
 }
 c.putImageData(pixels,0,0);
 s.image=tile;
}
return {drawRanges,blendFootprint,forget:()=>rockTiles.clear()};
}
