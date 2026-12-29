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
// Ключ пашни собирается один раз на предмет, а не на каждый кадр. Предел кэша — по памяти (tiles.js).
const plotKeys=new WeakMap(),plotCache=createTileStore(32*1048576);
function drawPlot(ctx,o){
 const {A,B,D,E,variant,u,v}=o;
 const w=A+D,h=E-B;
 let key=plotKeys.get(o);
 if(!key)plotKeys.set(o,key=[o.material?.name,variant,A,B,D,E,o.slopes,o.plantSeed,o.curve,o.growth,o.light].join('/'));
 let tile=plotCache.get(key);
 if(!tile){
  tile=makeCanvas();tile.width=Math.ceil((w+10)*2.5);tile.height=Math.ceil((h+12)*2.5);
  const pen=tile.getContext('2d');pen.scale(2.5,2.5);pen.lineCap=pen.lineJoin='round';
  if(o.material)paintMaterial(pen,o,w,h)
  else paintWheat(pen,{...o,u:w/2+5,v:h/2+6})
  if(o.curve)tile=bendBed(tile,o.curve,w)
  // Храним пашню уже со светом своего места: одна картинка вместо двух.
  const lit=illuminate(tile,o.light,false);
  if(lit!==tile)tile.width=tile.height=0;
  plotCache.put(key,tile=lit)
 }
 ctx.drawImage(tile,u-w/2-5,v-h/2-6,w+10,h+12)
}
// The two diagonals of the artwork follow the very same parcel axes as grain.
// Lake districts are painted in the city's local coordinates. The gate
// positions stay fixed when the lake grows or the camera changes scale.
function paintLagoon(c,o,w,h){
 const {rand,noise}=randomField(813)
 const r=(i,k)=>rand(i,k,117)
 c.save()
 c.scale(w/222,h/162)
 function line(x,y,u,v,size,color){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.strokeStyle=color;c.lineWidth=size;c.stroke()
 }
 const bank=new Path2D(),points=[]
 for(let k=0;k<320;k++){
  const a=k*Math.PI/160,x=Math.cos(a),y=Math.sin(a)
  const d=.902+.086*noise(4*x,4*y)+.051*noise(13*x,13*y)+.026*noise(37*x,37*y)+.013*noise(77*x,77*y)
  // Leave a floodplain between the east bank and the river.
  const inlet=clamp((x-.54)*3)*smooth(clamp((.39-y)*2))
  const u=106*x*d-6*y-23*inlet,v=78*y*d+5*x
  points.push([u,v]);bank.lineTo(u,v)
 }
 bank.closePath()
 for(const [size,color] of [[9,'#473e1a55'],[5,'#69622780'],[1.4,'#c1a36275']]){
  c.strokeStyle=color;c.lineWidth=size;c.stroke(bank)
 }
 c.save();c.clip(bank)
 c.drawImage(o.material.image,-111,-81,222,162)
 c.save();c.scale(1,.74)
 const depth=c.createRadialGradient(3,5,24,0,0,106)
 for(const [t,col] of [[0,'#093d4bf7'],[.56,'#025965ee'],[.82,'#048284cb'],[1,'#739e6bc7']])depth.addColorStop(t,col)
 c.fillStyle=depth;c.fillRect(-115,-115,230,230);c.restore()
 for(const [size,col] of [[16,'#60b79820'],[6,'#abc37424'],[1,'#d6dfaa5a']]){
  c.lineWidth=size;c.strokeStyle=col;c.stroke(bank)
 }
 // Mottled shallow silt and floating leaves soften the wet edge.
 for(let i=0;i<points.length;i++){
  const [x,y]=points[i]
  const shoal=noise(x,y,16,311)
  for(let j=0;j<14;j++){
   const k=i*14+j,t=1-r(k,76)*(.065+.16*Math.max(0,shoal))
   const u=x*t+r(k,90)*3,v=y*t+r(k,91)*2
   line(u,v,u+2*r(k,75),v-.1,.4+1.3*r(k,72),j%2?'#98b66e52':'#18684955')
   if(shoal>.3&&j%4===0)line(u,v,u+.75,v,.55,'#a1a53b')
  }
 }
 for(let i=0;i<2300;i++){
  const x=210*r(i,1)-105,y=150*r(i,2)-75
  const shine=noise(x,y,14,56)+r(i,3)
  line(x,y,x+.45+2*r(i,4),y-.14,.18+.27*r(i,5),shine>.78?'#d2efdb62':'#012d4340')
 }
 c.restore()
 c.imageSmoothingQuality='high'
 // Marsh islands follow the backwater, leaving open water at the gates.
 const clumps=[]
 for(let i=0;i<320;i++){
  const [x,y]=points[i],wet=noise(x,y,20,19)+.43*noise(x,y,8,136)
  const rear=y<-29
  for(let j=0;j<7;j++){
   const t=i*7+j,depth=rear ? .23 : .09
   const d=1.09-r(t,11)*(.13+depth*clamp(.5+wet))
   const a=x*d,b=y*d
   if(Math.abs(a)>104||Math.abs(b)>75||wet<-.54)continue
   const s=.24+1.6*r(t,12)**2
   line(a-s,b+.5,a+s,b+.4,s,'#0d2f1baa')
   for(let k=0;k<5;k++){
    const u=a+s*(r(t,20+k)-.5)*2,v=b-s*(.4+r(t,30+k)*1.55)
    line(u,b,u-.2,v,s*.53,'#34450c')
    line(u-.2,v,u-.32,v-.4,s*.33,k%2?'#adb636':'#749021')
   }
   if(j===0&&wet>-.27&&i%2===0)clumps.push([x*1.04,y*1.04,12+15*r(t,13),t])
   if(j===2&&rear&&wet>.03&&r(t,14)<.45)clumps.push([a,b,8+12*r(t,15),t,true])
  }
 }
 for(const [x,y,s,t,tall] of clumps.sort((a,b)=>a[1]-b[1])){
  if(tall){
   const rise=s*1.12
   c.save();c.translate(x,y)
   c.globalAlpha=.23;c.scale(1,-.38)
   c.drawImage(o.grove.image,-rise*.46,-rise,rise*.92,rise)
   c.restore()
   line(x-rise*.24,y,x+rise*.26,y+.55,1.1,'#10241199')
   c.drawImage(o.grove.image,x-rise*.28,y-rise,rise*.56,rise)
   c.drawImage(o.reeds.image,x-rise*.27,y-rise*.23,rise*.51,rise*.29)
  }else{
   const img=o.foliage[t%4].image
   c.globalAlpha=.57
   c.drawImage(img,x-s*.5,y-s*.51,s,s*.64)
   if(t%3!==0)c.drawImage(o.reeds.image,x-s*.22,y-s*.32,s*.44,s*.38)
   c.globalAlpha=1
  }
 }
 // Palms rise out of the shrub layer, away from the causeway landings.
 for(const [x,y,w] of [[-81,-24,34],[-60,-41,27],[56,-39,31],[74,18,35],[-45,52,25]]){
  c.drawImage(o.palms[Number(x<0)].image,x-w*.63,y-w*.85,w*1.26,w*1.18)
 }
 // Raised garden beds separated by open channels, aligned with the quay.
 function gardens(x,y,angle,cols,rows){
  c.save();c.translate(x,y);c.rotate(angle);c.transform(1,0,-.32,1,0,0)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const a=i*6.2,b=j*10
   c.fillStyle='#103a39';c.fillRect(a-.6,b,6,9.5)
   c.fillStyle='#a8834d';c.fillRect(a,b,5,8.4)
   for(let k=0;k<4;k++){
    line(a+.6+k*1.18,b+.65,a+.6+k*1.18,b+7.7,1.04,['#576b1c','#82962c','#455f1a'][(i+j+k)%3])
    for(let m=0;m<6;m++)line(a+.48+k*1.18,b+1+m*1.13,a+.78+k*1.18,b+.8+m*1.13,.38,'#d5c565')
   }
  }
  c.restore()
 }
 gardens(27,27,.19,5,2);gardens(-66,9,-.26,4,2);gardens(50,-20,.23,3,2)
 function dam(x,y,u,v){
  const len=Math.hypot(u-x,v-y),a=Math.atan2(v-y,u-x)
  // Stone abutments sit on a low, planted terrace.
  const apron=c.createRadialGradient(u,v,1,u,v,15)
  apron.addColorStop(0,'#b69a61');apron.addColorStop(.42,'#81733cf0');apron.addColorStop(1,'#63612700')
  c.fillStyle=apron;c.fillRect(u-15,v-15,30,30)
  for(let i=0;i<72;i++){
   const p=u+20*r(i,40)-10,q=v+14*r(i,41)-7
   if(Math.abs(q-v)<3)continue
   line(p,q,p+.5,q-1.1,1.35,i%3?'#394416':'#999237')
  }
  c.save();c.translate(x,y);c.rotate(a)
  const side=Math.sign(u-x)
  for(const [size,col,off] of [[6,'#03282e94',1.6],[4.9,'#503825',0],[3.8,'#c69963',0],[2.5,'#967352',0],[.62,'#ffe5a5',-1.65]])
   line(0,side*off,len,side*off,size,col)
  // Stone courses and a timber span above the sluice.
  for(let i=1;i<len;i+=2.2){
   line(i,-1.25,i,1.25,.24,'#513425a0')
   line(i,side*2.4,i+1.7,side*2.4,.65,'#c89b71')
  }
  const mid=len*.54
  line(mid-3,side*2.9,mid+3,side*2.9,1.9,'#103232')
  for(let i=-3;i<4;i++)line(mid+i,-2,mid+i,2,.91,i%2?'#76452a':'#ac7950')
  for(const s of [-1,1])line(mid-4,s*2,mid+4,s*2,.52,'#ffda94')
  for(let i=5;i<len-2;i+=9)for(const s of [-1,1]){
   line(i,2*s,i,2*s-side*1.2,1.18,'#573720')
   line(i-.34,2*s-side*1.2,i+.34,2*s-side*1.2,.78,'#ffe3ac')
  }
  c.restore()
  for(const sign of [-1,1]){
   const p=u-sign*3.65*Math.sin(a),q=v+sign*3.65*Math.cos(a)
   // Tapered gatehouses with a shaded return wall and stepped cornices.
   for(let tier=0;tier<3;tier++){
    const z=q-2.3*tier,b=2.85-tier*.41
    c.fillStyle='#61391e';c.fillRect(p-b,z-2.8,b*2+1,3.7)
    c.fillStyle='#e5bc87';c.fillRect(p-b,z-2.9,b*2-.5,2.9)
    line(p-b-.23,z-2.55,p+b,z-2.55,.8,'#ae3920')
    line(p-b-.4,z-3.2,p+b,z-3.2,.59,'#fff0bd')
   }
   c.fillStyle='#402113';c.fillRect(p-1.3,q-5.9,1.8,2.6)
   line(p-1.8,q-8,p+2,q-8,.88,'#e8ba87')
  }
 }
 dam(-36,18,-68,50);dam(39,12,87,35);dam(-38,-8,-96,-2)
 c.restore()
}
// Each bed is a stand of upright plants. Project roots onto the two parcel
// axes, then sort them back to front. Never shear the crowns with the soil.
function paintStand(c,o,w,h){
 const {A,B,D,E,crop,material}=o
 const {rand}=randomField(o.plantSeed)
 const size={u:15,t:19,c:17,i:23}[crop]
 const height={u:1.35,t:.91,c:.81,i:1.06}[crop]
 const cols=Math.max(1,Math.round(Math.hypot(A,B)/(size*.61)))
 const rows=Math.max(1,Math.round(Math.hypot(D,E)/(size*.58)))
 const plants=[],spread=.67+.023*o.growth
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const a=((i+.5+.55*(rand(i,j,2)-.5))/cols-.5)*spread
  const b=((j+.5+.53*(rand(i,j,3)-.5))/rows-.5)*spread
  // Break up parcel corners without leaving a small plot empty.
  const edge=Math.hypot(a,b)
  if(cols*rows>6&&edge>.39&&rand(i,j,8)<.44)continue
  const x=A*a+D*b,y=B*a+E*b
  const diameter=Math.min(w*.83,size)*(.69+.55*rand(i,j,4))*(.65+.036*o.growth)
  const rise=diameter*height*(.88+.22*rand(i,j,5))
  const foot=y+Math.min(h*.21,rise*.43)
  plants.push({seed:rand(i,j,17),x,foot,d:diameter,rise:Math.min(rise,foot+h/2+5.7),flip:rand(i,j,6)<.45})
 }
 c.imageSmoothingQuality='high'
 for(const {x,foot,d} of plants){
  c.save();c.translate(x,foot);c.scale(d,d*.43)
  const shade=c.createRadialGradient(0,0,.06,0,0,.79)
  shade.addColorStop(0,'#181703d4');shade.addColorStop(.53,'#38270887');shade.addColorStop(1,'#49311900')
  c.fillStyle=shade;c.fillRect(-.8,-.8,1.6,1.6);c.restore()
 }
 for(const {seed,x,foot,d,rise,flip} of plants.sort((a,b)=>a.foot-b.foot)){
  c.save();c.translate(x,foot);if(flip)c.scale(-1,1)
  c.transform(1,0,.25*(seed-.5),1,0,0)
  c.drawImage(material.image,-d*.5,-rise,d,rise)
  // The sun catches the bending leaf edges above the darker stems.
  if(crop==='u'){
   for(let k=0;k<7;k++){
    const a=(k-3)/8,b=seed*31+k*2.4
    const x=d*a*.65,y=-rise*(.51+.23*Math.cos(b))
    c.beginPath();c.moveTo(x,-rise*.17)
    c.quadraticCurveTo(x,y*.82,x+a*d*.19,y)
    c.strokeStyle=k%2?'#47321380':'#efd27659';c.lineWidth=.43;c.stroke()
    c.beginPath();c.moveTo(x+a*d*.19,y)
    c.quadraticCurveTo(x+a*d*.47,y-rise*.32,x+a*d*.76,y-rise*.09)
    c.strokeStyle=k%3?'#ced44d99':'#fff5ad81';c.lineWidth=.42;c.stroke()
   }
  }
  // Scattered, shorter growth blends the exposed stems into the soil.
  for(let j=0;j<12;j++){
   const u=(rand(j,17,Math.floor(seed*65536))-.5)*d*1.21
   const v=(rand(j,18,Math.floor(seed*65536))-.35)*d*.19
   const a=(seed-.5)*.76+Math.sin(j)*.48
   const h=d*(.055+.18*rand(j,19,Math.floor(seed*65536)))
   c.beginPath();c.moveTo(u,v);c.lineTo(u+h*a,v-h)
   c.lineWidth=.47+(j%3)*.19
   c.strokeStyle=['#354312c7','#7a782aab','#968242a0','#252f0aca'][j%4];c.stroke()
  }
  c.restore()
 }
 if(o.slopes){
  c.globalCompositeOperation='destination-out'
  for(const [x,y,r] of o.slopes){
   const fade=c.createRadialGradient(x,y,r*.52,x,y,r*1.12)
   fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000')
   c.fillStyle=fade;c.fillRect(-w/2-5,-h/2-6,w+10,h+12)
  }
 }
}
function paintMaterial(pen,o,w,h){
 const {A,B,D,E,material}=o
 pen.save()
 pen.translate(w/2+5,h/2+6)
 if(o.kind==='lake'){
  paintLagoon(pen,o,w,h)
 }else if(o.kind==='understory'){
  pen.imageSmoothingQuality='high'
  pen.drawImage(material.image,-w/2,-h/2,w,h)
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
 }else if(o.crop){
  paintStand(pen,o,w,h)
 }else{
  pen.shadowColor='#17240796';pen.shadowBlur=3;pen.shadowOffsetY=2
  pen.drawImage(material.image,-w*.54,-h*.67,w*1.08,h*1.17)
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
