const fs=require('fs'),assert=require('node:assert/strict'),{createCanvas,Path2D}=require('@napi-rs/canvas');
const innerWidth=390,innerHeight=844,window={},devicePixelRatio=2;
const matchMedia=()=>({matches:true});
const canvas=createCanvas(390,844);
canvas.setPointerCapture=()=>{};
function element(){
 return {value:'0',children:[],setAttribute(k,v){this[k]=v},append(...a){this.children.push(...a)},querySelectorAll(){return this.children},blur(){}};
}
const elements={'#map':canvas,'#land':{getContext(){return glMock}},input:{...element(),value:'Portugal'}};
const glMock=new Proxy({},{get:()=>()=>true});
const document={querySelector:s=>elements[s]??=element(),createElement:s=>s==='canvas'?createCanvas(96,96):element()};
function requestAnimationFrame(fn){if(fn.name!=="draw")fn()}
const code=[...fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)">/g)].map(m=>m[1]).filter(f=>!f.endsWith('sprite-data.js')).map(n=>fs.readFileSync(n,'utf8')).join('\n');
new Function('spriteRows','createCanvas','assert','innerWidth','innerHeight','window','devicePixelRatio','matchMedia','Path2D','document','requestAnimationFrame',code.split('if(!gl)get')[0]+`
registerSprites(spriteRows);
for(const s of Object.values(sprite)){s.image=createCanvas(10,10);s.anchor=[.5,.8]}
bind();
// A route across a farm must share junctions and avoid the crop interior.
{
 const land=active.land, roads=structuredClone(active.grid.roads||[])
 const herd=()=>objects.filter(o=>o.pasture).map(o=>[o.id,o.u,o.v])
 const beforeRoad=herd(), beforeObjects=objects.slice()
 const untouched=beforeObjects.filter(o=>o.cell&&o.cell[1]<2&&o.layer<3)
 for(const edge of [[4,5,4,6],[4,6,4,7]])setRoad(active,...edge)
 refreshGame()
 const [a,b]=tracks.slice(-2),pen=createCanvas(1,1).getContext('2d')
 assert.equal(tracks.length,roads.length+2)
 assert.deepEqual(a.points.at(-1),b.points[0])
 assert(untouched.every(o=>objects.includes(o)),'distant sprites changed')
 assert(objects.some(o=>o.id===-2&&o.roads?.length),'no affected field')
 assert.equal(herd().length,beforeRoad.length)
 pen.lineWidth=5.4
 for(const o of objects.filter(o=>o.pasture))for(const path of [a,b]){
  assert.ok(!pen.isPointInStroke(path,o.u,o.v),"livestock on road")
 }
 pen.lineWidth=1
 for(const o of naturalSprites.filter(t=>t.id===-2)){
  for(const track of [a,b])assert.ok(!pen.isPointInStroke(track,o.u,o.v))
 }
 for(const edge of [[4,5,4,6],[4,6,4,7]])setRoad(active,...edge,false)
 refreshGame()
 assert.equal(tracks.length,roads.length)
 assert.deepEqual(herd(),beforeRoad)
 assert.equal(active.land,land)
 assert(untouched.every(o=>objects.includes(o)))
}
function click(i,j){
 const e={type:'pointerup',x:195+((i+.5+shift(j))*S-cx)*zoom,y:422+((j+.5)*S*K-cy)*zoom,pointerType:'touch',button:0,pointerId:1};
 canvas.onpointerdown(e);canvas.onpointerup(e)
}
const gen=landBuilds;selectBrush(2);get('#level').value='4';click(5,4);assert.equal(active.grid.levels['5,4'],4);assert.equal(landBuilds,gen);get('#undo').onclick();assert.equal(active.grid.levels['5,4'],1);get('#level').value='0';
selectBrush(15); click(4,2);click(1,1);
assert.deepEqual(active.grid.cells,reference.cells);
assert.equal(active.grid.units[2].kind,'wood');assert.equal(active.grid.units[2].x,1);
get('#undo').onclick();assert.deepEqual(active.grid.units,demoUnits);
// Клик в режиме «Двигать» меняет уровень клетки по кругу.
{
 selectBrush(-1);
 const land=active.land,builds=landBuilds,level=(x,y)=>active.grid.levels[x+','+y]??0;
 const cycle=(x,y,n)=>Array.from({length:n},()=>{click(x,y);return level(x,y)});
 const at=(i,j,dx=0,type='pointerup',button=0,pointerId=1)=>({type,x:195+((i+.5+shift(j))*S-cx)*zoom+dx,y:422+((j+.5)*S*K-cy)*zoom,pointerType:'mouse',button,pointerId});
 const set=(x,y,n)=>{setBuilding(active,x,y,n);invalidate()};
 assert.equal(level(5,4),1);
 assert.deepEqual(cycle(5,4,5),[2,3,4,0,1]);
 for(const n of [0,4,3,2,1]){get('#undo').onclick();assert.equal(level(5,4),n)}
 // Кустарник, а затем та же клетка как конный выгон.
 const cells=active.grid.cells.slice();
 for(const c of ['s','r']){
  put(active.grid,1,3,c);
  assert.deepEqual(cycle(1,3,3),[1,0,1]);
  set(1,3,3);assert.deepEqual(cycle(1,3,1),[0])
 }
 active.grid.cells=cells;
 const before=structuredClone(active.grid),steps=undoStack.length;
 const same=()=>{assert.deepEqual(active.grid,before);assert.equal(undoStack.length,steps)};
 assert.equal(active.grid.cells[0][0],'~');assert.equal(active.grid.cells[4][4],'.');assert.equal(active.grid.cells[1][9],'?');
 click(0,0);click(4,4);click(9,1);click(-2,3);same();
 // Перетаскивание, в том числе с возвратом в точку нажатия.
 const view=[cx,cy,zoom];
 const reset=()=>{[cx,cy,zoom]=view};
 for(const back of [false,true]){
  const down=at(5,4),far=at(5,4,40),up=back?down:far;
  canvas.onpointerdown(down);canvas.onpointermove(far);if(back)canvas.onpointermove(up);canvas.onpointerup(up);same();reset()
 }
 // Правая кнопка, pointercancel, два пальца.
 canvas.onpointerdown(at(5,4,0,'pointerdown',2));canvas.onpointerup(at(5,4,0,'pointerup',2));same();
 canvas.onpointerdown(at(5,4));canvas.onpointercancel(at(5,4,0,'pointercancel'));same();
 canvas.onpointerdown(at(5,4));canvas.onpointerdown(at(5,4,30,'pointerdown',0,2));
 canvas.onpointerup(at(5,4,30,'pointerup',0,2));canvas.onpointerup(at(5,4));same();
 for(diagnostic of [1,2]){click(5,4);same()}
 diagnostic=0;
 // Дрожание до 6 пикселей остаётся кликом.
 canvas.onpointerdown(at(5,4));const shaky=at(5,4,6);canvas.onpointermove(shaky);canvas.onpointerup(shaky);
 assert.equal(level(5,4),2);get('#undo').onclick();same();
 // Наведение подсвечивает клетку, но ничего не меняет. Касание не подсвечивает.
 canvas.onpointermove(at(5,4));assert.deepEqual(hover,[5,4]);
 canvas.onpointermove(at(-2,3));assert.equal(hover,null);
 canvas.onpointermove(at(5,4));canvas.onpointerleave();assert.equal(hover,null);
 canvas.onpointermove({...at(5,4),pointerType:'touch'});assert.equal(hover,null);same();
 assert.equal(active.land,land);assert.equal(landBuilds,builds)
}
// Editor: two taps to preview/confirm, move one neighbour, extend and undo.
{
 const before=structuredClone(active.grid),land=active.land,builds=landBuilds
 selectBrush(17);click(4,3);click(4,4)
 assert(roadPreview);assert.deepEqual(active.grid,before)
 click(4,4);assert.equal(active.grid.roads.length,1)
 assert(active.grid.units.some(u=>u.kind==='farm'&&u.x===4&&u.y===4))
 click(3,4);click(3,4);assert.equal(active.grid.roads.length,2)
 assert.equal(active.land,land);assert.equal(landBuilds,builds)
 get('#undo').onclick();get('#undo').onclick();assert.deepEqual(active.grid,before)
 selectBrush(-1)
}
// Free road brush remains usable after clearing the map without units.
{
 const before=structuredClone(active.grid)
 get('#clear').onclick();assert.equal(active.grid.units?.length??0,0)
 const land=active.land,builds=landBuilds
 get('#road').onclick();assert.equal(brush,ROAD_BRUSH);assert.equal(get('#road')['aria-pressed'],true)
 click(4,3);assert.deepEqual(roadStart,[4,3]);assert.equal(active.grid.roads?.length??0,0)
 click(4,4);click(5,4);assert.deepEqual(active.grid.roads,[[4,3,4,4],[4,4,5,4]])
 click(4,4);assert.equal(active.grid.roads.length,2) // travel along existing edge
 click(4,4);assert.equal(roadStart,null)
 click(1,1);click(7,1);assert.equal(active.grid.roads.length,2) // not neighbours
 assert.deepEqual(roadStart,[7,1])
 put(active.grid,8,1,'~');click(8,1);assert.deepEqual(roadStart,[7,1]);put(active.grid,8,1,'.')
 assert.equal(active.grid.units?.length??0,0);assert.equal(active.land,land);assert.equal(landBuilds,builds)
 get('#undo').onclick();assert.equal(active.grid.roads.length,1);assert.equal(roadStart,null)
 get('#undo').onclick();assert.equal(active.grid.roads?.length??0,0)
 get('#undo').onclick();assert.deepEqual(active.grid,before)
 selectBrush(-1);assert.equal(get('#road')['aria-pressed'],false)
}
selectBrush(9);click(3,3);assert.equal(active.grid.cells[3][3],'M');
toggle.onclick();assert(showGrid);toggle.onclick();assert(labels);toggle.onclick();assert(!showGrid);
for(let i=0;i<13;i++){
 const g=sampleScene(i),a=generateWorld(g);assert.deepEqual(a,generateWorld(g));
 const b=updateCell(a,4,3,'M');assert.deepEqual(b,generateWorld(b.grid));
}
console.log('passed');
`)(JSON.parse(fs.readFileSync('assets/sprites.json','utf8')),createCanvas,assert,innerWidth,innerHeight,window,devicePixelRatio,matchMedia,Path2D,document,requestAnimationFrame);
