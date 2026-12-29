'use strict';
// Движение карты: готовая картинка с запасом по краям едет целиком; ушла камера от её середины — открывшиеся полосы дорисовывает patch.js.
// Полный кадр — при смене масштаба, размера и мира. Без запаса (margin=0, редактор) каждый сдвиг — полный кадр, как раньше.
let margin=0; // точек экрана с каждой стороны; кратно 4, чтобы и при дробной плотности картинка ложилась точка в точку
let frameBox=canvas; // окно карты на странице: канвы с запасом больше него
let picture=null; // {cx,cy,zoom,w,h,dpr} — при какой камере нарисованы канвы; x,y,k — где они сейчас лежат
let dirty=true,paintCount=0,resting=0;
const REST=160; // мс без движения — карта встала
// Карта по кругу (edgeX сетки): ширина круга в точках рисунка; у плоской карты — 0.
const turn=()=>active.grid.edgeX==='wrap'?W*S:0;
// Из всех копий точки u по кругу — ближайшая к v.
const nearTurn=(u,v)=>turn()?u+Math.round((v-u)/turn())*turn():u;
// По кругу весь мир виден не больше одного раза: мельче этого масштаба нет.
const least=()=>turn()?viewW/turn():0;
// Сдвиги копий карты, которые видны в окне шириной w: у плоской карты она одна.
function copies(w){
 const wide=turn();if(!wide)return [0];
 const half=w/2/zoom+3*S,first=Math.floor((cx-half)/wide),last=Math.floor((cx+half)/wide);
 return Array.from({length:last-first+1},(_,n)=>(first+n)*wide)
}
// Перед полным кадром камера встаёт на целую точку канвы: дальше картинка ходит по целым точкам и после любых сдвигов совпадает с полным кадром.
function settle(){const q=zoom*dpr;cx=Math.round(cx*q)/q;cy=Math.round(cy*q)/q}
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
 if(!margin||!picture||picture.dpr!==dpr&&!picture.coarse)return false; // грубый кадр жеста годится, пока карта не встала
 picture.cx=nearTurn(picture.cx,cx); // камера прошла круг — картинка та же
 const k=zoom/picture.zoom,{w,h}=picture;
 if(k<.75||k>1.5)return false;
 let x=viewW/2-(cx-picture.cx)*zoom-w/2*k,y=viewH/2-(cy-picture.cy)*zoom-h/2*k;
 if(k===1){x=Math.round(x*dpr)/dpr;y=Math.round(y*dpr)/dpr} // точка в точку, без размытия
 if(x>0||y>0||x+w*k<viewW||y+h*k<viewH)return false;
 lay(x,y,k);return true
}
// Масштаб меняется, а картинка окно уже не закрывает. Новая рисуется не под точный размер, а на ступени масштаба (шаг 2^(1/4))
// по ходу жеста: отдаляют — на одну-две ступени мельче, и растянутая она закрывает окно ещё долго; приближают — на ступень крупнее.
// Пока масштаб меняется, картинку всё равно растягивает страница, поэтому плотность у неё не выше COARSE: кадр дешевле вдвое-втрое.
// Точный кадр в полной плотности рисует rest, когда карта встала.
const STAGES=4,COARSE=1; // ступеней на удвоение масштаба; точек канвы в точке экрана у кадра жеста
function stageFrame(){
 if(!margin||!picture||picture.zoom===zoom){fullFrame();return} // прыжок камеры: кадр как есть
 const exact=zoom,sharp=dpr,n=Math.log2(zoom)*STAGES+1e-9;
 const stage=2**((zoom<picture.zoom?Math.floor(n)-1:Math.ceil(n))/STAGES),k=zoom/stage;
 // Сжатая картинка обязана закрыть окно, и с запасом: масштаб идёт вокруг курсора, а он не в середине.
 const tight=1.05*Math.max(.75,viewW/(viewW+2*margin),viewH/(viewH+2*margin));
 if(k>=tight&&k<=1.5&&stage>=Math.max(.1,least())&&stage<=8)zoom=stage;
 dpr=Math.min(dpr,COARSE);
 fullFrame();picture.coarse=dpr!==sharp;
 zoom=exact;dpr=sharp;
 if(!glide())fullFrame()
}
// Кадр цели до отъезда: карта ещё стоит, и работа не видна, а дальше едет готовая картинка. Годится, когда цель мельче и нынешнее окно в неё входит.
function foresee({left,top,cell}){
 if(!margin||!viewW)return false;
 const keep=[cx,cy,zoom],to=Math.max(cell/S,least()),k=zoom/to;
 const u=nearTurn((viewW/2-left)*S/cell,cx),v=(viewH/2-top)*S/cell;
 const fits=(c,at,view)=>Math.abs(c-at)*zoom+view/2+2<=(view/2+margin)*k;
 if(k<1||k>1.5||!fits(u,cx,viewW)||!fits(v,cy,viewH))return false;
 clearTimeout(resting);
 [cx,cy,zoom]=[u,v,to];fullFrame();
 [cx,cy,zoom]=keep;return glide()
}
// Камера сдвинулась, содержимое прежнее.
function moved(){
 if(!margin){invalidate();return}
 schedule();clearTimeout(resting);resting=setTimeout(rest,REST)
}
// Карта встала: растянутая или грубая картинка рисуется заново; иначе запас дорисовывается до полного и камера ложится на точки картинки.
function rest(){
 if(!viewW||!picture||dirty||sceneRevision!==active.revision)return;
 if(picture.k!==1||!follow()){invalidate();return}
 const {x,y,w,h}=picture;
 cx=picture.cx+(viewW/2-w/2-x)/zoom;cy=picture.cy+(viewH/2-h/2-y)/zoom;
 onFrame?.()
}
// Где в окне угол клетки 0,0: по картинке, чтобы слой хозяина страницы не расходился с ней и на полточки.
function corner(){
 if(!margin)return {left:viewW/2-cx*zoom,top:viewH/2-cy*zoom,cell:S*zoom};
 const {x,y,k,w,h}=picture;
 return {left:x+(w/2-picture.cx*picture.zoom)*k,top:y+(h/2-picture.cy*picture.zoom)*k,cell:S*picture.zoom*k}
}
