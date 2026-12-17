'use strict';
const get=s=>document.querySelector(s),palette=get('aside'),menu=get('details'),pan=get('#pan');
const narrow=()=>matchMedia('(max-width:940px)').matches;
const undoStack=[],field=get('input'),toggle=get('#grid');
let brush=-1,lastPoint=null,painting=false,origin=null,roadTarget=null;
const ROAD_BRUSH=18;
function remember(){
 undoStack.push({token:active.landToken,grid:structuredClone(active.grid),cx,cy,zoom,K});
 if(undoStack.length>24)undoStack.shift()
}
function selectBrush(id){
 if(id!==-1&&diagnostic){diagnostic=0;invalidate()}
 brush=id;origin=null;roadTarget=null;roadPreview=null;roadStart=null;invalidate();pan.setAttribute('aria-pressed',id===-1);
 get('#road').setAttribute('aria-pressed',id===ROAD_BRUSH);
 get('#brushes').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',id===i));
 if(narrow())palette.hidden=true
}
function loadGrid(g){
 diagnostic=0;
 const next=generateWorld(g);
 hover=null;
 if(active)remember();install(next);field.value=String(g.seed);
 const offset=narrow()?0:206;
 zoom=W<=12?Math.min((innerWidth-offset-10)/((W+.5)*S),(innerHeight-142)/(H*S*K)):1.6;
 cx=(W<=12?W/2+.25:world.cities[0]?.x??W/2)*S-offset/(2*zoom);
 cy=(W<=12?H/2:world.cities[0]?.y??H/2)*S*K;
 menu.open=false;selectBrush(-1);invalidate()
}
// Подсветка клетки под курсором. У касания наведения нет.
function setHover(cell){
 if(String(cell)===String(hover))return;
 hover=cell;invalidate()
}
const hoverAt=e=>{
 const cell=e.pointerType==='touch'?null:cellAt(e),changed=String(cell)!==String(hover)
 setHover(cell)
 if(brush===17&&origin&&cell){previewRoad(origin,...cell);invalidate()}
 if(brush===ROAD_BRUSH&&changed){
  roadPreview=null;
  if(roadStart&&cell&&canDrawRoad(...roadStart,...cell,active.grid))
   previewRoad({x:roadStart[0],y:roadStart[1]},...cell)
  invalidate()
 }
};
// Клик в режиме «Двигать»: следующий уровень по кругу, после предела пусто.
function cycleLevel(p){
 const cell=diagnostic?null:cellAt(p);
 if(!cell)return;
 const [x,y]=cell,c=active.grid.cells[y][x];
 if('~.?'.includes(c))return;
 const level=active.grid.levels?.[x+','+y]??0,max='sr'.includes(c)?1:4;
 remember();setBuilding(active,x,y,level<max?level+1:0);invalidate()
}
// Free construction in the editor only. An edge is committed immediately;
// the next click extends it without adding or moving any game unit.
function paintRoad(x,y){
 const g=active.grid
 if('~?'.includes(g.cells[y][x]))return
 const start=roadStart
 roadPreview=null
 if(start&&start[0]===x&&start[1]===y)roadStart=null
 else{
  if(start&&canDrawRoad(...start,x,y,g)){
   remember();setRoad(active,...start,x,y)
  }
  roadStart=[x,y]
 }
 invalidate()
}
function paint(p){
 const cell=cellAt(p);
 if(!cell||lastPoint===cell.join())return;
 const [x,y]=cell;
 lastPoint=x+','+y;
 if(brush===ROAD_BRUSH){paintRoad(x,y);return}
 if(brush>=12&&painting)return;
 const g=structuredClone(active.grid),hit=t=>t.x===x&&t.y===y;
 if(brush===17){
  const engineer=g.units?.find(t=>hit(t)&&t.kind==='farm')
  if(!origin){if(engineer){origin=engineer;pan.textContent='Направление'}return}
  if(engineer){origin=engineer;roadTarget=null;roadPreview=null;return}
  if(!roadOrder({...origin,kind:'engineer'},x,y,g))return
  previewRoad(origin,x,y)
  if(roadTarget!==cell.join()){roadTarget=cell.join();pan.textContent='Подтвердить клетку';invalidate();return}
  remember();setRoad(active,origin.x,origin.y,x,y)
  // Editor simulation only; game screen submits an order and awaits viewFor.
  const units=g.units.filter(t=>t.x!==origin.x||t.y!==origin.y)
  if(!units.some(hit)){origin={...origin,x,y};active.grid.units=[...units,origin]}
  else origin=null
  roadPreview=null;roadTarget=null;pan.textContent=origin?'Направление':'Выбрать инженера';invalidate();return
 }
 if(brush===15&&!origin){origin=g.units?.find(hit);pan.textContent=origin?'Куда?':'Двигать';return}
 if(!painting){remember();painting=true}
 if(brush<11){
  const c=codes[brush],level=Math.min(limit(c),+get('#level').value);
  if(c===g.cells[y][x])setBuilding(active,x,y,level);
  else{put(g,x,y,c);(g.levels??={})[[x,y]]=level;install(generateWorld(g))}
 }else{
  if(brush===11){
   const a=g.towns??=[],i=a.findIndex(hit);
   if(i>=0)a.splice(i,1);else a.push({x,y,type:'town',name:cityNames[a.length]||'Город',province:parseInt(active.provinces[y][x],36)||1})
  }else{
   g.units=(g.units||[]).filter(t=>!hit(t)&&!(origin&&t.x===origin.x&&t.y===origin.y));
   if(brush!==16)g.units.push({x,y,kind:origin?.kind||['wood','farm','scout'][brush-12]});
   origin=null;pan.textContent='Двигать'
  }
  active.grid=g;active.crossings=capitalCrossings(active,g.cellSize??128);active.revision++;
 }
 invalidate()
}
function bind(){
 const icons=['tex-deep','tex-meadow','field-a','cow-a','sheep-a','horses','shrubs','oaks-dense','rock','massif-a','shrubs','town','unit-builder','unit-engineer','unit-explorer','unit-explorer','unit-explorer'];
 [...types,'Город ±','Лесоруб','Земледелец','Разведчик','Переместить','Убрать фигуру','Дорога инженером'].forEach((name,id)=>{
  const b=document.createElement('button'),icon=document.createElement('img'),img=sprite[icons[id]||'unit-engineer'].image;
  icon.src=img.src||img.toDataURL();icon.alt='';b.append(icon,name);b.onclick=()=>{pan.textContent='Двигать';selectBrush(id)};get('#brushes').append(b)
 });
 function button(name,fn){const b=document.createElement('button');b.textContent=name;b.onclick=fn;menu.append(b)}
 button('Португалия · 1502',()=>loadGrid(portugalGrid()));
 for(const [mode,label] of ['Карта с объектами','Рельеф без объектов','Карта освещения'].entries()){
  button(label,()=>{diagnostic=mode;menu.open=false;selectBrush(-1);invalidate()})
 }
 button('Лиссабон · хозяйство 1 ↔ 4',()=>{
  if(active.grid.cells[4]?.[5]!=='g'||!active.grid.towns?.some(t=>t.type==='capital'&&t.x===4&&t.y===4))return loadGrid(portugalGrid())
  diagnostic=0;remember();setBuilding(active,5,4,active.grid.levels?.['5,4']===4?1:4);menu.open=false;invalidate()
 })
 button('Открыть Grid JSON',()=>{
  const f=document.createElement('input');f.type='file';f.accept='.json,application/json';
  f.onchange=async()=>{try{const input=readGrid(JSON.parse(await f.files[0].text()));if(input.edgeY==null&&input.cells.some(row=>row.includes('?')))input.edgeY='continue';loadGrid(input)}catch(e){alert(e.message)}};f.click()
 });
 button('Сохранить Grid JSON',()=>{
  const a=document.createElement('a');a.download='Grid-'+active.grid.seed+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(active.grid,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 });
 button('Разметка провинций',()=>{
  provinceView=!provinceView;menu.open=false;
  if(provinceView){showBorders=true;labels=showGrid=false;toggle.textContent='Сетка';toggle.setAttribute('aria-pressed',false)}
  invalidate()
 });
 button('Границы вкл / выкл',()=>{showBorders=!showBorders;invalidate()});
 button('45° / квадратная сетка',()=>{const k=K;K=k===1?Math.SQRT1_2:1;cy*=K/k;install(active);invalidate()});
 scenes.forEach((name,id)=>button(name,()=>loadGrid(sampleScene(id>=9?id+1:id))));
 get('#paletteToggle').onclick=()=>{palette.hidden=!palette.hidden;menu.open=false};
 menu.ontoggle=()=>{if(menu.open&&narrow())palette.hidden=true};
 get('#road').onclick=()=>{pan.textContent='Двигать';selectBrush(brush===ROAD_BRUSH?-1:ROAD_BRUSH)};
 pan.onclick=()=>{pan.textContent='Двигать';selectBrush(-1)};
 toggle.onclick=()=>{provinceView=false;labels=showGrid&&!labels;showGrid=labels||!showGrid;toggle.textContent=labels?'Коды':showGrid?'Линии':'Сетка';toggle.setAttribute('aria-pressed',showGrid);invalidate()};
 get('#random').onclick=()=>loadGrid(randomInput(!field.value||+field.value===active.grid.seed?crypto.getRandomValues(new Uint32Array(1))[0]:Number(field.value)||1055));
 field.onkeydown=e=>{if(e.key==='Enter'&&Number.isFinite(+field.value)){field.blur();loadGrid(randomInput(+field.value))}};
 get('#clear').onclick=()=>loadGrid(emptyGrid(W,H,active.grid.seed));
 get('#undo').onclick=()=>{roadPreview=null;roadStart=null;roadTarget=null;origin=null;const t=undoStack.pop();if(!t)return;({cx,cy,zoom,K}=t);field.value=t.grid.seed;if(t.token===active.landToken&&active.projection===K){
  active.grid=t.grid;active.crossings=capitalCrossings(active,t.grid.cellSize??128);active.revision++
 }else install(generateWorld(t.grid));invalidate()};
 get('#plus').onclick=()=>scaleAt(innerWidth/2,innerHeight/2,1.3);
 get('#minus').onclick=()=>scaleAt(innerWidth/2,innerHeight/2,1/1.3);
 canvas.onpointerleave=()=>{setHover(null);if(brush===17||brush===ROAD_BRUSH){roadPreview=null;invalidate()}};
 bindPointer({
  tap:cycleLevel,hover:hoverAt,
  start(){menu.open=false;lastPoint=null},
  end(){painting=false;lastPoint=null},
  brush:{active:()=>brush>=0,stroke:e=>{if(brush<11)paint(e)},drop:paint}
 });
 palette.hidden=narrow();
 window.onresize=()=>{palette.hidden=narrow();resize()};
 dpr=1;loadGrid(portugalGrid());resize();
 // Ссылки для страниц: ?seed=N открывает случайный мир, ?view=proof ставит кадр эталона из proof.cjs.
 const query=new URLSearchParams(globalThis.location?.search??'');
 if(query.has('seed')){field.value=query.get('seed');loadGrid(randomInput(Number(field.value)||1055))}
 if(query.get('view')==='proof'){document.body.classList.add('proof');palette.hidden=true;cx=4.97*S;cy=4.06*S;zoom=2.25;invalidate()}
 get('#status').hidden=true;
}
if(!gl)get('#status').textContent='Для карты нужен WebGL 2';
else initialize().then(bind).catch(err=>{get('#status').textContent=err.message});
