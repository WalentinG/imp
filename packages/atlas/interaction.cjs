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
const code=['portugal','farmland','world','scene','wheat','render','editor'].map(n=>fs.readFileSync('assets/'+n+'.js','utf8')).join('\n');
new Function('createCanvas','assert','innerWidth','innerHeight','window','devicePixelRatio','matchMedia','Path2D','document','requestAnimationFrame',code.split('if(!gl)get')[0]+`
images=Array.from({length:87},()=>createCanvas(10,10));
const sources=images.map(()=>[.5,.8]);
bind();
// A route across a farm must share junctions and avoid the crop interior.
{
 const land=active.land, roads=structuredClone(active.grid.roads||[])
 for(const edge of [[4,5,4,6],[4,6,4,7]])setRoad(active,...edge)
 refreshGame()
 const [a,b]=tracks.slice(-2),pen=createCanvas(1,1).getContext('2d')
 assert.equal(tracks.length,roads.length+2)
 pen.lineWidth=1
 for(const o of naturalSprites.filter(t=>t.id===-2)){
  for(const track of [a,b])assert.ok(!pen.isPointInStroke(track,o.u,o.v))
 }
 for(const edge of [[4,5,4,6],[4,6,4,7]])setRoad(active,...edge,false)
 refreshGame()
 assert.equal(tracks.length,roads.length)
 assert.equal(active.land,land)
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
selectBrush(9);click(3,3);assert.equal(active.grid.cells[3][3],'M');
toggle.onclick();assert(showGrid);toggle.onclick();assert(labels);toggle.onclick();assert(!showGrid);
for(let i=0;i<13;i++){
 const g=sampleScene(i),a=generateWorld(g);assert.deepEqual(a,generateWorld(g));
 const b=updateCell(a,4,3,'M');assert.deepEqual(b,generateWorld(b.grid));
}
console.log('passed');
`)(createCanvas,assert,innerWidth,innerHeight,window,devicePixelRatio,matchMedia,Path2D,document,requestAnimationFrame);
