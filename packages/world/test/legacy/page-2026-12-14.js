

let COLS=22,ROWS=22,AR=COLS*ROWS/240,FR=[.17,.44,.6],TS=1,GB=0;
const S=104,SY=73.5,T=136,FE=32,PXC=156,CW=2240,CH=1584;
const PAT=[0,0,0,0,15,15,15,15,1,1,1,1,2,2,2,2,4,4,4,4,4,4,4,4,3,3,3,3,6,6,6,6,12,12,12,12,9,9,9,9,13,13,15,13,13,13,13,13,11,3,3,3,11,3,3,7,15,15,-1,15,10,14,14,10,0,0,0,0,15,15,15,15,1,1,1,1,2,2,2,2,4,4,4,4,4,4,4,4,3,3,3,3,6,6,6,6,12,12,12,12,9,9,9,9,13,13,15,13,13,13,13,13,11,3,3,3,11,3,3,7,15,15,15,15,10,14,14,10,8,8,8,8,8,8,5,5,5,5,7,7,7,7,14,14,11,11],NC=146,NO=36,NG=52;
const SP={"forest":[[0,1563,1951,165,143,78,134],[0,489,1407,234,204,110,194],[0,0,1176,269,229,126,218],[0,1730,1951,288,143,141,133],[0,1271,1407,173,177,81,167],[0,1582,1176,232,221,110,213],[0,630,1176,262,226,126,219],[0,758,1951,291,149,141,139],[0,1446,1407,200,170,94,161],[0,393,924,258,232,125,221],[0,934,2244,120,100,59,94],[0,634,2244,144,103,71,100]],"mount":[[0,387,2244,245,107,118,104],[0,577,2104,265,129,126,126],[0,1648,1407,379,170,195,166],[0,1177,332,250,281,118,278],[0,1429,332,360,275,172,268],[0,268,332,421,313,219,309],[0,1113,0,510,319,240,314],[0,725,1407,316,203,162,199],[0,0,1623,258,166,125,162]],"rocks":[[0,141,2244,244,110,124,102],[0,342,2104,233,131,114,124],[0,1532,2104,268,116,133,109],[0,800,1623,272,163,137,156],[0,1175,2104,186,119,94,111],[0,1045,924,404,231,201,209],[0,972,332,203,284,99,277],[0,894,1176,333,226,170,217],[0,161,2104,179,135,89,129]],"calib":[[0,844,2104,160,126,78,123],[0,523,1791,173,155,80,151],[0,0,1951,244,151,119,148],[0,776,648,356,271,174,266],[0,1567,2244,133,89,64,88],[0,1702,2244,118,74,55,72],[0,1043,1407,226,180,111,178],[0,331,1407,156,208,76,204],[0,1203,2244,184,96,87,94]],"gmount":[[0,1451,924,353,230,173,227],[0,1229,1176,351,222,174,220],[0,271,1176,357,229,174,227],[0,0,924,391,250,188,248],[0,653,924,390,232,190,230],[0,1134,648,390,251,188,249],[0,284,648,490,273,237,270],[0,0,1407,329,214,158,211],[0,1526,648,361,251,172,249]],"cliffs":[[0,0,0,272,330,128,317],[0,691,332,279,309,135,303],[0,560,0,283,321,140,313],[0,845,0,266,321,127,315],[0,274,0,284,329,141,312],[0,1625,0,268,315,127,299],[0,0,648,282,274,140,269],[0,0,332,266,314,126,297]],"riverobj":[[0,1056,2244,145,98,71,95],[0,780,2244,152,101,72,99],[0,1802,2104,137,116,68,113],[0,0,2244,139,113,69,106],[0,1363,2104,167,118,80,112],[0,1389,2244,176,95,88,92],[0,1006,2104,167,124,79,120],[0,0,2104,159,138,79,135]],"patches":[[0,260,1623,272,166,136,157],[0,698,1791,258,155,129,151],[0,1725,1791,257,152,128,150],[0,261,1791,260,157,129,153],[0,1605,1623,262,161,131,156],[0,0,1791,259,158,129,154],[0,1214,1791,253,153,126,150],[0,1307,1951,254,145,127,142],[0,1469,1791,254,153,127,149],[0,534,1623,264,166,131,158],[0,1074,1623,265,163,131,156],[0,1341,1623,262,162,130,156],[0,958,1791,254,155,127,152],[0,1051,1951,254,146,127,144],[0,501,1951,255,150,127,148],[0,246,1951,253,151,127,149]],"towns":[[1,165,0,439,280,206,274],[1,991,0,358,211,180,204],[1,1184,287,271,158,126,155],[1,793,626,203,123,94,121],[1,628,287,370,174,175,172],[1,253,287,272,182,126,178],[1,1760,287,155,151,71,149],[1,1351,0,297,187,142,185],[1,1650,0,269,187,125,183]],"econ":[[1,0,756,185,115,87,112],[1,175,474,200,149,102,145],[1,1125,474,183,134,87,132],[1,947,756,170,112,78,109],[1,1310,474,190,134,87,132],[1,1572,756,150,95,72,92],[1,0,873,156,94,75,91],[1,1339,756,157,102,73,99],[1,1772,626,110,116,48,114],[1,1844,474,189,130,95,127],[1,1578,626,192,119,96,116],[1,1502,474,195,133,105,131],[1,1274,626,139,120,63,117],[1,1724,756,147,95,77,93],[1,512,756,163,113,87,106],[1,263,873,122,86,59,83]],"ships":[[1,998,626,134,122,70,120],[1,1699,474,143,132,75,129],[1,158,873,103,94,55,92],[1,0,474,173,150,88,147],[1,1134,626,138,122,70,119],[1,624,474,167,140,87,137],[1,793,474,159,140,83,137],[1,1000,287,182,163,95,159],[1,435,626,158,124,78,121],[1,1884,626,156,116,80,113],[1,187,756,157,115,81,112],[1,1415,626,161,120,80,117]],"units":[[1,104,626,67,127,34,126],[1,1498,756,72,99,33,97],[1,595,626,97,124,47,121],[1,0,626,102,128,48,127],[1,377,474,75,149,34,147],[1,527,287,99,178,49,177],[1,173,626,88,127,44,126],[1,694,626,97,124,49,123],[1,346,756,164,114,78,109]],"harbor":[[1,677,756,268,113,127,109],[1,0,0,163,285,72,281],[1,0,287,251,185,119,181],[1,735,0,254,219,120,216],[1,954,474,169,138,80,136],[1,454,474,168,144,79,140],[1,1457,287,138,158,68,156],[1,1597,287,161,154,76,152],[1,263,626,170,126,82,123],[1,1873,756,80,95,36,92],[1,1119,756,218,104,103,102],[1,606,0,127,226,57,224]]};
Object.assign(SP,{"trees":[[2,892,289,54,82,27,78],[2,740,289,70,103,35,99],[2,219,289,99,109,49,105],[2,0,289,107,111,54,107],[2,109,289,108,111,53,107],[2,1704,151,109,114,54,111],[2,498,289,139,106,63,101],[2,1459,151,150,116,80,113],[2,1075,289,52,72,21,68],[2,948,289,58,82,26,78],[2,320,289,70,109,32,104],[2,355,151,77,123,37,119],[2,272,151,81,125,36,120],[2,0,151,79,136,37,132],[2,1362,151,95,117,47,114],[2,392,289,104,108,52,105]],"trees2":[[2,1815,151,129,114,64,112],[2,778,151,120,119,60,112],[2,1611,151,91,115,45,110],[2,992,151,114,118,57,111],[2,434,151,118,120,58,114],[2,1108,151,117,118,58,111],[2,81,151,68,128,31,124],[2,1227,151,133,118,66,112],[2,1008,289,65,77,27,72],[2,812,289,78,100,35,95],[2,900,151,90,119,39,112],[2,554,151,106,120,49,114],[2,639,289,99,104,49,101],[2,662,151,114,120,57,119],[2,1885,0,131,138,65,135],[2,151,151,119,128,52,126]],"groups":[[2,1034,0,219,143,102,138],[2,634,0,200,146,98,140],[2,0,0,215,149,102,143],[2,1255,0,209,143,99,136],[2,1690,0,193,142,90,135],[2,428,0,204,147,95,139],[2,836,0,196,146,91,140],[2,217,0,209,148,98,141],[2,1466,0,222,143,106,136]],"under":[[2,1271,289,59,46,27,43],[2,1332,289,64,46,28,42],[2,1398,289,62,46,30,43],[2,1462,289,62,45,29,43],[2,1129,289,46,55,23,53],[2,1177,289,42,54,21,53],[2,1221,289,48,52,24,50],[2,1578,289,63,40,30,39],[2,1643,289,64,35,31,34],[2,1709,289,42,33,20,32],[2,1753,289,68,33,32,32],[2,1526,289,50,45,23,43]],"massifs":[[3,730,600,720,508,362,497],[3,0,0,727,598,359,581],[3,729,0,695,540,344,523],[3,0,600,728,537,360,533]],"ridge":[[3,624,1139,365,225,182,221],[3,991,1139,364,221,182,215],[3,1357,1139,365,217,183,213],[3,0,1139,314,245,151,236],[3,1452,600,304,254,154,245],[3,316,1139,306,238,155,233],[3,0,1386,238,130,118,127],[3,240,1386,239,129,119,125],[3,1724,1139,239,133,120,129]]});
let SK=[],MO=[],RIVERS=[],SEED=1,KIND="continent";
const LY={1:1,2:1,3:1,4:1,6:1,7:1,8:1,9:1,10:1,11:1,12:1,13:1,14:1,15:1,16:1};
function distSK(x,z){let m=99;for(const L of SK)for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],vx=b[0]-a[0],vz=b[1]-a[1];let t=((x-a[0])*vx+(z-a[1])*vz)/(vx*vx+vz*vz);t=Math.max(0,Math.min(1,t));const d=Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t);if(d<m)m=d;}return m;}
// горные накладки: массивы вдоль хребта, отроги и выходы в предгорьях
const GRADE=[[1,10,20,31,45,61,84,109,130,151,174,197,216,229,239,247,254],[1,10,25,42,55,71,93,114,132,154,178,201,217,228,238,247,254],[1,11,29,47,63,78,94,115,141,164,184,202,217,228,238,247,254]];
const BY=[];for(let i=0;i<16;i++)BY.push([]);PAT.forEach((p,i)=>{if(p>=0)BY[p].push(i);});
function h2(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(SEED,1442695041)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296}
const O=[],P=[],ROADS=[],DECALS=[];
const IM={};let loaded=0;const FILES={ground:'ground.webp',nature:'nature.webp',built:'built.webp',road:'road.webp',river:'river.webp',veg:'veg.webp',rock:'rock.webp',rocktex:'rocktex.webp',coast:'coast.webp'};
SP.coast=[[4,1583,0,270,159,135,156],[4,0,238,270,158,135,155],[4,272,238,271,158,135,155],[4,1119,0,270,169,135,165],[4,1035,238,167,133,83,131],[4,1373,238,159,131,79,129],[4,1534,238,166,131,83,129],[4,1204,238,167,132,83,129],[4,687,0,238,210,119,208],[4,447,0,238,219,119,216],[4,545,238,192,157,96,155],[4,1702,238,191,124,95,121],[4,0,398,293,123,133,120],[4,295,398,319,122,159,119],[4,775,398,315,117,156,112],[4,739,238,294,137,159,134],[4,1260,398,168,116,83,114],[4,1430,398,167,112,83,109],[4,616,398,157,118,78,116],[4,1092,398,166,117,82,115],[4,222,0,223,234,110,231],[4,0,0,220,236,109,234],[4,1391,0,190,167,95,164],[4,927,0,190,190,94,187]];

/* ---------- вариант с рельефом ---------- */
function fbm2(x,y){const vn=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),a=h2(xi,yi),b=h2(xi+1,yi),c=h2(xi,yi+1),d=h2(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;};return vn(x,y)*.6+vn(x*2.1+11,y*2.1+7)*.4;}
// основные параметры рельефа, берега, воды и света
// НАСТРОЙКИ. Пары [мир, «как на референсе»]. Менять можно здесь, алгоритмы не трогая.
const CFG={
 sun:[-11,12,-4.5],                                   // направление солнца: слева сверху, как в спрайтах
 light:{ambient:.5,sun:1.0,contact:.46,cast:.3},      // рассеянный свет, солнце, плотность пятна под объектом, плотность падающей тени
 relief:{base:.3,broad:.36,mid:.1,micro:.03},         // равнина: уровень, широкие формы, средние, мелкие
 mount:{massifScale:.6,massifOffset:1.15,secondRow:false,foothill:9,foothillH:1.5}, // размер накладок, их сдвиг от гребня, второй ряд, ширина и высота предгорий
 mat:{scree:[.62,.95],rockSlope:[.22,.4],snow:[.95,1.25]}, // пороги осыпи (близость гор), скалы (крутизна), снега (высота)
 grass:{tiles:10,tint:[1.03,1.1,.7],macro:.1,micro:.05},  // сколько разных клеток травы брать, оттенок, крупные и мелкие перепады
 coast:{minW:.3,maxW:1.1,crag:.25,rockLayer:.45,rough:.42,rockBias:[0,.06],clusterFreq:.55,clusterTh:.5,beach:[.56,.7]}, // ширина спуска, высота зубцов и плотность скального слоя на кромке, изрезанность, доля скалистого берега, размер и доля скальных массивов, пороги пляжа
 water:{shallow:.26,foam:1.25},                        // ширина мелководья, сила пены
 forest:{regionFreq:[.17,.42],regionTh:[.57,.69],clearing:[.44,.58],density:.8,groupAt:.5,bigShare:.55,coniferBias:-.15,treeScale:[1,1.3],innerDark:.34,sunEdge:.3,tint:.035}, // размер лесных областей, пороги, плотность, порог групп, доля взрослых, сдвиг к лиственным, масштаб деревьев, затемнение в глубине, светлая кромка, разброс оттенка
 detail:{clutter:350},                                 // мелочь на лугах
 post:{sharpen:.35}                                    // резкость
};
const ss=(a,b,t)=>{t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t);};
// суша: непрерывная функция от точки, вид зависит от типа мира и номера
function landF(x,z){const u=x/COLS-.5,v=z/ROWS-.5,n=fbm2(x*.2+400,z*.2+500)-.5,n2=fbm2(x*.45+40,z*.45+90)-.5,edge=Math.min(x,z,COLS-x,ROWS-z);let f;
 if(KIND==='islands')f=.5+(fbm2(x*.23+700,z*.23+800)-.54)*2.6+n2*.5;
 else if(KIND==='ref')f=.5+(u*.9-v*.5+.33)*2.3+n*1.25+n2*.45-ss(1.5,.2,ROWS-z)*1.6-ss(.9,.1,x)*1.2;
 else if(KIND==='coast')f=.5+(u*1.0-v*.5+.08)*2.2+n*1.6+n2*.5;
 else f=.5+(.46-Math.hypot(u*1.02,v*1.1))*2.4+n*1.5+n2*.5;
 if(KIND!=='coast'&&KIND!=='ref')f-=ss(1.3,.2,edge)*1.2;return f;}
function landN(x,z){return landF(x,z)+(fbm2(x*.9+17,z*.9+5)-.5)*CFG.coast.rough+(fbm2(x*2.7+3,z*2.7+40)-.5)*.17+(fbm2(x*6+9,z*6+1)-.5)*.06;}
function beach(x,z){return ss(CFG.coast.beach[0],CFG.coast.beach[1],fbm2(x*.24+50,z*.24+13));}
function crag(x,z){const r=1-Math.abs(2*fbm2(x*3.1+21,z*3.1+4)-1);return r*r*(.55+.9*fbm2(x*1.2+60,z*1.2+9));}
function islet(x,z,s){if(s>0||s<-.5)return -1;const k=(1-gentle(x,z))*ss(-.5,-.24,s)*ss(-.02,-.1,s);return k>.2?(crag(x*1.3+5,z*1.3)-.34)*.9*k:-1;}
function gentle(x,z){return ss(.4+GB,.6+GB,fbm2(x*.24+50,z*.24+13));}
// поле расстояний до берега в клетках: плюс на суше, минус в море
let DF=null;
function distField(){if(DF)return DF;const N=12,W=COLS*N+1,Hh=ROWS*N+1,land=new Uint8Array(W*Hh);
 for(let j=0;j<Hh;j++)for(let i=0;i<W;i++)land[j*W+i]=landN(i/N,j/N)>.5?1:0;
 const edt=t=>{const o=new Float32Array(W*Hh);for(let k=0;k<o.length;k++)o[k]=land[k]===t?0:1e6;
  for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=j*W+i;let v=o[k];if(i>0)v=Math.min(v,o[k-1]+1);if(j>0){v=Math.min(v,o[k-W]+1);if(i>0)v=Math.min(v,o[k-W-1]+1.414);if(i<W-1)v=Math.min(v,o[k-W+1]+1.414);}o[k]=v;}
  for(let j=Hh-1;j>=0;j--)for(let i=W-1;i>=0;i--){const k=j*W+i;let v=o[k];if(i<W-1)v=Math.min(v,o[k+1]+1);if(j<Hh-1){v=Math.min(v,o[k+W]+1);if(i<W-1)v=Math.min(v,o[k+W+1]+1.414);if(i>0)v=Math.min(v,o[k+W-1]+1.414);}o[k]=v;}return o;};
 const dw=edt(0),dl=edt(1),sd=new Float32Array(W*Hh);for(let k=0;k<sd.length;k++)sd[k]=land[k]?dw[k]/N:-dl[k]/N;
 return DF={at:(x,z)=>{const fx=Math.max(0,Math.min(W-1.001,x*N)),fz=Math.max(0,Math.min(Hh-1.001,z*N)),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*W+i;return sd[k]*(1-u)*(1-v)+sd[k+1]*u*(1-v)+sd[k+W]*(1-u)*v+sd[k+W+1]*u*v;}};}
function heightFn(){
 const D=distField(),rv=[],FS=O.filter(o=>o[0]==='towns'||o[0]==='econ'||o[0]==='harbor').map(o=>[o[2],o[3]-.15,Math.max(.6,SP[o[0]][o[1]][3]/PXC*o[4]*.75)]);
 (LY[8]?RIVERS:[]).forEach(RIVER=>{for(let i=0;i<RIVER.length-1;i++)for(let t=0;t<1;t+=.2)rv.push([RIVER[i][0]+(RIVER[i+1][0]-RIVER[i][0])*t,RIVER[i][1]+(RIVER[i+1][1]-RIVER[i][1])*t]);});
 const C=CFG.relief;
 return (x,z)=>{const s=D.at(x,z);if(s<=0)return LY[6]&&LY[2]?Math.max(0,islet(x,z,s)):0;
  // берег: ширина спуска к воде меняется вдоль линии берега, обрыв это частный случай
  const t=s,cw=LY[6]?CFG.coast.minW+(CFG.coast.maxW-CFG.coast.minW)*gentle(x,z):.35,c=ss(0,cw,t)*(.75+.25*ss(0,cw*2.2,t));
  // равнина: широкие пологие формы, средние неровности, мелкая фактура; под поселениями ровнее
  if(!LY[2])return .1*c;
  const broad=fbm2(x*.27+3,z*.27+7),flat0=C.base+C.broad*.5;let h=C.base+C.broad*broad+C.mid*(fbm2(x*.9+1,z*.9+4)-.5)*2*.6+(LY[3]?C.micro*(fbm2(x*3.1+8,z*3.1)-.5)*2+.022*(fbm2(x*7+1,z*7+9)-.5):0);
  let fl=0;for(const q of FS){const e=Math.exp(-((x-q[0])**2+(z-q[1])**2)/(q[2]*q[2]));if(e>fl)fl=e;}fl=Math.min(.8,fl*1.1);h=h*(1-fl)+flat0*fl;
  {const dS=distSK(x,z),core=Math.exp(-dS*dS/1.1),apr=Math.exp(-dS*dS/CFG.mount.foothill),wx=x+(fbm2(x*.6+11,z*.6)-.5)*1.2,wz=z+(fbm2(x*.6,z*.6+17)-.5)*1.2,r1=1-Math.abs(2*fbm2(wx*1.05+2,wz*1.05+9)-1),r2=1-Math.abs(2*fbm2(wx*2.6+5,wz*2.6+3)-1);h+=core*(.35+1.25*r1*r1+.32*r2*r2*r1)+apr*CFG.mount.foothillH*(.08+.3*fbm2(x*.9+1,z*.9+5)+.12*r2*r2);}
  let dr=9;rv.forEach(p=>{const d=(x-p[0])**2+(z-p[1])**2;if(d<dr)dr=d;});h-=.2*Math.exp(-dr/(.06+.06*fbm2(x*1.5,z*1.5)));
  return Math.max(.02,h)*c+(LY[6]?(1-gentle(x,z))*ss(.3,.05,s)*ss(0,.07,s)*CFG.coast.crag*(.015+.03*crag(x,z)):0);};}
function seaPaint(g,GS,fx){const D=distField(),W=COLS*GS,Hh=ROWS*GS,sea=document.createElement('canvas');sea.width=W;sea.height=Hh;const sg=sea.getContext('2d');
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const id=NC+Math.floor(h2(x*17+5,y*29+3)*NO),k=GS/S;sg.drawImage(IM.ground,(id%16)*T,Math.floor(id/16)*T,T,T,x*GS-FE*k,y*GS-FE*k,T*k,T*k);}
 if(!LY[7]){sg.fillStyle='#0d3f5c';sg.fillRect(0,0,W,Hh);}
 const q=GS*(COLS<=14?1:.5),w=COLS*q,h=ROWS*q,mk=document.createElement('canvas');mk.width=w;mk.height=h;const mg=mk.getContext('2d'),id=mg.createImageData(w,h),d=id.data,ov=mg.createImageData(w,h),e=ov.data;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=i/q,z=j/q,s=D.at(x,z),k=(j*w+i)*4;if(s>.5)continue;const gt=gentle(x,z);
  d[k+3]=255*ss(.02,-.03,s);
  if(s>0){ // песок на пологом берегу, мокрая кромка
   const sa=(LY[6]&&LY[4]?1:0)*beach(x,z)*ss(.36,.08,s+(fbm2(x*3,z*3)-.5)*.14);if(sa>0){const n=fbm2(x*7,z*7);e[k]=188+26*n;e[k+1]=170+24*n;e[k+2]=132+22*n;e[k+3]=255*sa*(.75+.25*ss(0,.06,s));}continue;}
  if(!fx)continue;const off=-s,n=fbm2(x*1.2+7,z*1.2+2);
  // мелководье: заметная бирюза только у пологих берегов, у скал вода тёмная почти до кромки
  const sh=Math.exp(-off/(CFG.water.shallow*(.35+1.1*gt+.5*n)));let r=40,gg=172,b=164,a=(.14+.3*gt+.4*beach(x,z))*sh;
  // пена: рваная полоса у кромки, сила прибоя меняется вдоль берега; у скал сильнее, на пляже ровнее
  const surf=fbm2(x*.55+90,z*.55+40),f1=Math.exp(-((off-.04)**2)/.006)*ss(.28,.58,fbm2(x*9,z*9))*(.7+1.4*surf)*(1.2-.5*gt)*CFG.water.foam+Math.exp(-((off-.018)**2)/.0005)*.8*CFG.water.foam*ss(.2,.45,fbm2(x*5+1,z*5+7)),f2=Math.exp(-((off-.17)**2)/.0012)*ss(.55,.72,fbm2(x*6+3,z*6))*.45*surf,hi=islet(x,z,s),f3=hi>-.025&&hi<.03?(.55+.4*surf)*ss(.3,.6,fbm2(x*11,z*11+5)):0,F=Math.min(1,f1+f2+f3);
  r=r*(1-F)+242*F;gg=gg*(1-F)+248*F;b=b*(1-F)+246*F;a=Math.max(a,F*.92);
  e[k]=r;e[k+1]=gg;e[k+2]=b;e[k+3]=a*255;}
 mg.putImageData(id,0,0);sg.globalCompositeOperation='destination-in';sg.imageSmoothingEnabled=true;sg.drawImage(mk,0,0,W,Hh);sg.globalCompositeOperation='source-over';g.drawImage(sea,0,0);
 mg.putImageData(ov,0,0);g.drawImage(mk,0,0,W,Hh);}
let RI=null;
function relItems(H){if(RI)return RI;
 const out=[],fixed=[];
 O.forEach(o=>{const g=o[0];if(g==='cliffs'||g==='forest'||g==='gmount')return;const it={s:SP[g][o[1]],x:o[2],z:o[3],sc:o[4],g:g,i:o[1]};out.push(it);if(g==='towns'||g==='econ'||g==='harbor'||(g==='calib'&&o[1]>4))fixed.push([o[2],o[3]-.2,Math.max(.45,it.s[3]/PXC*o[4]*.6)]);});
 MO.forEach(o=>out.push({s:SP[o[0]][o[1]],x:o[2],z:o[3],sc:o[4],g:'ov',c:o[5]?[.93,.97,1.05]:[1,1,1]}));
 const FW=[1.0,1.4,1.6,1.8,1.0,1.4,1.6,1.8,1.2,1.6,.75,.9],F=O.filter(o=>o[0]==='forest'&&o[1]<10);
 const line=[];ROADS.forEach(r=>{for(let i=0;i<r.length-1;i++)for(let t=0;t<1;t+=.2)line.push([r[i][0]+(r[i+1][0]-r[i][0])*t,r[i][1]+(r[i+1][1]-r[i][1])*t]);});
 const rv=[];(LY[8]?RIVERS:[]).forEach(RIVER=>{for(let i=0;i<RIVER.length-1;i++)for(let t=0;t<1;t+=.2)rv.push([RIVER[i][0]+(RIVER[i+1][0]-RIVER[i][0])*t,RIVER[i][1]+(RIVER[i+1][1]-RIVER[i][1])*t]);});
 const near=(P,x,z)=>{let m=99;for(const p of P){const d=(x-p[0])**2+(z-p[1])**2;if(d<m)m=d;}return Math.sqrt(m);};
 // плотность леса: где лес возможен × шум с искажением × поляны × рельеф × коридоры
 const den=(x,z)=>{const y=H(x,z);if(y<.07)return[0,0,9];
  let reg=ss(FR[1],FR[2],fbm2(x*FR[0]+100,z*FR[0]+200)),tot=1,cn=ss(.42,.62,fbm2(x*.21+300,z*.21+77));
  const dS=distSK(x,z),foot=Math.exp(-((dS-1.7)**2)/.5)*.75;reg=Math.min(1,Math.max(reg,foot));if(reg<.04)return[0,0,9];
  const wx=fbm2(x*.33+5,z*.33)*2.4,wz=fbm2(x*.33,z*.33+8)*2.4,n=fbm2(x*.7+wx,z*.7+wz),fine=fbm2(x*2.4+3,z*2.4+8);
  let d=reg*ss(CFG.forest.clearing[0],CFG.forest.clearing[1],n)*(.5+.75*fine)*CFG.forest.density;
  const e=.14,sl=Math.hypot(H(x+e,z)-H(x-e,z),H(x,z+e)-H(x,z-e))/(2*e);d*=ss(.75,.3,sl)*ss(1.05,.75,y);
  const dr=near(rv,x,z);d*=ss(.16,.42,near(line,x,z))*ss(.2,.5,dr);
  for(const f of fixed){const q=Math.hypot(x-f[0],(z-f[1])*1.4);if(q<f[2]*1.3)d*=ss(f[2]*.75,f[2]*1.3,q);}
  const cf=Math.max(0,Math.min(1,(tot?cn/tot:0)*.9+CFG.forest.coniferBias+ss(.4,.75,y)+(foot>reg*.6?.7:0)+(fbm2(x*.5+30,z*.5+2)-.5)*.7));
  return[Math.min(1,d),cf,dr];};
 const T=[],free=(x,z,r)=>{for(const t of T){const dx=x-t[0],dz=(z-t[1])*1.5,q=Math.max(r,t[2]);if(dx*dx+dz*dz<q*q)return false;}return true;};
 const light=(x,z,d)=>{const p=fbm2(x*.6+20,z*.6+3)-.5,sun=Math.max(0,d-den(x-.4,z-.22)[0]),F=CFG.forest,L=1.04-F.innerDark*d+F.sunEdge*sun+(h2(Math.floor(x*97),Math.floor(z*89))-.5)*.04;return[L*(1+p*F.tint*2),L*(1+p*F.tint*.6),L*(1-p*F.tint*1.5)];};
 const put=(g,k,x,z,sc,d)=>out.push({s:SP[g][k],x:x,z:z,sc:sc*TS,g:g,c:light(x,z,d)}),pick=(a,i)=>a[Math.floor(h2(i,3)*a.length)];
 // ядро: группы со сросшимися кронами
 for(let i=0;i<Math.round(5000*AR);i++){const x=h2(i,41)*COLS,z=h2(i,43)*ROWS,q=den(x,z);if(q[0]<CFG.forest.groupAt||!free(x,z,.5))continue;T.push([x,z,.36]);put('groups',q[1]>.62?pick([4,5,6],i):q[1]<.32?pick([0,1,2,3],i):pick([7,8,2],i),x,z,.85+.3*h2(i,13),q[0]);}
 // середина и край: отдельные деревья с шагом по плотности
 for(let i=0;i<Math.round(36000*AR);i++){const x=h2(i,11)*COLS,z=h2(i,29)*ROWS,q=den(x,z),d=q[0];if(d<.13)continue;const r=.15+.55*Math.pow(1-d,1.7);if(!free(x,z,r))continue;T.push([x,z,.1]);
  const con=h2(i,5)<q[1],big=h2(i,7)<CFG.forest.bigShare+d*.6,rr=h2(i,17);
  if(rr<.015)put('trees2',14+(i&1),x,z,.9,d);
  else if(!con&&q[2]<.75&&rr<.5)put('trees2',5,x,z,.8+.3*h2(i,13),d);
  else if(con){if(big)put(rr<.55?'trees2':'trees',rr<.55?pick([10,11,13,12],i):pick([12,13,14,15,11],i),x,z,.85+.35*h2(i,13),d);else put(rr<.5?'trees2':'trees',rr<.5?pick([8,9,10],i):pick([8,9,10],i),x,z,.8+.3*h2(i,13),d);}
  else{if(big)put(rr<.7?'trees2':'trees',rr<.7?pick([0,1,3,4,7,2,6],i):pick([4,5,6,7],i),x,z,.82+.36*h2(i,13),d);else put(rr<.15?'under':'trees',rr<.15?pick([4,5,6],i):pick([0,1,2,3],i),x,z,.9+.3*h2(i,13),d);}}
 // опушка: кусты и молодняк вокруг леса
 for(let i=0;i<Math.round(9000*AR);i++){const x=h2(i,53)*COLS,z=h2(i,59)*ROWS,q=den(x,z),d=q[0];if(d<.035||d>.3||distSK(x,z)<1.6||!free(x,z,.3))continue;T.push([x,z,.1]);put('under',pick([0,1,2,3,4,5,6,3,0],i),x,z,.8+.4*h2(i,13),d);}
 // мелочь на лугах и у камней
 for(let i=0;i<Math.round(CFG.detail.clutter*AR);i++){const x=h2(i,61)*COLS,z=h2(i,67)*ROWS,y=H(x,z);if(y<.12||y>.75||distSK(x,z)<1.9||!free(x,z,.75)||near(line,x,z)<.2||near(rv,x,z)<.3||fixed.some(f=>Math.hypot(x-f[0],(z-f[1])*1.4)<f[2]*1.1))continue;T.push([x,z,.1]);put('under',pick([11,11,7,8,9,10,2,3,11],i),x,z,.75+.35*h2(i,13),.85);}
 for(let i=0;i<Math.round(700*AR);i++){const x=h2(i,71)*COLS,z=h2(i,73)*ROWS,dS=distSK(x,z),y=H(x,z);if(dS<1.1||dS>2.5||y<.2||!free(x,z,.8)||near(line,x,z)<.3||near(rv,x,z)<.35||fixed.some(f=>Math.hypot(x-f[0],(z-f[1])*1.4)<f[2]*1.2))continue;T.push([x,z,.3]);const k=.32+.4*h2(i,13)*(1-(dS-1.1)/1.4);out.push({s:SP.ridge[6+Math.floor(h2(i,3)*3)],x:x,z:z,sc:k,g:'rockp',c:[.95,.95,.95]});}
 for(let i=0;i<Math.round(1400*AR);i++){const x=h2(i,97)*COLS,z=h2(i,101)*ROWS,dr=near(rv,x,z);if(dr<.2||dr>.36||H(x,z)<.1||!free(x,z,.34))continue;T.push([x,z,.2]);const rk=h2(i,7)<.45;out.push({s:SP.riverobj[rk?Math.floor(h2(i,3)*2):2+Math.floor(h2(i,3)*2)],x:x,z:z,sc:.22+.2*h2(i,13),g:'rockp',c:rk?[.9,.9,.88]:[.85,.9,.8]});}
 if(LY[6]){const D=distField();for(let i=0;i<Math.round(5000*AR);i++){const x=h2(i,83)*COLS,z=h2(i,89)*ROWS,s=D.at(x,z),gt=gentle(x,z);if(s<-.3||s>.16||gt>.5||near(rv,x,z)<.45||fbm2(x*CFG.coast.clusterFreq+80,z*CFG.coast.clusterFreq+33)<CFG.coast.clusterTh)continue;const sea=s<-.04;if(sea?(h2(i,7)<.72||!free(x,z,.7)):!free(x,z,.34))continue;T.push([x,z,sea?.4:.24]);const pk=a=>a[Math.floor(h2(i,3)*a.length)],k=sea?pk([10,11,22,23]):(h2(i,5)<.42?pk([12,13,14,15,12,13,14,15,0,1,2,3]):h2(i,5)<.9?pk([4,5,6,7,16,17,18,19]):pk([8,9,20,21])),sc=(sea?.4+.35*h2(i,13):.42+.4*h2(i,13))*TS;out.push({s:SP.coast[k],x:x,z:z+.1,sc:sc,g:'rockp',cs:1,c:[1,.99,.96]});}}
 return RI=out;}
function groundCanvas(opt){
 const GS=128,q=GS/S,o=document.createElement('canvas');o.width=COLS*GS;o.height=ROWS*GS;const g=o.getContext('2d'),ATL=[IM.nature,IM.built],L=()=>1,grid=[];
 g.fillStyle='#062e41';g.fillRect(0,0,o.width,o.height);
 for(let y=0;y<ROWS;y++){grid.push([]);for(let x=0;x<COLS;x++){const p=L(x,y)|(L(x+1,y)<<1)|(L(x+1,y+1)<<2)|(L(x,y+1)<<3),r=h2(x*17+5,y*29+3),near=i=>(x&&grid[y][x-1]===i)||(y&&grid[y-1][x]===i);let id;
  id=NC+NO+Math.floor(r*Math.min(NG,CFG.grass.tiles));grid[y].push(id);g.drawImage(IM.ground,(id%16)*T,Math.floor(id/16)*T,T,T,x*GS-FE*q,y*GS-FE*q,T*q,T*q);}}
 if(!LY[4]){g.fillStyle='#a8a294';g.fillRect(0,0,o.width,o.height);}
 seaPaint(g,GS,opt.water);
 DECALS.forEach(d=>{const w=GS*1.9*d[3];g.drawImage(IM.decals,(d[0]%4)*192,Math.floor(d[0]/4)*192,192,192,d[1]*GS-w/2,d[2]*GS-w/2,w,w);});
 const k=GS/PXC,flat=(t,x,y,sc)=>{const w=t[3]*k*sc,h=t[4]*k*sc/.707;g.drawImage(ATL[t[0]],t[1],t[2],t[3],t[4],x*GS-w/2,y*GS-h/2,w,h);};
 const path=pts=>{const p=pts.map(v=>[v[0]*GS,v[1]*GS]);g.beginPath();g.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length-1;i++)g.quadraticCurveTo(p[i][0],p[i][1],(p[i][0]+p[i+1][0])/2,(p[i][1]+p[i+1][1])/2);g.lineTo(p[p.length-1][0],p[p.length-1][1]);};
 g.lineCap='round';g.lineJoin='round';
 (LY[8]?RIVERS:[]).forEach(RIVER=>{g.strokeStyle='rgba(38,42,22,.5)';g.lineWidth=40*q;path(RIVER);g.stroke();g.strokeStyle=g.createPattern(IM.riverC,'repeat');g.lineWidth=28*q;path(RIVER);g.stroke();g.strokeStyle='rgba(60,165,175,.5)';g.lineWidth=15*q;path(RIVER);g.stroke();g.setLineDash([5*q,13*q]);g.strokeStyle='rgba(240,250,250,.5)';g.lineWidth=3*q;path(RIVER);g.stroke();g.setLineDash([9*q,22*q]);g.lineDashOffset=7*q;g.lineWidth=2*q;path(RIVER);g.stroke();g.setLineDash([]);});
 const wob=(r,n)=>{const out=[r[0]];for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(len/.6));for(let j=1;j<=m;j++){const t=j/m,nx=-(b[1]-a[1])/len,ny=(b[0]-a[0])/len,of=j<m?(h2(n*31+i*7+j,j*13+n)-.5)*.3:0;out.push([a[0]+(b[0]-a[0])*t+nx*of,a[1]+(b[1]-a[1])*t+ny*of]);}}return out;};
 const pat=g.createPattern(IM.roadC,'repeat');if(LY[12])ROADS.forEach((r,n)=>{const w=wob(r,n+1);g.strokeStyle='rgba(40,34,18,.32)';g.lineWidth=9*q;path(w);g.stroke();g.globalAlpha=.8;g.strokeStyle=pat;g.lineWidth=5*q;path(w);g.stroke();g.globalAlpha=1;});
 // пена у береговых скал: белые пятна там, где край скалы стоит в воде
 if(opt.water){const D=distField();relItems().forEach(it=>{if(!it.cs||!opt.rock)return;const w=it.s[3]/PXC*it.sc;for(let a=0;a<18;a++){const an=a/18*6.283,jx=h2(a*7+Math.floor(it.x*31),Math.floor(it.z*29)),px=it.x+Math.cos(an)*w*(.5+.12*jx),pz=it.z-.02+Math.sin(an)*w*(.2+.08*jx);if(D.at(px,pz)>-.015||jx<.25)continue;const r=(.05+.07*jx)*GS,gr=g.createRadialGradient(px*GS,pz*GS,0,px*GS,pz*GS,r);gr.addColorStop(0,'rgba(245,250,250,'+(.55+.3*jx)+')');gr.addColorStop(.6,'rgba(235,246,246,.28)');gr.addColorStop(1,'rgba(235,246,246,0)');g.fillStyle=gr;g.beginPath();g.arc(px*GS,pz*GS,r,0,7);g.fill();}});}
 // тени: пятно под основанием и вытянутая тень вправо вниз, одно направление на всю сцену
 relItems().forEach(it=>{if(it.g==='ships'||it.g==='units'||!opt.show(it))return;const s=it.s,w=s[3]/PXC*it.sc,hh=s[6]/PXC*it.sc,big=it.g==='ov'||it.g==='mount'||it.g==='rockp';if(it.g==='under'&&s[3]<45)return;
  const el=(cx,cz,rx,rz,a)=>{g.save();g.translate(cx*GS,cz*GS);g.scale(rx*GS,rz*GS);const gr=g.createRadialGradient(0,0,0,0,0,1);gr.addColorStop(0,'rgba(10,18,16,'+a+')');gr.addColorStop(.55,'rgba(10,18,16,'+a*.55+')');gr.addColorStop(1,'rgba(10,18,16,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore();};
  if(big){el(it.x+w*.12,it.z+.05,w*.62,w*.3,.34);return;}
  el(it.x+w*.06,it.z+.01,w*.46,w*.24,CFG.light.contact);el(it.x+hh*.5,it.z+hh*.16,hh*.6+w*.2,w*.2+hh*.08,CFG.light.cast);});
 return o;}
let R3=null,GEO=null,GEOK='',GC=null,GCK='';
function showItem(it){const g=it.g;if(g==='ov')return LY[2]&&LY[4];if(g==='rockp')return !!LY[10];if(g==='under')return !!(SP.under.indexOf(it.s)<=6?LY[9]:LY[10]);if(g==='towns')return !!LY[13];if(g==='econ')return !!(it.i<=7?LY[11]:LY[13]);if(g==='harbor')return !!((it.i<=3||it.i>=10)?LY[12]:LY[13]);if(g==='ships'||g==='units')return !!LY[14];return !!LY[9];}
function drawRelief(){
 const note=document.getElementById('note3');
 if(!window.THREE){note.textContent='Мир не построен: не открылась библиотека трёхмерной графики. Обнови страницу.';return false;}
 if(!R3){try{R3=new THREE.WebGLRenderer({canvas:document.createElement('canvas'),antialias:true,preserveDrawingBuffer:true});}catch(e){note.textContent='Этот браузер не показывает трёхмерную графику.';return false;}
  R3.setSize(CW,CH,false);R3.outputEncoding=THREE.sRGBEncoding;R3.setClearColor(0x062e41);R3.shadowMap.enabled=true;R3.shadowMap.type=THREE.PCFSoftShadowMap;}
 const kg=[2,3,6,8].map(k=>LY[k]?1:0).join('');if(kg!==GEOK){if(GEO)GEO.geo.dispose();GEO=null;RI=null;GC=null;GCK='';GEOK=kg;}
 const R=R3,H=heightFn(),scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-COLS/2,COLS/2,ROWS*.35355,-ROWS*.35355,.1,300);
 cam.position.set(COLS/2,60,ROWS/2+60);cam.lookAt(COLS/2,0,ROWS/2);relItems(H);
 if(!GEO){const SUB=10,geo=new THREE.PlaneGeometry(COLS,ROWS,COLS*SUB,ROWS*SUB);geo.rotateX(-Math.PI/2);geo.translate(COLS/2,0,ROWS/2);
  const pos=geo.attributes.position,W=COLS*SUB+1;for(let i=0;i<pos.count;i++)pos.setY(i,H(pos.getX(i),pos.getZ(i)));geo.computeVertexNormals();
  const ao=new Float32Array(pos.count),mf=new Float32Array(pos.count),Hh=ROWS*SUB+1;
  for(let j=0;j<Hh;j++)for(let i=0;i<W;i++){const k=j*W+i,y=pos.getY(k);let a=0,n=0;for(const st of[3,7])for(const dd of[[st,0],[-st,0],[0,st],[0,-st],[st,st],[-st,-st],[st,-st],[-st,st]]){const ii=i+dd[0],jj=j+dd[1];if(ii<0||jj<0||ii>=W||jj>=Hh)continue;a+=pos.getY(jj*W+ii);n++;}
   ao[k]=1-Math.max(0,Math.min(.38,(a/n-y)*2.4));const dS=distSK(pos.getX(k),pos.getZ(k));mf[k]=Math.exp(-dS*dS/5.5);}
  const sv=new Float32Array(pos.count),D=distField();for(let k=0;k<pos.count;k++){const x=pos.getX(k),z=pos.getZ(k),dd=D.at(x,z);sv[k]=dd<=0?1:ss(.34,.05,dd+(fbm2(x*2.1,z*2.1+6)-.5)*.2)*(1-ss(.45,.7,gentle(x,z)));}
  GEO={geo:geo,pos:pos,nor:geo.attributes.normal,ao:ao,mf:mf,sv:sv};}
 const geo=GEO.geo,pos=GEO.pos,nor=GEO.nor,ao=GEO.ao,mf=GEO.mf,sv=GEO.sv,col=new Float32Array(pos.count*3),lit=!!LY[15];
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),a=lit?ao[i]:1;
  if(!LY[4]){col[i*3]=col[i*3+1]=col[i*3+2]=a;continue;}
  const G=CFG.grass,M=fbm2(x*.22+70,z*.22+31)-.5,m2=fbm2(x*1.9+5,z*1.9+60)-.5,L=(1+M*G.macro+m2*G.micro)*a;
  col[i*3]=L*(G.tint[0]+M*G.macro*.7);col[i*3+1]=L*(G.tint[1]+M*.03);col[i*3+2]=L*(G.tint[2]-M*G.macro*.7);}
 geo.setAttribute('color',new THREE.BufferAttribute(col,3));
 const ck=[4,6,7,8,9,10,11,12,13,14,15].map(k=>LY[k]?1:0).join('')+kg;if(ck!==GCK||!GC){GC=groundCanvas({water:!!LY[7],rock:!!LY[10],show:it=>lit&&showItem(it)});GCK=ck;}
 const gt=new THREE.CanvasTexture(GC);gt.encoding=THREE.sRGBEncoding;gt.anisotropy=R.capabilities.getMaxAnisotropy();
 const gmesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:gt,vertexColors:true}));gmesh.castShadow=true;gmesh.receiveShadow=true;scene.add(gmesh);
 if(!lit)scene.add(new THREE.AmbientLight(0xffffff,1.05));
 else{scene.add(new THREE.AmbientLight(0xc2d0e8,CFG.light.ambient));const sun=new THREE.DirectionalLight(0xffe4bc,CFG.light.sun);sun.position.set(COLS/2+CFG.sun[0],CFG.sun[1],ROWS/2+CFG.sun[2]);sun.target.position.set(COLS/2,0,ROWS/2);scene.add(sun);scene.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);const sc=sun.shadow.camera;sc.left=-19;sc.right=19;sc.top=19;sc.bottom=-19;sc.near=1;sc.far=70;sun.shadow.bias=-.004;sun.shadow.radius=3;}
 if(LY[4]){
  const mkTex=i=>{const cc=document.createElement('canvas');cc.width=cc.height=256;cc.getContext('2d').drawImage(IM.rocktex,i*256,0,256,256,0,0,256,256);const t=new THREE.CanvasTexture(cc);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=R.capabilities.getMaxAnisotropy();return t;};
  const uv2=new Float32Array(pos.count*2),c6=LY[6]?1:0;
  const tri=sh=>{sh.vertexShader='varying vec3 vWP;varying vec3 vWN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWP=position;vWN=normal;');
   sh.fragmentShader='varying vec3 vWP;varying vec3 vWN;\n'+sh.fragmentShader.replace('#include <map_fragment>','vec3 bw=pow(abs(normalize(vWN)),vec3(5.));bw/=(bw.x+bw.y+bw.z);vec4 texelColor=texture2D(map,vWP.zy*.85)*bw.x+texture2D(map,vWP.xz*.85)*bw.y+texture2D(map,vWP.xy*.85)*bw.z;texelColor=mapTexelToLinear(texelColor);diffuseColor*=texelColor;');};
  const layer=(ti,fa,ord)=>{const gg=new THREE.BufferGeometry();gg.setAttribute('position',pos);gg.setAttribute('normal',nor);gg.setAttribute('uv',new THREE.BufferAttribute(uv2,2));gg.setIndex(geo.index);
   const ca=new Float32Array(pos.count*4);for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=fa(1-nor.getY(i),y,fbm2(x*2.3+9,z*2.3+4),mf[i],sv[i]*c6),o2=lit?ao[i]:1;ca[i*4]=ca[i*4+1]=ca[i*4+2]=o2;ca[i*4+3]=y<.012?0:a;}
   gg.setAttribute('color',new THREE.BufferAttribute(ca,4));const m=new THREE.Mesh(gg,new THREE.MeshLambertMaterial({map:mkTex(ti),vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-ord,polygonOffsetUnits:-ord}));m.material.onBeforeCompile=tri;m.receiveShadow=true;m.renderOrder=ord;scene.add(m);};
  if(LY[3]&&LY[2])layer(1,(sl,y,n,m)=>ss(CFG.mat.scree[0],CFG.mat.scree[1],m+(n-.5)*.45)*(.15+.85*ss(.06,.24,sl))*.9,1);
  if(LY[2]||LY[6])layer(0,(sl,y,n,m,cs)=>Math.max(ss(CFG.mat.rockSlope[0],CFG.mat.rockSlope[1],sl+(n-.5)*.1),ss(.62,.9,m)*ss(.08,.24,sl),cs*ss(.2,.5,n+cs*.5)*CFG.coast.rockLayer),2);
  if(LY[6]){layer(4,(sl,y,n,m,cs)=>cs*ss(.3,.6,n+cs*.35)*(1-ss(.5,.8,m))*CFG.coast.rockLayer,3);layer(3,(sl,y,n,m)=>ss(.16,.3,sl)*ss(.1,.02,y)*.8,3);}
  if(LY[2])layer(2,(sl,y,n,m)=>ss(CFG.mat.snow[0],CFG.mat.snow[1],y+n*.35)*ss(.7,.35,sl),4);}
 const items=relItems().filter(showItem).sort((a,b)=>a.z-b.z);
 if(items.length){
  const imgs=[IM.nature,IM.built,IM.veg,IM.rock,IM.coast],mats=imgs.map(im=>{const t=new THREE.Texture(im);t.encoding=THREE.sRGBEncoding;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return new THREE.MeshBasicMaterial({map:t,vertexColors:true,transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide});});
  const P3=[],UV=[],IX=[],CL=[],og=new THREE.BufferGeometry(),c45=Math.SQRT1_2;let gs=0,gm=-1;
  items.forEach((o,n)=>{const s=o.s,k=o.sc/PXC,y=o.g==='ov'?Math.min(.5,H(o.x,o.z)):H(o.x,o.z),l=-s[5]*k,r=(s[3]-s[5])*k,up=s[6]*k,dn=-(s[4]-s[6])*k,AW=imgs[s[0]].naturalWidth,AH=imgs[s[0]].naturalHeight;
   [[l,dn],[r,dn],[r,up],[l,up]].forEach(q=>P3.push(o.x+q[0],y+q[1]*c45,o.z-q[1]*c45));
   const u0=s[1]/AW,u1=(s[1]+s[3])/AW,v1=1-s[2]/AH,v0=1-(s[2]+s[4])/AH;UV.push(u0,v0,u1,v0,u1,v1,u0,v1);
   if(s[0]!==gm){if(gm>=0)og.addGroup(gs,n*6-gs,gm);gs=n*6;gm=s[0];}
   const cc=o.c||[1,1,1];for(let q=0;q<4;q++)CL.push(Math.min(1.25,cc[0]),Math.min(1.25,cc[1]),Math.min(1.25,cc[2]));const b=n*4;IX.push(b,b+1,b+2,b,b+2,b+3);});
  if(gm>=0)og.addGroup(gs,items.length*6-gs,gm);
  og.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));og.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));og.setAttribute('color',new THREE.Float32BufferAttribute(CL,3));og.setIndex(IX);
  const om=new THREE.Mesh(og,mats);om.frustumCulled=false;om.renderOrder=9;scene.add(om);}
 R.render(scene,cam);
 const out=document.getElementById('relief'),c2=out.getContext('2d');c2.drawImage(R.domElement,0,0);
 if(LY[16]){const id=c2.getImageData(0,0,out.width,out.height),d=id.data,lut=GRADE.map(k=>{const l=new Uint8ClampedArray(256);for(let v=0;v<256;v++){const p=v/255*(k.length-1),a=Math.floor(p),b=Math.min(k.length-1,a+1);l[v]=k[a]+(k[b]-k[a])*(p-a);}return l;});
  for(let i=0;i<d.length;i+=4){d[i]=lut[0][d[i]];d[i+1]=lut[1][d[i+1]];d[i+2]=lut[2][d[i+2]];}
  if(CFG.post.sharpen>0){const s0=new Uint8ClampedArray(d),W4=out.width*4,k=CFG.post.sharpen;for(let y=1;y<out.height-1;y++)for(let x=1;x<out.width-1;x++){const i=(y*out.width+x)*4;for(let c=0;c<3;c++){const j=i+c;d[j]=s0[j]+k*(4*s0[j]-s0[j-4]-s0[j+4]-s0[j-W4]-s0[j+W4]);}}}
  c2.putImageData(id,0,0);
  const vg=c2.createRadialGradient(out.width/2,out.height/2,out.height*.5,out.width/2,out.height/2,out.height*.98);vg.addColorStop(0,'rgba(8,14,20,0)');vg.addColorStop(1,'rgba(8,14,20,.24)');c2.fillStyle=vg;c2.fillRect(0,0,out.width,out.height);}
 return true;}

// ---------- генератор: по номеру и типу мира строит хребты, накладки и реки ----------
function genWorld(seed,kind){SEED=seed|0;KIND=kind;const ref=kind==='ref';COLS=ROWS=ref?14:22;AR=COLS*ROWS/240;{const F=CFG.forest,ki=ref?1:0;FR=[F.regionFreq[ki],F.regionTh[0],F.regionTh[1]];TS=F.treeScale[ki];GB=CFG.coast.rockBias[ki];}DF=null;RI=null;if(GEO){GEO.geo.dispose();GEO=null;}GEOK='';GC=null;GCK='';SK=[];MO=[];RIVERS=[];
 const D=distField(),rnd=(a,b)=>h2(a*7+3,911+(b||0)*13);
 // хребты: одна–три ломаные в глубине суши, в основном поперёк взгляда
 const want=ref?0:1+Math.floor(rnd(1)*2.5);let t=0;
 if(ref){const Ln=[[5.2,1.5],[7.6,2.1],[10.2,2.5],[13.4,3.3]].filter(p=>D.at(p[0],p[1])>.8);if(Ln.length>=2)SK.push(Ln);}
 while(SK.length<want&&t<260){t++;const x=2+rnd(t,1)*(COLS-4),z=2+rnd(t,2)*(ROWS-7);if(D.at(x,z)<2.3||(SK.length&&distSK(x,z)<3.6))continue;
  const a0=(rnd(t,3)-.5)*1.1,Ln=[[x,z]];
  for(const dir of[1,-1]){let px=x,pz=z,aa=a0;for(let k=0;k<3;k++){aa+=(rnd(t*31+k,dir+5)-.5)*.7;const nx=px+Math.cos(aa)*2.3*dir,nz=pz+Math.sin(aa)*1.2*dir;if(D.at(nx,nz)<1.7||nx<1||nx>COLS-1||nz<1.5)break;px=nx;pz=nz;if(dir>0)Ln.push([px,pz]);else Ln.unshift([px,pz]);}}
  if(Ln.length>=2)SK.push(Ln);}
 // накладки: массивы вдоль линии, второй ряд ниже, гребни на концах, отроги спереди
 SK.forEach((Ln,r)=>{const snow=rnd(r,40)>.35,pts=[];for(let i=0;i<Ln.length-1;i++){const a=Ln[i],b=Ln[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/1.6));for(let k=0;k<n;k++)pts.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);}pts.push(Ln[Ln.length-1]);
  pts.forEach((p,i)=>{const j=r*17+i,ok=(x,z)=>D.at(x,z)>.5;
   if(i%2===0&&ok(p[0],p[1]+CFG.mount.massifOffset))MO.push(['massifs',snow?(j&1):2+(j&1),p[0]+(rnd(j,41)-.5)*.5,p[1]+CFG.mount.massifOffset,CFG.mount.massifScale+.1*rnd(j,42),snow?1:0]);
   if(CFG.mount.secondRow&&i%2===1&&ok(p[0],p[1]+2.7))MO.push(['massifs',2+(j&1),p[0]+(rnd(j,43)-.5)*.6,p[1]+2.7,.62+.1*rnd(j,44),0]);
   if(i%2===0&&ok(p[0]+.9,p[1]+3.2))MO.push(['ridge',3+j%3,p[0]+.9,p[1]+3.2,.8+.2*rnd(j,45),0]);});
  const a=pts[0],b=pts[pts.length-1];if(D.at(a[0]-1.5,a[1]+1.4)>.5)MO.push(['ridge',j0(r),a[0]-1.5,a[1]+1.4,.9,0]);if(D.at(b[0]+1.5,b[1]+1.4)>.5)MO.push(['ridge',j0(r+1),b[0]+1.5,b[1]+1.4,.9,0]);});
 // реки: от предгорий или из глубины суши вниз к ближайшему берегу, с излучинами
 const nRiv=1+Math.floor(rnd(2)*2);
 for(let r=0,tr=0;r<(ref?1:nRiv)&&tr<80;tr++){let x,z;if(ref&&tr<6){x=7.4+tr*.5;z=4.2+rnd(tr,56);}else if(SK.length){const Ln=SK[(r+tr)%SK.length],p=Ln[Math.floor(rnd(tr,50)*Ln.length)];x=p[0]+(rnd(tr,51)-.5)*2;z=p[1]+1.7+rnd(tr,52);}else{x=2+rnd(tr,53)*(COLS-4);z=2+rnd(tr,54)*(ROWS-4);}
  if(D.at(x,z)<1.6||RIVERS.some(R=>R.some(q=>Math.hypot(q[0]-x,q[1]-z)<3)))continue;
  const pts=[[x,z]];let dx=0,dz=1,ph=rnd(tr,55)*6;
  for(let k=0;k<70;k++){const e=.35,gx=D.at(x+e,z)-D.at(x-e,z),gz=D.at(x,z+e)-D.at(x,z-e),gl=Math.hypot(gx,gz)||1;let vx=-gx/gl+dx*1.3,vz=-gz/gl+dz*1.3;
   const m=Math.sin(k*.8+ph)*.55;vx+=-dz*m*1.7;vz+=dx*m*1.7;if(SK.length){const dS=distSK(x,z);if(dS<1.4){const e2=.3,sx=distSK(x+e2,z)-distSK(x-e2,z),sz=distSK(x,z+e2)-distSK(x,z-e2);vx+=sx*4;vz+=sz*4;}}
   const vl=Math.hypot(vx,vz)||1;dx=vx/vl;dz=vz/vl;x+=dx*.62;z+=dz*.62;pts.push([x,z]);if(D.at(x,z)<-.12||x<.3||z<.3||x>COLS-.3||z>ROWS-.3)break;}
  if(pts.length>=6&&D.at(x,z)<.1){RIVERS.push(pts);r++;}}
 settle(D,rnd);
}
// слои 11–14: столица у реки, порт у устья, поля, деревня, башня, рудник, дороги, корабли
function settle(D,rnd){O.length=0;ROADS.length=0;if(!RIVERS.length)return;const R=RIVERS[0],n=R.length,add=(g,k,x,z,s)=>O.push([g,k,x,z,s||1]);
 const rv=[];RIVERS.forEach(r=>r.forEach(p=>rv.push(p)));const dR=(x,z)=>{let m=99;for(const p of rv){const d=Math.hypot(x-p[0],z-p[1]);if(d<m)m=d;}return m;};
 const used=[],ok=(x,z,r,minD)=>x>1&&z>1.2&&x<COLS-1&&z<ROWS-1&&D.at(x,z)>(minD||.7)&&dR(x,z)>.55&&distSK(x,z)>2&&!used.some(u=>Math.hypot(x-u[0],z-u[1])<r+u[2]),take=(x,z,r)=>used.push([x,z,r]);
 let ci=Math.floor(n*.5),cap=null;for(let t=0;t<n&&!cap;t++){const i=Math.max(1,Math.min(n-2,ci+(t%2?1:-1)*Math.ceil(t/2))),p=R[i],tx=R[i+1][0]-R[i-1][0],tz=R[i+1][1]-R[i-1][1],l=Math.hypot(tx,tz)||1;for(const sd of[1,-1]){const x=p[0]-tz/l*1.35*sd,z=p[1]+tx/l*1.35*sd;if(D.at(x,z)>1.3&&distSK(x,z)>2.4&&x>2&&x<COLS-2&&z>2){cap=[x,z+.5];add('harbor',10,p[0],p[1]+.12,.7);break;}}}
 if(!cap)return;add('towns',0,cap[0],cap[1],1.3);take(cap[0],cap[1]-.5,1.5);
 let pc=null;for(let i=n-1;i>0;i--){if(D.at(R[i][0],R[i][1])>.3){const p=R[i],tx=R[i][0]-R[i-1][0],tz=R[i][1]-R[i-1][1],l=Math.hypot(tx,tz)||1;for(const sd of[1,-1]){const x=p[0]-tz/l*sd,z=p[1]+tx/l*sd,s=D.at(x,z);if(s>.12&&s<.7){pc=[x,z];break;}}break;}}
 if(pc){const e=.3,gx=D.at(pc[0]+e,pc[1])-D.at(pc[0]-e,pc[1]),gz=D.at(pc[0],pc[1]+e)-D.at(pc[0],pc[1]-e),gl=Math.hypot(gx,gz)||1,sx=-gx/gl,sz=-gz/gl,s0=D.at(pc[0],pc[1]),q=(a,b)=>[pc[0]+sx*a-sz*b,pc[1]+sz*a+sx*b];
  let v=q(s0-.02,0);add('harbor',0,v[0],v[1],1);v=q(s0+.45,-.3);add('harbor',2,v[0],v[1],.9);v=q(s0+.45,.8);add('harbor',3,v[0],v[1],.9);v=q(s0+.9,.3);add('harbor',5,v[0],v[1],.9);
  v=q(-.5,.6);add('harbor',4,v[0],v[1],1);v=q(-.6,-.6);add('econ',13,v[0],v[1],.9);v=q(-1.1,0);add('harbor',6,v[0],v[1],.85);v=q(-.9,1.3);add('harbor',7,v[0],v[1],.8);v=q(-.3,-1.3);add('econ',14,v[0],v[1],1);
  take(pc[0],pc[1],1.6);v=q(s0+2.3,-.8);add('ships',3,v[0],v[1],1.25);ROADS.push([[cap[0]-.4,cap[1]+.2],[(cap[0]+pc[0])/2+.3,(cap[1]+pc[1])/2-.2],q(-.5,0)]);}
 const farm=[['econ',0],['econ',8],['econ',2],['econ',5],['econ',9],['econ',15],['econ',6],['econ',1],['econ',8]];let fi=0;
 for(let t=0;t<160&&fi<farm.length;t++){const a=rnd(t,60)*6.283,r=1.9+rnd(t,61)*1.8,x=cap[0]+Math.cos(a)*r,z=cap[1]-.4+Math.sin(a)*r*.8;if(!ok(x,z,.5,.8))continue;add(farm[fi][0],farm[fi][1],x,z,1);take(x,z,.55);fi++;}
 const far=(minD,maxS,key)=>{let b=null,bd=0;for(let t=0;t<220;t++){const x=1.5+rnd(t,key)*(COLS-3),z=2+rnd(t,key+1)*(ROWS-3.5),s=D.at(x,z);if(!ok(x,z,.8,minD)||s>maxS)continue;const d=Math.min.apply(null,used.map(u=>Math.hypot(x-u[0],z-u[1])));if(d>bd){bd=d;b=[x,z];}}return b;};
 let v=far(1,99,62);if(v){add('towns',2,v[0],v[1],.9);take(v[0],v[1],1);add('econ',8,v[0]+.9,v[1]-.5,1);add('econ',9,v[0]-.9,v[1]+.4,.9);ROADS.push([[cap[0]+.5,cap[1]+.2],[(cap[0]+v[0])/2,(cap[1]+v[1])/2+.4],v]);}
 v=far(.9,99,64);if(v){add('towns',3,v[0],v[1],.95);take(v[0],v[1],.8);add('econ',15,v[0]+.6,v[1]+.4,.8);}
 v=far(.25,.6,66);if(v){add('towns',6,v[0],v[1],.9);take(v[0],v[1],.6);}
 if(SK.length){const L=SK[0],m=L[Math.floor(L.length/2)];for(let t=0;t<14;t++){const x=m[0]+(rnd(t,70)-.5)*4,z=m[1]+2.5+rnd(t,71)*.8;if(D.at(x,z)>.6&&dR(x,z)>.8){add('towns',7,x,z,1.05);take(x,z,.8);ROADS.push([[cap[0]+.3,cap[1]-.9],[(cap[0]+x)/2+.3,(cap[1]+z)/2],[x-.3,z+.2]]);break;}}}
 for(let t=0;t<80;t++){const x=1+rnd(t,72)*(COLS-2),z=1+rnd(t,73)*(ROWS-2);if(D.at(x,z)<-1.4){add('ships',6,x,z,.9);break;}}}
function j0(i){return ((i%3)+3)%3;}
const LNAMES=['','География','Рельеф','Эрозия','Материалы','Биомы','Побережье','Вода','Гидрология','Растительность','Природные детали','Ресурсы','Инфраструктура','Поселения','Юниты','Свет и тени','Постобработка'],EMPTY={5:1};
let busy=null;
function redraw(msg,gen){const st=document.getElementById('note3');st.textContent=msg;clearTimeout(busy);busy=setTimeout(()=>{const t0=performance.now();if(gen)genWorld(gen[0],gen[1]);if(drawRelief())st.textContent='Мир '+SEED+': хребтов '+SK.length+', рек '+RIVERS.length+'. Нарисован за '+((performance.now()-t0)/1000).toFixed(1)+' с.';},60);}
function regen(){const seed=Math.max(1,parseInt(document.getElementById('seed').value,10)||1);redraw('Строю мир '+seed+'…',[seed,document.getElementById('kind').value]);}
function syncLayers(){document.querySelectorAll('.layers button').forEach(b=>b.setAttribute('aria-pressed',!!LY[+b.dataset.l]));}
{const q=new URLSearchParams(location.search),se=document.getElementById('seed'),ki=document.getElementById('kind'),box=document.getElementById('layers');if(q.get('seed'))se.value=q.get('seed');if(q.get('kind'))ki.value=q.get('kind');
 if(q.get('only')){for(const k in LY)delete LY[k];q.get('only').split(',').forEach(k=>LY[+k]=1);}
 for(let i=1;i<=16;i++){const b=document.createElement('button');b.type='button';b.dataset.l=i;b.textContent=(i<10?'0':'')+i+' '+LNAMES[i]+(EMPTY[i]?' · пусто':'');if(i===1||EMPTY[i])b.disabled=true;b.addEventListener('click',()=>{if(LY[i])delete LY[i];else LY[i]=1;syncLayers();redraw('Рисую…');});box.appendChild(b);}
 syncLayers();
 const preset=a=>{for(const k in LY)delete LY[k];a.forEach(k=>LY[k]=1);syncLayers();redraw('Рисую…');};
 document.getElementById('pAll').addEventListener('click',()=>preset([1,2,3,4,6,7,8,9,10,11,12,13,14,15,16]));
 document.getElementById('pLand').addEventListener('click',()=>preset([1,2,3,4,6,7,8,15,16]));
 document.getElementById('pClay').addEventListener('click',()=>preset([1,2,3,6,15]));
 const step=d=>{se.value=Math.max(1,(parseInt(se.value,10)||1)+d);regen();};
 document.getElementById('prev').addEventListener('click',()=>step(-1));document.getElementById('next').addEventListener('click',()=>step(1));
 document.getElementById('rand').addEventListener('click',()=>{se.value=1+Math.floor(Math.random()*99999);regen();});se.addEventListener('change',regen);ki.addEventListener('change',regen);}
Object.keys(FILES).forEach(k=>{const im=new Image();im.onload=()=>{if(k==='road'||k==='river'){const o=document.createElement('canvas');o.width=im.naturalWidth/2;o.height=im.naturalHeight/2;o.getContext('2d').drawImage(im,0,0,o.width,o.height);IM[k+'C']=o;}if(++loaded===Object.keys(FILES).length)regen();};im.src=FILES[k];IM[k]=im;});
document.querySelectorAll('button.zoom').forEach(b=>b.addEventListener('click',()=>{const v=document.getElementById(b.dataset.view),big=v.classList.toggle('big');b.textContent=big?'Вся сцена':'Крупнее';
 if(big){v.scrollLeft=(v.scrollWidth-v.clientWidth)/2;v.scrollTop=(v.scrollHeight-v.clientHeight)/2;}}));
