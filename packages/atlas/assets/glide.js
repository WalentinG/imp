'use strict';
// Движение карты: готовая картинка с запасом по краям едет целиком, полный кадр рисуется, когда запас кончился или карта встала.
// Без запаса (margin=0, редактор) каждый сдвиг — полный кадр, как раньше.
let margin=0; // точек экрана с каждой стороны; кратно 4, чтобы и при дробной плотности картинка ложилась точка в точку
let frameBox=canvas; // окно карты на странице: канвы с запасом больше него
let picture=null; // {cx,cy,zoom,w,h,dpr} — при какой камере нарисованы канвы; x,y,k — где они сейчас лежат
let dirty=true,paintCount=0,resting=0;
const REST=160; // мс без движения — карта встала
// Картинка нарисована при текущей камере: w×h — её размер вместе с запасом.
function painted(w,h){
 paintCount++;dirty=false;
 picture={cx,cy,zoom,w,h,dpr};
 if(margin)lay(-margin,-margin,1)
}
function lay(x,y,k){
 Object.assign(picture,{x,y,k});
 for(const c of [ground,canvas])c.style.transform='translate('+x+'px,'+y+'px) scale('+k+')'
}
// Подвинуть готовую картинку под камеру; false — она окно уже не закрывает или слишком растянута.
function glide(){
 if(!margin||!picture||picture.dpr!==dpr)return false;
 picture.cx=nearTurn(picture.cx,cx); // камера прошла круг — картинка та же
 const k=zoom/picture.zoom,{w,h}=picture;
 if(k<.75||k>1.5)return false;
 let x=viewW/2-(cx-picture.cx)*zoom-w/2*k,y=viewH/2-(cy-picture.cy)*zoom-h/2*k;
 if(k===1){x=Math.round(x*dpr)/dpr;y=Math.round(y*dpr)/dpr} // точка в точку, без размытия
 if(x>0||y>0||x+w*k<viewW||y+h*k<viewH)return false;
 lay(x,y,k);return true
}
// Камера сдвинулась, содержимое прежнее.
function moved(){
 if(!margin){invalidate();return}
 schedule();clearTimeout(resting);resting=setTimeout(rest,REST)
}
// Карта встала: растянутая картинка или половина запаса — рисуем заново; иначе камера ложится на точки картинки.
function rest(){
 if(!viewW||!picture||dirty)return;
 const {x,y,k,w,h}=picture,left=Math.min(-x,-y,x+w*k-viewW,y+h*k-viewH);
 if(k!==1||left<margin/2){invalidate();return}
 cx=picture.cx+(viewW/2-w/2-x)/zoom;cy=picture.cy+(viewH/2-h/2-y)/zoom
}
// Где в окне угол клетки 0,0: по картинке, чтобы слой хозяина страницы не расходился с ней и на полточки.
function corner(){
 if(!margin)return {left:viewW/2-cx*zoom,top:viewH/2-cy*zoom,cell:S*zoom};
 const {x,y,k,w,h}=picture;
 return {left:x+(w/2-picture.cx*picture.zoom)*k,top:y+(h/2-picture.cy*picture.zoom)*k,cell:S*picture.zoom*k}
}
