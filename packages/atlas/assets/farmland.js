'use strict';
// Domain logic. No canvas or atlas dependencies. One planner per generation.
function createFarmland({at,flowMap,rand,noise,clamp,mix,shift}){
 const cuts=new Map(),strips=new Map();
 function boundary(n,b){
  let row=cuts.get(b);if(!row){row=new Map();cuts.set(b,row)}
  if(!row.has(n))row.set(n,n+.39*noise(n,b,.85,428)+.63*rand(b,0,434));
  return row.get(n)
 }
 function strip(b){
  if(!strips.has(b))strips.set(b,b+.32*noise(b,0,1,417));
  return strips.get(b)
 }
 function plan({i,j,x,y,r,near,add}){
   const group=near.includes('g');
   // Orthogonal in farm coordinates. Adjacent strips share the same row boundaries.
   const A=.467,B=-.285,D=.331,E=.201,det=A*E-B*D;
   const dx=rand(0,0,410)*.36,dy=rand(0,0,411)*.32;
   const col=Math.round(((x-dx)*E-(y-dy)*D)/det),row=Math.round(((y-dy)*A-(x-dx)*B)/det);
   function parcel(u,v,span,breadth,variant){
    const dist=flowMap.distance(u,v);
    if(dist<.28){
     const a=flowMap.distance(u+.09,v)-flowMap.distance(u-.09,v),b=flowMap.distance(u,v+.09)-flowMap.distance(u,v-.09);
     const move=(.29-dist)*.54/(Math.hypot(a,b)||1);
     u+=a*move;v+=b*move;span*=.87+.45*dist;breadth*=.89+.38*dist
    }
    const scale=span*A+breadth*D;
    add('field',variant,u,v+scale*.246,scale,1,0,[A*span/scale,B*span/scale,D*breadth/scale,E*breadth/scale])
   }
   if(group){
    
    
    function location(a,b){
     const s=(boundary(a,b)+boundary(a+1,b))/2,t=(strip(b)+strip(b+1))/2;
     const u=dx+A*s+D*t,v=dy+B*s+E*t;
     const l=Math.floor(v),k=Math.floor(u-shift(l));
     return {u,v,k,l,grain:at(k,l)==='g'}
    }
    let total=0;
    for(let b=row-3;b<=row+3;b++)for(let a=col-2;a<=col+2;a++){
     let {u,v,k,l}=location(a,b);
     if(k!==i||l!==j)continue;
     const left=boundary(a,b),right=boundary(a+1,b),top=strip(b),bottom=strip(b+1);
     const pair=(a+b)&1,other=location(a+(pair?-1:1),b);
     let span=right-left;
     const start=a-pair;
     if(other.grain&&rand(start,b,818)<.47&&flowMap.distance(u,v)>.24&&flowMap.distance(other.u,other.v)>.24&&boundary(start+2,b)-boundary(start,b)<2.14){
      if(pair){total++;continue}
      span=boundary(start+2,b)-left;
      const move=(span-right+left)*.5;
      u+=A*move;v+=B*move
     }
     const style=rand(a,b,430),size=.939+.028*rand(a,b,490);
     const edge=near.some(q=>q!=='g');
     if(edge){
      u=mix(u,clamp(u,x-.29,x+.29),.6);
      v=mix(v,clamp(v,y-.32,y+.32),.55)
     }
     parcel(u,v,span*size,(bottom-top)*size,Math.floor(style*12));total++
    }
    if(!total)parcel(x,y,.76,.78,2)
   }else{
    const startX=x-.32,startY=y+.004;
    function single(a,b,w,h,id){
     parcel(startX+A*a+D*b,startY+B*a+E*b,w,h,id)
    }
    single(.52,.05,1.19,.71,5);
    single(-.19,.92,1.25,1.13,7);
    single(.86,.84,.61,.68,1)
   }
 }
// Fit the diamond-shaped footprint to the sampled shore before committing the plot.
function fitPlots(world,S){
 const {grid:{w,h},coastDist,extendY}=world;
 function land(x,y){
  if(extendY)y=clamp(y,0,h-.001);
  const u=Math.floor((x-shift(Math.floor(y)))*8),v=Math.floor(y*8);
  return u>=0&&u<w*8&&v>=0&&v<h*8&&coastDist[v*8*w+u]>.026
 }
 const result=[];
 for(const o of world.objects){
  if(o.kind!=='field'){result.push(o);continue}
  const [i,j]=o.cell,x=i+.5+shift(j),y=j+.5;
  for(const t of [0,.18,.34,.49,.65,.82]){
   const size=o.scale*(1-.44*t),a=mix(o.x/S,x,t),b=mix(o.y/S,y+.19,t);
   const center=b-size*.246;
   if(!land(a,center)||!land(a-.46*size,center)||!land(a+.46*size,center)||!land(a,b)||!land(a,center-size*.28))continue;
   result.push({...o,x:a*S,y:b*S,scale:size});break
  }
 }
 return result
}
 return {plan,fitPlots}
}
if(typeof module!=='undefined')module.exports={createFarmland};
