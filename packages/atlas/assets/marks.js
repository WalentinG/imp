'use strict';
// Что меняется от снимка к снимку без пересчёта земли и построек: знаки и фигуры, имена стран, подписи городов под войсками, дороги черновика.
// У каждого — ключ и прямоугольник в единицах рисунка с запасом. Сменился снимок — перерисовываются только места, где список другой (patch.js).
let marked=null; // что нарисовано на канве: {still,items}
const SPREAD=.35,MANY=24; // доля канвы и число мест: больше — полный кадр
function census(){
 const b=active.board,items=new Map(),g=active.grid;
 if(!b)return {still:'',items};
 for(const p of signs.spots(zoom)){
  const {s,x,y,k}=p,key='s'+JSON.stringify(p);
  if(!p.picture){items.set(key,[x-28*k,y-28*k,x+28*k,y+28*k]);continue}
  // Фигура: картинка с каймой и тенью, под ногами подставка шире неё.
  const [left,top,w,h]=figures.box(s),half=Math.max(w/2+.12*S,.34*S);
  items.set(key,[left+w/2-half,top-.12*S,left+w/2+half,top+h+.2*S])
 }
 for(const n of names.current(signs.spots,tracks)){
  const px=names.SIZES[n.size]/zoom,half=Math.max(n.lines[0].length,(n.lines[1]||'').length*.72)*px/2+px;
  items.set('n'+JSON.stringify(n),[n.x-half,n.y-1.5*px,n.x+half,n.y+1.5*px])
 }
 // Имя города под полками и флотом стоит ниже (overlay.js).
 world.cities.forEach((t,n)=>{
  const town=g.towns[n],at=o=>o.x===town.x&&o.y===town.y,low=!!(b.armies?.some(at)||b.fleets?.some(at));
  const [x,y]=project(t.x,t.y+.48),half=t.city.length*6+8;
  items.set('c'+n+low,[x-half,y-12,x+half,y+36])
 });
 for(const {bounds:[x0,y0,x1,y1]} of roadPlans)items.set('r'+[x0,y0,x1,y1],[x0-ROAD_WIDTH-2,y0-ROAD_WIDTH-2,x1+ROAD_WIDTH+2,y1+ROAD_WIDTH+2]);
 return {still:JSON.stringify([b.owners,b.me,b.foes,b.colors,b.lots,b.rails]),items}
}
// Прямоугольники рисунка — в точки канвы под камерой картинки, по всем копиям карты; пересекающиеся слиты. null — их слишком много.
function onPicture(boxes){
 const {w,h}=picture,q=zoom*dpr,{width,height}=canvas,keep=cx;
 cx=picture.cx;const shifts=copies(w);cx=keep;
 let rects=[];
 for(const by of shifts)for(const [x0,y0,x1,y1] of boxes){
  const px=u=>w*dpr/2+(u+by-picture.cx)*q,py=v=>h*dpr/2+(v-picture.cy)*q;
  const r=[Math.max(0,Math.floor(px(x0))-1),Math.max(0,Math.floor(py(y0))-1),Math.min(width,Math.ceil(px(x1))+1),Math.min(height,Math.ceil(py(y1))+1)];
  if(r[0]<r[2]&&r[1]<r[3])rects.push(r)
 }
 for(let again=true;again;){
  again=false;
  for(let i=0;i<rects.length;i++)for(let j=rects.length-1;j>i;j--){
   const a=rects[i],b=rects[j];
   if(a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]){rects[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];rects.splice(j,1);again=true}
  }
 }
 const area=rects.reduce((sum,[x0,y0,x1,y1])=>sum+(x1-x0)*(y1-y0),0);
 return rects.length>MANY||area>SPREAD*width*height?null:rects
}
// Снимок сменился. Земля, постройки и владельцы прежние — перерисовываются только изменившиеся места; false — нужен полный кадр.
function retouch(){
 const was=marked;
 if(refreshGame()||!was||!patchable())return false;
 const now=census();
 if(now.still!==was.still)return false;
 const boxes=[];
 for(const [key,box] of was.items)if(!now.items.has(key))boxes.push(box);
 for(const [key,box] of now.items)if(!was.items.has(key))boxes.push(box);
 if(!advance())return false;
 const rects=onPicture(boxes);
 if(!rects)return false;
 marked=now;
 if(rects.length)repaint(rects);
 return true
}
