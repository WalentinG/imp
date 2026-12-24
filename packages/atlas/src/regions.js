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
  const id=SIGNS[r.id];
  if(!id||id==='0')throw Error('Номер области');
  for(const c of r.cells||[])assign(listed,c,id);
  for(const q of r.squares||[])assign(squares,q,id)
 }
 if(src&&(!Array.isArray(src)||src.length!==h*2||!src.every(s=>typeof s==='string'&&s.length===src[0].length&&s.length<=2*w+1&&/^[0-9a-z]+$/i.test(s))))throw Error('Формат provinceSquares');
 const offset=src?.[0].length===2*w+1?1:0;
 const majority=[];
 for(let y=0;y<h;y++){
  let line='';
  for(let x=0;x<w;x++){
   const base=provinces?.[y]?.[x]||listed.get(key(x,y))||'0';
   const votes={};
   for(let n=0;n<4;n++){
    const k=2*x+(y&1)+(n&1),j=y*2+(n>>1),i=k-1;
    let id=src?(src[j][i+offset]||'0'):squares.size?(squares.get(key(i,j))||'0'):base;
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
// Линия в полклетки: пологая волна поперёк ребра. Волна берётся по месту на карте, поэтому на стыке прямых рёбер линия не ломается.
function provinceEdge(x,y,vertical,S,noise){
 const line=[],steps=32;
 for(let k=0;k<=steps;k++){
  const t=k/steps,u=x+(vertical?0:t*.5),v=y+(vertical?t*.5:0);
  const offset=.1*noise(u,v,.8,vertical?230:240)+.03*noise(u,v,.33,vertical?231:241);
  line.push([(u+(vertical?offset:0))*S,(v+(vertical?0:offset))*S])
 }
 return line
}
// Повороты скругляются на всё ребро, развилки трёх областей стоят в узле сетки.
function contourBorders(world,S){
 const result=world.borders.map(path=>path.map(p=>[...p])),ends=new Map();
 result.forEach((path,id)=>{
  const vertical=Math.abs(path[0][0]-path[32][0])<Math.abs(path[0][1]-path[32][1]);
  for(const end of [0,32]){
   const node=path[end].map(v=>Math.round(v/S*2)),key=String(node);
   if(!ends.has(key))ends.set(key,{center:node.map(v=>v*S/2),lines:[]});
   ends.get(key).lines.push({path,vertical,at:k=>end?32-k:k})
  }
 });
 const turns=[];
 for(const {center,lines} of ends.values()){
  if(lines.length===2&&lines[0].vertical===lines[1].vertical)continue;
  if(lines.length===2){turns.push([center,...lines]);continue}
  for(const {path,at} of lines){
   const shiftBy=path[at(0)].map((v,d)=>center[d]-v);
   for(let k=0;k<16;k++)path[at(k)]=path[at(k)].map((v,d)=>v+shiftBy[d]*smooth(1-k/16))
  }
 }
 const N=16;
 for(const [center,a,b] of turns){
  const A=a.path[a.at(N)],B=b.path[b.at(N)];
  for(let k=0;k<=2*N;k++){
   const t=k/(2*N),s=1-t,p=center.map((c,d)=>s*s*A[d]+2*s*t*c+t*t*B[d]);
   if(k<=N)a.path[a.at(N-k)]=p;
   if(k>=N)b.path[b.at(k-N)]=p
  }
 }
 return result
}

return {resolveRegions,provinceEdge,contourBorders};
})();
