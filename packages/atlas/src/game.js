// Игровые слои: постройки и уровни клеток, города, дороги, границы областей, отряды, порты и форты.
function position(w,x,y){
 if(!Number.isInteger(x)||!Number.isInteger(y)||!w.grid.cells[y]?.[x])throw RangeError('Клетка')
 return x+','+y
}
function setBuilding(w,x,y,level){
 const key=position(w,x,y)
 if(!Number.isInteger(level)||level<0||level>4)throw RangeError('Уровень 0–4')
 const levels=w.grid.levels??={}
 if(level)levels[key]=level
 else delete levels[key]
 w.revision++
 return w
}
function toggleSite(w,kind,x,y,value){
 position(w,x,y)
 const list=(w.grid[kind]||[]).filter(t=>t.x!==x||t.y!==y)
 if(value)list.push({...value,x,y})
 w.grid[kind]=list
 if(kind==='towns')w.crossings=capitalCrossings(w,w.grid.cellSize??128)
 w.revision++
 return w
}
function setCity(w,x,y,t){
 if(t&&(!['capital','town'].includes(t.type)||typeof t.name!=='string'))throw TypeError('Город')
 return toggleSite(w,'towns',x,y,t)
}
function setPort(w,x,y,on=true){return toggleSite(w,'ports',x,y,on)}
function setFort(w,x,y,on=true){return toggleSite(w,'forts',x,y,on)}
function setRoad(w,x,y,u,v,on=true){
 position(w,x,y);position(w,u,v)
 if(!neighbors(x,y).some(([i,j])=>i===u&&j===v))throw RangeError('Соседние клетки')
 const key=(a,b,c,d)=>[a+','+b,c+','+d].sort().join('/')
 const roads=(w.grid.roads||[]).filter(r=>key(...r)!==key(x,y,u,v))
 if(on)roads.push([x,y,u,v])
 w.grid.roads=roads
 w.revision++
 return w
}
// Снимок движка (viewFor) заменяет игровые слои целиком, землю не трогает.
// Отряды, корабли и остальное на клетках показывают знаки (signs.js) по world.board; g.units — фигуры редактора.
function setBoard(w,board){
 const g=w.grid
 w.board=structuredClone(board)
 g.levels={...w.board.levels}
 for(const layer of ['towns','roads','ports'])g[layer]=(w.board[layer]||[]).slice()
 g.units=[];g.forts=[]
 w.crossings=capitalCrossings(w,g.cellSize??128)
 w.revision++
 return w
}
// Область клетки: номер по сетке, владелец из последнего снимка движка. Море: {province:0,owner:null}.
function areaOf(w,x,y){
 position(w,x,y)
 const province=provinceNumber(w.grid.provinces?.[y][x])
 return {province,owner:w.board?.owners?.[province]??null}
}
// own(тип клетки, уровень) — имя своей картинки постройки, если она есть в таблице спрайтов.
function siteSprites(g,L,own){
 // Keep the original clearance in the ring of plots around city gates.
 const nearTown=(x,y)=>(g.towns||[]).some(t=>Math.abs(t.y-y)<=1&&Math.abs(t.x+shift(t.y)-x-shift(y))<=1)
 const result=[]
 function add(x,y,variant,scale,dx,dy,layer){
  result.push({cell:[x,y],variant,scale,x:(x+.5+shift(y)+dx)*L,y:(y+.5+dy)*L,ratio:1,layer})
 }
 for(const [key,n] of Object.entries(g.levels||{})){
  if(!n)continue
  const [x,y]=key.split(',').map(Number),custom=own?.(g.cells[y][x],n)
  if(custom&&g.cells[y][x]==='g'&&!nearTown(x,y)){
   add(x,y,custom,[0,.58,.69,.81,.94][n],.09,.23,3);continue
  }
  if(custom&&g.cells[y][x]==='g'){add(x,y,custom,.35+.115*n,.12,.23,3);continue}
  // Ширину прочих построек в клетках задаёт mapScale в sprites.json; у города они меньше, чтобы не закрыть ворота.
  if(custom){add(x,y,custom,nearTown(x,y)?.8:1,.09,.23,3);continue}
  // Third level is a pair of barns, so it never reads as a larger second level.
  if(n===3){add(x,y,25,.5,-.2,.1,3);add(x,y,25,.58,.2,.27,3);continue}
  add(x,y,[0,24,25,0,26][n],.35+.115*n,.12,.23,3)
  if(n===4)add(x,y,24,.29,-.15,.31,3)
 }
 for(const t of g.towns||[]){
  const cap=t.type==='capital'
  add(t.x,t.y,cap?69:70,cap?1.91:1.09,t.dx||0,(t.dy||0)+.38,4)
 }
 return result
}
function buildBoundaries(world,{w,h,areas,extendY,noise,S}){
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  // Each quarter owns its right and bottom interfaces exactly once.
  for(let n=0;n<4;n++){
   const k=i*2+(j&1)+(n&1),l=2*j+(n>>1),id=areas.rows[l][k];
   if(id==='0')continue;
   // borderSides: знаки областей по обе стороны линии, первый — слева по ходу для вертикальной, снизу для горизонтальной.
   const right=areas.rows[l][k+1],down=areas.rows[l+1]?.[k];
   if(right&&right!=='0'&&right!==id){
    const start=extendY&&l===0?-4:l,end=extendY&&l===2*h-1?l+4:l;
    for(let y0=start;y0<=end;y0++){world.borders.push(provinceEdge((k+1)/2,y0/2,true,S,noise));world.borderSides.push([id,right])}
   }
   if(down&&down!=='0'&&down!==id){world.borders.push(provinceEdge(k/2,(l+1)/2,false,S,noise));world.borderSides.push([down,id])}
  }

 }
 world.borders=contourBorders(world,S)
}
