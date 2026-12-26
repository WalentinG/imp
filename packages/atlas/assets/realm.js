'use strict';
// Купленная земля: рамка покупателя на клетке.
function createRealm({ctx,S,shift,live}){
let board,lots=[];
function refresh(active){
 board=active.board;
 lots=(board.lots||[]).map(({x,y,owner})=>{
  const path=new Path2D();path.rect((x+shift(y))*S+5,y*S*live.K+4,S-10,S*live.K-8);
  return [active.colors.get(owner),path]
 })
}
function draw(){
 const {active,zoom}=live;
 if(!active.board)return;
 if(active.board!==board)refresh(active);
 const px=(near,far)=>Math.max(near,far/zoom);
 ctx.save();ctx.lineCap=ctx.lineJoin='round';
 for(const [color,path] of lots)for(const [c,w] of [['#fff8e4',px(5,2.4)],[color,px(3,1.5)]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(path)}
 ctx.restore()
}
return {draw};
}
