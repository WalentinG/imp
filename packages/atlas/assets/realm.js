'use strict';
// Своя страна и купленная земля: толстая граница board.me по суше и по берегу, рамка покупателя на клетке.
function createRealm({ctx,S,shift,live,provinceNumber}){
let board,own=null,lots=[],token,shore=[];
// Линия воды по сетке рельефа: отрезки [знак области, x0,y0,x1,y1] в клетках. Земля та же — линия та же.
function findShore(active){
 const {verts,cols}=active.mesh,rows=verts.length/10/cols,at=(i,j)=>verts[10*(j*cols+i)+3],squares=active.provinceSquares,found=[];
 const near=(x,y)=>{
  let best='0',d=1.2;
  const i=Math.floor(x*2),j=Math.floor(y*2);
  for(let b=j-2;b<=j+2;b++)for(let a=i-2;a<=i+2;a++){
   const id=squares[b]?.[a]??'0',r=Math.hypot(a/2+.25-x,b/2+.25-y);
   if(id!=='0'&&r<d){d=r;best=id}
  }
  return best
 };
 for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
  const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],v=q.map(p=>at(...p)),cut=[];
  for(let n=0;n<4;n++){
   const m=(n+1)%4;if(v[n]>0===v[m]>0)continue;
   const t=v[n]/(v[n]-v[m]);cut.push((q[n][0]+(q[m][0]-q[n][0])*t)/8-2,(q[n][1]+(q[m][1]-q[n][1])*t)/8-2)
  }
  for(let n=0;n<cut.length;n+=4){const id=near((cut[n]+cut[n+2])/2,(cut[n+1]+cut[n+3])/2);if(id!=='0')found.push([id,...cut.slice(n,n+4)])}
 }
 return found
}
function refresh(active){
 board=active.board;own=null;lots=[];
 const {K}=live,k=S/(active.grid.cellSize??128),mine=sign=>board.owners?.[provinceNumber(sign)]===board.me;
 for(const {x,y,owner} of board.lots||[]){
  const path=new Path2D();path.rect((x+shift(y))*S+5,y*S*K+4,S-10,S*K-8);lots.push([active.colors.get(owner),path])
 }
 if(!board.me)return;
 if(token!==active.landToken){token=active.landToken;shore=findShore(active)}
 own=new Path2D();
 for(const [id,a,b,c,d] of shore)if(mine(id)){own.moveTo(a*S,b*S*K);own.lineTo(c*S,d*S*K)}
 active.borders.forEach((points,n)=>{
  const [a,b]=active.borderSides[n];
  if(mine(a)!==mine(b))points.forEach(([x,y],i)=>own[i?'lineTo':'moveTo'](x*k,y*k*K))
 })
}
function draw(){
 const {active,zoom}=live;
 if(!active.board)return;
 if(active.board!==board||token!==active.landToken)refresh(active);
 const px=(near,far)=>Math.max(near,far/zoom);
 ctx.save();ctx.lineCap=ctx.lineJoin='round';
 for(const [color,path] of lots)for(const [c,w] of [['#fff8e4',px(5,2.4)],[color,px(3,1.5)]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(path)}
 if(own)for(const [c,w] of [['#1c1208',px(13,5.5)],['#ffe27a',px(10.5,4.3)],[active.colors.get(board.me),px(5.5,2)]]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(own)}
 ctx.restore()
}
return {draw};
}
