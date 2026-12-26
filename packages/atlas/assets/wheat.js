'use strict';
// All parcel materials share caching, lighting and road cuts. Grain keeps its own texture and fences.
function createPlotPainter({source,makeCanvas,randomField,mix,clamp}){
 const gold={straw:[208,150,58],glint:[234,196,108],furrow:[134,84,30]};
 let pixels;
// Sample only the crop inside the atlas fence. Row spacing is fixed in world units.
const grainCache=new Map();
function wheatTile(variant,rows){
 const key=variant*32+rows;
 if(grainCache.has(key))return grainCache.get(key);
 const src=source,tile=makeCanvas();
 tile.width=src.width;tile.height=src.height;
 const c=tile.getContext('2d');
 if(!pixels){c.drawImage(src,0,0);pixels=c.getImageData(0,0,tile.width,tile.height).data}
 const {rand,noise}=randomField(329+variant);
 tile.width=176;tile.height=rows*19;
 const dst=c.createImageData(tile.width,tile.height),p=dst.data;
 for(let j=0;j<tile.height;j++)for(let i=0;i<tile.width;i++){
  const u=i/tile.width,v=j/tile.height;
  const wave=noise(u*2.3,v,1,2);
  const f=(1+v*(rows/5)+.012*wave)%1;
  const band=v*rows+.09*wave+.066*noise(8*u,3*v,1,18);
  const crest=Math.sin(band*Math.PI*2);
  const rowShade=15*crest-20*Math.pow(Math.max(0,-crest),4);
  const a=Math.floor(16+159*u+88*f),b=Math.floor(124-99*u+56*f);
  const k=(b*src.width+a)*4,t=(i+j*tile.width)*4;
  const chaff=rand(i,j,13)-.5;
  const rowLight=clamp((pixels[k+1]-164)/85);
  const gleam=rowLight*rowLight*clamp(.68+.53*wave+chaff);
  const gap=clamp((143-pixels[k+1])/105)*.24;
  const tone=(pixels[k+1]-166)*.28+wave*13+noise(u*12,v*9,1,11)*15+chaff*16+9*(variant%4-1.5)+rowShade;
  const edge=Math.min(u*21,(1-u)*21,v*rows*4,(1-v)*rows*4);
  // Raking light over the standing grain. Bleached tips on the lit
  // side, intermittent darker stubble at the foot of the hedge.
  const fringe=clamp(edge+chaff*.84+.25*wave)
  const lum=(.61+.39*fringe)*(1.065-.074*u-.083*v)
  const tuft=clamp((1-fringe)*(.69+.52*wave+chaff))
  for(let channel=0;channel<3;channel++){
   const base=gold.straw[channel]+tone*(channel===2?.64:1);
   const straw=mix(base,gold.furrow[channel],gap);
   p[t+channel]=mix(mix(straw,gold.glint[channel],gleam*.64)*lum,[84,82,29][channel],tuft*.56)
  }
  p[t+3]=255
 }
 c.putImageData(dst,0,0);grainCache.set(key,tile);return tile
}
// Cache the full plot with its fence and vegetation. Reuse one draw call on pan or zoom.
const plotCache=new Map();
// Align neighbouring beds in groups. Use map coordinates so zoom and redraws
// never change the rows. The footprint used by roads and shores stays fixed.
const rowField=randomField(5813)
function plantationRows(o){
 const x=o.u/S,y=o.v/S
 const bend=rowField.noise(x,y,1.35,127)
 const cross=rowField.noise(x,y,1.92,348)+.24*bend>0
 return (cross?1:-1)*(5+Math.round(4*bend))
}
// Warp once at cache resolution, before lighting and road cutouts. Integer
// source columns avoid alpha seams where the direction of the slope changes.
function bendBed(tile,curve,w){
 const out=makeCanvas()
 out.width=tile.width;out.height=tile.height
 const c=out.getContext('2d')
 let start=0,last=0
 for(let x=0;x<=tile.width;x++){
  const t=clamp(((x+.5)/2.5-5)/w)*(curve.length-1)
  const i=Math.min(curve.length-2,Math.floor(t))
  const dy=Math.round(mix(curve[i],curve[i+1],t-i)*2.5/4)
  if(dy===last&&x<tile.width)continue
  if(x>start)c.drawImage(tile,start,0,x-start,tile.height,start,last,x-start,tile.height)
  start=x;last=dy
 }
 return out
}
// Ключ пашни собирается один раз на предмет, а не на каждый кадр.
const plotKeys=new WeakMap(),gone=new Map(); // gone: какую пашню и когда вытеснили
let plotLimit=1024;
function drawPlot(ctx,o){
 const {A,B,D,E,variant,u,v}=o;
 const w=A+D,h=E-B;
 const rowsOf=()=>o.stand==='reed'||o.material?.name?.startsWith('nw-cane-')?plantationRows(o):0
 let key=plotKeys.get(o);
 if(!key)plotKeys.set(o,key=[o.material?.name,variant,A,B,D,E,o.slopes,rowsOf(),o.curve,o.light].join('/'));
 let tile=plotCache.get(key);
 if(tile){plotCache.delete(key);plotCache.set(key,tile)}else{
  // Вытеснили и через миг рисуем снова — пашен в кадре больше, чем мест: мест становится вдвое больше, иначе каждый кадр рисовал бы все заново.
  const now=performance.now();
  if(now-gone.get(key)<1000)plotLimit*=2;
  gone.delete(key);
  if(plotCache.size>=plotLimit){
   const old=plotCache.keys().next().value;
   plotCache.delete(old);gone.set(old,now);
   if(gone.size>plotLimit)gone.delete(gone.keys().next().value)
  }
  tile=makeCanvas();tile.width=Math.ceil((w+10)*2.5);tile.height=Math.ceil((h+12)*2.5);
  const pen=tile.getContext('2d');pen.scale(2.5,2.5);pen.lineCap=pen.lineJoin='round';
  if(o.material)paintMaterial(pen,o,w,h,rowsOf())
  else paintWheat(pen,{...o,u:w/2+5,v:h/2+6})
  if(o.curve)tile=bendBed(tile,o.curve,w)
  // Храним пашню уже со светом своего места: одна картинка вместо двух.
  const lit=illuminate(tile,o.light);
  if(lit!==tile)tile.width=tile.height=0;
  plotCache.set(key,tile=lit)
 }
 ctx.drawImage(tile,u-w/2-5,v-h/2-6,w+10,h+12)
}
// The two diagonals of the artwork follow the very same parcel axes as grain.
function paintMaterial(pen,o,w,h,rows){
 const {A,B,D,E,material}=o
 pen.save()
 pen.translate(w/2+5,h/2+6)
 if(o.kind==='lake'){
  const {noise}=randomField(813)
  // The texture and irregular shoreline are rasterized once in the plot cache.
  const shore=new Path2D()
  for(let k=0;k<128;k++){
   const a=k*Math.PI/64,x=Math.cos(a),y=Math.sin(a)
   const radius=.437+.043*noise(x*4,y*4)+.023*noise(x*15,y*15)+.012*noise(x*31,y*31)
   shore.lineTo(w*x*radius,h*y*radius)
  }
  shore.closePath()
  pen.lineWidth=3.2;pen.strokeStyle='#413d1ecc';pen.stroke(shore)
  pen.lineWidth=1.5;pen.strokeStyle='#ab945b';pen.stroke(shore)
  pen.save();pen.clip(shore)
  pen.drawImage(material.image,-w/2,-h/2,w,h)
  const depth=pen.createRadialGradient(0,0,0,0,0,h*.53)
  depth.addColorStop(.48,'#064b51aa');depth.addColorStop(.8,'#007f7e88');depth.addColorStop(1,'#84ad7955')
  pen.fillStyle=depth;pen.fillRect(-w/2,-h/2,w,h)
  pen.lineWidth=3;pen.strokeStyle='#9bc78966';pen.stroke(shore)
  pen.restore()
  // Continue the two stone causeways on the artwork until they meet land.
  for(const [x,y,dx,dy] of [[-.23,.145,-.405,.365],[.253,.099,.438,.225]]){
   for(const [width,color,offset] of [[4.6,'#24251b98',.85],[3.8,'#59432e',0],[2.5,'#b39b78',0],[.55,'#efd5a1',-1]]){
    pen.beginPath();pen.moveTo(w*x,h*y+offset);pen.lineTo(w*dx,h*dy+offset)
    pen.lineWidth=width;pen.strokeStyle=color;pen.stroke()
   }
  }
 }else if(o.groundPatch){
  const glow=pen.createRadialGradient(0,0,0,0,0,w/2)
  glow.addColorStop(0,o.tint);glow.addColorStop(.58,o.tint+'55');glow.addColorStop(1,o.tint+'00')
  pen.fillStyle=glow;pen.fillRect(-w/2,-h/2,w,h)
  const scale=.82+.046*o.variant
  pen.drawImage(material.image,-w*scale/2,-h*scale/2,w*scale,h*scale)
  // Feather the edge of the whole patch, keeping the centre opaque.
  const fade=pen.createRadialGradient(0,0,0,0,0,w/2)
  fade.addColorStop(.34,'#fff');fade.addColorStop(1,'#fff0')
  pen.globalCompositeOperation='destination-in'
  pen.fillStyle=fade;pen.fillRect(-w/2,-h/2,w,h)
 }else if(o.stand){
  const cane=o.stand==='reed'
  if(cane){
   pen.rotate((Math.abs(rows)-5)*.055)
   if(rows>0)pen.scale(-1,1)
  }
  const rise=Math.min(6,h*(cane?.52:.32))
  pen.shadowColor='#151707b0';pen.shadowBlur=3;pen.shadowOffsetY=2
  pen.drawImage(material.image,-w*.54,-h*.5-rise,w*1.08,h+rise)
 }else if(o.slopes){
  // Preserve the plants' silhouettes on long joined plots. Only the plot
  // bearing follows the furrows. Cache the edge fade before road cutting.
  pen.save()
  pen.transform(1,.52*(B+E)/w,.52*(D-A)/h,1,0,0)
  // A warm earth rim keeps adjacent cotton beds visually distinct.
  pen.shadowColor='#462b14';pen.shadowBlur=2;pen.shadowOffsetY=3
  // Fit the beds to the slope. Move away from the nearest uphill edge
  // before cutting the road corridor through this cached plot.
  const near=o.slopes.reduce((a,b)=>!a||Math.hypot(b[0],b[1])<Math.hypot(a[0],a[1])?b:a,null)
  const phase=o.variant*2.41+A*.29+B*.17
  const inset=.94+.07*Math.cos(phase)
  if(near){
   const d=Math.max(1,Math.hypot(near[0],near[1]))
   pen.translate(-near[0]*w*.07/d,-near[1]*h*.06/d)
  }
  pen.rotate(.17*Math.sin(phase))
  pen.drawImage(material.image,-w*.5*inset,-h*.59,w*inset,h*1.15)
  pen.restore()
  pen.globalCompositeOperation='destination-out'
  for(const [x,y,r] of o.slopes){
   const edge=pen.createRadialGradient(x,y,r*.51,x,y,r*1.15)
   edge.addColorStop(0,'#000');edge.addColorStop(.55,'#0007');edge.addColorStop(1,'#0000')
   pen.fillStyle=edge;pen.fillRect(-w/2-5,-h/2-6,w+10,h+12)
  }
 }else{
  pen.transform(A+D,B+E,D-A,E-B,0,0)
  if(rows){
   // Reflect inside the parcel diamond to exchange its two planting axes.
   pen.shadowColor='#221b0ed9';pen.shadowBlur=3;pen.shadowOffsetY=3
   if(rows>0)pen.scale(-1,1)
   pen.rotate((Math.abs(rows)-5)*.047)
   pen.drawImage(material.image,-.48,-.56,.96,1.05)
  }else pen.drawImage(material.image,-.49,-.54,.98,1.04)
 }
 pen.restore()
}
function paintWheat(ctx,o){
 const {u,v,A,B,D,E,variant}=o;
 const x=u-(A+D)/2,y=v-(B+E)/2;
 const corners=[[x,y],[x+A,y+B],[x+A+D,y+B+E],[x+D,y+E]];
 ctx.save();
 ctx.beginPath();for(const pt of corners)ctx.lineTo(pt[0]+2,pt[1]+2);ctx.closePath();
 ctx.fillStyle='#231808ad';ctx.fill();ctx.lineWidth=3.6;ctx.strokeStyle='#261c107b';ctx.stroke();
 const rows=clamp(Math.round(Math.hypot(D,E)*.176),3,11);
 ctx.save();ctx.transform(A,B,D,E,x,y);
 // Lift the crop above a darker band of standing stems along the two front edges.
 ctx.fillStyle='#78431a';ctx.fillRect(0,0,1,1)
 ctx.restore()
 for(const j of [2,3]){
  const [a,b]=corners[j],[c,d]=corners[(j+1)%4]
  const n=Math.ceil(Math.hypot(c-a,d-b)*2)
  for(let k=0;k<n;k++){
   const t=k/n,px=mix(a,c,t),py=mix(b,d,t)
   ctx.fillStyle=['#9a551c','#eaa135','#b16a22','#fac452'][k%4]
   ctx.fillRect(px,py-2.8,.58,2.7)
  }
 }
 ctx.save();ctx.transform(A,B,D,E,x,y-2.1)
 ctx.drawImage(wheatTile(variant,rows),0,0,1,1);ctx.restore();
 const hue=variant*31;
 // Plant heads in loose, sunlit ridges. Draw back rows first so the
 // foreground stalks hide the base of the row behind them.
 const {rand,noise}=randomField(701+variant)
 const count=Math.ceil(Math.hypot(A,B)*1.65)
 for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
  const a=.015+.97*(i+rand(i,row,1))/count
  const tuft=noise(a*count*.19,row,1,6)
  const b=(row+.4+.54*(rand(i,row,2)-.5)+.09*tuft)/rows
  const px=x+A*a+D*b,py=y+B*a+E*b
  const tip=py-2.45-1.48*rand(i,row,3)-.62*tuft,lean=.68*rand(i,row,4)-.12
  const sun=rand(i,row,5)
  ctx.strokeStyle=sun<.3?'#93420d94':'#d88a16a8'
  ctx.lineWidth=.64
  ctx.beginPath();ctx.moveTo(px,py-.86);ctx.lineTo(px+lean,tip);ctx.stroke()
  ctx.strokeStyle=sun<.3?'#f4a62fce':sun<.78?'#ffda68e0':'#ffeda9ed'
  ctx.lineWidth=.85
  ctx.beginPath();ctx.moveTo(px+lean,tip+1.04);ctx.lineTo(px+lean+.15,tip);ctx.stroke()
 }
 for(let j=0;j<4;j++){
  const [a,b]=corners[j],[c,d]=corners[(j+1)%4];
  const steps=Math.ceil(Math.hypot(c-a,d-b)/11.5);
  const line=(x,y,u,v,color,w)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()};
  const interior=j===0||j===3||((variant+j)&1)===0;
  line(a,b,c,d,'#392710a0',.83);
  for(let t=1;t<=5;t++){
   const w=t/6,q=Math.sin(t*46+j*6+hue),px=mix(a,c,w),py=mix(b,d,w);
   if(q<-.25)continue;
   line(px-1,py+.7,px+1.2,py-1.1,'#42451aab',1.45);
   line(px,py+.2,px-.7,py-1.5-q,'#75711dcc',.85);
   line(px+.7,py+.2,px+1.5,py-1.5*q,'#a79a43c9',.57)
  }
  for(let k=1;k<steps*8;k++){
   const t=k/(steps*8),f=Math.sin(k*31.93+hue+j*4.6);
   const px=mix(a,c,t),py=mix(b,d,t);
   if(f<-.45)continue;
   line(px,py+.3,px+.54*f,py-1.19-f*.85,f>0?'#f8c957e1':'#b47a30cb',.58)
  }
  if(interior)continue;
  line(a+1.4,b+.82,c+1.4,d+.82,'#35210675',1.15);
  // A second rail sits below the sunlit cap, with gaps between posts.
  line(a,b-.45,c,d-.45,'#503518ad',.51);
  line(a,b-1.95,c,d-1.95,'#39250f',.91);
  line(a,b-2.3,c,d-2.3,'#d4aa64',.31);
  for(let i=0;i<steps;i++){
   const p=mix(a,c,i/steps),q=mix(b,d,i/steps);
   line(p,q,p+3.8,q+2.44,'#37251399',.71);
   line(p,q,p+.22*Math.sin(i*38+variant),q-3.46-.38*Math.sin(i+hue),'#36220d',.81);
   line(p-.27,q-.25,p-.27,q-3.61,'#dab671',.32)
  }
 }
 ctx.restore()
}
 return drawPlot
}
