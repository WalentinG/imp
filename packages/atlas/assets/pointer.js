'use strict';
// Касания, колесо и перетаскивание. Одни и те же у редактора и у карты без него, поэтому касание даёт одну клетку.
const CLICK_SLOP=6; // пикселей экрана
// Точка окна → точка канвы.
function onCanvas(x,y){
 const box=canvas.getBoundingClientRect?.();
 return box?[x-box.left,y-box.top]:[x,y]
}
// Клетка под точкой экрана или null за краем карты.
function cellAt(p){
 const [px,py]=onCanvas(p.x,p.y);
 const y=Math.floor((cy+(py-viewH/2)/zoom)/(S*K));
 const x=Math.floor((cx+(px-viewW/2)/zoom)/S-shift(y));
 return x<0||y<0||x>=W||y>=H?null:[x,y]
}
// tap(e) — касание без сдвига; hover(e) — указатель без перетаскивания.
// brush — кисть редактора: active() — выбрана ли, stroke(e) — мазок, drop(e) — отпустили. start и end — первое нажатие и отпущен последний палец.
function bindPointer({tap,hover=()=>{},start=()=>{},end=()=>{},brush}){
 const pointers=new Map();
 let press=null,gesture=false;
 canvas.onwheel=e=>{e.preventDefault();scaleAt(...onCanvas(e.x,e.y),Math.exp(-e.deltaY*.0015))};
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{
  hover(e);
  canvas.setPointerCapture(e.pointerId);start();
  pointers.set(e.pointerId,e);
  const painting=!!brush?.active();
  press=pointers.size===1&&!painting&&e.button===0?e:null;
  gesture=pointers.size>1||!painting||e.button!==0;
  if(!gesture&&e.pointerType==='mouse')brush.stroke(e);
 };
 canvas.onpointermove=e=>{
  if(!gesture)hover(e); // при перетаскивании клетка едет вместе с курсором
  const prev=pointers.get(e.pointerId);if(!prev)return;
  pointers.set(e.pointerId,e);
  if(press&&Math.hypot(e.x-press.x,e.y-press.y)>CLICK_SLOP)press=null;
  if(!gesture){brush.stroke(e);return}
  const other=[...pointers.values()].find(p=>p!==e);
  cx-=(e.x-prev.x)/zoom/pointers.size;cy-=(e.y-prev.y)/zoom/pointers.size;
  if(other){
   const dist=t=>Math.hypot(t.x-other.x,t.y-other.y);
   scaleAt(...onCanvas((e.x+other.x)/2,(e.y+other.y)/2),dist(e)/Math.max(1,dist(prev)));
  }
  invalidate();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(!pointers.has(e.pointerId))return;
  if(!gesture&&e.type==='pointerup')brush.drop(e);
  if(press&&e.type==='pointerup'&&Math.hypot(e.x-press.x,e.y-press.y)<=CLICK_SLOP)tap(e);
  press=null;
  pointers.delete(e.pointerId);
  if(!pointers.size){gesture=false;end()}
 }
}
