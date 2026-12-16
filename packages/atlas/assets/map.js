'use strict';
// Карта без редактора: вход для экрана игры. Собирается в dist/map.js, на странице нужны канвы #land и #map.
// openMap({onCell}) один раз готовит картинки и касания; дальше open — мир партии, show — снимок viewFor, look — камера на клетку.
async function openMap({onCell=()=>{},validateRoad=()=>false,onRoadOrder=()=>{}}={}){
 let engineer=null,pending=null
 function cancel(){engineer=pending=roadPreview=null;invalidate()}
 function order(x,y){
  const unit=engineer
  const next=roadOrder(unit,x,y,active.board||{})
  return next&&validateRoad(next)===true?next:null
 }
 await initialize();
 bindPointer({tap:e=>{
  const cell=active&&cellAt(e);
  if(!cell)return;
  hover=cell;invalidate(); // подсвечена последняя клетка, которой коснулись
  const [x,y]=cell;
  if(engineer!==null){
   const next=order(x,y)
   if(!next){pending=roadPreview=null;invalidate();return}
   if(pending?.x===x&&pending?.y===y){cancel();onRoadOrder(next);return}
   pending=next;previewRoad(engineer,x,y);invalidate();return
  }
  onCell({x,y,...areaOf(active,x,y)})
 }});
 addEventListener('resize',()=>{if(active)resize()});
 return {
  open(grid){
   const next=generateWorld(grid);
   engineer=pending=roadPreview=null;hover=null;install(next);
   cx=(W+.5)*S/2;cy=H*S*K/2;zoom=1;
   resize()
  },
  show(board){cancel();setBoard(active,board);invalidate()},
  selectEngineer({id,x,y,owner}={}){
   // viewFor intentionally strips unit IDs; the host owns the order's ID.
   const u=active.board?.units?.find(u=>u.x===x&&u.y===y&&u.owner===owner&&u.kind==='engineer')
   if(!u||typeof id!=='string'||!id)return false
   cancel();engineer={...u,id};return true
  },
  cancelRoad:cancel,
  look(x,y,scale=zoom){cx=(x+shift(y)+.5)*S;cy=(y+.5)*S*K;zoom=scale;invalidate()},
  buildCount:()=>landBuilds
 }
}
