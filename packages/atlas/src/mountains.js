// Single summit per M cell. A shared edge defines a saddle in both the
// continuous surface and the rock layer. Water cuts through both.
function mountainPlan({w,h,at,rand,flowMap}){
 const nodes=new Map(),edges=[],bins=new Map()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  if(at(i,j)!=='M')continue
  const x=i+shift(j)+.5,y=j+.5
  let best=-Infinity,peak
  for(let n=0;n<17;n++){
   const a=n*Math.PI/8,r=n?.34:.12
   const u=x+(n?r*Math.cos(a):r*(rand(i,j,2)-.5))
   const v=y+(n?r*Math.sin(a):r*(rand(i,j,3)-.5))
   const score=Math.min(.49,flowMap.distance(u,v))-(n?.075:0)
   if(score>best){best=score;peak={u,v,i,j,power:.77+.23*rand(i,j,859)}}
  }
  nodes.set(j*w+i,peak)
 }
 for(const p of nodes.values()){
  for(const [i,j] of neighbors(p.i,p.j)){
   if(i<0||i>=w||j*w+i<=p.j*w+p.i)continue
   const q=nodes.get(j*w+i)
   if(!q)continue
   const dx=q.u-p.u,dy=q.v-p.v
   const clear=[.2,.35,.5,.65,.8].every(t=>flowMap.distance(p.u+dx*t,p.v+dy*t)>.19)
   if(clear)edges.push({p,q,dx,dy,len2:dx*dx+dy*dy})
  }
 }
 for(const e of [...nodes.values(),...edges]){
  const p=e.p||e
  for(let y=Math.max(0,p.j-2);y<=Math.min(h-1,p.j+2);y++)
   for(let x=Math.max(0,p.i-2);x<=Math.min(w-1,p.i+2);x++){
    const k=y*w+x
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(e)
   }
 }
 function profile(items,x,y){
  let high=0,spine=0
  for(const e of items){
   if(e.p){
    const a=x-e.p.u,b=y-e.p.v,t=clamp((a*e.dx+b*e.dy)/e.len2)
    const d=(a-e.dx*t)**2+(b-e.dy*t)**2
    spine=Math.max(spine,Math.max(0,1-d*4.6)**2)
   }else{
    const d=(x-e.u)**2+(y-e.v)**2
    high=Math.max(high,e.power*Math.max(0,1-d*2.25)**2)
   }
  }
  return high*.34+spine*.115*(1-high)
 }
 return {nodes,edges,bins,profile}
}
