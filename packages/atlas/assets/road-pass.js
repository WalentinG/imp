// Remove only the local strip from the mountain overlay, exposing
// terrain beneath it. The original sprites survive road removal.
function cutRoadPasses(pen,paths){
 pen.save()
 pen.globalCompositeOperation='destination-out'
 pen.lineCap=pen.lineJoin='round'
 pen.strokeStyle=pen.fillStyle='#000'
 pen.globalAlpha=1
 for(const path of paths)if(path.banks&&path.banks.some(([a,b])=>a||b)){
  pen.lineWidth=roadClearance(path)
  pen.stroke(path)
  if(path.pass){
   pen.fill(path.pass.excavation)
   for(const [shape,alpha] of path.pass.slopes){
    pen.globalAlpha=alpha
    pen.fill(shape)
   }
   pen.globalAlpha=1
  }
 }
 pen.restore()
}
// Build a cross section at each station of the finished pavement. Evaluate
// elevation across the road, including on diagonal approaches to the pass.
// No control point is moved; the same surface carries bridges and rails.
function prepareRoadPasses(pavement){
 const joins=corridor(pavement.wear.map(([center,r])=>{
  const [x,y]=center
  return {x,y,r,bounds:[x,y,x,y]}
 }))
 for(const path of pavement.roads)if(path.banks)path.pass=roadPass(path,joins)
}
function roadPass(path,joins){
 if(!path.banks.some(([a,b])=>a||b))return null
 const points=path.points,sections=[],layers=new Map()
 const excavation=new Path2D(),shade=new Path2D()
 const outcrops=[]
 const slopes=[.46,.25,.12].map(alpha=>[new Path2D(),alpha])
 function polygon(shape,...vertices){
  shape.moveTo(...vertices[0])
  for(let i=1;i<vertices.length;i++)shape.lineTo(...vertices[i])
  shape.closePath()
 }
 function face(color,...vertices){
  if(!layers.has(color))layers.set(color,new Path2D())
  polygon(layers.get(color),...vertices)
 }
 for(let i=0;i<points.length;i++){
  const [u,v]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)]
  const dx=b[0]-a[0],dy=(b[1]-a[1])/K,d=Math.hypot(dx,dy)||1
  const x=u/S,y0=v/(S*K)
  let y=y0
  for(let j=0;j<3;j++)y=y0+world.height(x,y)/S
  const z=world.height(x,y)
  // Let a junction open out into a small level landing.
  let room=1
  for(const j of joins(u,v))room=Math.min(room,clamp((Math.hypot(u-j.x,v-j.y)-j.r*.6)/8))
  sections.push([-1,1].map((side,k)=>{
   const nx=-side*dy/d,ny=side*dx/d
   const rise=r=>world.height(x+nx*r,y+ny*r)-z
   const grade=rise(.16)*.65+rise(.34)*.35
   const coverage=path.banks[i][k]*room
   const cut=coverage*clamp(.21+grade*.18-ny*.22)
   const fill=coverage*clamp((-grade-1)*.32+ny*.22)
   const noise=.7*Math.sin(u*.47+v*.23)+.5*Math.sin(v*1.13-u*.38)+.3*Math.cos(u*25+v*53)
   const rock=.72+.18*Math.sin(u*.17+v*.36)+.1*noise
   const offset=(lateral,down=0)=>[u+nx*lateral,v+ny*lateral*K+down]
   // A saddle opens on both sides even where the terrain falls away.
   // Keep the floor continuous through junctions, taper only the walls.
   const buried=path.banks[i][k]*path.banks[i][1-k]
   const depth=clamp(.66*buried+.34*cut+.12*coverage)
   const spur=Math.sin(u*.095-v*.071+side*2)
   const floor=3.6+depth*(5.2+1.6*spur+noise*.65)
   const rim=t=>offset(floor+t*depth*(10+4*spur+noise*2))
   return {cut:cut*rock,fill,noise,nx,ny,offset,depth,rim,room,spur}
  }))
 }
 for(let i=1;i<sections.length;i++)for(let side=0;side<2;side++){
  const a=sections[i-1][side],b=sections[i][side]
  const light=a.nx*.8+a.ny*.6
  const cut=(a.cut+b.cut)/2,fill=(a.fill+b.fill)/2
  if(a.depth||b.depth){
   polygon(excavation,a.offset(0),b.offset(0),b.rim(0),a.rim(0))
   // Overlapping translucent strips retain progressively more original
   // crag texture towards the rim. Start inside the floor to hide seams.
   slopes.forEach(([shape],j)=>{
    const t=(j+1)/slopes.length
    polygon(shape,a.offset(3),b.offset(3),b.rim(t),a.rim(t))
   })
   const toe=p=>p.offset(3.4)
   face('#30271d75',toe(a),toe(b),b.rim(0),a.rim(0))
   face('#241e1975',a.rim(0),b.rim(0),b.rim(.38),a.rim(.38))
   // Break the rim with small outcrops from the same terrain atlas.
   // Keep their inner edge clear of the tread and of junction landings.
   if(a.depth>.35&&a.room>.8&&a.noise>-.18){
    const [x,y]=a.rim(.48)
    const w=(10+4*a.spur+3*a.noise)*a.depth
    outcrops.push({x,y,w,rock:a.noise>.9?sprite.rock:sprite.spur})
   }
  }
  if(Math.max(cut,fill)<.06)continue
  if(cut>=fill){
   // Irregular benches, dark at the toe, broken sunlit lips at the crest.
   const toe=p=>p.offset(3.1)
   const ledge=p=>p.offset(3.6+p.cut*(3.3+1.5*p.noise))
   const crest=p=>p.offset(3.9+p.cut*(8.5+2.5*p.noise),-p.cut*1.35)
   const A=toe(a),B=toe(b),C=crest(b),D=crest(a),E=ledge(a),F=ledge(b)
   polygon(excavation,A,B,F,E)
   // The road edge lies in shade below tall rock, especially on north cuts.
   const shadow=p=>p.offset(3.1-p.cut*(1.5-p.ny*1.65))
   polygon(shade,A,B,shadow(b),shadow(a))
   face('#352e25c0',A,B,F,E)
   face('#36302b60',E,F,C,D)
   face(light>.15?'#a28e6e90':'#72685a72',E,F,C)
   face(a.noise>0?'#96826b94':'#342f2aa8',A,F,D)
   if(a.noise>-.2)face(light>.15?'#ceb58f94':'#aa97826b',D,C,F)
   face('#211e1c76',A,B,F)
  }else{
   // Dry masonry on the outside of a shelf; the exposed face tapers
   // toward grade instead of ending at a grid boundary.
   const lip=(p,t)=>p.offset(3.5+t*p.fill*(3.1-p.ny),t*p.fill*2.6)
   function along(t,r){
    const [x,y]=lip(a,t),[u,v]=lip(b,t)
    return [mix(x,u,r),mix(y,v,r)]
   }
   face('#231e18a0',lip(a,0),lip(b,0),lip(b,1.35),lip(a,1.35))
   face('#453b32',lip(a,0),lip(b,0),lip(b,1),lip(a,1))
   for(let row=0;row<2;row++){
    const t=row*.5
    const color=a.noise+row*.5>0?'#928064':'#756550'
    face(color,lip(a,t),lip(b,t),lip(b,t+.41),lip(a,t+.41))
    const joint=row===1?.52:.04
    face('#473c31bd',along(t,joint),along(t,joint+.1),along(t+.41,joint+.12),along(t+.41,joint+.02))
   }
   face('#c4ad84',lip(a,-.12),lip(b,-.12),lip(b,.08),lip(a,.08))
  }
 }
 return {layers,excavation,slopes,outcrops,shade}
}
function drawPassBanks(roads){
 for(const p of roads)if(p.pass)for(const [color,faces] of p.pass.layers){
  ctx.fillStyle=color;ctx.fill(faces)
 }
 for(const p of roads)if(p.pass)for(const {x,y,w,rock} of p.pass.outcrops){
  const img=spriteAt(rock,w*zoom*dpr)
  ctx.drawImage(img,x-w*.5,y-w*.4,w,w*.8)
 }
}
