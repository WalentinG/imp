'use strict';
// Кэш готовых картинок с пределом по памяти (байты канв): давно не рисованные уходят первыми.
// Вытеснили и через миг рисуем снова — в кадре их больше, чем помещается: предел растёт вдвое, иначе каждый кадр строил бы всё заново.
function createTileStore(limit){
 const held=new Map(),gone=new Map(),ids=new WeakMap();
 let bytes=0,last=0;
 const weight=tile=>tile.width*tile.height*4;
 function get(key){
  const tile=held.get(key);
  if(tile){held.delete(key);held.set(key,tile)}
  return tile
 }
 function put(key,tile){
  const now=performance.now(),old=held.get(key);
  if(old){bytes-=weight(old);held.delete(key)}
  else if(now-gone.get(key)<1000)limit*=2;
  gone.delete(key);
  bytes+=weight(tile);held.set(key,tile);
  while(bytes>limit&&held.size>1){
   const [first,out]=held.entries().next().value;
   held.delete(first);bytes-=weight(out);gone.set(first,now);
   if(gone.size>4096)gone.delete(gone.keys().next().value)
  }
  return tile
 }
 // Номер предмета — для составного ключа: картинка и её вариант.
 const id=thing=>ids.get(thing)||(ids.set(thing,++last),last);
 function clear(){held.clear();gone.clear();bytes=0}
 return {get,put,id,clear,bytes:()=>bytes}
}
