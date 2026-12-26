'use strict';
// Граница держав по суше: две сплошные полосы приглушённой краски, каждая на стороне своей страны; линия и края неровные, угловатые, как от руки. По берегу границы нет: край земли виден и так.
function createFrontier({ctx,S,live,provinceNumber,randomField}){
const {noise}=randomField(911);
const EARTH=[96,84,60]; // к этому тону приглушены краски
const NEAR=4.8; // ширина полосы вблизи
let land,board,sides=[],inner=[],drawn=new Map();
const muted=color=>'rgb('+[1,3,5].map((i,n)=>Math.round(parseInt(color.slice(i,i+2),16)*.66+EARTH[n]*.34)).join()+')';
let owned='';
function refresh(active){
 // Владельцы прежние — полосы те же: снимок, где сменились только отряды, их не пересчитывает.
 const now=JSON.stringify(active.board?.owners??null),same=active===land&&now===owned;
 land=active;board=active.board;owned=now;
 if(same)return;
 sides=[];inner=[];drawn=new Map();
 const k=S/(active.grid.cellSize??128),{K}=live;
 active.borders.forEach((points,n)=>{
  const owners=active.borderSides[n].map(sign=>board?.owners?.[provinceNumber(sign)]);
  if(owners[0]===owners[1]){inner.push(n);return}
  const line=points.map(([x,y])=>[x*k,y*k*K]);
  owners.forEach((owner,i)=>owner&&sides.push({owner,line,turn:i?-1:1})) // первый — по левую руку линии на экране, см. borderSides
 })
}
// Полосы шириной w: излом линии у обеих общий, поэтому просвета между ними нет; рисунок зависит только от места на карте.
function bands(w){
 if(drawn.has(w))return drawn.get(w);
 const paths=new Map(),grain=.045*w/NEAR;
 for(const {owner,line,turn} of sides){
  if(!paths.has(owner))paths.set(owner,new Path2D());
  const path=paths.get(owner),inner=[],outer=[];
  line.forEach(([x,y],i)=>{
   const [ax,ay]=line[Math.max(0,i-1)],[bx,by]=line[Math.min(line.length-1,i+1)],far=Math.hypot(bx-ax,by-ay)||1;
   const u=x/S,v=y/S,px=x+w*.55*noise(u,v,grain*1.6,3),py=y+w*.55*noise(u,v,grain*1.6,4);
   const off=turn*w*(1+.5*noise(u+turn*7,v,grain,5));
   inner.push([px,py]);outer.push([px-(by-ay)/far*off,py+(bx-ax)/far*off])
  });
  // Обход у всех кусков один, иначе на стыках они вычитаются.
  const loop=inner.concat(outer.reverse());if(turn<0)loop.reverse();
  loop.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x,y));path.closePath()
 }
 if(drawn.size>12)drawn.clear();
 drawn.set(w,paths);return paths
}
function current(){const {active}=live;if(active!==land||active.board!==board)refresh(active)}
function draw(){
 current();
 if(!sides.length)return;
 const {active,zoom}=live,w=Math.round(Math.max(NEAR,3/zoom)*5)/5;
 ctx.save();
 for(const [owner,path] of bands(w)){
  ctx.globalAlpha=owner===board.me?.8:.62;ctx.fillStyle=muted(active.colors.get(owner));ctx.fill(path)
 }
 ctx.restore()
}
// Из линий всех областей — те, что внутри одной страны.
function within(lines){current();return inner.map(n=>lines[n])}
return {draw,within};
}
