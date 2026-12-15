// @ts-nocheck
// Отрисовка мира. Перенесена из страницы scenes/worldgen как есть, одним куском: тот же код рисует и мир,
// и лаборатории. Мир приходит готовым из пакета packages/world, здесь он только рисуется.
// Типы не проверяются: их нужно добавить, когда отрисовка будет разделена на модули (земля, вода, спрайты, свет).
//
// Порядок: земля и вода рисуются на плоском холсте (трава, море, песок, реки, дороги, пена, тени объектов),
// холст натягивается на рельеф, поверх кладутся слои скалы, осыпи и снега, затем спрайты, затем постобработка.

/** Настройки отрисовки. Настройки самого мира лежат в пакете packages/world. */
export const DEFAULT_VIEW_CONFIG = {
  sun: [-11, 12, -4.5],                                        // направление солнца: слева сверху, как в спрайтах
  light: { ambient: 0.46, sun: 1.05, contact: 0.5, cast: 0.38, ao: 1, big: 0.34 }, // рассеянный свет, солнце, плотность пятна под объектом, плотность падающей тени
  mat: { scree: [0.5, 0.95], rockSlope: [0.22, 0.4], snow: [0.95, 1.25] }, // пороги осыпи (близость гор), скалы (крутизна), снега (высота)
  grass: { tiles: 10, tint: [1.09, 1.06, 0.66], macro: 0.1, micro: 0.05 },    // сколько разных клеток травы брать, оттенок, крупные и мелкие перепады
  coast: { rockLayer: 0.45 },                                  // плотность скального слоя на кромке
  water: { shallow: 0.26, foam: 1.25, foamWidth: 1, sea: [18, 44, 78, 0], waves: 0, riverTeal: 0.5, riverDark: 0 }, // sea: подкраска моря (цвет и сила); waves: барашки; riverTeal: бирюза реки; riverDark: затемнение реки                        // ширина мелководья, сила пены
  post: { sharpen: 0.35, greenSat: 0.8, redSat: 0.85, olive: 0.1 }, // резкость; насыщенность зелёного и красного (1 = как есть); сдвиг зелени в оливковый
  // рельеф земли: сила светотени от уклона, мелкие бугры (только в освещении, высота не меняется), впадины темнее и зеленее,
  // бугры суше и светлее, как часто на буграх выходит камень
  terrain: { shade: 2.6, bump: 0.035, hollow: 0.55, dry: 0.5, outcrop: 0.6, gold: 0 }, // gold: сухие золотистые участки травы пятнами
  // лес: тёмное пятно под каждой кроной, разброс яркости от дерева к дереву
  forest: { pool: 0.42, vary: 0.24 },
};

/** Все слои схемы из шестнадцати включены. */
export const ALL_VIEW_LAYERS = { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1, 17: 1, 18: 1 };

/** Слои сверх схемы из шестнадцати: 17 границы стран, 18 подписи стран. Рисуются только у мира держав. */
export const BORDERS_LAYER = 17, LABELS_LAYER = 18;

/** Новые листы природы: деревья по породам и возрастам, горы по типам и размерам. Добавляются к основным. */
export const NATURE_IMAGES = { treeages: 'treeages.webp', treeages2: 'treeages2.webp', mountains: 'mountains.webp', mountainsb: 'mountainsb.webp' };

/** Картинки мира держав: города, порты, деревни, хозяйства, мосты, пятна земли. Добавляются к основным. */
export const REALM_IMAGES = { capitals: 'capitals.webp', minorcaps: 'minorcaps.webp', townforts: 'townforts.webp', towns2: 'towns2.webp', ports: 'ports.webp', villages: 'villages.webp', bridges: 'bridges.webp', econ2: 'econ2.webp', settle2: 'settle2.webp', wild: 'wild.webp', groundpatch: 'groundpatch.webp', treeages: 'treeages.webp' };

// номер атласа в таблице спрайтов → имя картинки
const ATLAS = { 0: 'nature', 1: 'built', 2: 'veg', 3: 'rock', 4: 'coast', 20: 'capitals', 21: 'minorcaps', 22: 'townforts', 23: 'towns2', 24: 'ports', 25: 'villages', 27: 'bridges', 28: 'econ2', 29: 'settle2', 30: 'wild', 31: 'groundpatch' };

/** Файлы картинок, которые нужны отрисовке. */
export const VIEW_IMAGES = { ground: 'ground.webp', nature: 'nature.webp', built: 'built.webp', road: 'road.webp', river: 'river.webp', veg: 'veg.webp', rock: 'rock.webp', rocktex: 'rocktex.webp', coast: 'coast.webp' };

/** Загружает картинки из папки. Возвращает обещание с набором картинок для createView. */
export function loadImages(base = '', extra = null) {
  const files = Object.assign({}, VIEW_IMAGES, extra || {}), names = Object.keys(files), IM = {};
  return Promise.all(names.map((k) => new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(null);
    im.onerror = () => fail(new Error('не загрузилась картинка ' + files[k]));
    im.src = base + files[k];
    IM[k] = im;
  }))).then(() => IM);
}

/** Слои мира, от которых зависят данные (высота и расстановка), по слоям просмотра. */
export function surfaceLayers(layers) {
  return { relief: !!layers[2], erosion: !!layers[3], coast: !!layers[6], rivers: !!layers[8] };
}

/**
 * Создаёт отрисовку. atlases: номер атласа → имя картинки (ImpWorld.ATLASES из каталога графики). THREE: библиотека three.js r128; images: картинки из loadImages; sprites: таблица спрайтов пакета мира.
 * Возвращает объект с настройками config (их можно менять между кадрами) и функцией render.
 */
export function createView({ THREE, images, sprites, config, atlases }) {
const IM=images,SP=sprites,CFG=JSON.parse(JSON.stringify(DEFAULT_VIEW_CONFIG));
if(config)for(const k in config)Object.assign(CFG[k]||(CFG[k]={}),config[k]);
for(const k of['road','river']){const im=IM[k],o=document.createElement('canvas');o.width=im.naturalWidth/2;o.height=im.naturalHeight/2;o.getContext('2d').drawImage(im,0,0,o.width,o.height);IM[k+'C']=o;}
let COLS=22,ROWS=22,CW=2240,CH=1584,VIEW=null,LY={},W=null,ITEMS=[],RIVERS=[],ROADS=[],h2,fbm2,gentle,beach,islet,distSK;
// счётчики смены данных: по ним решается, что перерисовывать
let HV=0,IV=0,CV='',lastH=null,lastShore=null,lastItems=null;
const S=104,T=136,FE=32,PXC=156,NC=146,NO=36,NG=52,DECALS=[];
// какие атласы загружены: предметы из незагруженных пропускаются
const SLOT={},ATL_IMG=[],AT=atlases||ATLAS;for(const id in AT)if(IM[AT[id]]){SLOT[id]=ATL_IMG.length;ATL_IMG.push(IM[AT[id]]);}
const GRADE=[[1,10,20,31,45,61,84,109,130,151,174,197,216,229,239,247,254],[1,10,25,42,55,71,93,114,132,154,178,201,217,228,238,247,254],[1,11,29,47,63,78,94,115,141,164,184,202,217,228,238,247,254]];
const ss=(a,b,t)=>{t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t);};
const ROLE_G={massif:'ov',rock:'rockp'};
function distField(){return W.shore;}
function heightFn(){return W.heightAt;}
function relItems(){return ITEMS;}
function showItem(it){return it.g==='ov'?!!(LY[2]&&LY[4]):!!LY[it.layer];}
function setWorld(w){W=w;COLS=w.cols;ROWS=w.rows;h2=w.noise.h2;fbm2=w.noise.fbm2;gentle=w.gentle;beach=w.beach;islet=w.islet;distSK=w.ridgeDistance;RIVERS=w.rivers;ROADS=w.roads;
 if(w.heightAt!==lastH||w.shore!==lastShore){lastH=w.heightAt;lastShore=w.shore;HV++;}
 if(w.items!==lastItems){lastItems=w.items;IV++;ITEMS=w.items.map(it=>({s:SP[it.set][it.index],x:it.x,z:it.z,sc:it.scale,g:ROLE_G[it.role]||it.set,i:it.index,c:it.tint,cs:it.coastal?1:0,layer:it.layer,tree:it.role==='plant'&&SP[it.set][it.index][6]/PXC*it.scale>.45}));}}

/* ---------- вода и песок на плоском холсте ---------- */
function seaPaint(g,GS,fx){const D=distField(),W=COLS*GS,Hh=ROWS*GS,sea=document.createElement('canvas');sea.width=W;sea.height=Hh;const sg=sea.getContext('2d');
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const id=NC+Math.floor(h2(x*17+5,y*29+3)*NO),k=GS/S;sg.drawImage(IM.ground,(id%16)*T,Math.floor(id/16)*T,T,T,x*GS-FE*k,y*GS-FE*k,T*k,T*k);}
 if(!LY[7]){sg.fillStyle='#0d3f5c';sg.fillRect(0,0,W,Hh);}
 if(CFG.water.sea[3]>0){const c=CFG.water.sea;sg.fillStyle='rgba('+c[0]+','+c[1]+','+c[2]+','+c[3]+')';sg.fillRect(0,0,W,Hh);}
 const q=GS*.5,w=COLS*q,h=ROWS*q,mk=document.createElement('canvas');mk.width=w;mk.height=h;const mg=mk.getContext('2d'),id=mg.createImageData(w,h),d=id.data,ov=mg.createImageData(w,h),e=ov.data;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=i/q,z=j/q,s=D.at(x,z),k=(j*w+i)*4;if(s>.5)continue;const gt=gentle(x,z);
  d[k+3]=255*ss(.02,-.03,s);
  if(s>0){ // песок на пологом берегу, мокрая кромка
   const sa=(LY[6]&&LY[4]?1:0)*beach(x,z)*ss(.36,.08,s+(fbm2(x*3,z*3)-.5)*.14);if(sa>0){const n=fbm2(x*7,z*7);e[k]=188+26*n;e[k+1]=170+24*n;e[k+2]=132+22*n;e[k+3]=255*sa*(.75+.25*ss(0,.06,s));}continue;}
  if(!fx)continue;const off=-s,n=fbm2(x*1.2+7,z*1.2+2);
  // мелководье: заметная бирюза только у пологих берегов, у скал вода тёмная почти до кромки
  const sh=Math.exp(-off/(CFG.water.shallow*(.35+1.1*gt+.5*n)));let r=40,gg=172,b=164,a=(.14+.3*gt+.4*beach(x,z))*sh;
  // пена: рваная полоса у кромки, сила прибоя меняется вдоль берега; у скал сильнее, на пляже ровнее
  const surf=fbm2(x*.55+90,z*.55+40),FW=CFG.water.foamWidth,f1=Math.exp(-((off-.04*FW)**2)/(.006*FW*FW))*ss(.28,.58,fbm2(x*9,z*9))*(.7+1.4*surf)*(1.2-.5*gt)*CFG.water.foam+Math.exp(-((off-.018)**2)/.0005)*.8*CFG.water.foam*ss(.2,.45,fbm2(x*5+1,z*5+7)),f2=Math.exp(-((off-.17)**2)/.0012)*ss(.55,.72,fbm2(x*6+3,z*6))*.45*surf,hi=islet(x,z,s),f3=hi>-.025&&hi<.03?(.55+.4*surf)*ss(.3,.6,fbm2(x*11,z*11+5)):0,F=Math.min(1,f1+f2+f3);
  r=r*(1-F)+242*F;gg=gg*(1-F)+248*F;b=b*(1-F)+246*F;a=Math.max(a,F*.92);
  // барашки в открытом море: тонкие вытянутые поперёк ветра штрихи
  if(CFG.water.waves>0&&off>.12){const wv=ss(.7,.84,fbm2(x*2.6+z*.9+5,z*8.5+31))*ss(.35,.6,fbm2(x*.7+60,z*.7+9))*CFG.water.waves;if(wv>.02){const t=wv/(wv+a+.0001);r=r*(1-t)+236*t;gg=gg*(1-t)+244*t;b=b*(1-t)+246*t;a=Math.max(a,wv*.55);}}
  e[k]=r;e[k+1]=gg;e[k+2]=b;e[k+3]=a*255;}
 mg.putImageData(id,0,0);sg.globalCompositeOperation='destination-in';sg.imageSmoothingEnabled=true;sg.drawImage(mk,0,0,W,Hh);sg.globalCompositeOperation='source-over';g.drawImage(sea,0,0);
 mg.putImageData(ov,0,0);g.drawImage(mk,0,0,W,Hh);}
/* ---------- земля: трава, вода, реки, дороги, пена у скал, тени объектов ---------- */
function groundCanvas(opt){
 const GS=COLS>30?96:128,q=GS/S,o=document.createElement('canvas');o.width=COLS*GS;o.height=ROWS*GS;const g=o.getContext('2d'),ATL=[IM.nature,IM.built],L=()=>1,grid=[];
 g.fillStyle='#062e41';g.fillRect(0,0,o.width,o.height);
 for(let y=0;y<ROWS;y++){grid.push([]);for(let x=0;x<COLS;x++){const p=L(x,y)|(L(x+1,y)<<1)|(L(x+1,y+1)<<2)|(L(x,y+1)<<3),r=h2(x*17+5,y*29+3),near=i=>(x&&grid[y][x-1]===i)||(y&&grid[y-1][x]===i);let id;
  id=NC+NO+Math.floor(r*Math.min(NG,CFG.grass.tiles));grid[y].push(id);g.drawImage(IM.ground,(id%16)*T,Math.floor(id/16)*T,T,T,x*GS-FE*q,y*GS-FE*q,T*q,T*q);}}
 if(!LY[4]){g.fillStyle='#a8a294';g.fillRect(0,0,o.width,o.height);}
 seaPaint(g,GS,opt.water);
 // пашня, посевы и пастбища у хозяйств: плоские пятна на земле
 if(LY[11]&&W.patches&&IM.groundpatch)W.patches.forEach(p=>{const t=SP.groundpatch[p.index],w=t[3]/PXC*p.scale*GS,h=t[4]/PXC*p.scale*GS;g.globalAlpha=.92;g.drawImage(IM.groundpatch,t[1],t[2],t[3],t[4],p.x*GS-w/2,p.z*GS-h/2,w,h);g.globalAlpha=1;});
 // границы стран: цветная полоса по внутренней стороне границы и слабая заливка владений
 if(LY[17]&&W.realm&&W.realm.countries.length){const G=W.realm.grid,bw=G.width,bh=G.height,bc=document.createElement('canvas');bc.width=bw;bc.height=bh;const bg=bc.getContext('2d'),bd=bg.createImageData(bw,bh),px=bd.data;
  for(let j=0;j<bh;j++)for(let i=0;i<bw;i++){const k=j*bw+i,c=G.country[k];if(c<0)continue;let near=9;
   for(let dj=-2;dj<=2;dj++)for(let di=-2;di<=2;di++){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=bw||jj>=bh)continue;const o=G.country[jj*bw+ii];if(o>=0&&o!==c){const d=Math.max(Math.abs(di),Math.abs(dj));if(d<near)near=d;}}
   const col=W.realm.countries[c].color;px[k*4]=col[0];px[k*4+1]=col[1];px[k*4+2]=col[2];px[k*4+3]=near===1?150:near===2?70:14;}
  bg.putImageData(bd,0,0);const u=GS/G.perCell;g.imageSmoothingEnabled=true;g.drawImage(bc,-.5*u,-.5*u,bw*u,bh*u);}
 DECALS.forEach(d=>{const w=GS*1.9*d[3];g.drawImage(IM.decals,(d[0]%4)*192,Math.floor(d[0]/4)*192,192,192,d[1]*GS-w/2,d[2]*GS-w/2,w,w);});
 const k=GS/PXC,flat=(t,x,y,sc)=>{const w=t[3]*k*sc,h=t[4]*k*sc/.707;g.drawImage(ATL[t[0]],t[1],t[2],t[3],t[4],x*GS-w/2,y*GS-h/2,w,h);};
 const path=pts=>{const p=pts.map(v=>[v[0]*GS,v[1]*GS]);g.beginPath();g.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length-1;i++)g.quadraticCurveTo(p[i][0],p[i][1],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);g.lineTo(p[p.length-1][0],p[p.length-1][1]);};
 g.lineCap='round';g.lineJoin='round';
 // реки и притоки: ширина по точкам приходит из сети стока (W.streams); без неё река одной ширины
 const strokeVar=(pts,wd,base)=>{const p=pts.map(v=>[v[0]*GS,v[1]*GS]),n=p.length;for(let i=0;i<n-1;i++){const a=i?[(p[i-1][0]+p[i][0])/2,(p[i-1][1]+p[i][1])/2]:p[0],b=i<n-2?[(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2]:p[n-1];g.lineWidth=base*(wd?(wd[i]+wd[Math.min(n-1,i+1)])/2:1);g.beginPath();g.moveTo(a[0],a[1]);if(i&&i<n-2)g.quadraticCurveTo(p[i][0],p[i][1],b[0],b[1]);else{g.lineTo(p[i][0],p[i][1]);g.lineTo(b[0],b[1]);}g.stroke();}};
 const SW=W.streams||{lines:[],widths:[],riverWidths:[]},WATER=LY[8]?SW.lines.map((l,n)=>[l,SW.widths[n],false]).concat(RIVERS.map((l,n)=>[l,SW.riverWidths[n]||null,true])):[];
 const riverPat=g.createPattern(IM.riverC,'repeat');
 for(const pass of[['rgba(38,42,22,.5)',40],[riverPat,28],['rgba(60,165,175,'+CFG.water.riverTeal+')',15],CFG.water.riverDark>0?['rgba(26,58,62,'+CFG.water.riverDark+')',26]:null])if(pass)WATER.forEach(r=>{g.strokeStyle=pass[0];strokeVar(r[0],r[1],pass[1]*q);});
 WATER.forEach(r=>{if(!r[2])return;const RIVER=r[0];g.setLineDash([5*q,13*q]);g.strokeStyle='rgba(240,250,250,.5)';g.lineWidth=3*q;path(RIVER);g.stroke();g.setLineDash([9*q,22*q]);g.lineDashOffset=7*q;g.lineWidth=2*q;path(RIVER);g.stroke();g.setLineDash([]);});
 // пруды: неровный овал стоячей воды с тёмной кромкой берега
 (LY[8]&&W.ponds?W.ponds:[]).forEach((p,n)=>{const ring=k=>{g.beginPath();for(let i=0;i<=48;i++){const an=i/48*6.2832,r=k*(1+(fbm2(Math.cos(an)*1.7+n*9+3,Math.sin(an)*1.7+41)-.5)*.5),x=(p.x+Math.cos(an)*p.rx*r)*GS,y=(p.z+Math.sin(an)*p.rz*r)*GS;i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();};
  g.save();g.filter='blur('+(3*q).toFixed(1)+'px)';ring(1.12);g.fillStyle='rgba(30,36,18,.55)';g.fill();g.filter='none';
  ring(1);const gr=g.createRadialGradient(p.x*GS,p.z*GS,0,p.x*GS,p.z*GS,Math.max(p.rx,p.rz)*GS);gr.addColorStop(0,'#143f4a');gr.addColorStop(.7,'#1d5257');gr.addColorStop(1,'#2e6a5e');g.fillStyle=gr;g.fill();
  g.clip();g.globalAlpha=.28;g.fillStyle=g.createPattern(IM.riverC,'repeat');g.fillRect((p.x-p.rx*1.3)*GS,(p.z-p.rz*1.3)*GS,p.rx*2.6*GS,p.rz*2.6*GS);g.globalAlpha=1;
  g.strokeStyle='rgba(200,235,230,.22)';g.lineWidth=2*q;for(let i=0;i<7;i++){const yy=(p.z+(h2(i*5+n,3)-.5)*p.rz*1.4)*GS,xx=(p.x+(h2(i*7+n,11)-.5)*p.rx*1.3)*GS;g.beginPath();g.moveTo(xx-14*q,yy);g.lineTo(xx+14*q,yy);g.stroke();}
  g.restore();});
 const wob=(r,n)=>{const out=[r[0]];for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(len/.6));for(let j=1;j<=m;j++){const t=j/m,nx=-(b[1]-a[1])/len,ny=(b[0]-a[0])/len,of=j<m?(h2(n*31+i*7+j,j*13+n)-.5)*.3:0;out.push([a[0]+(b[0]-a[0])*t+nx*of,a[1]+(b[1]-a[1])*t+ny*of]);}}return out;};
 const pat=g.createPattern(IM.roadC,'repeat');if(LY[12])ROADS.forEach((r,n)=>{const w=wob(r,n+1);g.strokeStyle='rgba(40,34,18,.32)';g.lineWidth=9*q;path(w);g.stroke();g.globalAlpha=.8;g.strokeStyle=pat;g.lineWidth=5*q;path(w);g.stroke();g.globalAlpha=1;});
 // пена у береговых скал: белые пятна там, где край скалы стоит в воде
 if(opt.water){const D=distField();relItems().forEach(it=>{if(!it.cs||!opt.rock)return;const w=it.s[3]/PXC*it.sc;for(let a=0;a<18;a++){const an=a/18*6.283,jx=h2(a*7+Math.floor(it.x*31),Math.floor(it.z*29)),px=it.x+Math.cos(an)*w*(.5+.12*jx),pz=it.z-.02+Math.sin(an)*w*(.2+.08*jx);if(D.at(px,pz)>-.015||jx<.25)continue;const r=(.05+.07*jx)*GS,gr=g.createRadialGradient(px*GS,pz*GS,0,px*GS,pz*GS,r);gr.addColorStop(0,'rgba(245,250,250,'+(.55+.3*jx)+')');gr.addColorStop(.6,'rgba(235,246,246,.28)');gr.addColorStop(1,'rgba(235,246,246,0)');g.fillStyle=gr;g.beginPath();g.arc(px*GS,pz*GS,r,0,7);g.fill();}});}
 // тени: пятно под основанием и вытянутая тень вправо вниз, одно направление на всю сцену
 relItems().forEach(it=>{if(it.g==='ships'||it.g==='units'||!opt.show(it))return;const s=it.s,w=s[3]/PXC*it.sc,hh=s[6]/PXC*it.sc,big=it.g==='ov'||it.g==='mount'||it.g==='rockp';if(it.g==='under'&&s[3]<45)return;
  const el=(cx,cz,rx,rz,a)=>{g.save();g.translate(cx*GS,cz*GS);g.scale(rx*GS,rz*GS);const gr=g.createRadialGradient(0,0,0,0,0,1);gr.addColorStop(0,'rgba(10,18,16,'+a+')');gr.addColorStop(.55,'rgba(10,18,16,'+a*.55+')');gr.addColorStop(1,'rgba(10,18,16,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore();};
  if(big){el(it.x+w*.12,it.z+.05,w*.62,w*.3,CFG.light.big);return;}
  if(it.tree)el(it.x+w*.1,it.z+.04,w*.72,w*.44,CFG.forest.pool);el(it.x+w*.06,it.z+.01,w*.46,w*.24,CFG.light.contact);el(it.x+hh*.5,it.z+hh*.16,hh*.6+w*.2,w*.2+hh*.08,CFG.light.cast);});
 return o;}
/* ---------- сцена: рельеф, материалы, свет, спрайты, постобработка ---------- */
let TM={};
let R3=null,GEO=null,GEOK='',GC=null,GCK='';
function draw(out){
 if(!R3){R3=new THREE.WebGLRenderer({canvas:document.createElement('canvas'),antialias:true,preserveDrawingBuffer:true});
  R3.outputEncoding=THREE.sRGBEncoding;R3.setClearColor(0x062e41);R3.shadowMap.enabled=true;R3.shadowMap.type=THREE.PCFSoftShadowMap;}
 if(R3.domElement.width!==CW||R3.domElement.height!==CH)R3.setSize(CW,CH,false);
 const kg=[2,3,6,8].map(k=>LY[k]?1:0).join('')+'|'+HV;if(kg!==GEOK){if(GEO)GEO.geo.dispose();GEO=null;GEOK=kg;}
 let _t=performance.now();TM={};
 const R=R3,H=heightFn(),scene=new THREE.Scene(),VW=VIEW?VIEW.w:COLS,VH=VIEW?VIEW.h:ROWS,VX=VIEW?VIEW.x:COLS/2,VZ=VIEW?VIEW.z:ROWS/2,cam=new THREE.OrthographicCamera(-VW/2,VW/2,VH*.35355,-VH*.35355,.1,300);
 cam.position.set(VX,60,VZ+60);cam.lookAt(VX,0,VZ);
 if(!GEO){const SUB=10,geo=new THREE.PlaneGeometry(COLS,ROWS,COLS*SUB,ROWS*SUB);geo.rotateX(-Math.PI/2);geo.translate(COLS/2,0,ROWS/2);
  const pos=geo.attributes.position,W=COLS*SUB+1;for(let i=0;i<pos.count;i++)pos.setY(i,H(pos.getX(i),pos.getZ(i)));geo.computeVertexNormals();
  const ao=new Float32Array(pos.count),mf=new Float32Array(pos.count),cv=new Float32Array(pos.count),hs=new Float32Array(pos.count),Hh=ROWS*SUB+1;
  for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=j*W+i,y=pos.getY(k);let a=0,n=0;for(const st of[3,7])for(const dd of[[st,0],[-st,0],[0,st],[0,-st],[st,st],[-st,-st],[st,-st],[-st,st]]){const ii=i+dd[0],jj=j+dd[1];if(ii<0||jj<0||ii>=W||jj>=Hh)continue;a+=pos.getY(jj*W+ii);n++;}
   ao[k]=1-Math.max(0,Math.min(.38,(a/n-y)*2.4));cv[k]=a/n-y;const dS=distSK(pos.getX(k),pos.getZ(k));mf[k]=Math.exp(-dS*dS/5.5);}
  const sv=new Float32Array(pos.count),D=distField();for(let k=0;k<pos.count;k++){const x=pos.getX(k),z=pos.getZ(k),dd=D.at(x,z);sv[k]=dd<=0?1:ss(.34,.05,dd+(fbm2(x*2.1,z*2.1+6)-.5)*.2)*(1-ss(.45,.7,gentle(x,z)));}
  // светотень: уклон к солнцу светлее, от солнца темнее; к высоте для расчёта добавлены мелкие бугры
   {const T=CFG.terrain,sl=Math.hypot(CFG.sun[0],CFG.sun[2]),lx=CFG.sun[0]/sl,lz=CFG.sun[2]/sl,yy=new Float32Array(pos.count);
    for(let k=0;k<pos.count;k++){const x=pos.getX(k),z=pos.getZ(k);yy[k]=pos.getY(k)+T.bump*(fbm2(x*1.7+3,z*1.7+8)+.5*fbm2(x*4.3+1,z*4.3+6));}
    for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=j*W+i,i0=Math.max(0,i-1),i1=Math.min(W-1,i+1),j0=Math.max(0,j-1),j1=Math.min(Hh-1,j+1);
     const dx=(yy[j*W+i1]-yy[j*W+i0])*SUB/(i1-i0),dz=(yy[j1*W+i]-yy[j0*W+i])*SUB/(j1-j0);hs[k]=pos.getY(k)<.012?1:Math.max(.62,Math.min(1.32,1+T.shade*.28*(dx*lx+dz*lz)));}}
   GEO={geo:geo,pos:pos,nor:geo.attributes.normal,ao:ao,mf:mf,sv:sv,cv:cv,hs:hs};}
 TM.mesh=performance.now()-_t;_t=performance.now();
 const geo=GEO.geo,pos=GEO.pos,nor=GEO.nor,ao=GEO.ao,mf=GEO.mf,sv=GEO.sv,cv=GEO.cv,hs=GEO.hs,col=new Float32Array(pos.count*3),lit=!!LY[15];
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),a=lit?Math.max(.3,1-(1-ao[i])*CFG.light.ao):1;
  if(!LY[4]){col[i*3]=col[i*3+1]=col[i*3+2]=a;continue;}
  const G=CFG.grass,M=fbm2(x*.22+70,z*.22+31)-.5,m2=fbm2(x*1.9+5,z*1.9+60)-.5,T=CFG.terrain,hol=lit?Math.max(0,Math.min(1,cv[i]*22)):0,dry=lit?Math.max(0,Math.min(1,-cv[i]*26+M*.8)):0,L=(1+M*G.macro+m2*G.micro)*a*(lit?hs[i]:1)*(1-.22*T.hollow*hol);
  const gold=T.gold>0?T.gold*ss(.5,.72,fbm2(x*.42+13,z*.42+77)+m2*.5)*(1-hol):0;
   col[i*3]=L*(G.tint[0]+M*G.macro*.7+.1*T.dry*dry-.07*T.hollow*hol+.16*gold);col[i*3+1]=L*(G.tint[1]+M*.03+.02*T.dry*dry+.05*gold);col[i*3+2]=L*(G.tint[2]-M*G.macro*.7-.05*T.dry*dry-.1*gold);}
 geo.setAttribute('color',new THREE.BufferAttribute(col,3));
 TM.colors=performance.now()-_t;_t=performance.now();
 const ck=[4,6,7,8,9,10,11,12,13,14,15,17].map(k=>LY[k]?1:0).join('')+kg+'|'+IV+'|'+CV;if(ck!==GCK||!GC){GC=groundCanvas({water:!!LY[7],rock:!!LY[10],show:it=>lit&&showItem(it)});GCK=ck;}
 TM.ground=performance.now()-_t;_t=performance.now();
 const gt=new THREE.CanvasTexture(GC);gt.encoding=THREE.sRGBEncoding;gt.anisotropy=R.capabilities.getMaxAnisotropy();
 const gmesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:gt,vertexColors:true}));gmesh.castShadow=true;gmesh.receiveShadow=true;scene.add(gmesh);
 if(!lit)scene.add(new THREE.AmbientLight(0xffffff,1.05));
 else{scene.add(new THREE.AmbientLight(0xc2d0e8,CFG.light.ambient));const sun=new THREE.DirectionalLight(0xffe4bc,CFG.light.sun);const SB=Math.max(19,COLS*.8),SK=SB/19;sun.position.set(COLS/2+CFG.sun[0]*SK,CFG.sun[1]*SK,ROWS/2+CFG.sun[2]*SK);sun.target.position.set(COLS/2,0,ROWS/2);scene.add(sun);scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);const sc=sun.shadow.camera;sc.left=-SB;sc.right=SB;sc.top=SB;sc.bottom=-SB;sc.near=1;sc.far=70*SK;sun.shadow.bias=-.004;sun.shadow.radius=3;}
 if(LY[4]){
  const mkTex=i=>{const cc=document.createElement('canvas');cc.width=cc.height=256;cc.getContext('2d').drawImage(IM.rocktex,i*256,0,256,256,0,0,256,256);const t=new THREE.CanvasTexture(cc);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=R.capabilities.getMaxAnisotropy();return t;};
  const uv2=new Float32Array(pos.count*2),c6=LY[6]?1:0;
   // у построек и на пашне камень из земли не выходит
   const solid=(W.placements||[]).map(p=>[p.x,p.z,Math.max(.9,(p.width||1)*.9)]),clearOf=(x,z)=>{let m=1;for(const q of solid){const d=Math.hypot(x-q[0],z-q[1])/q[2];if(d<1.6)m=Math.min(m,ss(.9,1.6,d));}return m;};
  const tri=sh=>{sh.vertexShader='varying vec3 vWP;varying vec3 vWN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=position;vWN=normal;');
   sh.fragmentShader='varying vec3 vWP;varying vec3 vWN;\n'+sh.fragmentShader.replace('#include <map_fragment>','vec3 bw=pow(abs(normalize(vWN)),vec3(5.));bw/=(bw.x+bw.y+bw.z);vec4 texelColor=texture2D(map,vWP.zy*.85)*bw.x+texture2D(map,vWP.xz*.85)*bw.y+texture2D(map,vWP.xy*.85)*bw.z;texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;');};
  const layer=(ti,fa,ord)=>{const gg=new THREE.BufferGeometry();gg.setAttribute('position',pos);gg.setAttribute('normal',nor);gg.setAttribute('uv',new THREE.BufferAttribute(uv2,2));gg.setIndex(geo.index);
   const ca=new Float32Array(pos.count*4);for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=fa(1-nor.getY(i),y,fbm2(x*2.3+9,z*2.3+4),mf[i],sv[i]*c6,cv[i],x,z),o2=lit?ao[i]*hs[i]:1;ca[i*4]=ca[i*4+1]=ca[i*4+2]=o2;ca[i*4+3]=y<.012?0:a;}
   gg.setAttribute('color',new THREE.BufferAttribute(ca,4));const m=new THREE.Mesh(gg,new THREE.MeshLambertMaterial({map:mkTex(ti),vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-ord,polygonOffsetUnits:-ord}));m.material.onBeforeCompile=tri;m.receiveShadow=true;m.renderOrder=ord;scene.add(m);};
  if(LY[3]&&LY[2])layer(1,(sl,y,n,m)=>ss(CFG.mat.scree[0],CFG.mat.scree[1],m+(n-.5)*.6)*(.15+.85*ss(.06,.24,sl))*.9,1);
  if(LY[2]||LY[6])layer(0,(sl,y,n,m,cs,c,x,z)=>Math.max(ss(CFG.mat.rockSlope[0],CFG.mat.rockSlope[1],sl+(n-.5)*.1),ss(.62,.9,m)*ss(.08,.24,sl),cs*ss(.2,.5,n+cs*.5)*CFG.coast.rockLayer,
    // скальные выходы на буграх и на подходе к горам
    LY[2]?CFG.terrain.outcrop*ss(.5,.85,n+ss(.004,.03,-c)*.35+m*.5)*ss(.6,.74,fbm2(x*.55+40,z*.55+12)+m*.3)*clearOf(x,z):0),2);
  if(LY[6]){layer(4,(sl,y,n,m,cs)=>cs*ss(.3,.6,n+cs*.35)*(1-ss(.5,.8,m))*CFG.coast.rockLayer,3);layer(3,(sl,y,n,m)=>ss(.16,.3,sl)*ss(.1,.02,y)*.8,3);}
  if(LY[2])layer(2,(sl,y,n,m)=>ss(CFG.mat.snow[0],CFG.mat.snow[1],y+n*.35)*ss(.7,.35,sl),4);}
 TM.layers=performance.now()-_t;_t=performance.now();
 const items=relItems().filter(it=>showItem(it)&&SLOT[it.s[0]]!==undefined).sort((a,b)=>a.z-b.z);
 if(items.length){
  const imgs=ATL_IMG,mats=imgs.map(im=>{const t=new THREE.Texture(im);t.encoding=THREE.sRGBEncoding;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return new THREE.MeshBasicMaterial({map:t,vertexColors:true,transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide});});
  const P3=[],UV=[],IX=[],CL=[],og=new THREE.BufferGeometry(),c45=Math.SQRT1_2;let gs=0,gm=-1;
  items.forEach((o,n)=>{const s=o.s,k=o.sc/PXC,y=o.g==='ov'?Math.min(.5,H(o.x,o.z)):H(o.x,o.z),l=-s[5]*k,r=(s[3]-s[5])*k,up=s[6]*k,dn=-(s[4]-s[6])*k,AW=imgs[SLOT[s[0]]].naturalWidth,AH=imgs[SLOT[s[0]]].naturalHeight;
   [[l,dn],[r,dn],[r,up],[l,up]].forEach(q=>P3.push(o.x+q[0],y+q[1]*c45,o.z-q[1]*c45));
   const u0=s[1]/AW,u1=(s[1]+s[3])/AW,v1=1-s[2]/AH,v0=1-(s[2]+s[4])/AH;UV.push(u0,v0,u1,v0,u1,v1,u0,v1);
   if(SLOT[s[0]]!==gm){if(gm>=0)og.addGroup(gs,n*6-gs,gm);gs=n*6;gm=SLOT[s[0]];}
   const vr=o.tree?1-CFG.forest.vary*.6+CFG.forest.vary*h2(Math.floor(o.x*97)+n,Math.floor(o.z*89)):1,c0=o.c||[1,1,1],cc=[c0[0]*vr,c0[1]*vr,c0[2]*vr];for(let q=0;q<4;q++)CL.push(Math.min(1.25,cc[0]),Math.min(1.25,cc[1]),Math.min(1.25,cc[2]));const b=n*4;IX.push(b,b+1,b+2,b,b+2,b+3);});
  if(gm>=0)og.addGroup(gs,items.length*6-gs,gm);
  og.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));og.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));og.setAttribute('color',new THREE.Float32BufferAttribute(CL,3));og.setIndex(IX);
  const om=new THREE.Mesh(og,mats);om.frustumCulled=false;om.renderOrder=9;scene.add(om);}
 TM.sprites=performance.now()-_t;_t=performance.now();
 R.render(scene,cam);
 if(out.width!==CW||out.height!==CH){out.width=CW;out.height=CH;}const c2=out.getContext('2d');c2.drawImage(R.domElement,0,0);
 TM.gl=performance.now()-_t;_t=performance.now();
 if(LY[16]){const id=c2.getImageData(0,0,out.width,out.height),d=id.data,lut=GRADE.map(k=>{const l=new Uint8ClampedArray(256);for(let v=0;v<256;v++){const p=v/255*(k.length-1),a=Math.floor(p),b=Math.min(k.length-1,a+1);l[v]=k[a]+(k[b]-k[a])*(p-a);}return l;});
  const PS=CFG.post,gS=PS.greenSat===undefined?1:PS.greenSat,rS=PS.redSat===undefined?1:PS.redSat,ol=PS.olive||0;
  for(let i=0;i<d.length;i+=4){let r=lut[0][d[i]],gg=lut[1][d[i+1]],b=lut[2][d[i+2]];
   if(gg>r&&gg>b){const l=.3*r+.59*gg+.11*b,k=Math.min(1,(gg-Math.max(r,b))/40),s=1-(1-gS)*k;r=l+(r-l)*s;gg=l+(gg-l)*s;b=l+(b-l)*s;r+=(gg-r)*ol*k;b-=b*ol*.5*k;}
   else if(r>gg*1.25&&r>b*1.25){const l=.3*r+.59*gg+.11*b;r=l+(r-l)*rS;gg=l+(gg-l)*rS;b=l+(b-l)*rS;}
   d[i]=r;d[i+1]=gg;d[i+2]=b;}
  if(CFG.post.sharpen>0){const s0=new Uint8ClampedArray(d),W4=out.width*4,k=CFG.post.sharpen;for(let y=1;y<out.height-1;y++)for(let x=1;x<out.width-1;x++){const i=(y*out.width+x)*4;for(let c=0;c<3;c++){const j=i+c;d[j]=s0[j]+k*(4*s0[j]-s0[j-4]-s0[j+4]-s0[j-W4]-s0[j+W4]);}}}
  c2.putImageData(id,0,0);
 TM.post=performance.now()-_t;_t=performance.now();
  const vg=c2.createRadialGradient(out.width/2,out.height/2,out.height*.5,out.width/2,out.height/2,out.height*.98);vg.addColorStop(0,'rgba(8,14,20,0)');vg.addColorStop(1,'rgba(8,14,20,.24)');c2.fillStyle=vg;c2.fillRect(0,0,out.width,out.height);}
 // подписи стран у столиц: название на тёмной подложке с полосой цвета страны
 if(LY[18]&&W.realm&&W.realm.countries.length){const u=CW/VW;c2.textAlign='center';c2.textBaseline='middle';
  W.realm.countries.forEach(c=>{let p=W.realm.provinces[c.capital],bd=9;W.placements.forEach(t=>{if(t.set!=='capitals'&&t.set!=='minorcaps')return;const d=Math.hypot(t.x-p.x,t.z-p.z);if(d<bd){bd=d;p={x:t.x,z:t.z-(c.great?.9:.45)};}});const sx=(p.x-(VX-VW/2))*u,sy=CH/2+((p.z+(c.great?1.75:1.15)-VZ)-H(p.x,p.z))/VH*CH,fs=Math.round(u*(c.great?.5:.36));
   c2.font='700 '+fs+'px "Old Standard TT","Times New Roman",serif';const tw=c2.measureText(c.name).width,bw=tw+fs*1.1,bh=fs*1.45;
   c2.fillStyle='rgba(18,20,22,.78)';c2.fillRect(sx-bw/2,sy-bh/2,bw,bh);c2.fillStyle='rgb('+c.color.join(',')+')';c2.fillRect(sx-bw/2,sy+bh/2-fs*.16,bw,fs*.16);
   c2.fillStyle='#ece4d0';c2.fillText(c.name,sx,sy-fs*.05);});}
 return true;}

return {
  /** Сколько миллисекунд заняла каждая часть последней отрисовки. */
  timings: () => TM,
  config: CFG,
  /**
   * Рисует мир на холст out. layers: слои просмотра по номерам; size: размер холста в точках;
   * view: какую часть мира показывать (центр x, z и размеры w, h в клетках), по умолчанию весь мир.
   */
  render(world, out, layers, opts) {
    opts = opts || {};
    LY = layers || ALL_VIEW_LAYERS;
    // по умолчанию около ста точек на клетку: 2240×1584 для миров до 22 клеток, больше для мира держав
    CW = opts.size ? opts.size[0] : world.cols > 30 ? world.cols * 96 : 2240; CH = opts.size ? opts.size[1] : world.cols > 30 ? Math.round(world.rows * 96 * 0.7071) : Math.round(2240 * world.rows * 0.70711 / world.cols);
    VIEW = opts.view || null;
    CV = JSON.stringify(CFG);
    setWorld(world);
    draw(out);
  },
  /** Освобождает память видеокарты. */
  dispose() { if (GEO) GEO.geo.dispose(); GEO = null; GC = null; if (R3) R3.dispose(); R3 = null; },
};
}
