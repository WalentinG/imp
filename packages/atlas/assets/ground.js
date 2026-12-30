'use strict';
// Земля и вода: шейдер WebGL, сетка рельефа, четыре текстуры (meadow, hill, deep, shoal).
function createGround({gl,SUN}){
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
layout(location=3) in vec4 groundData;
out vec3 regional;
out vec2 tropics;
out vec3 current;
// Low-frequency wind field evaluated once per vertex, in world units.
float lattice(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noiseAt(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(lattice(a),lattice(a+vec2(1,0)),f.x),
            mix(lattice(a+vec2(0,1)),lattice(a+vec2(1)),f.x),f.y);
}
out float bedrock;
out vec3 cover;
uniform vec4 view;
out vec2 uv;
out vec2 relief;
out vec3 normal;
void main(){
 bedrock=groundData.r;regional=groundData.gba;
 tropics=vec2(0.);
 if(abs(regional.z-1./255.)<.001){
  tropics=vec2(1.,regional.y);
  regional.yz=vec2(0.);
 }
 uv=vertex.xy;
 vec2 p=mat2(.91,.415,-.415,.91)*uv;
 float turn=noiseAt(p*.126+12.6)-.5;
 float drift=noiseAt(p*vec2(.091,.16)+turn)-.5;
 float gust=noiseAt(p*vec2(.21,.57)+vec2(drift,turn)*1.31);
 current=vec3(turn,drift,gust);
 relief=vertex.zw;
 normal=slope;cover=habitat;
 vec2 pos=vec2(uv.x*64.,uv.y*64.-vertex.z);
 gl_Position=vec4((pos-view.xy)*view.zw,0.,1.);
}`);
shader(gl.FRAGMENT_SHADER,`
in vec2 uv;
in vec3 regional;
in vec2 tropics;
in vec2 relief;
in vec3 normal;
uniform int diagnostic;
uniform float seam; // 1 — копия карты справа от шва: её левый край проступает поверх прежней
in vec3 current;
in float bedrock;
in vec3 cover;
uniform sampler2D meadow,hill,deep,shoal;
out vec4 color;
// Contour-aligned bands terrain detail, sampled in world space.
float foldAt(vec2 p){
 return texture(hill,p*vec2(.13,.37),1.45).g;
}
void main(){
 float shown=mix(1.,smoothstep(-2.,1.,uv.x),seam);
 vec2 drift=texture(hill,uv/9.).rg-.35;
 vec3 grass=texture(meadow,uv/6.+drift*.085,.75).rgb;
 vec3 rough=texture(hill,uv/4.+drift*.053).rgb;
 // Keep swells and breaking water anchored to the map at every zoom.
 vec2 swell=mat2(.8,.6,-.6,.8)*uv;
 vec2 wind=mat2(.91,.415,-.415,.91)*uv;
 vec2 flow=current.xy;
 float gust=smoothstep(.14,.89,current.z+.32*flow.y);
 vec2 stream=wind+vec2(flow.x+.18*flow.y,.51*flow.y+.26*flow.x);
 vec3 wave=texture(deep,uv/8.6+flow*.34+drift*.04).rgb;
 vec3 ripples=texture(deep,swell/3.7-flow*.19).rgb;
 vec3 chop=texture(deep,stream*vec2(.195,.48)+drift*.046).rgb;
 float sheen=texture(shoal,stream*vec2(.38,.77)+drift*.082).r;
 float grain=rough.g-.36;
 float shore=relief.y+.68*grain+.32*(chop.g-.21);
 vec3 shallows=texture(shoal,uv/4.8).rgb;
 // Broad turquoise pools alternate with deep water at exposed headlands.
 float pool=texture(shoal,uv/6.1+drift*.09).g;
 // Broad sand bars are broken up by darker submerged ridges.
 float bar=texture(shoal,wind*vec2(.23,.48)+drift*.12).g;
 float bed=shore+drift.r*.91+2.37*(pool-.32)+1.96*(bar-.34);
 float shoalSlope=smoothstep(.24,.82,bedrock+.47*flow.y);
 float shelf=smoothstep(-2.92+.68*shoalSlope,.16,bed-.48*shoalSlope);
 float reef=smoothstep(.26,.52,bar+.37*grain);
 // Low sun catches long bands of swell, strongest in gusts.
 vec3 waves=mix(mix(wave,ripples,.24),chop,.30+.31*gust);
 float depth=max(0.,-relief.y-3.5);
 float basin=smoothstep(.15,9.5,depth+1.7*flow.x);
 float bank=1.-smoothstep(.0,2.95,depth+flow.y*3.2+1.46*(gust-.5)+1.4*bedrock);
 vec3 body=mix(vec3(.031,.171,.253),vec3(.029,.135,.208),basin);
 body+=bank*vec3(.002,.033,.026);
 vec3 sea=body+(waves-vec3(.032,.195,.28))*vec3(.92,.86,.88)*(.67+.55*gust);
 sea+=vec3(.031,.072,.085)*(flow.x+.74*flow.y+.57*(gust-.5));
 vec3 lagoon=mix(vec3(.61,.78,.89),vec3(.83,1.28,1.17),reef)*shallows;
 // Refracted bands over submerged ledges. Deep water off a headland
 // remains dark while sheltered sand banks show through the surface.
 float shoalPatch=smoothstep(.25,.52,bar+.48*(pool-.32)+.44*flow.x);
 float sandBank=bank*shoalPatch*(1.-.69*bedrock);
 sea+=vec3(.006,.062,.035)*sandBank;
 vec3 ocean=mix(sea,lagoon,shelf);
 float silk=texture(deep,stream*vec2(.105,.24)+flow*.18+drift*.044).g;
 float scatter=smoothstep(.22,.36,silk+.08*flow.y)*(.18+.82*gust);
 ocean+=vec3(.155,.195,.235)*scatter;
 ocean+=vec3(.145,.18,.22)*smoothstep(.034,.125,sheen)*(.2+.8*gust);
 ocean+=vec3(.83,.84,.79)*smoothstep(.062,.145,sheen)*smoothstep(.16,.265,chop.g)*(.23+.94*gust);
 // Long broken wind rows survive minification. Use filtered texture
 // samples instead of subpixel noise for individual whitecaps.
 float overview=smoothstep(.008,.034,length(dFdx(uv)));
 vec2 rows=stream*vec2(.176,.415)+vec2(.07*flow.y,.18*flow.x)+drift*.052;
 vec2 rollers=texture(deep,rows).gb;
 float comb=texture(shoal,stream*vec2(.135,.43)+.17*flow).g;
 float gustLine=smoothstep(.30,.49,comb+.21*(gust-.5));
 float whitecap=smoothstep(.263-.028*overview,.37,rollers.x+.21*(rollers.y-.26));
 ocean+=vec3(.53,.61,.61)*whitecap*gustLine*.7*(.13+.72*gust)*(.18+1.1*overview);
 ocean+=vec3(.085,.11,.135)*(rollers.x-.19)*1.3;
 ocean=max(ocean,vec3(.012,.072,.133));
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
 ocean+=vec3(.044,.091,.082)*backwash*(.36+.8*reef);
 float streak=texture(shoal,swell/vec2(4.5,2.8)).r;
 float glint=smoothstep(.095,.25,streak)*smoothstep(.31,.435,surge);
 ocean+=vec3(.47,.50,.48)*glint*shelf;
 float spray=smoothstep(.328,.40,turbulence)*lace;
 // A discontinuous outer breaker follows the shelf. Keep the second
 // line away from the sand, and let gaps expose the darker trough.
 float outer=abs(shore+.67+.29*flow.y+.76*(surge-.36)+.47*grain);
 float plume=(1.-smoothstep(.018,.145,outer))*smoothstep(.28,.46,breaker+.14*(gust-.5));
 float pocket=smoothstep(.12,.75,bedrock)*smoothstep(-.85,-.02,shore);
 ocean*=1.-.31*pocket;
 ocean+=vec3(.01,.07,.055)*backwash*reef;
 ocean=mix(ocean,vec3(.89,.98,.96),clamp(wash*crest*.53+spray*.62+froth*.44+plume*.65,0.,1.));
 float detail=texture(hill,uv/1.8,.95).g-.36;
 vec2 crags=vec2(dFdx(detail),dFdy(detail));
 vec3 n=normalize(vec3(normal.xy*1.49+vec2(detail,grain)*.39+clamp(crags*.48,-.135,.135),1.));
 float stone=smoothstep(.32,.8,1.-n.z+grain*.35+relief.x*.005);
 // Broad turf folds, warped by the terrain rather than by screen derivatives.
 vec2 foldUV=mat2(.86,-.5,.5,.86)*uv*vec2(.16,.46)+drift*.09;
 float folds=texture(hill,foldUV,1.2).g;
 float grit=texture(meadow,foldUV*2.8,.7).g-.33;
 vec3 soil=mix(grass,rough,clamp(.64+drift.g*1.3,.38,.91));
 soil=mix(soil,grass,.24)*vec3(.98,1.,1.06)+detail*.07+(folds-.37)*.24+grit*.08;
 // Exposed scree and forest litter continue beyond the sprite footprints.
 float variation=detail*.54+grain*.31+drift.g*.27;
 float foothill=smoothstep(.04,.8,cover.x+variation);
 float canopy=smoothstep(.045,.9,cover.y+variation);
 float wet=smoothstep(.12,.95,cover.z+variation)*(1.-smoothstep(2.,7.,relief.x)*bedrock);
 vec3 moss=vec3(.275,.285,.102)+vec3(.56,.54,.31)*(folds+detail-.37);
 vec3 slate=vec3(.345,.325,.28)+grain*.56+detail*.44;
 soil=mix(soil,moss,foothill*.48);
 soil=mix(soil,slate,max(stone*.79,foothill*smoothstep(.22,.8,variation*2.5+.34)));
 // Carry stone through the saddles, even below the faded sprite edges.
 float ridgeRock=smoothstep(.56,.96,cover.x)*smoothstep(6.,14.,relief.x);
 soil=mix(soil,slate*vec3(.94,.93,.92),.72*ridgeRock);
 soil=mix(soil,soil*vec3(.8,.86,.72)+vec3(.011,.014,.005),canopy);
 // Continuous substrate under the separate dunes, snow patches and grass tufts.
 if(max(regional.x,max(regional.y,regional.z))>0.){
  float breakup=clamp(.42*detail+.29*grit+.24*(folds-.37),-.18,.18);
  vec3 weights=smoothstep(vec3(.18),vec3(.87),regional+breakup);
  float streak=sin(uv.x*9.+uv.y*6.+2.2*folds+drift.x*3.);
  vec3 dust=vec3(.59,.39,.24)+vec3(.34,.29,.22)*(folds-.37)+.32*detail+.19*grit+.026*streak;
  soil=mix(soil,dust,weights.x*(1.-.55*stone));
  vec3 frost=mix(vec3(.39,.35,.23),vec3(.85,.87,.89),smoothstep(.38,.59,folds+detail*.54+.18*grit));
  soil=mix(soil,frost+grain*.4,.89*weights.y);
  soil=mix(soil,vec3(.59,.405,.159)+.48*(folds-.37)+.31*detail+.18*grit,.8*weights.z);
 }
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
 float raking=clamp((blade-lee)*1.15,-.18,.19)*coverLight;
 float exposure=clamp(normal.z+.86*fine+raking,.41,1.72);
 // Keep lowland shadows open without flattening rock faces or the surf.
 // Тень холма на лугу вдвое мягче света: иначе она ложится грязным пятном.
 exposure=mix(exposure,.97+(exposure-.93)*(exposure<.93?.32:.63),coverLight);
 float daylight=smoothstep(.52,1.23,exposure);
 soil*=mix(vec3(.93,1.015,1.06),vec3(1.18,1.14,.88),daylight)*exposure;
 soil+=vec3(.008,.013,.021)*(1.-daylight);
 soil+=vec3(.17,.15,.08)*(blade-.36)*coverLight;
 // Луг — один ровный цвет, но свет и трава под ним целы: тон берёт яркость самой земли, а не закрашивает её. Скалы, болото и земли Нового Света остаются собой.
 float turfCover=(1.-ridgeRock)*(1.-.5*stone)*(1.-.6*wet)*(1.-max(regional.x,max(regional.y,regional.z)));
 vec3 turfTone=mix(vec3(.37,.475,.165),vec3(.46,.46,.215),foothill)*clamp(mix(1.,dot(soil,vec3(.3,.59,.11))/.36,.5),.74,1.3);
 soil=mix(soil,turfTone,.68*turfCover);
 if(tropics.x>.5){
  float wetland=smoothstep(.14,.85,tropics.y+.36*canopy+.19*wet+.48*(folds-.37)+.23*normal.y);
  vec3 loam=mix(vec3(.59,.405,.19),vec3(.16,.295,.094),wetland);
  float fleck=.64*detail+.37*grit+.31*grain+.21*(folds-.37);
  soil=mix(soil,loam*(.87+.22*normal.z)+fleck,.53*turfCover);
  float hollow=smoothstep(.2,.66,length(normal.xy))*smoothstep(-.1,.5,normal.x);
  soil*=1.-vec3(.33,.25,.16)*hollow;
 }
 // Wet sand, windblown upper beach and a broken line of swash.
 float dune=shore+.58*detail+.43*grit+.38*(folds-.37)+.17*flow.x;
 float cove=tropics.x*(1.-smoothstep(.13,.65,bedrock))*smoothstep(.23,.58,pool+.22*flow.x);
 dune-=.44*cove;
 float dry=smoothstep(.025,.20,shore+detail*.25+.14*(surge-.34));
 vec3 sand=mix(vec3(.58,.445,.285),vec3(.89,.76,.52),dry);
 sand+=.23*detail+.17*grit+.18*grain+.12*(normal.z-1.);
 sand=mix(sand,vec3(.32,.31,.17)+.39*detail,wet*.89);
 float ledge=smoothstep(.30,.58,bedrock+detail*.45);
 // Light the steep side below the grass along the same slope as the mesh.
 float face=ledge*smoothstep(.22,.76,length(normal.xy))*(1.-smoothstep(.75,1.6,shore));
 vec3 granite=(vec3(.38,.35,.30)+.56*grit+.46*detail+.27*grain)*exposure;
 soil=mix(soil,granite,.69*face);
 vec3 lip=mix(vec3(.23,.19,.14),soil*1.17,smoothstep(.01,.36,dune))+.46*detail+.22*grain;
 soil=mix(soil,mix(sand,lip,ledge),1.-smoothstep(.24,.60,dune+.17*wet));
 float shoalLight=smoothstep(-.86,.0,shore+.9*grain);
 ocean=mix(ocean,vec3(.37,.79,.71)+.38*detail,shoalLight*(.37-.22*ledge));
 float swash=1.-smoothstep(.011,.075+.051*ledge,abs(shore+.038+.17*ledge+.34*(breaker-.34)));
 ocean=mix(ocean,vec3(.93,.99,.92),swash*clamp(.68+3.3*grain+1.6*(surge-.35),.06,.96));
 if(tropics.x>.5){
  float shelf=1.-smoothstep(.12,1.65+1.3*cove,abs(shore+.38+.6*(pool-.35)));
  ocean+=vec3(.003,.091,.064)*shelf*(.44+reef);
  float spindrift=smoothstep(.22,.54,breaker+grain)*smoothstep(.1,.72,bedrock);
  ocean=mix(ocean,vec3(.88,.98,.94),spindrift*lace*.66);
 }
 if(diagnostic!=0){
  vec3 clay=vec3(.62,.55,.43)*normal.z;
  vec3 illumination=vec3(.54*normal.z);
  color=vec4(mix(vec3(.06,.16,.21),diagnostic==1?clay:illumination,smoothstep(-.03,.03,relief.y)),shown);
  return;
 }
 // Контраст и сочность — только суше: море и так глубокое.
 soil=(soil-.32)*1.1+.34;
 soil=mix(vec3(dot(soil,vec3(.3,.59,.11))),soil,1.05);
 vec3 rgb=mix(ocean,soil,smoothstep(-.035,.02,shore));
 color=vec4(clamp((rgb-.32)*1.045+.32+vec3(.009,.002,-.003),0.,1.),shown);
}`);
gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);
let count,rows;
const debugUniform=gl.getUniformLocation(program,'diagnostic')
const view=gl.getUniformLocation(program,'view'),seamUniform=gl.getUniformLocation(program,'seam');
gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
const buffer=gl.createBuffer(),indices=gl.createBuffer(),coastBuffer=gl.createBuffer();
function upload(mesh,K,groundData){
 const {verts:base,ids}=mesh,verts=K===1?base:base.slice();
 if(K!==1)for(let i=0;i<verts.length;i+=10){verts[i+1]*=K;verts[i+2]*=K}
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,40,0);
 gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,16);
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,40,28);

 gl.bindBuffer(gl.ARRAY_BUFFER,coastBuffer);
 gl.bufferData(gl.ARRAY_BUFFER,groundData,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,0,0);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW);
 count=ids.length;
 // Сетка идёт рядами сверху вниз: кадру нужны только ряды, которые с учётом высоты попадают в окно.
 let low=Infinity,high=-Infinity;
 for(let i=2;i<verts.length;i+=10){low=Math.min(low,verts[i]);high=Math.max(high,verts[i])}
 rows={across:mesh.cols-1,first:verts[1]*64,step:(verts[mesh.cols*10+1]-verts[1])*64,low,high};
}
// over — ещё одна копия карты по кругу, правее уже нарисованной.
function draw(cx,cy,zoom,w,h,diagnostic,over=false){
 if(!over){gl.clearColor(.025,.14,.21,1);gl.clear(gl.COLOR_BUFFER_BIT)}
 gl[over?'enable':'disable'](gl.BLEND);gl.uniform1f(seamUniform,over?1:0);
 gl.uniform1i(debugUniform,diagnostic);
 gl.uniform4f(view,cx,cy,zoom*2/w,-zoom*2/h);
 const {across,first,step,low,high}=rows,total=count/(across*6),half=h/2/zoom;
 const from=Math.max(0,Math.floor((cy-half+low-first)/step)-1),to=Math.min(total,Math.ceil((cy+half+high-first)/step)+1);
 if(to>from)gl.drawElements(gl.TRIANGLES,(to-from)*across*6,gl.UNSIGNED_INT,from*across*24);
}
function bindTextures(images){
 ['meadow','hill','deep','shoal'].forEach((name,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(gl.getUniformLocation(program,name),i);
 });
}
return {upload,draw,bindTextures};
}
