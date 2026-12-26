'use strict';
// Кадр: порядок слоёв, камера, запуск. Темы лежат в своих файлах и получают зависимости аргументом.
const canvas=document.querySelector('#map'),ground=document.querySelector('#land');
const ctx=canvas.getContext('2d'),gl=ground.getContext('webgl2',{alpha:false,antialias:false});
let provinceView=false;
let world,zoom=1,cx,cy,dpr,showGrid=false,scheduled=false;
let hover=null; // клетка [x,y] под курсором
let onFrame=null; // зовётся после каждого кадра: слой хозяина страницы едет вместе с картой
let viewW=innerWidth,viewH=innerHeight; // размер карты на странице; вне редактора она меньше окна
if(gl===null)throw Error('Для карты нужен WebGL 2')
let diagnostic=0;
// Меняющиеся значения модули читают отсюда в момент рисования.
const live={get zoom(){return zoom},get dpr(){return dpr},get K(){return K},get W(){return W},get H(){return H},get world(){return world},get active(){return active},get objects(){return objects}};
const terrainLayer=createGround({gl,SUN});
const {spriteAt,illuminate,castShadow,treeShade,shadow}=createSpritePainter({ctx,clamp,SUN,live});
const cutSheet=createSheetCutter({sprite,clamp});
const trees=createTreePrep({sprite,clamp,smooth});
const footing=createFooting({ctx,castShadow,S,K:Math.SQRT1_2,clamp,smooth,randomField});
const coast=createCoastPainter({ctx,sprite,spriteAt,shadow,S,live,shift});
const ranges=createRangePainter({ctx,sprite,spriteAt,illuminate,shadow,clamp,smooth,mix,lightAt,SUN,S,live});
const towns=createTowns({sprite,clamp,smooth});
const drawMarshes=createMarshPainter({ctx,S,live});
const overlay=createOverlay({ctx,S,shift,project,codes,provinceNumber,live});
const figures=createFigures({ctx,S,sprite,spriteAt,live});
const signs=createSigns({ctx,S,shift,live,placeSigns,provinceNumber,figures,shipBerths,sprite,spriteAt});
const realm=createRealm({ctx,S,shift,live});
const frontier=createFrontier({ctx,S,live,provinceNumber,randomField});
const names=createNames({ctx,S,shift,live,placeNames,provinceNumber});

let drawPlot;
function terrain(){terrainLayer.upload(active.mesh,K,landscape.surface(active.mesh))}
function stroke(paths,color,width){
 ctx.strokeStyle=color;ctx.lineWidth=width;
 for(const path of paths)if(!path.center||Math.abs(path.center[0]-cx)<viewW/zoom/2+margin/zoom+90&&Math.abs(path.center[1]-cy)<viewH/zoom/2+margin/zoom+90)ctx.stroke(path);
}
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
function draw(){
 scheduled=false;
 const wide=turn();
 zoom=clamp(zoom,Math.max(.04,least()),8);
 cx=wide?cx-Math.floor(cx/wide)*wide:clamp(cx,0,(W+.5)*S);
 cy=clamp(cy,0,H*S*K);
 if(dirty||sceneRevision!==active.revision||!glide())fullFrame();
 onFrame?.();
}
function fullFrame(){
 if(sceneRevision!==active.revision)refreshGame();
 const w=viewW+2*margin,h=viewH+2*margin;
 if(margin)size(w,h);
 painted(w,h);
 ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
 // Каждая копия — та же карта, а камера отодвинута на круг.
 const home=cx,shifts=copies(w);
 shifts.forEach((by,n)=>{cx=home-by;terrainLayer.draw(cx,cy,zoom,w,h,diagnostic,n>0)});
 if(!diagnostic)for(const by of shifts){cx=home-by;layers(w,h)}
 cx=home
}
// Всё поверх земли: одна копия карты.
function layers(w,h){
 ctx.resetTransform();ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=1;
 ctx.scale(dpr,dpr);ctx.translate(w/2,h/2);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
 const visible=(u,v)=>Math.abs(u-cx)<w/2/zoom+160&&Math.abs(v-cy)<h/2/zoom+160;

 coast.drawCliffs(rocks,visible);
 drawMarshes(marshes,visible);
 ctx.lineCap=ctx.lineJoin='round';

 for(const o of objects)if(o.groundPatch&&visible(o.u,o.v))drawPlot(ctx,o)
 ranges.drawRanges(objects,visible)
 coast.drawHeadlands(visible)
 if(tracks.length)cutRoadPasses(ctx)
 for(const o of objects)if(o.id===-2&&!o.groundPatch&&visible(o.u,o.v))drawPlot(ctx,o)

 footing.draw(houseRows,visible)
 for(const {tile,x,y} of waterTiles.values())if(visible(x+128,y+128))ctx.drawImage(tile,x,y,256,256)

 drawInfrastructure();

 function boundaryLayer(){
 if(showBorders){
  stroke(frontier.within(borders),'#fffbe680',Math.max(.7,.42/zoom))
 }
 signs.drawTints()
 frontier.draw()
 realm.draw()
 // A provincial boundary passes underneath the bridge deck.
 drawCrossings(visible)
 }
 let boundaries=false,plans=false
 for(const o of objects){
  if(!boundaries&&o.layer>=3){boundaryLayer();boundaries=true}
  if(!plans&&o.layer>=5){drawRoadPlans();plans=true} // поверх леса и городов, под знаками и отрядами
  if(o.id===-2||o.anchor)continue
  const {u,h:ratio,sprite:s}=o;
  const town=towns.TOWN[s.name]
  const width=o.w*(town?town.widen:1)
  const v=o.v+(town?town.drop*S:0)
  if(!visible(u,v))continue;
  const img=s.image,height=width*img.height/img.width*ratio*(town?1.065:1);
  const [ax,ay]=s.anchor;
  if(town){
   ctx.save()
   ctx.globalAlpha=.68
   ctx.drawImage(towns.contact.get(s),u-width*ax+width*.015,v-height*ay+height*.032,width,height)
   ctx.restore()
  }
  if(s.type){ // домик: тень у стен рисует footing, краски не блёкнут в тени рельефа
   ctx.drawImage(illuminate(spriteAt(s,width*zoom*dpr),Math.max(1.02,o.light)),u-width*ax,v-height*ay,width,height)
   footing.drawFront(o)
   continue
  }
  const crowd=crowds.get(o)
  if(crowd)treeShade(s,u,v,width,height,ax,ay,o.light,crowd)
  else{
   castShadow(s,u,v,width,height,ax,ay,o.light);
   if(s.ground==='wide'){
    ctx.globalAlpha=town?.54:.26;
    ctx.drawImage(shadow,u-width*.29,v-height*.52,width*1.21,height*.76);
   }
   ctx.globalAlpha=s.ridge?.3:s.id!==undefined?(s.shade??.66)*.6:.66;
   if(s.ridge)ctx.drawImage(shadow,u-width*.42,v-height*.47,width*1.1,height*.65);
   else ctx.drawImage(shadow,u-width*.45,v-height*.34,width*1.22,height*.59);
  }
  ctx.globalAlpha=1;
  ctx.drawImage(illuminate(spriteAt(s,width*zoom*dpr),o.light),u-width*ax,v-height*ay,width,height);
 }
 if(!boundaries)boundaryLayer()
 if(!plans)drawRoadPlans()
 if(provinceView)overlay.drawProvinces(visible);
 overlay.drawCityLabels();
 signs.drawSigns(visible);
 names.draw(visible,signs.spots,tracks);
 if(roadPreview){
  ctx.save();ctx.strokeStyle='#fff1a5';ctx.lineWidth=ROAD_WIDTH;ctx.globalAlpha=.72
  ctx.setLineDash([5,3]);ctx.stroke(roadPreview);ctx.restore()
 }
 if(roadStart&&String(roadStart)!==String(hover))overlay.drawHover(...roadStart);
 if(hover)overlay.drawHover(...hover);
 if(showGrid)overlay.drawGrid(labels,visible);
}
function renderWorld(data,target,camera={},options={}){
 const L=data.grid.cellSize??128;
 K=options.square?1:Math.SQRT1_2;
 provinceView=!!options.provinces;showGrid=!!options.grid;showBorders=options.borders!==false;labels=!!options.labels;
 install(data);
 zoom=(camera.zoom??1)*L/S;cx=(camera.x??W*L/2)*S/L;cy=(camera.y??H*L/2)*S*K/L;
 draw();
 if(target&&target!==canvas){
 const c=target.getContext('2d');for(const layer of [ground,canvas])c.drawImage(layer,0,0,target.width,target.height)
 }
}
function invalidate(){dirty=true;schedule()}
function schedule(){
 if(!scheduled){scheduled=true;requestAnimationFrame(draw)}
}
function resize(w=innerWidth,h=innerHeight){
 viewW=w;viewH=h;
 dpr=Math.min(devicePixelRatio,2);
 if(margin)return; // канвы с запасом меняет fullFrame, когда до этого дойдёт
 size(viewW,viewH);invalidate();
}
function size(w,h){
 const [wide,high]=[Math.floor(w*dpr),Math.floor(h*dpr)];
 for(const c of [canvas,ground]){
  if(margin)Object.assign(c.style,{width:w+'px',height:h+'px'});
  if(!margin||c.width!==wide||c.height!==high){c.width=wide;c.height=high}
 }
 gl.viewport(0,0,ground.width,ground.height)
}
function scaleAt(x,y,f){
 const old=zoom;
 zoom=clamp(old*f,Math.max(.1,least()),8);
 cx+=(x-viewW/2)*(1/old-1/zoom);cy+=(y-viewH/2)*(1/old-1/zoom);moved();
}
// Порядок важен: вырезки берут исходную картинку до её обработки.
async function initialize(){
 await loadSprites();
 const all=Object.values(sprite);
 for(const s of all)if(s.use==='sheet')cutSheet(s);
 drawPlot=createPlotPainter({source:sprite['wheat-a'].image,makeCanvas:()=>document.createElement('canvas'),randomField,mix,clamp});
 towns.prepare();
 prepareLivestock(sprite);
 for(const s of all)if(s.foot)ranges.blendFootprint(s);
 for(const s of all)if(s.cut)trees.cutCrown(s);
 for(const s of all)if(s.canopy)trees.shadeCanopy(s);
 toneNature(all);
 coast.prepare(sprite.granite.image);
 terrainLayer.bindTextures(['meadow','hill','deep','shoal'].map(name=>sprite['tex-'+name].image));
}
