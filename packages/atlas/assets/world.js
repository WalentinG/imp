'use strict';
const {clamp,mix,smooth,randomField}=(()=>{
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function randomField(seed){
 let hash=2166136261;
 for(const ch of String(seed))hash=Math.imul(hash^ch.codePointAt(0),16777619);
 function rand(i,j,k=0){
  let h=hash^Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(k,1274126177);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
 }
 function noise(x,y,size=1,k=0){
  x/=size;y/=size;
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  return 2*mix(mix(rand(i,j,k),rand(i+1,j,k),u),mix(rand(i,j+1,k),rand(i+1,j+1,k),u),v)-1;
 }
 return {rand,noise};
}

return {clamp,mix,smooth,randomField};
})();

const {codes,limit,shift,neighbors,emptyGrid,put,squareCell,checkGrid,readGrid,validatedGridCopy,editGrid}=(()=>{
const codes='~.gphrsFbMw',limit=c=>4;
const shift=y=>(y&1)*.5;
function neighbors(x,y){
 const a=x+(y&1)-1;
 return [[x-1,y],[x+1,y],[a,y-1],[a+1,y-1],[a,y+1],[a+1,y+1]]
}
function emptyGrid(w=8,h=8,seed=1502){
 return {version:1,w,h,layout:'staggered',seed,cellSize:128,cells:Array(h).fill('.'.repeat(w)),levels:{},towns:[],rivers:[]}
}
function put(g,x,y,c){let s=g.cells[y];g.cells[y]=s.slice(0,x)+c+s.slice(x+1)}
function squareCell(i,j){
 const y=Math.floor(j/2);
 return [Math.floor((i+1-(y&1))/2),y]
}
function checkGrid(g){
 const {w,h,seed,layout,cells,towns=[],rivers=[],levels={},provinces}=g;
 function ok(b,msg){if(!b)throw Error('Grid v1 — '+msg)}
 const rows=a=>Array.isArray(a)&&a.length===h&&a.every(s=>typeof s==='string'&&s.length===w);
 const inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<w&&y>=0&&y<h;
 ok(g.version===1&&layout==='staggered'&&[w,h].every(n=>Number.isInteger(n)&&n>0)&&Number.isFinite(seed)&&Number.isFinite(g.cellSize??128)&&(g.cellSize??128)>0,'формат');
 ok(rows(cells)&&cells.every(s=>/^[~.gphrsFbMw?]+$/.test(s)),'код или размер строки');
 ok(provinces===undefined||rows(provinces),'провинции');
 const taken=new Set();for(const u of g.units||[]){const key=u.x+","+u.y;ok(inside(u.x,u.y)&&["wood","farm","scout"].includes(u.kind)&&!taken.has(key),"отряд");taken.add(key)}
 for(const t of towns)ok(inside(t.x,t.y)&&['capital','town'].includes(t.type)&&typeof t.name==='string'&&[t.dx??0,t.dy??0].every(d=>Number.isFinite(d)&&Math.abs(d)<=.5),'город');
 if(g.riverSquares!==undefined){
  ok(Array.isArray(g.riverSquares),'riverSquares');
  for(const path of g.riverSquares){
   ok(Array.isArray(path)&&path.length>0,'пустой путь');
   path.forEach((a,n)=>{
    ok(Array.isArray(a)&&a.length===2&&a.every(Number.isInteger),'координаты квадрата');
    const [i,j]=a;
    ok(i>=-1&&i<2*w&&j>=0&&j<2*h&&inside(...squareCell(i,j)),'квадрат вне сетки '+a);
    if(n)ok(Math.abs(i-path[n-1][0])+Math.abs(j-path[n-1][1])===1,'квадраты должны соприкасаться стороной '+a)
   })
  }
 }else for(const path of rivers)path.forEach(([x,y],i)=>ok(inside(x,y)&&(!i||neighbors(x,y).some(a=>String(a)===String(path[i-1]))),'река '+[x,y]));
 for(const [key,v] of Object.entries(levels)){const [x,y]=key.split(',').map(Number);ok(inside(x,y)&&key===x+','+y&&Number.isInteger(v)&&v>=0&&v<=limit(cells[y][x]),'уровень '+key)}
}
function readGrid(input){
 if(!input.rows&&!input.prov)return input;
 const {rows,prov,...g}=input;
 g.cells??=rows;g.provinces??=prov;g.version??=1;g.seed??=1502;
 g.h??=g.cells.length;g.w??=g.cells[0].length;
 return g
}
function validatedGridCopy(input){const grid=readGrid(input);checkGrid(grid);return structuredClone(grid)}
function editGrid(grid,x,y,newCell){
 const g=structuredClone(grid);
 if(!Number.isInteger(x)||!Number.isInteger(y)||!g.cells[y]?.[x]||typeof newCell!=='string'||newCell.length!==1)throw Error('Клетка');
 put(g,x,y,newCell);
 if(g.levels?.[[x,y]]>limit(newCell))delete g.levels[[x,y]];
 checkGrid(g);return g
}

return {codes,limit,shift,neighbors,emptyGrid,put,squareCell,checkGrid,readGrid,validatedGridCopy,editGrid};
})();

const {types,scenes,cityNames,randomInput,sampleScene}=(()=>{
const types=['Море','Равнина','Пашня','Пастбище','Плодородные холмы','Конный выгон','Кустарник','Лес','Голые холмы','Горы','Болото'];
const scenes=['Одинокая гора','Хребет из 5 гор','Массив 3 × 3','Предгорье','Роща','Лес из 12 клеток','Горный лес','Два берега','Шесть полей','Одинокая пашня','Мыс с кустарником','Болото у леса'];
const cityNames='Лиссабон Порту Брага Коимбра Эвора Фару Авейру Синтра Томар Лейрия Лагуш Визеу Сетубал Бежа Гуарда Элваш'.split(' ');
function randomInput(seed){
const W=64,H=48;
const index=(i,j)=>i<0||j<0||i>=W||j>=H?-1:i+j*W;
const blank=(type=1)=>Array.from({length:W*H},()=>({type,level:0,city:null}));
 const {rand,noise}=randomField(seed),cells=blank(0),sites=[];
 cells.forEach((t,k)=>{
  const i=k%W,j=Math.floor(k/W);
  const coast=17-Math.hypot((i-32)*.73,j-24)+7*noise(i,j,10)+3*noise(i,j,4)+1.3*noise(i,j,1.6);
  if(coast<0||i<2||i>=W-2||j<2||j>=H-2)return;
  const moisture=noise(i,j,4,2),farm=noise(i,j,3,3);
  const ridge=Math.abs(noise(i+j*.45,j,7,4)+.15*noise(i,j,2))*3+Math.max(0,-noise(i,j,8,7));
  t.type=ridge<.35?10:ridge<.52?9:moisture>.32?(noise(i,j,6,8)>.05?8:7):
   farm>.38?2:moisture<-.63?11:farm<-.72?5:farm<-.4?3:moisture<-.32?6:ridge<.85?4:1;
  if(t.type===2)t.level=Math.floor(rand(i,j,9)*3);
  if([3,5].includes(t.type)&&rand(i,j,10)<.15)t.level=1;
  if(coast>1&&[1,2,3,4].includes(t.type))sites.push({i,j,k,score:rand(i,j,13)});
 });
 // Favor sheltered settlement sites near farmland, forest and accessible coast.
 for(const site of sites){
  let woods=0,sea=0,fields=0,steep=0;
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
   const type=cells[index(site.i+a,site.j+b)]?.type;
   if(type===0)sea++;
   if(type===7||type===8)woods++;
   if(type===2||type===3)fields++;
   if(type===10&&Math.abs(a)+Math.abs(b)<3)steep++;
  }
  site.score+=Math.min(sea,5)*.13+Math.min(woods,5)*.09+Math.min(fields,6)*.11-steep*.15;
 }
 const cities=[];
 for(const s of sites.sort((a,b)=>b.score-a.score)){
  if(cities.some(p=>Math.hypot(p.i-s.i,p.j-s.j)<6))continue;
  cells[s.k]={type:1,level:0,city:cityNames[cities.length]};
  cities.push(s);
  if(cities.length===16)break;
 }
 // Local suitability chooses land use and limits workers to one per neighborhood.
 const atlas=cells.map(c=>c.type);
 for(let k=0;k<cells.length;k++){
  const tile=cells[k],i=k%W,j=Math.floor(k/W);
  if(!tile.type||tile.city)continue;
  const near=cities.some(t=>(t.i-i)**2+(t.j-j)**2<=10);
  let farms=0,forest=0,rock=0,sea=0,leader=true;
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
   const m=atlas[index(i+dx,j+dy)];
   if(Math.max(Math.abs(dx),Math.abs(dy))===1&&m===0)sea++;
   if(Math.abs(dx)+Math.abs(dy)<=1){
    farms+=+(m===2);forest+=+(m===7||m===8);rock+=+(m===10);
   }
   if(m===tile.type&&rand(i+dx,j+dy,72)>rand(i,j,72))leader=false;
  }
  // Keep wind-exposed headlands clear and extend farms toward sheltered valleys.
  if(tile.type===1&&near&&farms>=1&&!rock&&sea===0)tile.type=2;
  if(tile.type===2&&(sea>=3||rock>=2||sea===2&&farms<3)){
   tile.type=rock?4:sea>=4?6:1;
   tile.level=0;
  }
  if(tile.type===1&&rock>=1)tile.type=4;
  if([3,5].includes(tile.type)&&noise(i,j,1.2,95)<-.15){tile.type=1;tile.level=0}
  if(near&&leader&&(tile.type===2||forest>=2&&[7,8].includes(tile.type)))tile.level=3;
 }
 const g=emptyGrid(W,H,seed);
 cities.forEach(({i:x,j:y,k},n)=>g.towns.push({x,y,type:n?'town':'capital',province:n+1,name:cells[k].city}));
 const p=[];
 for(let j=0;j<H;j++){
  let line='',row='';
  for(let i=0;i<W;i++){
   const {type,level}=cells[index(i,j)],c='~.gphrsFFbMw'[type];line+=c;
   if(level)g.levels[[i,j]]=Math.min(limit(c),level);
   let best=Infinity,num=0;
   if(type)g.towns.forEach(t=>{let d=(i-t.x)**2+(j-t.y)**2;if(d<best){best=d;num=t.province}});
   row+=num.toString(36);
  }
  g.cells[j]=line;p.push(row)
 }
 g.provinces=p;
 const q=[],next=new Map();
 g.cells.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='~'){q.push([x,y]);next.set(x+','+y,null)}}));
 for(const [x,y] of q)for(const a of neighbors(x,y)){
  const c=g.cells[a[1]]?.[a[0]];
  if(c&&!next.has(String(a))&&!g.towns.some(t=>t.x===a[0]&&t.y===a[1])){next.set(String(a),[x,y]);q.push(a)}
 }
 for(let a of q.reverse()){
  if(g.rivers.length>=9)break;
  if(g.cells[a[1]][a[0]]!=='M'||g.rivers.some(([b])=>Math.hypot(b[0]-a[0],b[1]-a[1])<7))continue;
  let path=[];while(a){path.push(a);a=next.get(String(a))}
  if(path.length>4)g.rivers.push(path)
 }
 return g
}
function sampleScene(n){
 if(n===9)return portugalGrid();
 const g=emptyGrid();
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
 let c='.';
 if(n===0&&x===3&&y===4||n===1&&y>=1&&y<=5&&x===2+Math.floor(y/2)||n===2&&x>=2&&x<=4&&y>=3&&y<=5)c='M';
 if(n===3)c=x===3&&y===4?'h':[[2,3],[3,3],[4,4]].some(([a,b])=>a===x&&b===y)?'M':'.';
 if(n===4&&x===3&&y===4||n===5&&[0,0,2,4,3,3,0,0][y]>x-2&&x>=2)c='F';
 if(n===6&&y>=3&&y<=5&&x>=1&&x<=5)c=x<4?'F':'M';
 if(n===7)c=y>=5?'~':x>=4&&y>=3?'b':'.';
 if(n===8&&x>=2&&x<=4&&y>=3&&y<=4)c='g';
 if(n===10&&x===3&&y===4)c='g';
 if(n===11)c=y<3||x>4||x>2&&y>4?'~':x>=2&&y<5?'s':y===5?'h':'.';
 if(n===12)c=y===6&&x>3||y>6?'~':y>=3&&y<6&&x>=3&&x<=4?'w':y>=2&&y<=4&&x>=1&&x<=2?'F':'.';
 put(g,x,y,c)
 }
 if(n===12)g.riverSquares=[[[6,7],[7,7],[7,8],[8,8],[8,9],[8,10],[8,11],[8,12]]];
 if(n===8)g.levels['3,4']=4;
 return g
}

return {types,scenes,cityNames,randomInput,sampleScene};
})();

const {traceWater,capitalCrossings}=(()=>{
function traceWater(grid,noise,S){
 const {w,h,riverSquares}=grid,precise=riverSquares!==undefined;
 const routes=precise?riverSquares:grid.rivers||[],water=new Map(),rivers=[];
 for(const route of routes){
  if(!route.length)continue;
  const cells=[],points=[],width=[];
  const knots=route.map(([i,j])=>{
   const cell=precise?squareCell(i,j):[i,j];
   if(String(cells.at(-1))!==String(cell))cells.push(cell);
   return precise?[i*.5+.75,j*.5+.25]:[i+.5+shift(j)+.26*noise(i,j,1,34),j+.5+.23*noise(i,j,1,35)]
  });
  const [x,y]=knots.at(-1),[a,b]=knots.at(-2)||[x,y];
  const [i,j]=cells.at(-1),sea=grid.cells[j]?.[i]==='~';
  if(!sea){
   if(y<1&&y<=b)knots.push([x,-.55]);
   else if(y>h-1&&y>=b)knots.push([x,h+.55]);
   else if(i===0&&x<a)knots.push([-.25,y]);
   else if(i===w-1&&x>a)knots.push([w+.75,y])
  }
  function emit(u,v,t){
   points.push([u*S,v*S]);
   width.push(S*(.018+.043*t**.83+(sea?.068*smooth(clamp((t-.83)/.17)):0)));

   for(let l=Math.floor(v-.8);l<=Math.floor(v+.8);l++)
    for(let k=Math.floor(u-.8);k<=Math.floor(u+.8);k++){
     const key=l*(w+6)+k;
     if(!water.has(key))water.set(key,[]);
     water.get(key).push([u,v])
    }
  }
  emit(...knots[0],0);
  if(precise){
   // Each quadratic spans just one square, joining its entry and exit midpoints.
   const last=route.length-1;
   for(let n=0;n<=last;n++){
    const P=knots[n],A=knots[n-1]||P,B=knots[n+1]||P;
    const ax=(P[0]+A[0])/2,ay=(P[1]+A[1])/2,bx=(P[0]+B[0])/2,by=(P[1]+B[1])/2;
    const nx=noise(P[0],P[1],.57,81)*.147,ny=noise(P[0],P[1],.57,82)*.147;
    for(let k=1;k<=12;k++){
     const t=k/12,s=1-t;
     const u=s*s*ax+2*s*t*(P[0]+(n===0||n===last?0:nx))+t*t*bx,v=s*s*ay+2*s*t*(P[1]+(n===0||n===last?0:ny))+t*t*by;
     const jitter=(.051*noise(u,v,.17,31)+.02*noise(u,v,.06,71))*4*t*s;
     const x=u+jitter*(by-ay),y=v-jitter*(bx-ax);
     emit(clamp(x,P[0]-.2499,P[0]+.2499),clamp(y,P[1]-.2499,P[1]+.2499),(n+t)/(last+1))
    }
   }
   if(knots.length>route.length)emit(...knots.at(-1),1);
  }else
  for(let n=1;n<knots.length;n++){
   const A=knots[n-2]||knots[n-1],B=knots[n-1],C=knots[n],D=knots[n+1]||C;
   const steps=16;
   for(let k=1;k<=steps;k++){
    const t=k/steps,s=1-t;
    const axis=q=>B[q]*s*s*(1+2*t)+C[q]*t*t*(1+2*s)+.46*t*s*((C[q]-A[q])*s-(D[q]-B[q])*t);
    const u=axis(0),v=axis(1),d=4*t*s*(.065*noise(u,v,.19,130)+.017*noise(u,v,.073,131));
    emit(u+d*(C[1]-B[1]),v-d*(C[0]-B[0]),(n-1+t)/(knots.length-1))
   }
  }
  rivers.push({points,width,cells})
 }
 function distance(u,v){
  const list=water.get(Math.floor(v)*(w+6)+Math.floor(u));
  let d=.8*.8;
  if(list)for(const [x,y] of list)d=Math.min(d,(u-x)**2+(v-y)**2);
  return Math.sqrt(d)
 }
 return {rivers,distance}
}

function capitalCrossings(data,S){
 const result=[];
 for(const t of data.grid.towns||[]){
  if(t.type!=='capital')continue;
  const x=(t.x+shift(t.y)+.5+(t.dx||0))*S,y=(t.y+.5+(t.dy||0))*S;
  let best=Infinity,hit;
  for(const river of data.rivers){
   const pts=river.points;
   for(let i=4;i<pts.length-4;i++){
    const [u,v]=pts[i],dx=u-x,dy=v-y,r=Math.hypot(dx,dy);
    if(r<.94*S||r>1.4*S||v<y-.08*S)continue;
    const [a,b]=pts[i-4],[c,d]=pts[i+4],angle=Math.atan2(d-b,c-a)+Math.PI/2;
    const alignment=Math.abs((dx*Math.cos(angle)+dy*Math.sin(angle))/r);
    if(alignment<.59)continue;
    const cost=Math.abs(r/S-1.14)+.62*(1-alignment)+.12*Math.abs(dy/S-.27);
    if(cost<best){best=cost;hit={from:[x,y],to:[u,v],angle}}
   }
  }
  if(hit)result.push(hit)
 }
 return result
}

return {traceWater,capitalCrossings};
})();

const {resolveRegions,provinceEdge,contourBorders}=(()=>{
// Stored column k corresponds to square i=k-1, including the clipped left edge.
function resolveRegions(g,at){
 const {w,h,regions=[],provinceSquares:src,provinces}=g;
 const rows=Array.from({length:h*2},()=>Array(2*w+1).fill('0'));
 const listed=new Map(),squares=new Map();
 const key=(x,y)=>x+','+y;
 function assign(map,coords,id){
  if(!Array.isArray(coords)||coords.length!==2||!coords.every(Number.isInteger))throw Error('Координаты области');
  const k=String(coords);
  if(map.has(k)&&map.get(k)!==id)throw Error('Пересечение областей '+k);
  map.set(k,id)
 }
 for(const r of regions){
  const id=Number(r.id).toString(36);
  if(!/^[1-9a-z]$/.test(id))throw Error('Номер области');
  for(const c of r.cells||[])assign(listed,c,id);
  for(const q of r.squares||[])assign(squares,q,id)
 }
 if(src&&(!Array.isArray(src)||src.length!==h*2||!src.every(s=>typeof s==='string'&&s.length===src[0].length&&s.length<=2*w+1&&/^[0-9a-z]+$/i.test(s))))throw Error('Формат provinceSquares');
 const offset=src?.[0].length===2*w+1?1:0;
 const majority=[];
 for(let y=0;y<h;y++){
  let line='';
  for(let x=0;x<w;x++){
   const base=provinces?.[y]?.[x]?.toLowerCase()||listed.get(key(x,y))||'0';
   const votes={};
   for(let n=0;n<4;n++){
    const k=2*x+(y&1)+(n&1),j=y*2+(n>>1),i=k-1;
    let id=src?(src[j][i+offset]?.toLowerCase()||'0'):squares.size?(squares.get(key(i,j))||'0'):base;
    if(at(x,y)==='~')id='0';
    rows[j][k]=id;
    if(id!=='0')votes[id]=(votes[id]||0)+1
   }
   let best='0';
   for(const id in votes)if(votes[id]>(votes[best]||0)||votes[id]===votes[best]&&id===base)best=id;
   line+=best
  }
  majority.push(line)
 }
 return {rows:rows.map(row=>row.join('')),majority}
}
function provinceEdge(x,y,vertical,S,noise){
 const line=[],steps=32;
 for(let k=0;k<=steps;k++){
  const t=k/steps,u=x+(vertical?0:t*.5),v=y+(vertical?t*.5:0);
  // Fixed junctions, with displacement strictly normal to the edge.
  const taper=smooth(clamp(Math.min(t,1-t)*8));
  const axis=vertical?230:240;
  const wave=.054*noise(u,v,.172,axis)+.033*noise(u,v,.071,axis+1)+.015*noise(u,v,.032,axis+2)+.007*noise(u,v,.016,axis+3);
  const offset=taper*clamp(wave,-.066,.066);
  line.push([(u+(vertical?offset:0))*S,(v+(vertical?0:offset))*S])
 }
 return line
}
// Smooth only degree-two corners. Junctions stay pinned to the source grid.
function contourBorders(world,S){
 const paths=world.borders,ends=new Map(),{w,h}=world.grid;
 function z(u,v){
  const row=Math.floor(v),i=Math.floor((u-shift(row))*8),j=Math.floor(v*8);
  return i<0||i>=8*w||j<0||j>=8*h?0:world.height[j*w*8+i]
 }
 const result=paths.map((path,id)=>{
  const vertical=path[0][0]===path.at(-1)[0];
  for(const end of [0,32]){
   const key=String(path[end]);if(!ends.has(key))ends.set(key,[]);
   ends.get(key).push({id,end,vertical})
  }
  // Find a connected low route in a corridor, fixing every junction.
  const axis=vertical?0:1,step=.022,states=[{off:0,cost:0,point:path[0]}];
  let prev=states;
  for(let i=1;i<path.length;i++){
   const next=[],span=Math.min(8,i,path.length-1-i)
   for(let k=-span;k<=span;k++){
    const point=path[i].slice();point[axis]+=k*step*S
    const [u,v]=point.map(x=>x/S)
    const elevation=z(u,v)
    const penalty=elevation<0?2:elevation+.0011*k*k
    let best
    for(const parent of prev){
     if(Math.abs(parent.off-k)>1)continue
     const cost=parent.cost+penalty+.019*Math.abs(parent.off-k)
     if(!best||cost<best.cost)best={parent,cost,point,off:k}
    }
    next.push(best)
   }
   prev=next
  }
  const route=[]
  for(let node=prev[0];node;node=node.parent)route.unshift(node.point)
  return route.map((p,i)=>!i||i===32?p:p.map((a,k)=>(2*a+route[i-1][k]+route[i+1][k])/4))
 });
 for(const pair of ends.values()){
  if(pair.length!==2||pair[0].vertical===pair[1].vertical)continue;
  const [a,b]=pair,pa=result[a.id],pb=result[b.id],center=pa[a.end];
  const idx=(e,k)=>e?32-k:k,N=11,A=pa[idx(a.end,N)],B=pb[idx(b.end,N)];
  for(let k=0;k<=2*N;k++){
   const t=k/(2*N),s=1-t;
   const p=center.map((c,d)=>s*s*A[d]+2*s*t*c+t*t*B[d]);
   if(k<=N)pa[idx(a.end,N-k)]=p;
   if(k>=N)pb[idx(b.end,k-N)]=p
  }
 }
 return result
}

return {resolveRegions,provinceEdge,contourBorders};
})();

// Single summit per M cell. A shared edge defines a saddle in both the
// continuous surface and the rock layer. Water cuts through both.
function mountainPlan({w,h,at,rand,flowMap}){
 const nodes=new Map(),edges=[],bins=new Map()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  if(at(i,j)!=='M')continue
  const x=i+shift(j)+.5,y=j+.5
  let best=-Infinity,peak
  for(let n=0;n<17;n++){
   const a=n*Math.PI/8,r=n?.34:.12
   const u=x+(n?r*Math.cos(a):r*(rand(i,j,2)-.5))
   const v=y+(n?r*Math.sin(a):r*(rand(i,j,3)-.5))
   const score=Math.min(.49,flowMap.distance(u,v))-(n?.075:0)
   if(score>best){best=score;peak={u,v,i,j,power:.77+.23*rand(i,j,859)}}
  }
  nodes.set(j*w+i,peak)
 }
 for(const p of nodes.values()){
  for(const [i,j] of neighbors(p.i,p.j)){
   if(i<0||i>=w||j*w+i<=p.j*w+p.i)continue
   const q=nodes.get(j*w+i)
   if(!q)continue
   const dx=q.u-p.u,dy=q.v-p.v
   const clear=[.2,.35,.5,.65,.8].every(t=>flowMap.distance(p.u+dx*t,p.v+dy*t)>.19)
   if(clear)edges.push({p,q,dx,dy,len2:dx*dx+dy*dy})
  }
 }
 for(const e of [...nodes.values(),...edges]){
  const p=e.p||e
  for(let y=Math.max(0,p.j-2);y<=Math.min(h-1,p.j+2);y++)
   for(let x=Math.max(0,p.i-2);x<=Math.min(w-1,p.i+2);x++){
    const k=y*w+x
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(e)
   }
 }
 function profile(items,x,y){
  let high=0,spine=0
  for(const e of items){
   if(e.p){
    const a=x-e.p.u,b=y-e.p.v,t=clamp((a*e.dx+b*e.dy)/e.len2)
    const d=(a-e.dx*t)**2+(b-e.dy*t)**2
    spine=Math.max(spine,Math.max(0,1-d*4.6)**2)
   }else{
    const d=(x-e.u)**2+(y-e.v)**2
    high=Math.max(high,e.power*Math.max(0,1-d*2.25)**2)
   }
  }
  return high*.34+spine*.115*(1-high)
 }
 return {nodes,edges,bins,profile}
}

function buildRelief(world,{w,h,at,extendY,rand,noise,flowMap,mountains}){
 const base={'~':0,'.':.098,g:.095,p:.098,h:.29,r:.099,s:.145,F:.16,b:.39,M:.60,w:.05};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+shift(j)+.5,y=j+.5;
  const local=mountains.bins.get(j*w+i)
  const samples=[];
  for(let b=j-2;b<=j+2;b++)for(let a=i-2;a<=i+2;a++){
   const outside=extendY&&(b<0||b>=h),row=outside?clamp(b,0,h-1):b;
   const t=at(a,row),u=a+shift(row)+.5;
   if(Math.abs(u-x)<=2)samples.push({u,v:b+.5,t,z:base[t],cx:u+.28*(rand(a,row,611)-.5),cy:b+.5+.32*(rand(a,row,612)-.5),tilt:.44+.45*rand(a,row,613)})
  }
  for(let l=0;l<8;l++)for(let k=0;k<8;k++){
   const idx=(j*8+l)*w*8+i*8+k,u=x+(k-3.5)/8,v=y+(l-3.5)/8;
   const a=u+.21*noise(u,v,.59,3)+.095*noise(u,v,.22,9),b=v+.20*noise(u,v,.7,4)+.07*noise(u,v,.24,10);
   let mound=0,sum=0,land=0,z=0,f=0,rock=0,wet=0,dry=9,sea=9;
   for(const s of samples){
    const d=(a-s.u)**2+(b-s.v)**2;
    if(s.t==='~')sea=Math.min(sea,d);else dry=Math.min(dry,d);
    if(d>=1.56)continue;
    const t=(1.56-d)**3;sum+=t;
    if(s.t==='~')continue;
    land+=t;z+=s.z*t;
    if(s.t==='h'||s.t==='b'){
     const dx=u-s.cx+.065*noise(u,v,.32,120),dy=v-s.cy;
     const crest=dx*s.tilt+dy,axis=dx-dy*s.tilt;
     const mass=Math.max(0,1-1.42*axis*axis-4.6*crest*crest);
     mound+=smooth(clamp((1.56-d)/.45))*mass*mass*(s.t==='b'?.237:.184)*(.95+.26*noise(u,v,.23,123))
    }
    if(s.t==='F')f+=t;
    if(s.t==='M'||s.t==='b')rock+=t;
    if(s.t==='w')wet+=t
   }
   const signed=land/sum-.47;
   const offshore=clamp(Math.sqrt(signed>0?sea:dry)-.5,.45,1)
   const dist=mix(signed*1.05,Math.sign(signed)*offshore,smooth(clamp((Math.abs(signed)-.32)/.15)))
   // Wind-shaped folds vary continuously across cell boundaries.
   const rise=z/Math.max(.01,land);
   const warp=noise(u,v,.81,91),along=u*.82+v*.56,across=v*.82-u*.56+.14*warp;
   const crest=1-Math.abs(noise(along*1.42,across*.71,.48,93));
   const undulation=noise(u,v,.68,11)*.078+noise(u,v,1.22,16)*.044;
   const roughness=clamp(rise*2.8+.35*rock/sum);
   const spine=rock/sum*clamp((rise-.27)*2)*(.16*crest-.06+.083*noise(along,across,.7,92));
   const folds=.068*noise(along,across,.99,230)+.045*noise(along*1.36,across*.57,.64,231)
   const relief=(spine+folds*(.32+.68*roughness)+undulation+(crest-.55)*(.09+.12*roughness)+noise(along,across,.215,12)*(.034+.04*roughness))*(1-.6*wet/sum);

   const riverD=flowMap.distance(u,v),bank=smooth(clamp(riverD/(.36+.29*rock/sum)));
   const range=local?mountains.profile(local,u+.038*warp,v+.046*noise(u,v,.38,730)):0
   world.height[idx]=dist<0?dist*.25:clamp((rise+relief+mound+range)*(.065+.935*bank)*smooth(clamp(dist*3.4)),0,1);
   world.coastDist[idx]=dist;world.forest[idx]=clamp(f/sum*bank+.31*bank*(1-bank)*3);world.stone[idx]=clamp(rock/sum+.22*range);world.wet[idx]=wet/sum;
   world.moisture[idx]=clamp(.58+.47*(1-bank)-z/sum*.46+wet/sum+.29*(1-Math.abs(dist))+.12*noise(u,v,1.2,18))
  }
 }
}

// Coordinates grow east and south. Distances are in mesh steps.
const SUN=Object.freeze({x:-.85,y:-.55,z:.48})
function lightField(elevation,stride,nx,ny,step,casters=elevation){
 const light=new Float32Array((nx+1)*(ny+1)).fill(1)
 const horizon=new Float32Array(light.length),cavity=new Float32Array(light.length)
 const norm=Math.hypot(SUN.x,SUN.y,SUN.z)
 const directions=[1,-1,stride,-stride,stride+1,stride-1,1-stride,-1-stride]
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
  const i=(y+1)*stride+x+1,p=y*(nx+1)+x,h=elevation[i]
  if(h<=0)continue
  const dx=(elevation[i-1]-elevation[i+1])/(2*step)
  const dy=(elevation[i-stride]-elevation[i+stride])/(2*step)
  const incidence=(SUN.z+1.49*(SUN.x*dx+SUN.y*dy))/(norm*Math.hypot(1,dx*1.49,dy*1.49))
  let bowl=0
  // Opposite pairs cancel constant slopes, retaining concavity.
  for(let d=0;d<8;d+=2){
   const delta=directions[d],scale=d<4?1:Math.SQRT2
   for(const reach of [1,3,7]){
    if(Math.min(x,y,nx-x,ny-y)<reach)continue
    const rise=elevation[i+reach*delta]+elevation[i-reach*delta]-2*h
    bowl+=Math.max(0,rise)/(scale*step*reach)
   }
  }
  cavity[p]=clamp(bowl*.13)
  // Sample a subpixel ray to avoid hard steps where it crosses mesh rows.
  let obstruction=0
  for(let r=1;r<=Math.min(x,12);r++){
   const offset=r*SUN.y/SUN.x,j=Math.floor(offset)
   if(j>=y)break
   const a=i-r-j*stride
   const rise=mix(casters[a],casters[a-stride],offset-j)-h
   obstruction=Math.max(obstruction,rise/(step*r)-SUN.z/-SUN.x)
  }
  horizon[p]=smooth(clamp(obstruction/.42))
  light[p]=clamp((.65+1.06*incidence)*(1-.30*cavity[p])*(1-.38*horizon[p]),.49,1.62)
 }
 // A short separable penumbra on the cast component only.
 const penumbra=horizon.slice()
 for(const stride of [1,nx+1]){
  const src=penumbra.slice()
  for(let y=1;y<ny;y++)for(let x=1;x<nx;x++){
   const k=y*(nx+1)+x
   penumbra[k]=.25*(src[k-stride]+2*src[k]+src[k+stride])
  }
 }
 for(let k=0;k<light.length;k++)if(horizon[k]!==penumbra[k]){
  light[k]=clamp(light[k]*(1-.38*penumbra[k])/(1-.38*horizon[k]),.49,1.62)
 }
 return {light,horizon,cavity}
}
function lightAt(mesh,x,y){
 const {light,cols}=mesh
 const u=clamp((x+2)*8,0,cols-1.001),v=clamp((y+2)*8,0,light.length/cols-1.001)
 const i=Math.floor(u),j=Math.floor(v),k=j*cols+i
 return mix(mix(light[k],light[k+1],u-i),mix(light[k+cols],light[k+cols+1],u-i),v-j)
}

// Match the two triangles used by the GPU, including the diagonal.
function projectedHeight(mesh,x,y){
 const {cols,verts}=mesh
 const u=clamp((x+2)*8,0,cols-1.00001),v=clamp((y+2)*8,0,verts.length/(10*cols)-1.00001)
 const i=Math.floor(u),j=Math.floor(v),k=10*(i+j*cols)+2,du=u-i,dv=v-j
 const a=verts[k],b=verts[k+10],c=verts[k+cols*10],d=verts[k+cols*10+10]
 return du+dv<=1?a*(1-du-dv)+b*du+c*dv:d*(du+dv-1)+b*(1-dv)+c*(1-du)
}
function terrainSampler(data){
 const W=data.grid.w,H=data.grid.h
 function sample(arr,x,y,out=0){
  const v=y*8-.5,b=Math.floor(v);
  function row(j){
   if(data.extendY)j=clamp(j,0,H*8-1);else if(j<0||j>=H*8)return out;
   let u=(x-shift(j>>3))*8-.5,a=Math.floor(u),k=j*W*8+a;
   if(data.extendY&&j>=H*8-8&&a<0&&x>=0&&arr[j*W*8]!==undefined)return arr[j*W*8];
   return mix(a<0||a>=8*W?out:arr[k],a+1<0||a+1>=8*W?out:arr[k+1],u-a)
  }
  return mix(row(b),row(b+1),v-b)
 }
 const layers={marsh:data.wet,canopy:data.forest,scree:data.stone};
 return {height:(x,y)=>data.mesh?projectedHeight(data.mesh,x,y):Math.max(0,sample(data.height,x,y,-.12))*21,field:(x,y,k)=>sample(layers[k],x,y),
 coast:(x,y)=>sample(data.coastDist,x,y,-.5)*3.5};
}
function surfaceMesh(data){
 const W=data.grid.w,H=data.grid.h,K=1,S=64,rocks=[];
 const world=terrainSampler(data)
 const {noise:coastNoise,rand:joint}=randomField(data.grid.seed)
 // Piecewise planar rock joints. Rotated triangles give the shore straight
 // runs and abrupt changes of direction without following grid rows.
 function fracture(u,v){
  const i=Math.floor(u),j=Math.floor(v),x=u-i,y=v-j
  const a=joint(i,j,981),b=joint(i+1,j,981),c=joint(i,j+1,981),d=joint(i+1,j+1,981)
  const f=x+y<1?a*(1-x-y)+b*x+c*y:d*(x+y-1)+b*(1-y)+c*(1-x)
  return clamp((f-.5)*3.6,-1,1)
 }
// Zero crossings of the terrain mesh, in cell coordinates.
function shoreline(nx,ny,steps){
 const stride=nx+1,N=stride*(ny+1),values=new Float32Array(N),distance=new Float32Array(N).fill(1),occupied=new Set();
 // Oblique fracture lines interrupt the smooth cell envelope. The rock
 // anchors and the water shader must see the same displaced contour.
 function contour(x,y){
  const base=world.coast(x,y)
  if(Math.abs(base)>.95)return base
  const u=.8*x+.6*y,v=.8*y-.6*x
  const ledge=coastNoise(u*.72,v*1.35,.49,941)
  const cut=coastNoise(v,u*1.51,.243,942)
  const tooth=coastNoise(u,v,.146,943)
  const headland=clamp((4*base-world.coast(x-.52,y)-world.coast(x+.52,y)-world.coast(x,y-.52)-world.coast(x,y+.52))*.42)
  const fault=fracture((u+.32*v)/.61,v/.47)
  // Preserve narrow capes and cut deeper notches on long straight runs.
  const block=fracture(v/.89,(u-.24*v)/.75)
  const erosion=.15*ledge+.12*cut+.082*tooth+.16+.53*headland+.53*fault+.49*block+.31*Math.max(0,block)
  return base+erosion*(1-smooth(clamp((Math.abs(base)-.18)/.77)))
 }
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)values[j*stride+i]=contour(i/steps-2,j/steps-2);
 function crossing(i,j,d,e,t){
  const a=i+d*t,b=j+e*t,x=a/steps-2,y=b/steps-2;
  for(let l=Math.max(0,j-7);l<=Math.min(ny,j+8);l++)for(let k=Math.max(0,i-7);k<=Math.min(nx,i+8);k++){
   const pos=l*stride+k;
   distance[pos]=Math.min(distance[pos],((a-k)**2+(b-l)**2)/64)
  }
  const key=Math.floor(a/1.5)+','+Math.floor(b/1.5);
  if(occupied.has(key))return;
  occupied.add(key);
  const dx=contour(x+.125,y)-contour(x-.125,y),dy=contour(x,y+.125)-contour(x,y-.125);
  const theta=Math.atan2(dy/K,dx);
  const rock=world.field(x,y,'scree');
  const hash=Math.sin(x*34+y*73);

  const depth=Math.max(0,-world.coast(x-.24*Math.cos(theta),y-.24*Math.sin(theta)));
  // Adjacent cuts share geology, and distant edits never renumber the coast.
  const exposure=coastNoise(x,y,1.14,681)+rock*.62+depth*.16
  const family=exposure>-.22||depth>1.03?0:4
  const id=family+Math.min(3,Math.floor(2+2*coastNoise(x,y,.29,682)))
  const len=S*(.57+.112*hash+.10*rock+.045*depth+.114*coastNoise(x,y,.42,947));
  // Keep the finer shoreline samples for the water even where a single
  // large face spans several crossings. Preserve corners with opposed normals.
  for(let n=rocks.length-1;n>=0;n--){
   const [u,v,angle,other]=rocks[n]
   if(y*S-v>S*.6)break
   if(Math.cos(angle-theta)>.56&&Math.hypot(x*S-u,y*S-v)<S*(id<4&&other<4?.365:.27))return
  }
  rocks.push([x*S,y*S,theta,id,len,rock,depth])
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=j*stride+i,v=values[k];
  if((v>0)!==(values[k+1]>0))crossing(i,j,1,0,v/(v-values[k+1]));
  if((v>0)!==(values[k+stride]>0))crossing(i,j,0,1,v/(v-values[k+stride]))
 }
 // In the water the signed value is optical depth. Sample land around
 // each point to distinguish enclosed shallows from exposed rock faces.
 for(let k=0;k<N;k++){
  const d=Math.sqrt(distance[k])*3.5
  if(values[k]>0||d>=3.5){distance[k]=values[k]>0?d:-d;continue}
  const i=k%stride,j=Math.floor(k/stride)
  const x=i/steps-2,y=j/steps-2
  let land=0
  for(const [a,b] of bearings){
   const u=i+a,v=j+b
   if(u>=0&&u<=nx&&v>=0&&v<=ny)land+=smooth(clamp(.5+values[v*stride+u]*.85))
  }
  const bank=coastNoise(x,y,1.23,948)+.52*coastNoise(x,y,.43,949)
  const slope=clamp(1.39-.119*land+.64*bank,.56,2.26)
  distance[k]=-d*mix(slope,1,smooth(clamp((d-2.25)/1.25)))
 }
 return distance
}
 const steps=8,nx=(W+5)*steps,ny=(H+4)*steps;
 const bearings=[[6,0],[-6,0],[0,6],[0,-6],[4,4],[4,-4],[-4,4],[-4,-4]]
 const coastSamples=shoreline(nx,ny,steps);
 const verts=new Float32Array((nx+1)*(ny+1)*10),ids=new Uint32Array(nx*ny*6);
 // Sample the shared mesh once, including a one-vertex skirt for centered differences.
 const stride=nx+3;
 const elevations=new Float32Array(stride*(ny+3));
 for(let j=-1;j<=ny+1;j++)for(let i=-1;i<=nx+1;i++){
  elevations[(j+1)*stride+i+1]=world.height(i/steps-2,j/steps-2)*K;
 }
 // The summit silhouette casts beyond the mesh without folding its projection.
 const casters=elevations.slice()
 for(const {u,v,power} of data.ranges.summits){
  const x=(u+2)*steps+1,y=(v+2)*steps+1
  const summit=world.height(u,v)
  for(let j=Math.floor(y)-5;j<=y+5;j++)for(let i=Math.floor(x)-5;i<=x+5;i++){
   const k=j*stride+i
   if(elevations[k]<=0)continue
   const cone=Math.max(0,1-Math.hypot(i-x,j-y)/5)
   casters[k]=Math.max(casters[k],summit*power*2.24*cone)
  }
 }
 const lighting=lightField(elevations,stride,nx,ny,S/steps,casters)
 let v=0,k=0;
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const x=i/steps-2,y=j/steps-2,index=(j+1)*stride+i+1,h=elevations[index];
  const l=elevations[index-1],r=elevations[index+1],a=elevations[index-stride],b=elevations[index+stride];
  // Leave a positive screen-space interval on every steep face.
  const projected=j?Math.min(h,verts[v-(nx+1)*10+2]+.84*S/steps):h
  verts.set([x,y*K,projected,coastSamples[j*(nx+1)+i],(l-r)*steps/128,(a-b)*steps/128,lighting.light[j*(nx+1)+i],
   world.field(x,y,'scree'),world.field(x,y,'canopy'),world.field(x,y,'marsh')],v);
  v+=10;
  if(i<nx&&j<ny){
   const p=i+j*(nx+1),q=p+nx+1;
   ids.set([p,q,p+1,q,q+1,p+1],k);k+=6;
  }
 }

 return {verts,ids,rocks,cols:nx+1,...lighting}
}

function placeNature(world,{w,h,at,extendY,rand,noise,flowMap,farmland,S,mountains}){
 const terrain=terrainSampler(world)
 const longFlanks=new Set(),interior=new Set()
 for(const {p,q,dx,dy,len2} of mountains.edges){
  const u=p.u+dx*.5,v=p.v+dy*.5
  const z=terrain.height(u,v)/21
  const narrow=[p,q].some(t=>neighbors(t.i,t.j).filter(([a,b])=>at(a,b)==='M').length<=2)
  if(narrow&&Math.abs(dy)>.48){
   // A low shoulder fills the exposed section between consecutive summits.
   world.objects.push({kind:'saddle',variant:10,x:u*S,y:(v+.78)*S,scale:1.78,
    ratio:1.39,cell:[p.i,p.j],layer:.48,anchor:[u,v]})
  }
  const diagonal=dx*dy<-.14
  if(diagonal){longFlanks.add(p);longFlanks.add(q)}
  // Only a summit with a neighbour on its eastern side can hide a secondary crest.
  if(Math.abs(dx)>.72 && Math.abs(dy)<.4)interior.add(dx>0?p:q)
  world.objects.push({kind:'ridge',variant:diagonal?10:55,x:u*S,y:(v+.46)*S,scale:clamp(Math.sqrt(len2)+.74,1.2,2.05),
   ratio:(diagonal?1.27:narrow?1.31:.76)+.32*z,cell:[p.i,p.j],layer:.52,anchor:[u,v]})
 }
 // One-cell buckets also cover crowns placed across a staggered cell edge.
 const firs=new Map()
 function chooseFir(u,v,random,n){
  const scores=[0,1,2].map(k=>.32+.08*random(1400+3*n+k))
  const key=Math.floor(v)*(w+4)+Math.floor(u)
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const group=firs.get(key+dy*(w+4)+dx)
   if(!group)continue
   for(const t of group){
    const d=(u-t.u)**2+(v-t.v)**2
    scores[t.k]=Math.min(scores[t.k],d)
   }
  }
  const k=scores.indexOf(Math.max(...scores))
  if(!firs.has(key))firs.set(key,[])
  firs.get(key).push({u,v,k})
  return 80+k
 }
 const summits=new Map()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+shift(j)+.5,y=j+.5;
  const part={objects:world.objects},cell=[i,j],c=at(i,j),r=n=>rand(i,j,n),adj=neighbors(i,j),near=adj.map(a=>at(...a)),count=t=>near.filter(v=>v===t).length,m=count('M');
  function add(kind,variant,u,v,size,ratio=1,layer=1,axes){

   if(['spur','rock'].includes(kind)){
    const d=flowMap.distance(u,v-.55)
    if(d<.33)return
    if(d<.68){
     const angle=Array.from({length:12},(_,k)=>k*Math.PI/6).sort((a,b)=>flowMap.distance(u+.38*Math.cos(b),v-.55+.38*Math.sin(b))-flowMap.distance(u+.38*Math.cos(a),v-.55+.38*Math.sin(a)))[0]
     u+=.38*Math.cos(angle);v+=.38*Math.sin(angle);size*=.56+.42*d
    }
   }
   const item={kind,variant,x:u*S,y:v*S,scale:size,cell,ratio,layer};
   if(axes)item.axes=axes;
   part.objects.push(item)
  }
  for(let n=0;n<9;n++){
   const u=x+(n%3-1)*.31,v=y+(Math.floor(n/3)-1)*.31
   const idx=(j*8+Math.floor((v-j)*8))*w*8+i*8+Math.floor((u-i-shift(j))*8)
   const d=flowMap.distance(u,v)
   if(d>.12&&d<.36&&world.coastDist[idx]>.05&&world.moisture[idx]>.62&&r(801+n)<world.moisture[idx]*.64)add('willow',7,u,v+.09,.19+.13*r(911+n),.84)
  }
  if(c==='~')continue;
  const safe=(u,v)=>{let b=Math.floor(v),a=Math.floor(u-shift(b));return at(a,b)!=='~'};
  if(c==='M'){
   const peakSite=mountains.nodes.get(j*w+i)
   const {u,v}=peakSite
   const elevation=terrain.height(u,v)/21

   const shoulder=peakSite.power<.846&&m>=2
   // Preserve the ridge profile, avoiding identical adjacent silhouettes.
   // Extended flanks run southwest from the crest of variants 66 and 67.
   const along=longFlanks.has(peakSite)
   // Keep the exposed end of a range single. Reserve compound silhouettes
   // for its interior, where the next flank overlaps the smaller peak.
   const variants=interior.has(peakSite)&&along?[66,62,67,68,61]:[62,68,61]
   // Match visible silhouettes across a two-cell gap, including staggered rows.
   // Keep snow on strong nodes and lower the shoulders between them.
   const costs=variants.map(id=>{
    let cost=r(1701+id)*.72
    if(shoulder&&id>=65)cost+=1.4
    if(!shoulder&&id<65)cost+=.42
    if(!m&&id===61)cost+=.8
    for(let b=j-2;b<=j;b++)for(let a=i-3;a<=i+3;a++){
     const other=summits.get(a+','+b)
     if(other===undefined)continue
     const d=Math.hypot(x-a-shift(b)-.5,j-b)
     if(d>2.65)continue
     if(other===id)cost+=d<1.2?4:(2.7-d)*.98
     else if(other>=65&&id>=65)cost+=.28/d
    }
    return cost
   })
   const peak=variants[costs.indexOf(Math.min(...costs))]
   summits.set(i+','+j,peak)
   const low=peak<65;
   const width=(low?1.76:m<=2?2.25:2.06+m*.068)*(.71+.33*elevation)*(.96+.08*r(1702))
   const ratio=(low?1.14:1.01)*(.88+.23*elevation)*(.56+.5*peakSite.power)*(shoulder?.89:1)*(.86+.23*r(1703))
   // A long western spur and a shorter eastern face leave a shaded saddle.
   // Offset the artwork so the main summit stays above its terrain node.
   const stretch=along?(low?1.32:1.12):low?1.13:1.05
   const inset=peak===62?.073:peak===66?.106:peak===67?.064:0
   add('peak',peak,u-inset*width*stretch,v+(low?.57:.62)+.12*elevation,width*stretch,ratio*(low?1.16:1)/stretch)
   part.objects.at(-1).anchor=[u,v]
  }
  if(c==='b'||c==='h'&&m){
   const foot=c==='h';
   const dx=foot?((near[1]==='M')-(near[0]==='M'))*.39:0;
   add('rock',55,x+dx,y+(foot?.64:.54),foot?.64+.16*m:1.05+.22*m,.89,.6)
  }
  if(c==='M'&&m>=2){
   // Short rocky spurs point down the nearest exposed flank.
   for(let q=0;q<6;q++)if(near[q]==='b'||near[q]==='h'){
    const [a,b]=adj[q],dx=a+.5+shift(b)-x,dy=b-j;
    add('spur',r(764+q)>.5?55:64,x+dx*.54,y+.55+dy*.51,.83+.57*r(770+q),.82,.83)
   }
  }
  if(c==='b'&&m>=2)add('spur',64,x+.18*(r(77)-.5),y+.71,1.68,.96,.77);
  if(c==='h'||c==='b'||c==='.'){
   for(let n=0;n<5;n++){
    const u=x+r(204+n)-.5,v=y+r(214+n)-.4;
    const cover=clamp((c==='.'?.16:.38)+.34*noise(u,v,.83,213)+.08*count('F'));
    if(safe(u,v)&&r(250+n)<cover&&flowMap.distance(u,v)>.16)add('scrub',7,u,v,.14+.23*r(240+n),.77,.8)
   }
  }
  if(c==='s'||c==='F'||c==='.'&&r(9)<.17){
   const forest=c==='F';
   const center=(8*j+4)*8*w+8*i+4;
   // Stand density controls canopy cover, not species. Broad, continuous
   // patches follow altitude and moisture, with cool conifers on rock.
   const mixPine=clamp(.32+world.height[center]*1.42-.67*world.moisture[center]
     +.18*m+.12*count('b')+.54*noise(x,y,1.72,914),.08,.89);
   // Scrub yields timber at level one only. Keep open grass between low trees.
   const scrub=c==='s'
   // Lean adjoining stands toward shared edges. The two crowns form a loose
   // pair, with small bushes clustered around their feet and an open flank.
   let gx=x,gy=y
   if(scrub){
    const links=adj.filter(([a,b])=>at(a,b)==='s')
    for(const [a,b] of links){
     gx+=(a+shift(b)+.5-x)*.26/links.length
     gy+=(b+.5-y)*.26/links.length
    }
   }
   const angle=6.28*r(1531)
   // On exposed headlands keep low scrub on the rim and taller crowns inland.
   const coastalScrub=c==='s'&&near.includes('~');
   const amount=forest?16+count('F'):scrub?7:1;
   for(let n=0;n<amount;n++){
    let u=x+(n%2-.5)*.5+(r(20+n)-.5)*(forest?.72:.27),v=y+(Math.floor(n/2)%2-.5)*.5+(r(40+n)-.5)*(forest?.7:.2);
    if(scrub){
     const a=angle+(n%2)*Math.PI
     const radius=n%2?.22:.14
     const spread=n<2?0:.095+.18*r(1540+n)
     const arc=angle+2.4*n
     u=clamp(gx+Math.cos(a)*radius+Math.cos(arc)*spread,x-.46,x+.46)
     v=clamp(gy+Math.sin(a)*radius+Math.sin(arc)*spread,y-.46,y+.46)
    }
    if(coastalScrub){
     const dx=terrain.coast(u+.12,v)-terrain.coast(u-.12,v)
     const dy=terrain.coast(u,v+.12)-terrain.coast(u,v-.12)
     u=mix(u,x,.09)+.13*clamp(dx,-1,1);v=mix(v,y,.06)+.12*clamp(dy,-1,1)
    }
    if(!safe(u,v)||flowMap.distance(u,v)<.145||forest&&count('F')>=5&&noise(u,v,.85,77)>.43)continue;
    const row=Math.floor(v),col=Math.floor(u-shift(row)),hit=at(col,row);
    if(hit==='g'||hit==='p'||hit==='M')continue;
    if(scrub){
     const shelter=smooth(clamp((terrain.coast(u,v)-.10)/1.15))
     const tall=n===0||n===1&&shelter>.42
     const size=tall?(n===0?.57:.43)+.15*r(1320+n):.23+.18*r(1350+n)
     add(tall?'tree':'shrub',tall?6:7,u,v+size*.32,size,tall?.88+.18*r(1360+n):.74)
     continue
    }
    if(!forest){
     add('shrub',7,u,v+.23,.57+.24*r(80+n))
     continue
    }
    const idx=(Math.floor(v*8)*w*8+Math.floor((u-shift(row))*8));
    const bank=flowMap.distance(u,v)
    const riparian=1-smooth(clamp((bank-.15)/.57))
    const fir=r(65+n)<clamp(mixPine-.43*riparian+.68*(world.height[idx]-world.height[center])-.72*(world.moisture[idx]-world.moisture[center])+.18*noise(u,v,.87,381),.03,.97),clump=n<4;
    // Use oblique groups for the canopy and individual silhouettes along its rim.
    const vigor=clamp(.49+.87*noise(u,v,.75,898)+.22*(r(1800+n)-.5));
    let width=clump?.78+.22*vigor:(fir?.27:.39)+.13*vigor+.12*r(1250+n);
    // Taper the canopy at exposed edges without filling adjoining scrub.
    if(hit!=='F'){
     const fringe=clamp((Math.hypot(u-x,v-y)-.44)*3)
     width*=hit==='s'?.4:mix(.84,.38,fringe)
    }
    else if(!clump)width*=.79+.29*world.forest[idx];
    if(hit==='h'||hit==='b')width*=.78;
    width=Math.min(width,bank*2.7);
    const variant=clump?(fir?3:4):fir?chooseFir(u,v+width*.38,r,n):5
    const aspect=fir&&!clump ? .85+.42*r(412+n) : .96+.18*r(412+n)
    add('tree',variant,u,v+width*.38,width,aspect)

   }
  }
  if(c==='g')farmland.plan({i,j,x,y,r,near,add});
  if(c==='p'||c==='h'&&(!count('h')||r(54)>.55||count('~'))){
   const herdSize=3+Math.floor(2*r(24));
   const phase=r(634)*Math.PI*2;
   const lookout=Math.floor(r(635)*herdSize)
   const cx=x+((near[0]==='~')-(near[1]==='~'))*.09+(r(601)-.5)*.12,cy=y+.12+(r(602)-.5)*.13;
   // A foreground summit can project across the pasture two rows behind it.
   const peaks=[]
   for(let b=j;b<=Math.min(j+2,h-1);b++)for(let a=Math.max(0,i-1);a<=Math.min(w-1,i+1);a++){
    const peak=mountains.nodes.get(b*w+a)
    if(peak)peaks.push(peak)
   }
   const taken=[];
   for(let n=0;n<herdSize;n++){
    let best=-Infinity,choice;
    for(let q=0;q<(peaks.length?30:12);q++){
     const k=n*32+q,angle=phase+k*2.39996,radius=.17+.21*r(831+k);
     const u=clamp(cx+Math.cos(angle)*radius,x-.365,x+.365),v=clamp(cy+Math.sin(angle)*radius*.79,y-.21,y+.448);
     const idx=(j*8+Math.floor((v-y+.5)*8))*8*w+i*8+Math.floor((u-x+.5)*8);
     let space=.44;
     for(const [a,b] of taken)space=Math.min(space,Math.hypot(u-a,(v-b)*1.39));
     let overlap=0
     for(const peak of peaks){
      const dy=peak.v-v
      const radius=.84-.31*Math.max(0,dy-.46)
      const intrusion=Math.min(radius-Math.abs(peak.u-u),1.98-dy,dy+.48)
      overlap=Math.max(overlap,intrusion)
     }
     const score=space-overlap*2.45-(peaks.length?3.5*Math.max(0,.35-space):0)-.46*world.stone[idx]+.24*flowMap.distance(u,v)-Math.max(0,.17-world.coastDist[idx])*3-(c==='p'&&u<x-.11&&v>y+.04?.44:0);
     if(score>best){best=score;choice=[u,v]}
    }
    taken.push(choice);
    // One raised head per flock. Most cattle face their herd's main direction.
    const pose=c==='p'?50+Number((n===lookout)!==(r(636)>.5)):48+Number(n===lookout)
    add(c==='p'?'cow':'sheep',pose,...choice,(c==='p'?.43:.33)*(.92+.15*r(333+n)),1,2)
   }
  }
  if(c==='r')add('horse',15,x,y+.3,.82,1,2);
  if(c==='w')add('marsh',-1,x,y,.65);
 }
 world.objects=farmland.fitPlots(world,S);
}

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
function siteSprites(g,L){
 const result=[]
 function add(x,y,variant,scale,dx,dy,layer){
  result.push({cell:[x,y],variant,scale,x:(x+.5+shift(y)+dx)*L,y:(y+.5+dy)*L,ratio:1,layer})
 }
 for(const [key,n] of Object.entries(g.levels||{})){
  if(!n)continue
  const [x,y]=key.split(',').map(Number)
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
   const right=areas.rows[l][k+1],down=areas.rows[l+1]?.[k];
   if(right&&right!=='0'&&right!==id){
    const start=extendY&&l===0?-4:l,end=extendY&&l===2*h-1?l+4:l;
    for(let y0=start;y0<=end;y0++)world.borders.push(provinceEdge((k+1)/2,y0/2,true,S,noise))
   }
   if(down&&down!=='0'&&down!==id)world.borders.push(provinceEdge(k/2,(l+1)/2,false,S,noise))
  }

 }
 world.borders=contourBorders(world,S)
}

function generateWorld(input){return compute(validatedGridCopy(input))}
function updateCell(world,x,y,newCell){
 return generateWorld(editGrid(world.grid,x,y,newCell))
}
let landBuilds=0;
function compute(grid){
 landBuilds++;
 const {w,h,seed,cells,cellSize:S=128}=grid,res=8;
 const {noise,rand}=randomField(seed),N=w*h*64;
 const extendY=grid.edgeY==="continue";
 const world={grid,extendY,res,objects:[],borders:[],rivers:[]};
 for(const k of ['height','forest','coastDist','moisture','stone','wet'])world[k]=new Float32Array(N);
 const raw=(x,y)=>cells[y]?.[x]??'~',map=cells.map(s=>s.split(''));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(raw(x,y)==='?'){
  const votes={};let max=0,c='~';
  for(const [a,b] of neighbors(x,y)){
   let t=cells[b]?.[a];if(!t||t==='?')continue;
   votes[t]=(votes[t]||0)+1;if(votes[t]>max){max=votes[t];c=t}
  }
  map[y][x]=c
 }
 const at=(x,y)=>map[y]?.[x]??'~';
 const areas=resolveRegions(grid,at);
 world.provinceSquares=areas.rows;world.provinces=areas.majority;
 const flowMap=traceWater(grid,noise,S);
 const factory=typeof createFarmland==='function'?createFarmland:require('./farmland.js').createFarmland;
 const farmland=factory({at,flowMap,rand,noise,clamp,mix,shift});
 world.rivers=flowMap.rivers;
 const context={w,h,at,extendY,rand,noise,flowMap,farmland,S}
 context.mountains=mountainPlan(context)
 world.ranges={summits:[...context.mountains.nodes.values()],links:context.mountains.edges}
 buildRelief(world,context)
 world.mesh=surfaceMesh(world)
 placeNature(world,context)
 buildBoundaries(world,{w,h,areas,extendY,noise,S})
 world.revision=0
 world.crossings=capitalCrossings(world,S)
 world.land=Object.freeze(Object.fromEntries(['ranges','height','moisture','forest','stone','wet','coastDist','rivers','mesh','objects'].map(k=>[k,world[k]])))
 return world
}
if(typeof module!=='undefined')module.exports={generateWorld,updateCell,sampleScene,randomInput,neighbors,setBuilding,setCity,setFort,setPort,setRoad,buildCount:()=>landBuilds};
