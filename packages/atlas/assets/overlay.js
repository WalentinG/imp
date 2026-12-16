'use strict';
// Служебные слои поверх карты: провинции, подписи городов, сетка с кодами клеток, подсветка клетки.
function createOverlay({ctx,S,shift,project,codes,provinceNumber,live}){
function drawProvinces(visible){
 const {zoom,K,W,H,active}=live;
  ctx.save();ctx.textAlign='center';ctx.font='bold 9px sans-serif';
  for(let j=0;j<2*H;j++)for(let i=0;i<=2*W;i++){
   const id=active.provinceSquares[j][i],x=i*S/2,y=j*S*K/2;
   if(id==='0'||!visible(x,y))continue;
   ctx.fillStyle='hsla('+(provinceNumber(id)*137.508%360)+',72%,51%,.34)';
   ctx.fillRect(x,y,S/2,S*K/2);
   ctx.strokeStyle='#111a';ctx.lineWidth=1/zoom;
   ctx.strokeRect(x,y,S/2,S*K/2);
   ctx.lineWidth=2;ctx.strokeStyle='#141a20';ctx.fillStyle='#fff';
   ctx.strokeText(id,x+S/4,y+S*K/4+3);ctx.fillText(id,x+S/4,y+S*K/4+3)
  }
  ctx.restore()
 }
function drawCityLabels(){
 const {world,active}=live;
 ctx.font='bold 12px Georgia';ctx.textAlign='center';ctx.fillStyle='#fff9e8';ctx.strokeStyle='#20170fdb';ctx.lineWidth=2.2;
 for(const [index,t] of world.cities.entries()){
  let [x,y]=project(t.x,t.y+.48);
  // Leave the foreground free for grazing animals below the gate.
  const town=active.grid.towns[index],at=o=>o.x===town.x&&o.y===town.y
  // Под знаками полков и флота имя ниже, иначе они его закрывают.
  const below=active.board?.armies?.some(at)||active.board?.fleets?.some(at)?14:0
  const baseline=y+(town.type==='capital'?5:11)+below
  ctx.strokeText(t.city,x,baseline);ctx.fillText(t.city,x,baseline);
 }
}
function drawGrid(labels,visible){
 const {zoom,K,W,H,active}=live;
  ctx.lineWidth=1/zoom;ctx.strokeStyle='#fff9daaa';
  ctx.font='bold 10px monospace';ctx.textAlign='left';
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=(i+shift(j))*S,y=j*S*K;
   if(!visible(x,y))continue;
   if(labels){
    const t=active.grid.cells[j][i],n=codes.indexOf(t);
    ctx.fillStyle=(['#215acc','#a8e770','#ffda00','#ff8822','#00c680','#bd5923','#b19938','#007022','#996f59','#eeeef8','#664499'][n]||'#777777')+'65';
    ctx.fillRect(x,y,S,S*K);
    ctx.save();ctx.fillStyle='white';ctx.strokeStyle='black';ctx.lineWidth=2;
    for(let [str,v] of [[t,12],[i+','+j,S*K-3]]){ctx.strokeText(str,x+3,y+v);ctx.fillText(str,x+3,y+v)}
    if(active.grid.towns?.some(t=>t.x===i&&t.y===j)){ctx.strokeStyle='#ff3838';ctx.strokeRect(x+2,y+2,S-4,S*K-4)}
    ctx.restore()
   }
   ctx.strokeRect(x,y,S,S*K)
  }
  if(labels)for(const [n,path] of (active.grid.riverSquares||[]).entries()){
   ctx.save();ctx.beginPath();
   ctx.fillStyle='#00e8ff44';
   for(const [i,j] of path){
    ctx.fillRect((i*.5+.5)*S,j*.5*S*K,S*.5,S*.5*K);
    ctx.lineTo((i*.5+.75)*S,(j*.5+.25)*S*K)
   }
   ctx.lineJoin='round';ctx.lineCap='butt';
   ctx.strokeStyle='#052031';ctx.lineWidth=4.7;ctx.stroke();
   ctx.strokeStyle='#00dcff';ctx.lineWidth=3;ctx.stroke();
   const u=(path[0][0]*.5+.75)*S,v=(path[0][1]*.5+.25)*S*K;
   ctx.beginPath();ctx.arc(u,v,3.7,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();
   ctx.font='bold 8px sans-serif';ctx.lineWidth=2;ctx.strokeStyle='#061422';
   ctx.strokeText('Исток '+(n+1),u+5,v+3);ctx.fillText('Исток '+(n+1),u+5,v+3);ctx.restore()
  }
 }
function drawHover(i,j){
 const {zoom,K}=live;
 const x=(i+shift(j))*S,y=j*S*K;
 ctx.save();ctx.lineJoin='miter';
 ctx.fillStyle='#fff3c424';ctx.fillRect(x,y,S,S*K);
 for(const [color,width] of [['#1a1208aa',4],['#ffe3a0',2]]){
  ctx.strokeStyle=color;ctx.lineWidth=width/zoom;ctx.strokeRect(x,y,S,S*K)
 }
 ctx.restore()
}
return {drawProvinces,drawCityLabels,drawGrid,drawHover};
}
