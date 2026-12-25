'use strict';
// Паруса и флаги корабля — в цвет державы: чей корабль, видно по нему самому. У пароходов без парусов красятся флаг и труба.
// Где ткань и какие на ней складки, говорит маска ship-<вид>-sail (делает sails.py). Копия одна на вид корабля и краску.
function createDye({sprite}){
const LINEN=[246,236,212],FOLD=[1.05,1.3,1.35],ready=new Map();
return function dyed(s,color){
 const mask=sprite[s.name+'-sail'];
 if(!mask||!color)return s;
 const name=s.name+'/'+color;
 if(ready.has(name))return ready.get(name);
 const {width,height}=s.image,pixels=image=>{
  const tile=document.createElement('canvas');tile.width=width;tile.height=height;
  const c=tile.getContext('2d');c.drawImage(image,0,0);return [tile,c,c.getImageData(0,0,width,height)]
 };
 const [tile,c,frame]=pixels(s.image),p=frame.data,q=pixels(mask.image)[2].data;
 // Тень в складках тёплая (FOLD): ровная делала жёлтый парус зелёным. Краска чуть приглушена, как у крашеного холста: чистый цвет смотрелся бы пластиком.
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),grey=.3*rgb[0]+.59*rgb[1]+.11*rgb[2];
 const paint=rgb.map((v,j)=>.88*v+.07*grey+.05*LINEN[j]);
 for(let i=0;i<p.length;i+=4)if(q[i+3]){
  const light=q[i]/204,cross=q[i+1]/255,cover=q[i+3]/255*.9;
  const dim=Math.min(light,1),shine=Math.min(1,Math.max(0,(light-.94)/.31))*.5;
  for(let j=0;j<3;j++){
   const cloth=(paint[j]+(LINEN[j]-paint[j])*cross)*dim**FOLD[j];
   p[i+j]+=(cloth+(LINEN[j]-cloth)*shine-p[i+j])*cover
  }
 }
 c.putImageData(frame,0,0);
 const out={...s,name,image:tile};ready.set(name,out);return out
}
}
