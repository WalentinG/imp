function generateWorld(input){return compute(validatedGridCopy(input))}
function updateCell(world,x,y,newCell){
 return generateWorld(editGrid(world.grid,x,y,newCell))
}
let landBuilds=0;
function compute(grid){
 landBuilds++;
 const {w,h,seed,cellSize:S=128}=grid,cells=grid.cells.map(landLook),res=8;
 const {noise,rand}=randomField(seed),N=w*h*64;
 const extendY=grid.edgeY==="continue";
 const world={grid,extendY,res,objects:[],borders:[],borderSides:[],rivers:[]};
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
 const factory=typeof createFarmland==='function'?createFarmland:require('../assets/farmland.js').createFarmland;
 // Keep crop identity for parcel boundaries, independently of the terrain beneath.
 const cropAt=(x,y)=>{const c=grid.cells[y]?.[x];return isCrop(c)?c:at(x,y)}
 const farmland=factory({at:cropAt,flowMap,rand,noise,clamp,mix,shift});
 world.rivers=flowMap.rivers;
 const context={w,h,at,cropAt,extendY,rand,noise,flowMap,farmland,S}
 context.mountains=mountainPlan(context)
 world.ranges={summits:[...context.mountains.nodes.values()],links:context.mountains.edges}
 buildRelief(world,context)
 world.mesh=surfaceMesh(world,flowMap.distance)
 placeNature(world,context)
 buildBoundaries(world,{w,h,areas,extendY,noise,S})
 world.revision=0
 world.crossings=capitalCrossings(world,S)
 world.land=Object.freeze(Object.fromEntries(['ranges','height','moisture','forest','stone','wet','coastDist','rivers','mesh','objects'].map(k=>[k,world[k]])))
 return world
}
if(typeof module!=='undefined')module.exports={generateWorld,updateCell,sampleScene,randomInput,neighbors,setBoard,areaOf,placeSigns,placeNames,setBuilding,setCity,setFort,setPort,setRoad,buildCount:()=>landBuilds};
