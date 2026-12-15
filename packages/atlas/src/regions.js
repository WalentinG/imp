const {resolveRegions,provinceEdge,contourBorders}=(()=>{
// Stored column k corresponds to square i=k-1, including the clipped left edge.
function resolveRegions(g,at){
 const {w,h,regions=[],provinceSquares:src,provinces}=g;
 const rows=Array.from({length:h*2},()=>Array(2*w+1).fill('0'));
 const listed=new Map(),squares=new Map();
 const key=(x,y)=>x+','+y;
 function assign(map,coords,id){
  if(!Array.isArray(coords)||coords.length!==2||!coords.every(Number.isInteger))throw Error('Координаты области');
  const k=String(coords);
  if(map.has(k)&&map.get(k)!==id)throw Error('Пересечение областей '+k);
  map.set(k,id)
 }
 for(const r of regions){
  const id=Number(r.id).toString(36);
  if(!/^[1-9a-z]$/.test(id))throw Error('Номер области');
  for(const c of r.cells||[])assign(listed,c,id);
  for(const q of r.squares||[])assign(squares,q,id)
 }
 if(src&&(!Array.isArray(src)||src.length!==h*2||!src.every(s=>typeof s==='string'&&s.length===src[0].length&&s.length<=2*w+1&&/^[0-9a-z]+$/i.test(s))))throw Error('Формат provinceSquares');
 const offset=src?.[0].length===2*w+1?1:0;
 const majority=[];
 for(let y=0;y<h;y++){
  let line='';
  for(let x=0;x<w;x++){
   const base=provinces?.[y]?.[x]?.toLowerCase()||listed.get(key(x,y))||'0';
   const votes={};
   for(let n=0;n<4;n++){
    const k=2*x+(y&1)+(n&1),j=y*2+(n>>1),i=k-1;
    let id=src?(src[j][i+offset]?.toLowerCase()||'0'):squares.size?(squares.get(key(i,j))||'0'):base;
    if(at(x,y)==='~')id='0';
    rows[j][k]=id;
    if(id!=='0')votes[id]=(votes[id]||0)+1
   }
   let best='0';
   for(const id in votes)if(votes[id]>(votes[best]||0)||votes[id]===votes[best]&&id===base)best=id;
   line+=best
  }
  majority.push(line)
 }
 return {rows:rows.map(row=>row.join('')),majority}
}
function provinceEdge(x,y,vertical,S,noise){
 const line=[],steps=32;
 for(let k=0;k<=steps;k++){
  const t=k/steps,u=x+(vertical?0:t*.5),v=y+(vertical?t*.5:0);
  // Fixed junctions, with displacement strictly normal to the edge.
  const taper=smooth(clamp(Math.min(t,1-t)*8));
  const axis=vertical?230:240;
  const wave=.054*noise(u,v,.172,axis)+.033*noise(u,v,.071,axis+1)+.015*noise(u,v,.032,axis+2)+.007*noise(u,v,.016,axis+3);
  const offset=taper*clamp(wave,-.066,.066);
  line.push([(u+(vertical?offset:0))*S,(v+(vertical?0:offset))*S])
 }
 return line
}
// Smooth only degree-two corners. Junctions stay pinned to the source grid.
function contourBorders(world,S){
 const paths=world.borders,ends=new Map(),{w,h}=world.grid;
 function z(u,v){
  const row=Math.floor(v),i=Math.floor((u-shift(row))*8),j=Math.floor(v*8);
  return i<0||i>=8*w||j<0||j>=8*h?0:world.height[j*w*8+i]
 }
 const result=paths.map((path,id)=>{
  const vertical=path[0][0]===path.at(-1)[0];
  for(const end of [0,32]){
   const key=String(path[end]);if(!ends.has(key))ends.set(key,[]);
   ends.get(key).push({id,end,vertical})
  }
  // Find a connected low route in a corridor, fixing every junction.
  const axis=vertical?0:1,step=.022,states=[{off:0,cost:0,point:path[0]}];
  let prev=states;
  for(let i=1;i<path.length;i++){
   const next=[],span=Math.min(8,i,path.length-1-i)
   for(let k=-span;k<=span;k++){
    const point=path[i].slice();point[axis]+=k*step*S
    const [u,v]=point.map(x=>x/S)
    const elevation=z(u,v)
    const penalty=elevation<0?2:elevation+.0011*k*k
    let best
    for(const parent of prev){
     if(Math.abs(parent.off-k)>1)continue
     const cost=parent.cost+penalty+.019*Math.abs(parent.off-k)
     if(!best||cost<best.cost)best={parent,cost,point,off:k}
    }
    next.push(best)
   }
   prev=next
  }
  const route=[]
  for(let node=prev[0];node;node=node.parent)route.unshift(node.point)
  return route.map((p,i)=>!i||i===32?p:p.map((a,k)=>(2*a+route[i-1][k]+route[i+1][k])/4))
 });
 for(const pair of ends.values()){
  if(pair.length!==2||pair[0].vertical===pair[1].vertical)continue;
  const [a,b]=pair,pa=result[a.id],pb=result[b.id],center=pa[a.end];
  const idx=(e,k)=>e?32-k:k,N=11,A=pa[idx(a.end,N)],B=pb[idx(b.end,N)];
  for(let k=0;k<=2*N;k++){
   const t=k/(2*N),s=1-t;
   const p=center.map((c,d)=>s*s*A[d]+2*s*t*c+t*t*B[d]);
   if(k<=N)pa[idx(a.end,N-k)]=p;
   if(k>=N)pb[idx(b.end,k-N)]=p
  }
 }
 return result
}

return {resolveRegions,provinceEdge,contourBorders};
})();
