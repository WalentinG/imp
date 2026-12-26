'use strict';
// Граница держав по суше: рваные мазки приглушённой краски каждой страны на её стороне линии, без сплошной черты. По берегу границы нет: край земли виден и так.
function createFrontier({ctx,S,live,provinceNumber,randomField}){
const {noise}=randomField(911);
const EARTH=[96,84,60]; // к этому тону приглушены краски
let land,board,sides=[],inner=[],drawn=new Map();
const muted=color=>'rgb('+[1,3,5].map((i,n)=>Math.round(parseInt(color.slice(i,i+2),16)*.66+EARTH[n]*.34)).join()+')';
function refresh(active){
 land=active;board=active.board;sides=[];inner=[];drawn=new Map();
 const k=S/(active.grid.cellSize??128),{K}=live;
 active.borders.forEach((points,n)=>{
  const owners=active.borderSides[n].map(sign=>board?.owners?.[provinceNumber(sign)]);
  if(owners[0]===owners[1]){inner.push(n);return}
  const line=points.map(([x,y])=>[x*k,y*k*K]);
  owners.forEach((owner,i)=>owner&&sides.push({owner,line,turn:i?-1:1})) // первый — по левую руку линии на экране, см. borderSides
 })
}
// Мазки на расстоянии gap от линии: длина, просветы и отступ зависят только от места на карте.
function strokes(gap){
 if(drawn.has(gap))return drawn.get(gap);
 const paths=new Map();
 for(const {owner,line,turn} of sides){
  if(!paths.has(owner))paths.set(owner,new Path2D());
  const path=paths.get(owner);let pen=false;
  line.forEach(([x,y],i)=>{
   const [ax,ay]=line[Math.max(0,i-1)],[bx,by]=line[Math.min(line.length-1,i+1)],far=Math.hypot(bx-ax,by-ay)||1;
   const u=x/S+turn*7,v=y/S;
   if(noise(u,v,.11,3)<-.18){pen=false;return}
   const off=turn*gap*(1+.45*noise(u,v,.07,5));
   path[pen?'lineTo':'moveTo'](x-(by-ay)/far*off,y+(bx-ax)/far*off);pen=true
  })
 }
 if(drawn.size>12)drawn.clear();
 drawn.set(gap,paths);return paths
}
function current(){const {active}=live;if(active!==land||active.board!==board)refresh(active)}
function draw(){
 current();
 if(!sides.length)return;
 const {active,zoom}=live,w=Math.max(3.1,2.1/zoom),gap=Math.round(w*6.5)/10;
 ctx.save();ctx.lineCap=ctx.lineJoin='round';
 for(const [owner,path] of strokes(gap)){
  ctx.globalAlpha=owner===board.me?.8:.62;
  ctx.strokeStyle=muted(active.colors.get(owner));ctx.lineWidth=w;ctx.stroke(path)
 }
 ctx.restore()
}
// Из линий всех областей — те, что внутри одной страны.
function within(lines){current();return inner.map(n=>lines[n])}
return {draw,within};
}
