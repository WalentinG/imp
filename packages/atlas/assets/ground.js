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
layout(location=3) in float hardness;
out float bedrock;
out vec3 cover;
uniform vec4 view;
out vec2 uv;
out vec2 relief;
out vec3 normal;
void main(){
 bedrock=hardness;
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
in float bedrock;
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
 float shelf=smoothstep(-2.65,.16,bed-.54*bedrock);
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
 ocean+=vec3(.044,.091,.082)*backwash*(.36+.8*reef);
 float streak=texture(shoal,swell/vec2(4.5,2.8)).r;
 float glint=smoothstep(.095,.25,streak)*smoothstep(.31,.435,surge);
 ocean+=vec3(.47,.50,.48)*glint*shelf;
 float spray=smoothstep(.328,.40,turbulence)*lace;
 ocean=mix(ocean,vec3(.89,.98,.96),clamp(wash*crest*.53+spray*.66+froth*.48,0.,1.));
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
 float wet=smoothstep(.12,.95,cover.z+variation)*(1.-smoothstep(2.,7.,relief.x)*bedrock);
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
 // Wet sand, windblown upper beach and a broken line of swash.
 float dune=shore+.67*detail+.48*grit+.44*(folds-.37);
 float dry=smoothstep(.035,.21,shore+detail*.24);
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
 float swash=1.-smoothstep(.012,.098+.045*ledge,abs(shore+.064+.18*ledge+.41*(breaker-.34)));
 ocean=mix(ocean,vec3(.93,.99,.92),swash*clamp(.68+3.3*grain+1.6*(surge-.35),.06,.96));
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
let count;
const debugUniform=gl.getUniformLocation(program,'diagnostic')
const view=gl.getUniformLocation(program,'view');
const buffer=gl.createBuffer(),indices=gl.createBuffer(),coastBuffer=gl.createBuffer();
function upload(mesh,K){
 const {verts:base,ids}=mesh,verts=K===1?base:base.slice();
 if(K!==1)for(let i=0;i<verts.length;i+=10){verts[i+1]*=K;verts[i+2]*=K}
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,40,0);
 gl.vertexAttribPointer(1,3,gl.FLOAT,false,40,16);
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,40,28);

 gl.bindBuffer(gl.ARRAY_BUFFER,coastBuffer);
 gl.bufferData(gl.ARRAY_BUFFER,mesh.hardnessMap,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.UNSIGNED_BYTE,true,0,0);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW);
 count=ids.length;
}
function draw(cx,cy,zoom,w,h,diagnostic){
 gl.clearColor(.025,.14,.21,1);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.uniform1i(debugUniform,diagnostic);
 gl.uniform4f(view,cx,cy,zoom*2/w,-zoom*2/h);
 gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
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
