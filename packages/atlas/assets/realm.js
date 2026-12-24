'use strict';
// Своя страна и купленная земля: вдоль границы board.me по суше — мягкая полоса своей краски с внутренней стороны (по берегу её нет, край земли виден и так); саму линию рисует signs.js, рамка покупателя на клетке.
// Краска державы для границы: приглушена тушью, чтобы не спорить с городами и отрядами.
function inked(color){
 const ink=[62,48,26];
 return 'rgb('+ink.map((v,i)=>Math.round(parseInt(color.slice(1+2*i,3+2*i),16)*.88+v*.12)).join()+')'
}
function createRealm({ctx,S,shift,live,provinceNumber}){
let board,own=null,lots=[];
function refresh(active){
 board=active.board;own=null;lots=[];
 const {K}=live,k=S/(active.grid.cellSize??128),mine=sign=>board.owners?.[provinceNumber(sign)]===board.me;
 for(const {x,y,owner} of board.lots||[]){
  const path=new Path2D();path.rect((x+shift(y))*S+5,y*S*K+4,S-10,S*K-8);lots.push([active.colors.get(owner),path])
 }
 if(!board.me)return;
 own=new Path2D();
 active.borders.forEach((points,n)=>{
  const [a,b]=active.borderSides[n];
  if(mine(a)===mine(b))return;
  const gap=mine(a)?3.4:-3.4; // первый из двух — слева по ходу линии
  points.forEach(([x,y],i)=>{
   const p=points[Math.max(0,i-1)],q=points[Math.min(points.length-1,i+1)],dx=q[0]-p[0],dy=(q[1]-p[1])*K,d=Math.hypot(dx,dy)||1;
   own[i?'lineTo':'moveTo'](x*k-dy/d*gap,y*k*K+dx/d*gap)
  })
 })
}
function draw(){
 const {active,zoom}=live;
 if(!active.board)return;
 if(active.board!==board)refresh(active);
 const px=(near,far)=>Math.max(near,far/zoom);
 ctx.save();ctx.lineCap=ctx.lineJoin='round';
 for(const [color,path] of lots)for(const [c,w] of [['#fff8e4',px(5,2.4)],[color,px(3,1.5)]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(path)}
 if(own){
  ctx.lineCap='butt';ctx.strokeStyle=inked(active.colors.get(board.me));
  for(const [alpha,w] of [[.2,px(12,7)],[.34,px(8.5,5)],[.78,px(5,3.6)]]){ctx.globalAlpha=alpha;ctx.lineWidth=w;ctx.stroke(own)}
 }
 ctx.restore()
}
return {draw};
}
