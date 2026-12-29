'use strict';
// Карта без редактора: вход для экрана игры. Собирается в dist/map.js, на странице нужны канвы #land и #map.
// openMap({onCell}) один раз готовит картинки и касания; дальше open — мир партии, show — снимок viewFor, look — камера на клетку.
// onHover — клетка под курсором мыши или null; ship в ней и в onCell — флот, чей корабль нарисован здесь на воде.
// who там же — отряд или полк ('army'), в чью фигуру попали: она выходит за свою клетку, а полк стоит левее города.
// spare — запас картинки за краями окна, точек: с ним карта едет готовой картинкой; окно карты тогда — родитель канв, лишнее он обрезает.
async function openMap({onCell=()=>{},onHover,onView,spare=0,frame=true,validateRoad=()=>false,onRoadOrder=()=>{}}={}){
 let engineer=null,pending=null
 // Режим дороги снят; кадр нужен, только если был нарисован её предпросмотр.
 function cancel(){const shown=roadPreview;engineer=pending=roadPreview=null;if(shown)invalidate()}
 function order(x,y){
  const unit=engineer
  const next=roadOrder(unit,x,y,active.board||{})
  return next&&validateRoad(next)===true?next:null
 }
 // Корабль стоит рядом со своей клеткой, поэтому его ищем по картинке; над сушей главнее клетка.
 function shipUnder(e,[x,y]){
  return '~?'.includes(active.grid.cells[y][x])?onTurns(e,(u,v)=>signs.shipAt(u,v)):null
 }
 const onMap=e=>{const [px,py]=onCanvas(e.x,e.y);return [cx+(px-viewW/2)/zoom,cy+(py-viewH/2)/zoom]};
 // По кругу точка окна бывает за краем карты: фигуру ищем и на круг левее, и на круг правее.
 function onTurns(e,find){
  const [u,v]=onMap(e),wide=turn();
  return find(u,v)||wide&&(find(u-wide,v)||find(u+wide,v))||null
 }
 // Пальцу — запас вокруг фигуры.
 const whoUnder=e=>onTurns(e,(u,v)=>signs.figureAt(u,v,e.pointerType==='mouse'?0:6/zoom));
 let over='';
 function hovered(e){
  const cell=active&&e&&cellAt(e),ship=cell&&shipUnder(e,cell),who=cell&&!ship?whoUnder(e):null,now=cell?[cell,ship?.x,ship?.y,who?.x,who?.y,who?.kind].join('/'):'';
  if(now===over)return;
  over=now;onHover(cell?{x:cell[0],y:cell[1],ship,who}:null)
 }
 await initialize();
 const outline=createOutline({live,randomField});
 if(spare){
  margin=spare;frameBox=canvas.parentElement;
  for(const c of [ground,canvas])Object.assign(c.style,{inset:'0 auto auto 0',transformOrigin:'0 0',willChange:'transform'})
 }
 bindPointer({touchpad:true,tap:e=>{
  const cell=active&&cellAt(e);
  if(!cell)return;
  if(frame){hover=cell;invalidate()} // подсвечена последняя клетка, которой коснулись
  const [x,y]=cell;
  if(engineer!==null){
   const next=order(x,y)
   if(!next){pending=roadPreview=null;invalidate();return}
   if(pending?.x===x&&pending?.y===y){cancel();onRoadOrder(next);return}
   pending=next;previewRoad(engineer,x,y);invalidate();return
  }
  const ship=shipUnder(e,cell),who=ship?null:whoUnder(e)
  onCell({x,y,...areaOf(active,x,y),...(ship&&{ship}),...(who&&{who})})
 },...(onHover?{hover:e=>{if(e.pointerType==='mouse')hovered(e)}}:{})});
 if(onHover)canvas.onpointerleave=()=>hovered(null);
 // Размер канвы на странице поменялся: левый верхний угол карты остаётся на месте, кадр рисуется сразу — без мигания.
 // У скрытой канвы размера нет: карта ждёт показа и возвращается той же.
 // Где на канве угол клетки 0,0 и сколько точек в клетке.
 if(onView)onFrame=()=>onView(corner());
 let sized=false;
 function fit(){
  const w=frameBox.clientWidth,h=frameBox.clientHeight,ratio=Math.min(devicePixelRatio,2);
  if(!active||!w||!h||sized&&w===viewW&&h===viewH&&ratio===dpr)return;
  if(sized){cx+=(w-viewW)/2/zoom;cy+=(h-viewH)/2/zoom}
  sized=true;resize(w,h);draw()
 }
 new ResizeObserver(fit).observe(frameBox);
 addEventListener('resize',fit);
 return {
  open(grid,{keepView=false}={}){
   const next=generateWorld(grid);
   engineer=pending=roadPreview=null;if(!keepView)hover=null;
   install(next);
   if(!keepView){cx=(W+.5)*S/2;cy=H*S*K/2;zoom=1}
   if(!sized)resize(); // канва ещё скрыта: размер до первого показа — окно
   fit();invalidate()
  },
  show(board){cancel();setBoard(active,board);schedule()}, // что перерисовать, решает кадр: marks.js
  selectEngineer({id,x,y,owner}={}){
   // viewFor intentionally strips unit IDs; the host owns the order's ID.
   const u=active.board?.units?.find(u=>u.x===x&&u.y===y&&u.owner===owner&&u.kind==='engineer')
   if(!u||typeof id!=='string'||!id)return false
   cancel();engineer={...u,id};return true
  },
  cancelRoad:cancel,
  look(x,y,scale=zoom){cx=(x+shift(y)+.5)*S;cy=(y+.5)*S*K;if(scale===zoom)moved();else{zoom=scale;invalidate()}},
  // Камера, какой её сообщает onView: для плавного переезда, который ведёт хозяин. Масштаб меняется, как при щипке, — без полного кадра на каждый шаг.
  camera({left,top,cell}){zoom=cell/S;cx=(viewW/2-left)/zoom;cy=(viewH/2-top)/zoom;moved()},
  // Перед отъездом: нарисовать сразу кадр цели и показать его растянутым, — тогда по пути рисовать нечего. false — нынешнее место он не закроет.
  ready:foresee,
  zoomBy(k){scaleAt(viewW/2,viewH/2,k);invalidate()},
  color:owner=>active?.board&&ownerColors(active).get(owner)||null,
  // Клетка целиком в кадре: камера сдвигается ровно настолько, насколько та вышла за край.
  reveal(x,y){
   fit();
   const into=(from,to,c,half)=>to-c>half?to-half:from-c<-half?from+half:c;
   const left=nearTurn((x+shift(y)+.5)*S,cx)-S/2,top=y*S*K,gap=4/zoom;
   const [x0,y0]=[cx,cy];
   cx=into(left-gap,left+S+gap,cx,viewW/2/zoom);cy=into(top-gap,top+S*K+gap,cy,viewH/2/zoom);
   if(cx!==x0||cy!==y0)moved() // клетка и так видна — кадр прежний
  },
  // Выбранный отряд ({x,y,owner,kind}) или флот (kind:'fleet') крупно и с сиянием — для слоя страницы; карта при этом не перерисовывается.
  // look: {grow,glow} — во сколько раз крупнее и светится ли.
  portrait:(at,look)=>active?.board?signs.portrait(at,look):null,
  // Работающий отряд (units.pose:'work') на карте не нарисован: его кадры, четыре таких же картинки, меняет слой страницы. Не работает, нет кадров или издали — null.
  frames:(at,glow)=>active?.board?signs.frames(at,glow):null,
  // Найденная руда на карте: [{ore,x,y,width}], середина и ширина рисунка в клетках при этом масштабе.
  finds:()=>active?.board?signs.finds():[],
  // Где стоит фигура: {x,y,rx,ry,flat} в клетках; издали — круг знака (flat:false).
  foot:at=>active?.board?signs.foot(at):null,
  // Тот же отряд на другой клетке, обычно там, откуда уходит: картинка и foot.
  ghost:(at,from,look)=>active?.board?signs.ghost(at,from,look):null,
  // Сияние вокруг города на клетке, того же размера; города нет — null.
  townGlow(x,y){
   const o=objects?.find(o=>o.layer===4&&o.cell?.[0]===x&&o.cell[1]===y&&towns.TOWN[o.sprite.name]);
   return o?signs.townGlow(o,towns.TOWN[o.sprite.name]):null
  },
  // Тончайшая кайма вокруг домиков клетки; постройки нет — null.
  houseGlow(x,y){
   const row=active?.board&&houseRows.find(r=>r.cell[0]===x&&r.cell[1]===y);
   return row?figures.houseGlow(row.sites):null
  },
  // Контур клеток [{x,y}] линией границ: строка пути SVG в клетках.
  outline:cells=>active?outline(cells):'',
  buildCount:()=>landBuilds,
  // Сколько полных кадров нарисовано: сдвиг карты, приказ отряду и выбор отряда его не растят.
  paintCount:()=>paintCount,
  // Сколько раз картинка дорисована частями: полосы при сдвиге и изменившиеся места после снимка.
  patchCount:()=>patchCount
 }
}
