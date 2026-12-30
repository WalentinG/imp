'use strict';
// Граница держав по суше: две сплошные полосы приглушённой краски, каждая на стороне своей страны; линия и края неровные, угловатые, как от руки. По берегу границы нет: край земли виден и так.
// Война (board.foes — с кем воюет board.me): у обеих сторон полоса шире и в полную краску, земля вдоль неё подкрашена вглубь, а между ними — линия фронта. Прочие границы прежние.
function createFrontier({ctx,S,live,provinceNumber,randomField}){
const {noise}=randomField(911);
const EARTH=[96,84,60]; // к этому тону приглушены краски
const NEAR=4.8; // ширина полосы вблизи
const WAR=9; // она же у воюющих
const GLOW=[.17,.34,.54]; // докуда подкрашена земля воюющих, в клетках
let land,board,sides=[],inner=[],drawn=new Map();
// Колония воюет вместе с хозяином.
const host=owner=>board?.colonies?.[owner]??owner;
const side=owner=>{const id=host(owner);return !board.foes?.length?'':id===board.me?'me':board.foes.includes(id)?'foe':''};
const muted=(color,pure=.66)=>'rgb('+[1,3,5].map((i,n)=>Math.round(parseInt(color.slice(i,i+2),16)*pure+EARTH[n]*(1-pure))).join()+')';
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
  owners.forEach((owner,i)=>owner&&sides.push({owner,line,turn:i?-1:1,over:owners[1-i]})) // первый — по левую руку линии на экране, см. borderSides
 })
}
// Полосы шириной w: излом линии у обеих общий, поэтому просвета между ними нет; рисунок зависит только от места на карте.
function bands(w){
 if(drawn.has(w))return drawn.get(w);
 const paths=new Map(),seams=[],grain=.045*w/NEAR;
 for(const {owner,line,turn,over} of sides){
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
  if(turn>0&&over){const seam=new Path2D();inner.forEach(([x,y],i)=>seam[i?'lineTo':'moveTo'](x,y));seams.push({owner,over,seam})}
  loop.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x,y));path.closePath()
 }
 if(drawn.size>12)drawn.clear();
 const made={paths,seams};
 drawn.set(w,made);return made
}
// Земля вдоль границы шириной d клеток, по странам: ровный край, поэтому слои ложатся один на другой мягко.
function shores(d){
 const key='g'+d;
 if(drawn.has(key))return drawn.get(key);
 const paths=new Map();
 for(const {owner,line,turn} of sides){
  if(!paths.has(owner))paths.set(owner,new Path2D());
  const path=paths.get(owner),outer=line.map(([x,y],i)=>{
   const [ax,ay]=line[Math.max(0,i-4)],[bx,by]=line[Math.min(line.length-1,i+4)],far=Math.hypot(bx-ax,by-ay)||1,off=turn*d*S;
   return [x-(by-ay)/far*off,y+(bx-ax)/far*off]
  });
  const loop=[...line,...outer.reverse()];if(turn<0)loop.reverse();
  loop.forEach(([x,y],i)=>path[i?'lineTo':'moveTo'](x,y));path.closePath()
 }
 drawn.set(key,paths);return paths
}
function current(){const {active}=live;if(active!==land||active.board!==board)refresh(active)}
function draw(){
 current();
 if(!sides.length)return;
 const {active,zoom}=live,thick=(near,far)=>Math.round(Math.max(near,far/zoom)*5)/5;
 const calm=bands(thick(NEAR,3)),color=owner=>active.colors.get(owner);
 ctx.save();
 for(const [owner,path] of calm.paths)if(!side(owner)){
  ctx.globalAlpha=owner===board.me?.8:.62;ctx.fillStyle=muted(color(owner));ctx.fill(path)
 }
 if(board.foes?.length){
  const war=bands(thick(WAR,4.5));
  ctx.globalAlpha=.17;
  for(const d of GLOW)for(const [owner,path] of shores(d))if(side(owner)){ctx.fillStyle=color(owner);ctx.fill(path)}
  ctx.globalAlpha=.95;
  for(const [owner,path] of war.paths)if(side(owner)){ctx.fillStyle=muted(color(owner),.84);ctx.fill(path)}
  ctx.globalAlpha=1;ctx.lineJoin=ctx.lineCap='round';
  // Шов: у воюющих с соседями — тёмная черта, а между врагами — красный фронт.
  const seams=war.seams.filter(({owner,over})=>side(owner)||side(over)),front=seams.filter(({owner,over})=>side(owner)&&side(over)&&side(owner)!==side(over));
  const line=(list,style,width)=>{ctx.strokeStyle=style;ctx.lineWidth=width;for(const {seam} of list)ctx.stroke(seam)};
  line(seams,'#1c1710',thick(2,1));line(front,'#1c1710',thick(5.4,2.7));line(front,'#e8281a',thick(3,1.5))
 }
 ctx.restore()
}
// Из линий всех областей — те, что внутри одной страны.
function within(lines){current();return inner.map(n=>lines[n])}
return {draw,within};
}
