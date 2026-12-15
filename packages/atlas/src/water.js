const {traceWater,capitalCrossings}=(()=>{
function traceWater(grid,noise,S){
 const {w,h,riverSquares}=grid,precise=riverSquares!==undefined;
 const routes=precise?riverSquares:grid.rivers||[],water=new Map(),rivers=[];
 for(const route of routes){
  if(!route.length)continue;
  const cells=[],points=[],width=[];
  const knots=route.map(([i,j])=>{
   const cell=precise?squareCell(i,j):[i,j];
   if(String(cells.at(-1))!==String(cell))cells.push(cell);
   return precise?[i*.5+.75,j*.5+.25]:[i+.5+shift(j)+.26*noise(i,j,1,34),j+.5+.23*noise(i,j,1,35)]
  });
  const [x,y]=knots.at(-1),[a,b]=knots.at(-2)||[x,y];
  const [i,j]=cells.at(-1),sea=grid.cells[j]?.[i]==='~';
  if(!sea){
   if(y<1&&y<=b)knots.push([x,-.55]);
   else if(y>h-1&&y>=b)knots.push([x,h+.55]);
   else if(i===0&&x<a)knots.push([-.25,y]);
   else if(i===w-1&&x>a)knots.push([w+.75,y])
  }
  function emit(u,v,t){
   points.push([u*S,v*S]);
   width.push(S*(.018+.043*t**.83+(sea?.068*smooth(clamp((t-.83)/.17)):0)));

   for(let l=Math.floor(v-.8);l<=Math.floor(v+.8);l++)
    for(let k=Math.floor(u-.8);k<=Math.floor(u+.8);k++){
     const key=l*(w+6)+k;
     if(!water.has(key))water.set(key,[]);
     water.get(key).push([u,v])
    }
  }
  emit(...knots[0],0);
  if(precise){
   // Each quadratic spans just one square, joining its entry and exit midpoints.
   const last=route.length-1;
   for(let n=0;n<=last;n++){
    const P=knots[n],A=knots[n-1]||P,B=knots[n+1]||P;
    const ax=(P[0]+A[0])/2,ay=(P[1]+A[1])/2,bx=(P[0]+B[0])/2,by=(P[1]+B[1])/2;
    const nx=noise(P[0],P[1],.57,81)*.147,ny=noise(P[0],P[1],.57,82)*.147;
    for(let k=1;k<=12;k++){
     const t=k/12,s=1-t;
     const u=s*s*ax+2*s*t*(P[0]+(n===0||n===last?0:nx))+t*t*bx,v=s*s*ay+2*s*t*(P[1]+(n===0||n===last?0:ny))+t*t*by;
     const jitter=(.051*noise(u,v,.17,31)+.02*noise(u,v,.06,71))*4*t*s;
     const x=u+jitter*(by-ay),y=v-jitter*(bx-ax);
     emit(clamp(x,P[0]-.2499,P[0]+.2499),clamp(y,P[1]-.2499,P[1]+.2499),(n+t)/(last+1))
    }
   }
   if(knots.length>route.length)emit(...knots.at(-1),1);
  }else
  for(let n=1;n<knots.length;n++){
   const A=knots[n-2]||knots[n-1],B=knots[n-1],C=knots[n],D=knots[n+1]||C;
   const steps=16;
   for(let k=1;k<=steps;k++){
    const t=k/steps,s=1-t;
    const axis=q=>B[q]*s*s*(1+2*t)+C[q]*t*t*(1+2*s)+.46*t*s*((C[q]-A[q])*s-(D[q]-B[q])*t);
    const u=axis(0),v=axis(1),d=4*t*s*(.065*noise(u,v,.19,130)+.017*noise(u,v,.073,131));
    emit(u+d*(C[1]-B[1]),v-d*(C[0]-B[0]),(n-1+t)/(knots.length-1))
   }
  }
  rivers.push({points,width,cells})
 }
 function distance(u,v){
  const list=water.get(Math.floor(v)*(w+6)+Math.floor(u));
  let d=.8*.8;
  if(list)for(const [x,y] of list)d=Math.min(d,(u-x)**2+(v-y)**2);
  return Math.sqrt(d)
 }
 return {rivers,distance}
}

function capitalCrossings(data,S){
 const result=[];
 for(const t of data.grid.towns||[]){
  if(t.type!=='capital')continue;
  const x=(t.x+shift(t.y)+.5+(t.dx||0))*S,y=(t.y+.5+(t.dy||0))*S;
  let best=Infinity,hit;
  for(const river of data.rivers){
   const pts=river.points;
   for(let i=4;i<pts.length-4;i++){
    const [u,v]=pts[i],dx=u-x,dy=v-y,r=Math.hypot(dx,dy);
    if(r<.94*S||r>1.4*S||v<y-.08*S)continue;
    const [a,b]=pts[i-4],[c,d]=pts[i+4],angle=Math.atan2(d-b,c-a)+Math.PI/2;
    const alignment=Math.abs((dx*Math.cos(angle)+dy*Math.sin(angle))/r);
    if(alignment<.59)continue;
    const cost=Math.abs(r/S-1.14)+.62*(1-alignment)+.12*Math.abs(dy/S-.27);
    if(cost<best){best=cost;hit={from:[x,y],to:[u,v],angle}}
   }
  }
  if(hit)result.push(hit)
 }
 return result
}

return {traceWater,capitalCrossings};
})();
