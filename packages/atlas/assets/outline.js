'use strict';
// Контур клеток для слоя страницы (пятно через шов карты по кругу не рвётся: его левая часть уходит за правый край): неровная линия, как у границ областей, углы скруглены. Клетки рядом — одно пятно.
function createOutline({live,randomField}){
const STEPS=10;
let seed,noise,edges,known;
// Сдвиг зависит только от места на карте, поэтому у соседних клеток линия общая.
function warp(x,y){
 const bend=k=>.13*noise(x,y,.42,k)+.055*noise(x,y,.17,k+1)+.02*noise(x,y,.07,k+2);
 return [x+bend(250),y+bend(260)]
}
// Половина стороны клетки; соседние клетки получают одну и ту же линию.
function edge(a,b,down){
 const key=a+','+b+','+down;
 if(!edges.has(key))edges.set(key,Array.from({length:STEPS+1},(_,i)=>warp(a/2+(down?0:i/STEPS/2),b+(down?i/STEPS/2:0))));
 return edges.get(key)
}
function rounded(loop){
 const R=3,n=loop.length;
 for(let pass=0;pass<2;pass++)loop=loop.map((p,i)=>{
  let x=0,y=0;for(let k=-R;k<=R;k++){const q=loop[(i+k+n)%n];x+=q[0];y+=q[1]}
  return [x/(2*R+1),y/(2*R+1)]
 });
 return loop
}
return function outline(cells){
 const {active}=live;
 if(active.grid.seed!==seed||!edges){seed=active.grid.seed;noise=randomField(seed??1).noise;edges=new Map();known=new Map()}
 const {w,edgeX}=active.grid,round=edgeX==='wrap'?w:0;
 const name=round+':'+cells.map(({x,y})=>x+','+y).join(' ');
 if(known.has(name))return known.get(name);
 const at=x=>cells.some(c=>c.x===x);
 if(round&&at(0)&&at(w-1))cells=cells.map(c=>c.x<w/2?{...c,x:c.x+w}:c);
 const inside=new Set(cells.map(({x,y})=>x+','+y)),next=new Map();
 // Обход по часовой стрелке в половинах клетки: у стороны сверху и снизу по две половины, соседи там разные.
 const put=(from,to,points)=>{const key=String(from);if(!next.has(key))next.set(key,[]);next.get(key).push({to:String(to),points})};
 const has=(a,y)=>inside.has((a-(y&1)>>1)+','+y); // a — левая половина в счёте половин
 for(const {x,y} of cells){
  const a=2*x+(y&1),back=line=>line.slice().reverse();
  for(const h of [0,1])if(!has(a+h,y-1))put([a+h,y],[a+h+1,y],edge(a+h,y,false));
  if(!inside.has((x+1)+','+y))for(const h of [0,.5])put([a+2,y+h],[a+2,y+h+.5],edge(a+2,y+h,true));
  for(const h of [1,0])if(!has(a+h,y+1))put([a+h+1,y+1],[a+h,y+1],back(edge(a+h,y+1,false)));
  if(!inside.has((x-1)+','+y))for(const h of [.5,0])put([a,y+h+.5],[a,y+h],back(edge(a,y+h,true)))
 }
 let d='';
 for(const [start,list] of next)while(list.length){
  const loop=[];let at=start;
  for(let step;(step=next.get(at)?.pop());at=step.to)loop.push(...step.points.slice(0,-1));
  d+='M'+rounded(loop).map(p=>p.map(v=>+v.toFixed(3)).join(' ')).join('L')+'z'
 }
 if(known.size>400)known.clear();
 known.set(name,d);return d
}
}
