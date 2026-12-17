'use strict';
// Касания, колесо и перетаскивание. Одни и те же у редактора и у карты без него, поэтому касание даёт одну клетку.
// Насколько может съехать нажатие, точек экрана: палец дрожит сильнее мыши.
const clickSlop=e=>e.pointerType==='touch'?12:6;
// Точка окна → точка канвы.
function onCanvas(x,y){
 const box=frameBox.getBoundingClientRect?.();
 return box?[x-box.left,y-box.top]:[x,y]
}
// Клетка под точкой экрана или null за краем карты; у карты по кругу края слева и справа нет.
function cellAt(p){
 const [px,py]=onCanvas(p.x,p.y);
 const y=Math.floor((cy+(py-viewH/2)/zoom)/(S*K));
 let x=Math.floor((cx+(px-viewW/2)/zoom)/S-shift(y));
 if(turn())x-=Math.floor(x/W)*W;
 return x<0||y<0||x>=W||y>=H?null:[x,y]
}
// tap(e) — касание без сдвига; hover(e) — указатель без перетаскивания.
// brush — кисть редактора: active() — выбрана ли, stroke(e) — мазок, drop(e) — отпустили. start и end — первое нажатие и отпущен последний палец.
// touchpad — прокрутка двигает карту, щипок и Ctrl/Cmd + колесо масштабируют; без него колесо масштабирует (редактор).
function bindPointer({tap,hover=()=>{},start=()=>{},end=()=>{},brush,touchpad=false}){
 const pointers=new Map();
 let press=null,gesture=false;
 canvas.onwheel=e=>{
  e.preventDefault();
  const at=onCanvas(e.x,e.y);
  if(!touchpad){scaleAt(...at,Math.exp(-e.deltaY*.0015));return}
  // Щипок приходит колесом с ctrlKey и мелким шагом, щелчок мыши — крупным: крупный урезан.
  if(e.ctrlKey||e.metaKey){scaleAt(...at,Math.exp(-clamp(e.deltaY,-25,25)*.01));return}
  const step=[1,16,viewH][e.deltaMode]??1; // Firefox считает колесо мыши строками
  cx+=e.deltaX*step/zoom;cy+=e.deltaY*step/zoom;moved()
 };
 // Safari на Маке отдаёт щипок своими событиями. На iPhone они идут вместе с касаниями — там масштаб уже посчитан ниже.
 if(touchpad){
  let pinch=1;
  canvas.ongesturestart=e=>{e.preventDefault();pinch=e.scale};
  canvas.ongesturechange=e=>{e.preventDefault();if(!pointers.size)scaleAt(...onCanvas(e.clientX,e.clientY),e.scale/pinch);pinch=e.scale}
 }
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
  if(press&&Math.hypot(e.x-press.x,e.y-press.y)>clickSlop(e))press=null;
  if(!gesture){brush.stroke(e);return}
  const other=[...pointers.values()].find(p=>p!==e);
  cx-=(e.x-prev.x)/zoom/pointers.size;cy-=(e.y-prev.y)/zoom/pointers.size;
  if(other){
   const dist=t=>Math.hypot(t.x-other.x,t.y-other.y);
   scaleAt(...onCanvas((e.x+other.x)/2,(e.y+other.y)/2),dist(e)/Math.max(1,dist(prev)));
  }
  moved();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(!pointers.has(e.pointerId))return;
  if(!gesture&&e.type==='pointerup')brush.drop(e);
  if(press&&e.type==='pointerup'&&Math.hypot(e.x-press.x,e.y-press.y)<=clickSlop(e))tap(e);
  press=null;
  pointers.delete(e.pointerId);
  if(!pointers.size){gesture=false;end()}
 }
}
