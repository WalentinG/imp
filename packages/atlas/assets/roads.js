// Дороги и мосты: план колеи по правкам игрового слоя и её рисование.
// Plan once per revision. A shared junction keeps adjoining roads connected
// when the center of a farm cell is occupied by a fenced parcel.
let tracks=[]
function planTracks(g){
 if(!g.roads?.length)return []
 const bins=new Map(),nodes=new Map()
 const key=(x,y)=>Math.floor(x/S)+','+Math.floor(y/S)
 for(const o of naturalSprites){
  if(o.id!==-2)continue
  const k=key(o.u,o.v)
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(o)
 }
 function near(x,y){
  const plots=[]
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   const group=bins.get(key(x+i*S,y+j*S))
   if(group)plots.push(...group)
  }
  return plots
 }
 // Clip the entire road segment in the two local axes of each parcel.
 // Include both wheel tracks and the outside shadow in the clearance.
 function blocked(plots,x,y,x1=x,y1=y){
  return plots.some(({u,v,A,B,D,E})=>{
   const h=Math.abs(A*E-D*B)*.5
   let lo=0,hi=1
   function slab(dx,dy){
    const extent=h+3.5*Math.hypot(dx,dy)
    const start=(x-u)*dy-(y-v)*dx
    const delta=(x1-x)*dy-(y1-y)*dx
    if(Math.abs(delta)<1e-8)return Math.abs(start)<extent
    const a=(-extent-start)/delta,b=(extent-start)/delta
    lo=Math.max(lo,Math.min(a,b))
    hi=Math.min(hi,Math.max(a,b))
    return lo<=hi
   }
   return slab(D,E)&&slab(A,B)
  })
 }
 function junction(i,j){
  const id=i+','+j
  if(nodes.has(id))return nodes.get(id)
  const x=i+shift(j)+.5,y=j+.5,plots=near(...project(x,y))
  let point=[x,y]
  search:for(let r=0;r<=7;r++)for(let a=0;a<16;a++){
   const t=a*Math.PI/8,u=x+.065*r*Math.cos(t),v=y+.065*r*Math.sin(t)
   if(!blocked(plots,...project(u,v))&&world.coast(u,v)>.05){
    point=[u,v];break search
   }
  }
  nodes.set(id,point)
  return point
 }
 return g.roads.map(([i,j,k,l])=>{
  const [x,y]=junction(i,j),[u,v]=junction(k,l)
  const plots=near(...project((x+u)/2,(y+v)/2))
  let best=Infinity,points
  // Search both sides of the chord. Prefer short bends, and leave the
  // route intact even in a solid block of farmland with no free corridor.
  for(let n=0;n<17;n++){
   const bend=Math.ceil(n/2)*.082*(n%2?1:-1)
   const path=[]
   let score=Math.abs(bend)
   for(let m=0;m<=24;m++){
    const t=m/24,q=4*t*(1-t)*bend
    const a=mix(x,u,t)+(v-y)*q,b=mix(y,v,t)-(u-x)*q
    const p=project(a,b)
    if(blocked(plots,...p))score+=1
    // A grazing corner breaks ties without forcing a long detour.
    else if(path.length&&blocked(plots,...p,...path.at(-1)))score+=.025
    if(world.coast(a,b)<0)score+=5
    path.push(p)
   }
   if(score<best){best=score;points=path}
   if(best<1)break
  }
  const path=new Path2D()
  points.forEach((p,n)=>path[n?'lineTo':'moveTo'](...p))
  return path
 })
}
function drawInfrastructure(){
 const g=active.grid,pt=(x,y)=>project(x+shift(y)+.5,y+.5)
 ctx.save()
 for(const [c,w] of [['#35231187',5.4],['#89673f',4],['#cfaa6d',3.1],['#947841',1.16]]){
  ctx.strokeStyle=c;ctx.lineWidth=w
  for(const path of tracks)ctx.stroke(path)
 }
 for(const {x,y} of g.forts||[]){
  const [u,v]=pt(x,y);ctx.fillStyle='#635345';ctx.fillRect(u-10,v-9,20,13)
  for(const i of [-10,5]){ctx.fillStyle='#c8ae87';ctx.fillRect(u+i,v-13,6,16)}
 }
 for(const {x,y} of g.ports||[]){
  const [u,v]=pt(x,y)
  for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#aa7950':'#745034';ctx.fillRect(u-6,v+i*2,12,2)}
 }
 ctx.restore()
}

function drawCrossings(visible){
 const L=active.grid.cellSize||128;
 for(const {from,to,angle} of active.crossings){
  const [x,y]=project(from[0]/L,from[1]/L),[u,v]=project(to[0]/L,to[1]/L);
  if(!visible(u,v))continue;
  const sign=(u-x)*Math.cos(angle)+(v-y)*Math.sin(angle)<0?-1:1;
  const a=Math.atan2(Math.sin(angle)*K*sign,Math.cos(angle)*sign);
  ctx.save();ctx.translate(u,v);ctx.rotate(a);
  const dx=x-u,dy=y-v;
  ctx.beginPath();ctx.moveTo(dx*Math.cos(a)+dy*Math.sin(a),dy*Math.cos(a)-dx*Math.sin(a));
  ctx.quadraticCurveTo(-18,0,-6,0);ctx.moveTo(7,0);ctx.lineTo(15,1);
  for(const [col,w] of [['#35230980',5],['#b2955eaf',3],['#726038',1.1]]){
   ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()
  }
  // Bridge shadow falls southeast in world space regardless of deck angle.
  ctx.save()
  ctx.translate(2.5*Math.cos(a)+1.7*K*Math.sin(a),1.7*K*Math.cos(a)-2.5*Math.sin(a))
  ctx.fillStyle='#170e09aa';ctx.fillRect(-11,-3.5,22,7)
  ctx.restore()
  for(const side of [-1,1]){
   for(let i=0;i<4;i++){
    const y=-4+i*2
    ctx.fillStyle='#51483c';ctx.fillRect(side*10-1.6,y,3.5,2)
    ctx.fillStyle=i%2?'#b5a077':'#938469';ctx.fillRect(side*10-1.6,y,3.1,1.54)
   }
  }
  // Recess the deck between stone abutments, with a sunlit upstream rail.
  ctx.fillStyle='#332219';ctx.fillRect(-11,-3.65,22,7.8)
  ctx.fillStyle='#907657';ctx.fillRect(-10,3.45,20,.48)
  for(let n=0;n<16;n++){
   ctx.fillStyle=['#926741','#b18b5b','#866444','#a08561'][n%4];
   ctx.fillRect(-11+1.375*n,-3,1.18,6)
  }
  for(const side of [-1,1]){
   ctx.fillStyle=side<0?'#ffe3a6':'#b89262';ctx.fillRect(-11,side*3-.27,22,.54);
   for(let i=-10;i<=10;i+=5){
    ctx.fillStyle='#40291c';ctx.fillRect(i-.45,side*3-1.6,.9,2.4);
    ctx.fillStyle='#fadca6';ctx.fillRect(i-.45,side*3-1.6,.9,.6)
   }
  }
  ctx.restore()
 }
}

