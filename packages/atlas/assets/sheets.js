'use strict';
function createSheetCutter({sprite,clamp}){
// Режет лист на клетки и убирает пурпурный фон. Правки клеток заданы в таблице: dim, fade.
function cutSheet(sheet){
 const cols=sheet.cols,size=sheet.image.width/cols;
 for(const s of Object.values(sprite))if(s.sheet===sheet.name){
  const i=s.cell,tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const c=tile.getContext('2d');
  c.drawImage(sheet.image,-(i%cols)*size,-Math.floor(i/cols)*size);
  const pixels=c.getImageData(0,0,size,size),rgba=pixels.data;
  for(let j=0;j<rgba.length;j+=4){
   if(s.dim&&rgba[j+1]>rgba[j+2]){
    rgba[j]*=.75;rgba[j+1]*=.86;rgba[j+2]*=.81;
   }
   const spill=Math.min(rgba[j],rgba[j+2])-rgba[j+1];
   if(spill>10){
    rgba[j+3]=255*clamp(1-(spill-10)/105);
    rgba[j+2]=Math.min(rgba[j+2],rgba[j+1]+8);
    rgba[j]=Math.min(rgba[j],rgba[j+1]+42);
   }
  }
  if(sheet.fade)for(let j=0;j<rgba.length;j+=4){
   const x=(j/4)%size,y=Math.floor(j/4/size);
   const end=.748+.022*Math.sin(x*.072)+.012*Math.cos(x*.127);
   rgba[j+3]*=clamp((end-y/size)*8)*clamp(Math.min(x,size-x)/size*9);
  }
  c.putImageData(pixels,0,0);
  s.image=tile;
 }
}
return cutSheet;
}
