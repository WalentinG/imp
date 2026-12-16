'use strict';
const canvas=document.querySelector('#map'),ground=document.querySelector('#land');
const ctx=canvas.getContext('2d'),gl=ground.getContext('webgl2',{alpha:false,antialias:false});
const field=document.querySelector('input'),toggle=document.querySelector('#grid');
let provinceView=false;
let world,images,zoom=1,cx,cy,dpr,showGrid=false,count,scheduled=false;
let hover=null; // клетка [x,y] под курсором
if(gl===null){document.querySelector('#status').textContent='Для карты нужен WebGL 2';throw Error('WebGL 2')}
const program=gl.createProgram();
function shader(type,code){
 const s=gl.createShader(type);
 gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+code);
 gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
 gl.attachShader(program,s);
}
shader(gl.VERTEX_SHADER,`
layout(location=0) in vec4 vertex;
layout(location=1) in vec3 slope;
layout(location=2) in vec3 habitat;
out vec3 cover;
uniform vec4 view;
out vec2 uv;
out vec2 relief;
out vec3 normal;
void main(){
 uv=vertex.xy;
 relief=vertex.zw;
 normal=slope;cover=habitat;
 vec2 pos=vec2(uv.x*64.,uv.y*64.-vertex.z);
 gl_Position=vec4((pos-view.xy)*view.zw,0.,1.);
}`);
shader(gl.FRAGMENT_SHADER,`
in vec2 uv;
in vec2 relief;
in vec3 normal;
uniform int diagnostic;
in vec3 cover;
uniform sampler2D meadow,hill,deep,shoal;
out vec4 color;
// Contour-aligned bands terrain detail, sampled in world space.
float foldAt(vec2 p){
 return texture(hill,p*vec2(.13,.37),1.45).g;
}
void main(){
 vec2 drift=texture(hill,uv/9.).rg-.35;
 vec3 grass=texture(meadow,uv/6.+drift*.085,.75).rgb;
 vec3 rough=texture(hill,uv/4.+drift*.053).rgb;
 // Keep swells and breaking water anchored to the map at every zoom.
 vec2 swell=mat2(.8,.6,-.6,.8)*uv;
 vec3 wave=texture(deep,uv/8.6+drift*.06).rgb;
 vec3 ripples=texture(deep,swell/3.7).rgb;
 // Long wind streaks and short cross-waves share map coordinates.
 vec2 wind=mat2(.91,.415,-.415,.91)*uv;
 vec3 chop=texture(deep,wind*vec2(.19,.56)+drift*.044).rgb;
 float sheen=texture(shoal,wind*vec2(.33,1.16)+drift*.05).r;
 float grain=rough.g-.36;
 float shore=relief.y+.68*grain+.32*(chop.g-.21);
 vec3 shallows=texture(shoal,uv/4.8).rgb;
 // Broad turquoise pools alternate with deep water at exposed headlands.
 float pool=texture(shoal,uv/6.1+drift*.09).g;
 // Broad sand bars are broken up by darker submerged ridges.
 float bar=texture(shoal,wind*vec2(.23,.48)+drift*.12).g;
 float bed=shore+drift.r*.91+2.37*(pool-.32)+1.96*(bar-.34);
 float shelf=smoothstep(-2.65,.16,bed);
 float reef=smoothstep(.26,.52,bar+.37*grain);
 vec3 sea=mix(mix(wave,ripples,.21),chop,.49)*vec3(1.29,1.02,1.01);
 vec3 lagoon=mix(vec3(.61,.78,.89),vec3(.83,1.28,1.17),reef)*shallows;
 vec3 ocean=mix(sea,lagoon,shelf);
 ocean+=vec3(.145,.18,.22)*smoothstep(.034,.125,sheen)*(.3+.7*reef);
 ocean+=vec3(.74,.77,.74)*smoothstep(.071,.15,sheen)*smoothstep(.169,.27,chop.g);
 // Broken crests in the shallows, fading out offshore.
 float surge=texture(shoal,swell/2.7+drift*.045).g;
 float wash=1.-smoothstep(.08,.93,abs(shore+.34+grain*.72));
 float crest=smoothstep(.368,.485,surge*.62+shallows.g*.38+grain*.27);
 // Foam follows the irregular shelf instead of repeating with each rock sprite.
 float breaker=texture(shoal,swell/1.65+drift*.065).g;
 float turbulence=breaker*.44+surge*.36+shallows.g*.20;
 float lace=1.-smoothstep(.037,.215,abs(shore+.62+(turbulence-.36)*2.72+.54*(reef-.5)));
 float backwash=1.-smoothstep(.04,.88,abs(shore+.57));
 float rip=texture(deep,swell/1.9+drift*.1).g;
 float runup=shore+1.04+.94*(pool-.32)+1.35*(rip-.24);
 float curl=1.-smoothstep(.018,.19,abs(runup));
 float froth=curl*smoothstep(.235,.415,breaker*.56+rip*.44+grain*.5);
 ocean+=vec3(.052,.124,.102)*backwash*(.36+.8*reef);
 float streak=texture(shoal,swell/vec2(4.5,2.8)).r;
 float glint=smoothstep(.095,.25,streak)*smoothstep(.31,.435,surge);
 ocean+=vec3(.47,.50,.48)*glint*shelf;
 float spray=smoothstep(.328,.40,turbulence)*lace;
 ocean=mix(ocean,vec3(.89,.98,.96),clamp(wash*crest*.94+spray*1.18+froth*.88,0.,1.));
 float detail=texture(hill,uv/1.8,.95).g-.36;
 vec2 crags=vec2(dFdx(detail),dFdy(detail));
 vec3 n=normalize(vec3(normal.xy*1.49+vec2(detail,grain)*.39+clamp(crags*.48,-.135,.135),1.));
 float stone=smoothstep(.32,.8,1.-n.z+grain*.35+relief.x*.005);
 // Broad turf folds, warped by the terrain rather than by screen derivatives.
 vec2 foldUV=mat2(.86,-.5,.5,.86)*uv*vec2(.16,.46)+drift*.09;
 float folds=texture(hill,foldUV,1.2).g;
 float grit=texture(meadow,foldUV*2.8,.7).g-.33;
 vec3 soil=mix(grass,rough,clamp(.64+drift.g*1.3,.38,.91));
 soil=mix(soil,grass,.24)*vec3(.98,1.,1.06)+detail*.07+(folds-.37)*.34+grit*.12;
 // Exposed scree and forest litter continue beyond the sprite footprints.
 float variation=detail*.54+grain*.31+drift.g*.27;
 float foothill=smoothstep(.04,.8,cover.x+variation);
 float canopy=smoothstep(.045,.9,cover.y+variation);
 float wet=smoothstep(.12,.95,cover.z+variation);
 vec3 moss=vec3(.275,.285,.102)+vec3(.56,.54,.31)*(folds+detail-.37);
 vec3 slate=vec3(.345,.325,.28)+grain*.56+detail*.44;
 soil=mix(soil,moss,foothill*.48);
 soil=mix(soil,slate,max(stone*.79,foothill*smoothstep(.22,.8,variation*2.5+.34)));
 // Carry stone through the saddles, even below the faded sprite edges.
 float ridgeRock=smoothstep(.56,.96,cover.x)*smoothstep(6.,14.,relief.x);
 soil=mix(soil,slate*vec3(.94,.93,.92),.72*ridgeRock);
 soil=mix(soil,soil*vec3(.49,.60,.46)+vec3(.011,.014,.005),canopy);
 float puddle=smoothstep(.51,.68,wet*.62+grain*.82+detail*.9-drift.g*.28);
 soil=mix(soil,vec3(.197,.239,.115)+detail*.28,wet*.62);
 soil=mix(soil,vec3(.085,.173,.151)+wave*.28,puddle*.76);
 soil+=vec3(.22,.26,.18)*puddle*smoothstep(.02,.11,grain);
 soil=mix(soil,vec3(.94,.92,.88),smoothstep(48.,64.,relief.x+grain*18.)*n.z);
 vec2 ridgeUV=mat2(.86,-.51,.51,.86)*uv+drift*.12+vec2(.06,-.09)*folds;
 float f0=foldAt(ridgeUV);
 float fx=foldAt(ridgeUV+vec2(.014,0.));
 float fy=foldAt(ridgeUV+vec2(0.,.014));
 float reliefMask=(1.-.74*wet)*(.57+.43*smoothstep(.04,.29,length(normal.xy)));
 vec2 gradients=mat2(.86,.51,-.51,.86)*vec2(f0-fx,f0-fy);
 n=normalize(n+vec3(clamp(gradients*2.65,-.32,.32)*reliefMask,0.));
 soil+=vec3(.29,.25,.11)*(f0-.35)*reliefMask;
 vec3 sun=normalize(vec3(${SUN.x},${SUN.y},${SUN.z}));
 float fine=dot(n-normalize(vec3(normal.xy*1.49,1.)),sun);
 // Fine meadow relief in world coordinates. Sample at a fixed world
 // distance so the highlights do not reverse or slide as the camera pans.
 vec2 turf=uv*vec2(.54,.86)+.038*drift;
 float blade=texture(meadow,turf).g;
 float lee=texture(meadow,turf+sun.xy*.009).g;
 float coverLight=(1.-wet*.76)*(1.-ridgeRock*.84)*(1.-canopy*.62);
 float raking=clamp((blade-lee)*1.24,-.18,.19)*coverLight;
 float exposure=clamp(normal.z+.86*fine+raking,.41,1.72);
 float daylight=smoothstep(.52,1.23,exposure);
 soil*=mix(vec3(.93,1.015,1.06),vec3(1.18,1.14,.88),daylight)*exposure;
 soil+=vec3(.008,.013,.021)*(1.-daylight);
 soil+=vec3(.19,.165,.09)*(blade-.36)*coverLight;
 if(diagnostic!=0){
  vec3 clay=vec3(.62,.55,.43)*normal.z;
  vec3 illumination=vec3(.54*normal.z);
  color=vec4(mix(vec3(.06,.16,.21),diagnostic==1?clay:illumination,smoothstep(-.03,.03,relief.y)),1.);
  return;
 }
 vec3 rgb=mix(ocean,soil,smoothstep(-.035,.02,shore));
 color=vec4(clamp((rgb-.32)*1.045+.32+vec3(.009,.002,-.003),0.,1.),1.);
}`);
gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);
let diagnostic=0;
const debugUniform=gl.getUniformLocation(program,'diagnostic')
const view=gl.getUniformLocation(program,'view');
const buffer=gl.createBuffer(),indices=gl.createBuffer();
async function prepareAtlas(atlas,cols=3){
 const size=atlas.width/cols;
 for(let i=0;i<cols*cols;i++){
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const c=tile.getContext('2d');
  c.drawImage(atlas,-(i%cols)*size,-Math.floor(i/cols)*size);
  const pixels=c.getImageData(0,0,size,size),rgba=pixels.data;
  for(let j=0;j<rgba.length;j+=4){
   if(cols===3&&(i===5||i===4)&&rgba[j+1]>rgba[j+2]){
    rgba[j]*=.75;rgba[j+1]*=.86;rgba[j+2]*=.81;
   }
   const spill=Math.min(rgba[j],rgba[j+2])-rgba[j+1];
   if(spill>10){
    rgba[j+3]=255*clamp(1-(spill-10)/105);
    rgba[j+2]=Math.min(rgba[j+2],rgba[j+1]+8);
    rgba[j]=Math.min(rgba[j],rgba[j+1]+42);
   }
  }
  if(cols===2)for(let j=0;j<rgba.length;j+=4){
   const x=(j/4)%size,y=Math.floor(j/4/size);
   const end=.748+.022*Math.sin(x*.072)+.012*Math.cos(x*.127);
   rgba[j+3]*=clamp((end-y/size)*8)*clamp(Math.min(x,size-x)/size*9);
  }
  c.putImageData(pixels,0,0);
  images.push(tile);
  sources.push([.5,cols===2?.74:.94]);
 }
}

// Downsample oversized assets in stages to preserve fine foliage at map scale.
const reduced=new Map();
function spriteAt(index,span){
 let image=images[index],step=0;
 while(image.width>span*2.15&&image.width>60){
  const key=index*16+(++step);
  if(!reduced.has(key)){
   const tile=document.createElement('canvas');
   tile.width=Math.ceil(image.width/2);
   tile.height=Math.ceil(image.height/2);
   tile.getContext('2d').drawImage(image,0,0,tile.width,tile.height);
   reduced.set(key,tile);
  }
  image=reduced.get(key);
 }
 return image;
}

let coastStart;
// Isolated skerries use the same stone as their parent cliff. Reject
// points in narrow channels and keep a gap of open water behind each rock.
function drawSkerry(u,v,theta,len,depth){
 const phase=Math.sin(u*13.73+v*7.91)*43758.5453
 const t=phase-Math.floor(phase)
 if(t<.855||depth<.12)return
 const r=len*(.071+.081*Math.abs(Math.sin(phase)))
 if(r*zoom<2)return
 const distance=len*(.49+2.45*(t-.855))
 const x=u-distance*Math.cos(theta),y=v-distance*Math.sin(theta)
 if(world.coast(x/S,y/S)>-.35||world.coast((u+x)/(2*S),(v+y)/(2*S))>-.18)return
 ctx.save()
 ctx.translate(x,y*K)
 ctx.scale(r*(1+.23*Math.cos(phase)),r*K*(.82+.23*Math.sin(phase)))
 ctx.drawImage(shadow,-1.2,-.88,3.2,2.6)
 ctx.rotate(theta)
 ctx.strokeStyle='#d6ffff'
 for(let i=0;i<17;i++){
  const a=1.08+i*.244+.11*Math.sin(phase+i)
  const radius=1.03+.34*Math.cos(phase+7*i)
  ctx.globalAlpha=.58+.34*Math.sin(i*4+phase)
  ctx.lineWidth=.085+.095*Math.cos(i)**2
  ctx.beginPath()
  ctx.arc(0,0,radius,a,a+.12+.25*Math.sin(phase+i)**2)
  ctx.stroke()
 }
 ctx.rotate(-theta)
 const img=spriteAt((t>.93?10:64)+4,r*zoom*dpr*3)
 ctx.globalAlpha=1
 ctx.beginPath()
 ctx.ellipse(0,-.53,1.02,1.12,0,0,Math.PI*2)
 ctx.clip()
 ctx.drawImage(img,t>.93?-1.42:-1.94,t>.93?-1.57:-2.02,2.84,t>.93?2.35:3.28)
 ctx.restore()
}

function terrain(){
 const {verts:base,ids}=active.mesh,verts=K===1?base:base.slice();
 if(K!==1)for(let i=0;i<verts.length;i+=10){verts[i+1]*=K;verts[i+2]*=K}
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,40,0);
 gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,16);
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,40,28);

 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW);
 count=ids.length;
}
function stroke(paths,color,width){
 ctx.strokeStyle=color;ctx.lineWidth=width;
 for(const path of paths)if(!path.center||Math.abs(path.center[0]-cx)<innerWidth/zoom/2+90&&Math.abs(path.center[1]-cy)<innerHeight/zoom/2+90)ctx.stroke(path);
}
// Cache a soft alpha silhouette per sprite, shared by all instances and zooms.
const silhouettes=new Map();
const litCache=new WeakMap()
function illuminate(source,light){
 const level=Math.round(clamp(1.1-light,-.42,.6)*10)
 if(!level)return source
 let cache=litCache.get(source)
 if(!cache){cache=new Map();litCache.set(source,cache)}
 if(cache.has(level))return cache.get(level)
 const tile=document.createElement('canvas')
 tile.width=source.width;tile.height=source.height
 const c=tile.getContext('2d');c.drawImage(source,0,0)
 c.globalCompositeOperation='source-atop'
 c.globalAlpha=level>0?level*.048:-level*.024
 c.fillStyle=level>0?'#142234':'#ffe0a0'
 c.fillRect(0,0,tile.width,tile.height)
 cache.set(level,tile)
 return tile
}
function castShadow(id,u,v,w,h,ax,ay,light){
 const tree=id===3||id===4||id===5||id===6||id===7||id===56||id===57||id>=73&&id<=76||id>=80;
 const herd=id>=48&&id<=51||id===15,unit=id===29||id>=77&&id<=79;
 const field=id>=20&&id<=23||id===58||id===59;
 if(!(tree||herd||unit||field||id===69||id===70||id>=24&&id<=27))return;
 if(!silhouettes.has(id)){
  const tile=document.createElement('canvas');
  tile.width=tile.height=96;
  const c=tile.getContext('2d');
  const source=spriteAt(id+4,84);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    c.globalAlpha=.15/(1+.24*(i*i+j*j));
    c.drawImage(source,5+i,5+j,86,86)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-in';
  c.fillStyle='#10100b';c.fillRect(0,0,96,96);silhouettes.set(id,tile)
 }
 ctx.save();
 ctx.translate(u,v);
 if(field){
  ctx.globalAlpha=.55;
  ctx.translate(w*.029,h*.065)
 }else{
  const reach=(id===69||id===70)?.32:id===6?.72:tree?.54:herd?.69:unit?.68:.44;
  ctx.globalAlpha=(herd?.60:tree?.47:.49)*clamp(light,.47,1.12);
  ctx.transform(1,0,-reach,-reach*SUN.y/SUN.x*K,0,0)
 }
 ctx.drawImage(silhouettes.get(id),-w*(ax+5/86),-h*(ay+5/86),w*96/86,h*96/86);
 ctx.restore();
 if(herd||unit||tree){
  ctx.globalAlpha=.88;
  ctx.drawImage(shadow,u-w*.49,v-h*.12,w*1.07,h*.26);
  ctx.globalAlpha=1
 }
}
let drawWheat;
// Keep the alpha and fine detail of the atlas. A local light map spans the
// summit, flanks and foot. Only visible ranges need a composited texture.
const rockTiles=new Map()
function rockTile(o){
 const source=images[o.id+4], [ax,ay]=sources[o.id+4]
 // Reuse shared atlas levels at strategic zoom, avoiding cache churn.
 if(zoom<.95||o.w*zoom<54||o.id===55)return illuminate(spriteAt(o.id+4,o.w*zoom*dpr),o.light)
 const cap=zoom<1.7?192:432
 const width=Math.min(source.width,cap)
 if(rockTiles.get(o)?.width===width)return rockTiles.get(o)
 const tile=document.createElement('canvas')
 tile.width=width;tile.height=Math.ceil(width*source.height/source.width)
 const c=tile.getContext('2d')
 c.drawImage(source,0,0,width,tile.height)
 const mask=document.createElement('canvas')
 mask.width=mask.height=32
 const pen=mask.getContext('2d'),pixels=pen.createImageData(32,32)
 const [cx,cy]=o.anchor
 const span=o.w/S
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
  const tx=(i+.5)/32-ax,ty=(j+.5)/32/ay
  const x=cx+tx*span*.82,y=cy+(ty-.34)*span*.51
  const direct=lightAt(active.mesh,x,y)
  const face=clamp(tx*2*SUN.x+.52*SUN.y*(ty-.45),-.48,.48)
  const top=clamp((.56-ty)*2.7)
  const exposure=mix(direct,1.25,top*.8)+face*.77
  const k=(j*32+i)*4,lit=exposure>1
  pixels.data.set(lit?[255,207,129,Math.min(29,(exposure-1)*44)]:[16,24,33,Math.min(123,(1-exposure)*170)],k)
 }
 pen.putImageData(pixels,0,0)
 c.globalCompositeOperation='source-atop'
 c.drawImage(mask,0,0,width,tile.height)
 c.globalCompositeOperation='source-over'
 if(rockTiles.size>=128)rockTiles.delete(rockTiles.keys().next().value)
 rockTiles.set(o,tile)
 return tile
}
// Draw foothill trees with their parent slope, before nearer ridges and water.
function drawTreeline(o){
 if(o.id<61||o.id>68||o.id===64||o.w*zoom<68)return
 const [x,y]=o.anchor
 const phase=Math.sin(x*83+y*119)
 const flank=phase>0?1:-1
 const base=o.v-o.w*(.07+.035*Math.abs(phase))
 for(let i=0;i<5;i++){
  const jitter=Math.sin(i*53+x*16+y*7)
  const u=o.u+flank*o.w*(.16+.041*i+.025*jitter)
  const v=base+i*.016*o.w+jitter*.034*o.w
  const gx=u/S,gy=v/(S*K)
  if(world.coast(gx,gy)<.34||world.field(gx,gy,'scree')<.28)continue
  const id=80+(i+Math.floor(2+phase))%3
  const w=S*(.082+.049*(1-jitter)),img=spriteAt(id+4,w*zoom*dpr)
  const h=w*img.height/img.width
  ctx.drawImage(shadow,u-w*.6,v-h*.24,w*1.45,h*.38)
  ctx.drawImage(illuminate(img,o.light*.8),u-w*.5,v-h*.96,w,h)
 }
}
function drawRanges(visible){
 for(const o of naturalSprites){
  if(!o.anchor||!visible(o.u,o.v))continue
  const tile=rockTile(o),[ax,ay]=sources[o.id+4]
  const h=o.w*tile.height/tile.width*o.h
  ctx.drawImage(tile,o.u-o.w*ax,o.v-h*ay,o.w,h)
  drawTreeline(o)
 }
}

function draw(){
 scheduled=false;

 if(sceneRevision!==active.revision)refreshGame();
 const w=innerWidth,h=innerHeight;
 zoom=clamp(zoom,.04,8);
 cx=clamp(cx,0,(W+.5)*S);gl.clearColor(.025,.14,.21,1);gl.clear(gl.COLOR_BUFFER_BIT);
 cy=clamp(cy,0,H*S*K);
 gl.uniform1i(debugUniform,diagnostic);
 gl.uniform4f(view,cx,cy,zoom*2/w,-zoom*2/h);
 gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
 ctx.resetTransform();ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=1;ctx.clearRect(0,0,canvas.width,canvas.height);
 if(diagnostic)return;
 ctx.scale(dpr,dpr);ctx.translate(w/2,h/2);ctx.scale(zoom,zoom);ctx.translate(-cx,-cy);
 const visible=(u,v)=>Math.abs(u-cx)<w/2/zoom+160&&Math.abs(v-cy)<h/2/zoom+160;

 for(const [u,v,theta,id,len,rock,depth] of rocks)if(visible(u,v*K)){
  drawSkerry(u,v,theta,len,depth)
  ctx.save();ctx.translate(u,v*K);ctx.scale(1,K);ctx.rotate(theta);
  const high=id<4
  // The back of a promontory hides part of the cliff below its grass lip.
  const front=Math.max(0,-Math.sin(theta))
  const span=len*(high?1.5:1.21)
  const width=span*((high?.61+.155*front:.45)+.07*rock+.044*depth);
  // Shift the lip seaward next to cultivated land, leaving the field intact.
  const gx=u/S+.31*Math.cos(theta),gy=v/S+.31*Math.sin(theta)
  const row=Math.floor(gy),col=Math.floor(gx-shift(row))
  const farm=active.grid.cells[row]?.[col]==='g'
  ctx.translate(-width*(farm?.125:.032),0)
  const image=spriteAt(coastStart+id,width*zoom*dpr)
  // Local -X faces the sea. Project the fixed sun onto that face,
  // independent of the rotation used to follow the coast.
  const sunward=-(Math.cos(theta)*SUN.x+Math.sin(theta)*SUN.y)
  const rise=span*((high?.067:.043)+.036*rock+.021*depth)
  if(width*zoom>12){
   ctx.save()
   ctx.rotate(-theta)
   ctx.translate(.56*rise,rise)
   ctx.rotate(theta)
   ctx.globalAlpha=.52
   ctx.drawImage(cliffFace(image,0),-width*.51,-span*.62,width,span*1.24)
   ctx.restore()
  }
  ctx.drawImage(cliffFace(image,sunward>.24?3:sunward<-.24?1:2),-width*.49,-span*.63,width,span*1.26);
  ctx.restore()
 }
 for(const [u,v] of marshes)if(visible(u,v)){
  for(let n=0;n<10;n++){
   const t=n*2.4+v,r=4+Math.sqrt(n)*6;
   const x=u+Math.cos(t)*r,y=v+Math.sin(t)*r*.84;
   if(world.coast(x/S,y/(S*K))<.45)continue;
   const w=3+3*(1+Math.sin(t*3+u));
   ctx.beginPath();ctx.ellipse(x,y,w,w*.32,.21*Math.cos(t),0,Math.PI*2);
   ctx.fillStyle='#21362837';ctx.fill();
   ctx.beginPath();ctx.ellipse(x,y,w*.86,w*.25,.21*Math.cos(t),0,Math.PI*2);
   ctx.fillStyle='#36545844';ctx.fill();
   ctx.fillStyle='#b9cdbe77';ctx.fillRect(x-w*.5,y+.7,w*.5,.34);
   for(let m=0;m<10;m++){
    const f=Math.sin(136*m+t),a=x+w*.73+f*2.5,b=y+Math.cos(47*m+t)*1.1;
    ctx.strokeStyle=m%3===0?'#ab9d56ae':'#535320bb';ctx.lineWidth=.48;ctx.beginPath();
    ctx.moveTo(a,b);ctx.lineTo(a+f*1.28,b-2-2.5*Math.abs(Math.cos(m+t)));ctx.stroke()
   }
  }
 }
 ctx.lineCap=ctx.lineJoin='round';

 drawRanges(visible)
 for(const o of objects)if(o.id===-2&&visible(o.u,o.v))drawWheat(ctx,o)
 for(const {tile,x,y} of waterTiles.values())if(visible(x+128,y+128))ctx.drawImage(tile,x,y,256,256)

 drawInfrastructure();

 function boundaryLayer(){
 if(showBorders){
  stroke(borders,'#251b1099',1.29);
  stroke(borders,'#fffce7ec',.68)
 }
 // A provincial boundary passes underneath the bridge deck.
 drawCrossings(visible)
 }
 let boundaries=false
 for(const o of objects){
  if(!boundaries&&o.layer>=3){boundaryLayer();boundaries=true}
  const {id,u,h:ratio}=o;
  const city=id===69||id===70
  const width=o.w*(id===69?1.015:id===70?1.035:1)
  const v=o.v+(id===69?.055*S:0)
  if(id===-2||o.anchor)continue
  if(!visible(u,v))continue;
  const img=images[id+4],height=width*img.height/img.width*ratio*(city?1.065:1);
  const [ax,ay]=sources[id+4];
  if(city){
   ctx.save()
   ctx.globalAlpha=.68
   ctx.drawImage(silhouettesForTown.get(id),u-width*ax+width*.015,v-height*ay+height*.032,width,height)
   ctx.restore()
  }
  if(!o.farmEdge)castShadow(id,u,v,width,height,ax,ay,o.light);
  if(id>=56&&id<=57||id>=16&&id<20||id===69||id===70||id>=73&&id<=79){
   ctx.globalAlpha=city?.54:o.farmEdge?.32:.84;
   ctx.drawImage(shadow,u-width*.29,v-height*.52,width*1.21,height*.76);
  }
  const ridge=id===10||id>=61&&id<=68||id===55;
  ctx.globalAlpha=o.farmEdge?.41:ridge ? .46 : id>=65 ? .79 : id>=52 ? .35 : .82;
  if(ridge)ctx.drawImage(shadow,u-width*.42,v-height*.47,width*1.1,height*.65);
  else ctx.drawImage(shadow,u-width*.45,v-height*.34,width*1.22,height*.59);
  ctx.globalAlpha=1;
  ctx.drawImage(illuminate(spriteAt(id+4,width*zoom*dpr),o.light),u-width*ax,v-height*ay,width,height);
 }
 if(!boundaries)boundaryLayer()
 if(provinceView){
  ctx.save();ctx.textAlign='center';ctx.font='bold 9px sans-serif';
  for(let j=0;j<2*H;j++)for(let i=0;i<=2*W;i++){
   const id=active.provinceSquares[j][i],x=i*S/2,y=j*S*K/2;
   if(id==='0'||!visible(x,y))continue;
   ctx.fillStyle='hsla('+(parseInt(id,36)*137.508%360)+',72%,51%,.34)';
   ctx.fillRect(x,y,S/2,S*K/2);
   ctx.strokeStyle='#111a';ctx.lineWidth=1/zoom;
   ctx.strokeRect(x,y,S/2,S*K/2);
   ctx.lineWidth=2;ctx.strokeStyle='#141a20';ctx.fillStyle='#fff';
   ctx.strokeText(id,x+S/4,y+S*K/4+3);ctx.fillText(id,x+S/4,y+S*K/4+3)
  }
  ctx.restore()
 }
 ctx.font='bold 12px Georgia';ctx.textAlign='center';ctx.fillStyle='#fff9e8';ctx.strokeStyle='#20170fdb';ctx.lineWidth=2.2;
 for(const [index,t] of world.cities.entries()){
  let [x,y]=project(t.x,t.y+.48);
  // Leave the foreground free for grazing animals below the gate.
  const baseline=y+(active.grid.towns[index].type==='capital'?5:11)
  ctx.strokeText(t.city,x,baseline);ctx.fillText(t.city,x,baseline);
 }
 if(hover)drawHover(...hover);
 if(showGrid){

  ctx.lineWidth=1/zoom;ctx.strokeStyle='#fff9daaa';
  ctx.font='bold 10px monospace';ctx.textAlign='left';
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
   const x=(i+shift(j))*S,y=j*S*K;
   if(!visible(x,y))continue;
   if(labels){
    const t=active.grid.cells[j][i],n=codes.indexOf(t);
    ctx.fillStyle=(['#215acc','#a8e770','#ffda00','#ff8822','#00c680','#bd5923','#b19938','#007022','#996f59','#eeeef8','#664499'][n]||'#777777')+'65';
    ctx.fillRect(x,y,S,S*K);
    ctx.save();ctx.fillStyle='white';ctx.strokeStyle='black';ctx.lineWidth=2;
    for(let [str,v] of [[t,12],[i+','+j,S*K-3]]){ctx.strokeText(str,x+3,y+v);ctx.fillText(str,x+3,y+v)}
    if(active.grid.towns?.some(t=>t.x===i&&t.y===j)){ctx.strokeStyle='#ff3838';ctx.strokeRect(x+2,y+2,S-4,S*K-4)}
    ctx.restore()
   }
   ctx.strokeRect(x,y,S,S*K)
  }
  if(labels)for(const [n,path] of (active.grid.riverSquares||[]).entries()){
   ctx.save();ctx.beginPath();
   ctx.fillStyle='#00e8ff44';
   for(const [i,j] of path){
    ctx.fillRect((i*.5+.5)*S,j*.5*S*K,S*.5,S*.5*K);
    ctx.lineTo((i*.5+.75)*S,(j*.5+.25)*S*K)
   }
   ctx.lineJoin='round';ctx.lineCap='butt';
   ctx.strokeStyle='#052031';ctx.lineWidth=4.7;ctx.stroke();
   ctx.strokeStyle='#00dcff';ctx.lineWidth=3;ctx.stroke();
   const u=(path[0][0]*.5+.75)*S,v=(path[0][1]*.5+.25)*S*K;
   ctx.beginPath();ctx.arc(u,v,3.7,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();
   ctx.font='bold 8px sans-serif';ctx.lineWidth=2;ctx.strokeStyle='#061422';
   ctx.strokeText('Исток '+(n+1),u+5,v+3);ctx.fillText('Исток '+(n+1),u+5,v+3);ctx.restore()
  }
 }
}
function drawHover(i,j){
 const x=(i+shift(j))*S,y=j*S*K;
 ctx.save();ctx.lineJoin='miter';
 ctx.fillStyle='#fff3c424';ctx.fillRect(x,y,S,S*K);
 for(const [color,width] of [['#1a1208aa',4],['#ffe3a0',2]]){
  ctx.strokeStyle=color;ctx.lineWidth=width/zoom;ctx.strokeRect(x,y,S,S*K)
 }
 ctx.restore()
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
const shadow=document.createElement('canvas');
shadow.width=shadow.height=96;
const pen=shadow.getContext('2d'),shade=pen.createRadialGradient(48,48,0,48,48,48);
shade.addColorStop(0,'#110d05bf');shade.addColorStop(1,'#15110300');
pen.fillStyle=shade;pen.fillRect(0,0,96,96);
function invalidate(){
 if(!scheduled){scheduled=true;requestAnimationFrame(draw)}
}
function resize(){
 dpr=Math.min(devicePixelRatio,2);
 for(const c of [canvas,ground]){c.width=innerWidth*dpr;c.height=innerHeight*dpr}
 gl.viewport(0,0,ground.width,ground.height);invalidate();
}
function scaleAt(x,y,f){
 const old=zoom;
 zoom=clamp(old*f,.1,8);
 cx+=(x-innerWidth/2)*(1/old-1/zoom);cy+=(y-innerHeight/2)*(1/old-1/zoom);invalidate();
}
// Blend the bottom of each cutout into its actual ground. Keep summit silhouettes crisp.
function blendFootprint(id){
 const source=images[id+4];
 const tile=document.createElement('canvas');
 tile.width=source.width;tile.height=source.height;
 const c=tile.getContext('2d');
 c.drawImage(source,0,0);
 const pixels=c.getImageData(0,0,tile.width,tile.height);
 const data=pixels.data;
 const forest=id===56||id===57||id>=73;
 const low=id===55||id===64;
 for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++){
  const k=(x+tile.width*y)*4;
  if(!data[k+3])continue;
  const u=x/tile.width,v=y/tile.height;
  const rough=.035*Math.sin(u*38)+.02*Math.sin(u*89+y*.08);
  const edge=(id===68 ? .75 : id===64 ? .77 : .94)+rough;
  const blend=smooth(clamp((edge-v)/(forest ? .18 : low ? .31 : .24)));
  data[k+3]*=blend;
  if(id===55||id>=61&&id<=68){
   const foot=smooth(clamp((v-.43+rough)/.48))
   const luma=.25*data[k]+.62*data[k+1]+.13*data[k+2]
   // Lift snow and sunlit facets, keeping fissures dark and mossy feet soft.
   const summit=id>=61&&id!==64
   const snow=summit?smooth(clamp((luma-111)/92))*(1-foot):0
   const delta=summit?(luma-97)*.085+snow*17:(91-luma)*.13
   data[k]+=delta+foot*6;data[k+1]+=delta+foot*9;data[k+2]+=delta-foot*7
   data[k+3]*=1-(summit?.24:.52)*foot
  }
  const warmth=low ? .23 : forest ? .055 : id>=61&&id<=68 ? .025 : .086;
  const shade=1-warmth*(.6+.4*v);
  data[k]*=shade;data[k+1]*=shade;data[k+2]*=shade;
 }
 c.putImageData(pixels,0,0);
 images[id+4]=tile;
}
// Recover the visible wall base and exclude background left inside the atlas cutout.
// Coordinates are sprite-local, independent of the town's map position.
const silhouettesForTown=new Map()
function finishTown(id){
 const src=images[id+4],tile=document.createElement('canvas')
 const w=tile.width=src.width,h=tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const frame=c.getImageData(0,0,w,h),d=frame.data,raw=d.slice()
 // Restrict relief sharpening to opaque masonry and roof details.
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const k=4*(y*w+x)
  if(raw[k+3]<215)continue
  // Separate terracotta from stone. Warm sun catches the upper edges
  // of cornices, leaving the recesses immediately below in shade.
  const roof=clamp((raw[k]-raw[k+1]-30)/50)
  const edge=clamp((raw[k+4*w+1]-raw[k-4*w+1])*.13,-8,8)
  const light=1.08-.14*x/w-.085*smooth(clamp((y/h-.69)/.22))
  for(let n=0;n<3;n++){
   const i=k+n
   const avg=(raw[i-8]+raw[i+8]+raw[i-8*w]+raw[i+8*w])*.25
   const relief=clamp((raw[i]-avg)*.47,-19,19)
   d[i]=(raw[i]+relief+(raw[i]-108)*.073+edge*.59+roof*[7,-3,-6][n])*light
  }
 }
 // Break up the straight cut at the foot of each wall. Follow the
 // alpha contour so tower roofs and openings retain their sharp edges.
 for(let x=0;x<w;x++){
  let y=h-1
  while(y>h*.54&&raw[4*(y*w+x)+3]<96)y--
  const depth=h*(.026+.012*Math.sin(x*.71)+.006*Math.sin(x*.16))
  for(let n=0;y>h*.54&&n<depth;n++){
   const i=4*((y-n)*w+x)
   d[i+3]*=smooth(n/depth)
  }
 }
 c.putImageData(frame,0,0)
 images[id+4]=tile
 const contact=document.createElement('canvas')
 contact.width=w;contact.height=h
 const shadow=contact.getContext('2d')
 shadow.drawImage(tile,0,0)
 shadow.globalCompositeOperation='source-in'
 shadow.fillStyle='#201909';shadow.fillRect(0,0,w,h)
 silhouettesForTown.set(id,contact)
}
function prepareCapital(){
 const src=images[73],tile=document.createElement('canvas');
 tile.width=540;tile.height=410;
 const c=tile.getContext('2d');c.drawImage(src,0,0,540,410);
 const rgba=c.getImageData(0,0,540,410),p=rgba.data;
 // Continue the last masonry courses along the wall's projected baseline.
 for(let x=160;x<335;x++){
  const floor=x<308?351:356;
  const bottom=x<197?348:Math.min(368,347+(x-197)*.155)+(x>228&&x<270?5:0);
  for(let y=floor;y<bottom;y++){
   const to=4*(540*y+x),from=4*(540*(floor-1-(y-floor)%6)+x);
   for(let i=0;i<3;i++)p[to+i]=p[from+i]*(1-.37*(y-floor)/(bottom-floor));
   p[to+3]=p[from+3]*clamp((bottom-y)/2)
  }
 }
 c.putImageData(rgba,0,0);
 const outline=[[30,217],[44,184],[70,178],[78,158],[124,148],[146,121],[182,116],[211,121],[210,94],[239,54],[243,25],[249,27],[249,52],[278,94],[279,135],[314,144],[315,73],[325,75],[390,97],[378,120],[389,140],[353,134],[325,116],[324,144],[402,166],[403,183],[451,205],[443,237],[463,257],[443,276],[449,343],[374,382],[280,374],[226,364],[149,343],[76,306],[34,276]];
 c.globalCompositeOperation='destination-in';c.beginPath();
 for(const [x,y] of outline)c.lineTo(x,y);
 c.closePath();c.fill();
 images[73]=tile
}
// Bake crown self-shading once, before the zoom cache samples the sprites.
function shadeCanopy(id){
 const source=images[id+4],tile=document.createElement('canvas')
 const w=tile.width=source.width,h=tile.height=source.height
 const c=tile.getContext('2d')
 c.drawImage(source,0,0)
 const pixels=c.getImageData(0,0,w,h),d=pixels.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(y*w+x)
  if(!d[k+3])continue
  const depth=smooth(clamp(.72*y/h+.28*x/w))
  const sun=smooth(clamp((d[k+1]-80)/120))
  // Scrub has sun-bleached foliage and visible woody stems.
  if(id===6){
   const leaf=smooth(clamp((d[k+1]-d[k+2])/55))
   const light=.98-.42*depth+.14*sun
   d[k]=(d[k]+leaf*(14+24*sun))*light
   d[k+1]*=light*.93
   d[k+2]*=light*.74
   continue
  }
  const shade=.94-.48*depth+.11*sun
  d[k]*=shade*.93
  d[k+1]*=shade
  d[k+2]=d[k+2]*shade+depth*5
 }
 c.putImageData(pixels,0,0)
 images[id+4]=tile
}
// Recover a standing sheep from the flock, and turn the second cow toward
// the opposite side. Both keep the same ground anchors and cast eastward.
function prepareLivestock(){
 const sheep=document.createElement('canvas')
 sheep.width=90;sheep.height=87
 sheep.getContext('2d').drawImage(images[16],0,3,88,87,0,0,90,87)
 images[49+4]=sheep
 const src=images[51+4],cow=document.createElement('canvas')
 cow.width=src.width;cow.height=src.height
 const c=cow.getContext('2d')
 c.translate(cow.width,0);c.scale(-1,1);c.drawImage(src,0,0)
 const frame=c.getImageData(0,0,cow.width,cow.height)
 for(let j=0;j<cow.height;j++)for(let i=0;i<cow.width;i++){
  const k=(j*cow.width+i)*4
  const light=1.12-.24*i/cow.width-.14*j/cow.height
  for(let ch=0;ch<3;ch++)frame.data[k+ch]*=light
 }
 c.putImageData(frame,0,0)
 images[51+4]=cow
}
// Taper overlapping cliff ends and fade the inland grass into the ground.
// Cache by source mip and exposure, never by world position.
const shoreLighting=new WeakMap()
function cliffFace(src,level){
 let levels=shoreLighting.get(src)
 if(!levels)shoreLighting.set(src,levels=[])
 if(levels[level])return levels[level]
 const tile=document.createElement('canvas')
 tile.width=src.width;tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const w=tile.width,h=tile.height
 const frame=c.getImageData(0,0,w,h),d=frame.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(x+y*w)
  if(!d[k+3])continue
  // Preserve white spray, grass and transparent fringes. Only the opaque
  // mineral face beneath the turf receives the directional contrast.
  const face=smooth(clamp((x/w-.12)*6))*smooth(clamp((.66-x/w)*6))
  const rock=face*clamp((230-d[k+1])/65)*clamp((d[k+3]-85)/120)
  if(!level){
   d[k+3]*=rock;d[k]*=.28;d[k+1]*=.32;d[k+2]*=.4
  }else{
   const lip=smooth(clamp((x/w-.26)*5))
   const gain=((level-2)*.18+.35*lip-.23)*rock
   d[k]*=1+gain;d[k+1]*=1+.89*gain;d[k+2]*=1+.57*gain
  }
 }
 c.putImageData(frame,0,0)
 return levels[level]=tile
}
function featherShore(src){
 const tile=document.createElement('canvas')
 const w=tile.width=src.width,h=tile.height=src.height
 const c=tile.getContext('2d')
 c.drawImage(src,0,0)
 const frame=c.getImageData(0,0,w,h),p=frame.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(y*w+x)
  const edge=smooth(clamp(Math.min(y,h-1-y)/(.135*h)))
  const turf=smooth(clamp((x/w-.48)/.36))
  // The fine spray comes from the shader. Thin the baked
  // surf and remove the blue fringe left by the atlas matte.
  const sea=smooth(clamp((p[k+2]-p[k]+2)/19))*smooth(clamp((.47-x/w)*6))
  const white=smooth(clamp((Math.min(p[k],p[k+1],p[k+2])-151)/80))
  p[k+3]*=edge*(1-turf)*(1-.51*sea)*(1-.31*white*clamp((.43-x/w)*5))
  if(p[k+2]>p[k+1]&&p[k]>p[k+1])p[k+2]=p[k+1]
  p[k]*=1.06;p[k+1]*=1.02;p[k+2]*=.9
 }
 c.putImageData(frame,0,0)
 return tile
}
async function initialize(){
 images=await Promise.all(sources.map(async entry=>{
  const img=new Image();img.src=entry[2];await img.decode();return img;
 }));
 const peaks=images.pop();sources.pop();
 const atlas=images.pop();sources.pop();await prepareAtlas(atlas);await prepareAtlas(peaks,2);
 const extra=await Promise.all(detailsAtlas.map(async url=>{const item=new Image();item.src=url;await item.decode();return item;}));
 for(const img of extra){images.push(img);sources.push([.5,.91])}
 drawWheat=createWheatPainter({source:images[24],makeCanvas:()=>document.createElement('canvas'),randomField,mix,clamp});
 prepareCapital();
 finishTown(69);finishTown(70);
 prepareLivestock();
 for(const id of [10,52,53,54,55,56,57,61,62,63,64,65,66,67,68,73,74,75,76])blendFootprint(id);
 sources[68+4]=[.49,.71];
 // Individual firs fill narrow gaps between the forest and open terrain.
 const tree=images[7];
 for(const [left,top,width,height] of [[85,0,96,149],[0,54,81,145],[140,121,75,123]]){
  const tile=document.createElement('canvas');
  tile.width=width;tile.height=height;
  const c=tile.getContext('2d');
  c.drawImage(tree,left,top,width,height,0,0,width,height);
  const cut=c.getImageData(0,0,width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const k=(y*width+x)*4;
   const depth=y/height,side=Math.abs(x/width-.5);
   const limit=depth>.86 ? .14 : depth*.52+.12;
   cut.data[k+3]*=clamp((limit-side)*14);
  }
  c.putImageData(cut,0,0);
  images.push(tile);sources.push([.5,.96]);
 }

 for(const id of [3,4,5,6,80,81,82])shadeCanopy(id);
 coastStart=images.length;images.push(...await Promise.all(coastAtlas.map(async url=>{const item=new Image();item.src=url;await item.decode();return item;})));
 for(let i=coastStart;i<images.length;i++)images[i]=featherShore(images[i]);
 ['meadow','hill','deep','shoal'].forEach((name,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(program,name),i);
 });

}
