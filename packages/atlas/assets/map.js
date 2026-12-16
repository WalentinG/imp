'use strict';
// Карта без редактора: вход для экрана игры. Собирается в dist/map.js, на странице нужны канвы #land и #map.
// openMap({onCell}) один раз готовит картинки и касания; дальше open — мир партии, show — снимок viewFor, look — камера на клетку.
async function openMap({onCell=()=>{}}={}){
 await initialize();
 bindPointer({tap:e=>{
  const cell=active&&cellAt(e);
  if(!cell)return;
  hover=cell;invalidate(); // подсвечена последняя клетка, которой коснулись
  const [x,y]=cell;
  onCell({x,y,...areaOf(active,x,y)})
 }});
 addEventListener('resize',()=>{if(active)resize()});
 return {
  open(grid){
   const next=generateWorld(grid);
   hover=null;install(next);
   cx=(W+.5)*S/2;cy=H*S*K/2;zoom=1;
   resize()
  },
  show(board){setBoard(active,board);invalidate()},
  look(x,y,scale=zoom){cx=(x+shift(y)+.5)*S;cy=(y+.5)*S*K;zoom=scale;invalidate()},
  buildCount:()=>landBuilds
 }
}
