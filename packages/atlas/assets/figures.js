'use strict';
// Корабли и отряды знаков картинками: корабль — сильнейший во флоте, отряд — на подставке цвета державы.
// Издали картинку не прочесть: там signs.js рисует простой знак.
function createFigures({ctx,S,sprite,spriteAt,live}){
const NEAR=.375; // корабль от 36 точек экрана
const imageOf=s=>sprite[s.kind==='fleet'?'ship-'+s.ship:s.kind==='unit'?'unit-'+s.unit:''];
const shown=(s,zoom)=>zoom>=NEAR&&!!imageOf(s);
// Отряд со светлой каймой, с приказом — серый. Копия одна на каждый размер картинки; поля шириной в EDGE высоты.
const EDGE=.04,copies={plain:new WeakMap(),grey:new WeakMap(),ship:new WeakMap()};
function edged(source,look){
 const known=copies[look];
 if(known.has(source))return known.get(source);
 const gap=look==='ship'?0:Math.round(source.height*EDGE),r=source.height*.013;
 const layer=()=>{const tile=document.createElement('canvas');tile.width=source.width+2*gap;tile.height=source.height+2*gap;return [tile,tile.getContext('2d')]};
 const [shape,a]=layer();a.drawImage(source,gap,gap);
 a.globalCompositeOperation='source-in';a.fillStyle='#fff4d6';a.fillRect(0,0,shape.width,shape.height);
 const [figure,b]=layer();b.drawImage(source,gap,gap);
 if(look!=='plain'){
  const pixels=b.getImageData(0,0,figure.width,figure.height),rgba=pixels.data;
  for(let j=0;j<rgba.length;j+=4)rgba[j]=rgba[j+1]=rgba[j+2]=75+.6*(.3*rgba[j]+.59*rgba[j+1]+.11*rgba[j+2]);
  b.putImageData(pixels,0,0)
 }
 if(look==='ship'){known.set(source,figure);return figure} // корабль с приказом: серый, без каймы
 const [tile,c]=layer();
 for(let n=0;n<12;n++)c.drawImage(shape,r*Math.cos(n*Math.PI/6),r*Math.sin(n*Math.PI/6));
 c.drawImage(figure,0,0);known.set(source,tile);return tile
}
// Прямоугольник картинки: [левый край, верх, ширина, высота].
function box(s){
 const {image}=imageOf(s),{K}=live;
 if(s.kind==='fleet'){
  const w=SHIP_WIDTH*S,h=w*image.height/image.width;
  return [s.berth[0]*S-w/2,s.berth[1]*S*K-h*.87,w,h]
 }
 const h=s.small?.8*S:.98*S,w=h*image.width/image.height;
 return [(s.x+(s.y&1)/2+.5+s.dx)*S-w/2,(s.y+.5)*S*K+.27*S-h,w,h]
}
function base(x,y,color){ // подставка
 ctx.beginPath();ctx.ellipse(x,y,.25*S,.1*S,0,0,7);
 ctx.lineWidth=4;ctx.strokeStyle='#1c1710';ctx.stroke();
 ctx.lineWidth=2;ctx.strokeStyle='#fff8e4';ctx.stroke();
 ctx.fillStyle=color;ctx.fill()
}
function draw(s){
 const [x,y,w,h]=box(s),{zoom,dpr}=live,image=spriteAt(imageOf(s),w*zoom*dpr);
 if(s.kind==='fleet'){ctx.drawImage(s.ordered?edged(image,'ship'):image,x,y,w,h);return}
 base(x+w/2,y+h-.04*S,s.color);
 const tile=edged(image,s.ordered?'grey':'plain'),gx=w*(tile.width/image.width-1)/2,gy=h*(tile.height/image.height-1)/2;
 ctx.drawImage(tile,x-gx,y-gy,w+2*gx,h+2*gy)
}
return {shown,box,draw};
}
