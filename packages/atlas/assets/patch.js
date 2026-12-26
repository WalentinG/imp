'use strict';
// Частичный кадр: нарисованное сдвигается внутри канвы на целое число её точек, заново рисуются только открывшиеся полосы
// или изменившиеся места (marks.js). Слои те же, что у полного кадра, и под той же камерой — картинка выходит точка в точку той же.
const STEP=96; // точек экрана: дальше от середины картинки камера не уходит — полосы узкие и частые
const REACH=160; // единиц рисунка: дальше от своей опорной точки предмет не рисует ничего
const NAME_REACH=320; // точек экрана: половина самого длинного имени страны
const MOST=.6; // доля канвы: больше — дешевле полный кадр
let patchCount=0;
// Что рисовать: точка рисунка с запасом pad — в кадре w×h или, если заданы, в одном из прямоугольников rects (точки канвы).
function sight(w,h,rects){
 const boxes=(rects||[[0,0,w*dpr,h*dpr]]).map(([x0,y0,x1,y1])=>[cx+(x0/dpr-w/2)/zoom,cy+(y0/dpr-h/2)/zoom,cx+(x1/dpr-w/2)/zoom,cy+(y1/dpr-h/2)/zoom]);
 const visible=(u,v,pad=REACH)=>boxes.some(([x0,y0,x1,y1])=>u>x0-pad&&u<x1+pad&&v>y0-pad&&v<y1+pad);
 // То же для прямоугольника [x0,y0,x1,y1].
 visible.box=([a,b,c,d],pad=0)=>boxes.some(([x0,y0,x1,y1])=>c>x0-pad&&a<x1+pad&&d>y0-pad&&b<y1+pad);
 return visible
}
// Перерисовать прямоугольники канвы под камерой картинки. Края — по целым точкам: шва со старым рисунком нет.
function repaint(rects){
 const {w,h}=picture,keep=[cx,cy];
 [cx,cy]=[picture.cx,picture.cy];
 ctx.save();ctx.resetTransform();ctx.beginPath();
 for(const [x0,y0,x1,y1] of rects)ctx.rect(x0,y0,x1-x0,y1-y0);
 ctx.clip();ctx.clearRect(0,0,canvas.width,canvas.height);
 if(!diagnostic)cover(w,h,rects);
 ctx.restore();
 [cx,cy]=keep;patchCount++
}
// Картинка годится для частичного кадра: тот же масштаб и закрывает окно с запасом.
const patchable=()=>margin&&picture&&picture.dpr===dpr&&picture.zoom===zoom&&picture.w>=viewW+2*margin&&picture.h>=viewH+2*margin;
// Середина картинки — под камеру: нарисованное сдвинуть, открывшиеся полосы дорисовать, землю — заново. false — нужен полный кадр.
function follow(){
 if(!patchable())return false;
 picture.cx=nearTurn(picture.cx,cx);
 const q=zoom*dpr,nx=Math.round((cx-picture.cx)*q),ny=Math.round((cy-picture.cy)*q),{width,height}=canvas;
 if(!nx&&!ny){glide();return true}
 if(Math.abs(nx)*height+Math.abs(ny)*width>MOST*width*height)return false;
 ctx.save();ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='copy';ctx.imageSmoothingEnabled=false;
 ctx.drawImage(canvas,-nx,-ny);ctx.restore();
 picture.cx+=nx/q;picture.cy+=ny/q;
 const side=nx>0?[width-nx,0,width,height]:[0,0,-nx,height],edge=ny>0?[0,height-ny,width,height]:[0,0,width,-ny];
 repaint([...(nx?[side]:[]),...(ny?[edge]:[])]);
 const keep=[cx,cy];[cx,cy]=[picture.cx,picture.cy];land(picture.w,picture.h);[cx,cy]=keep;
 glide();return true
}
// Картинка под камерой: едет готовой, а ушла от середины дальше STEP или окно не закрывает — дорисовывается. false — нужен полный кадр.
function advance(){
 const covers=glide();
 if(covers&&(picture.k!==1||Math.max(Math.abs(picture.x+(picture.w-viewW)/2),Math.abs(picture.y+(picture.h-viewH)/2))<=STEP))return true;
 return follow()||covers
}
