'use strict';
// Своя страна и купленная земля: граница board.me по суше — сплошная линия её краски с тёмным краем (по берегу её нет, край земли виден и так); рамка покупателя на клетке.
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
  if(mine(a)!==mine(b))points.forEach(([x,y],i)=>own[i?'lineTo':'moveTo'](x*k,y*k*K))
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
  const whole=zoom<.3; // вся карта в окне: своя страна маленькая, линия шире
  ctx.lineCap='butt';
  for(const [color,w] of [['#2b1d0f',px(4,whole?5:3.2)],[active.colors.get(board.me),px(2.7,whole?3.5:2.1)]]){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke(own)}
 }
 ctx.restore()
}
return {draw};
}
