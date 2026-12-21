const {isCrop,codes,landLook,limit,shift,SIGNS,provinceNumber,neighbors,emptyGrid,put,squareCell,checkGrid,readGrid,validatedGridCopy,editGrid}=(()=>{
const codes='~.gphrsFbMw',limit=c=>4;
// Земля Нового Света → знакомый вид, по которому она строится; сверху её рисует assets/new-land.js.
const LOOK={u:'.',t:'.',c:'.',n:'.',i:'s',d:'.'};
const isCrop=kind=>typeof kind==='string'&&/^[gutci]$/.test(kind);
const landLook=row=>row.replace(/[utcnid]/g,c=>LOOK[c]);
const shift=y=>(y&1)*.5;
// Знак области в сетке → её номер: 1–9, a–z (10–35), A–Z (36–61), À–ÿ без × и ÷ (62–123). Регистр важен.
const SIGNS='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ';
const provinceNumber=sign=>Math.max(0,SIGNS.indexOf(sign||'0'));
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
 // Через край карты по кругу земля не строится: там всегда море, оно и сходится.
 if(g.edgeX!==undefined)ok(g.edgeX==='wrap'&&w>=3&&cells.every(s=>s[0]==='~'&&s[w-1]==='~'),'edgeX: "wrap", в крайних столбцах только море');
 ok(rows(cells)&&cells.every(s=>/^[~.gphrsFbMwutcnid?]+$/.test(s)),'код или размер строки');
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

return {isCrop,codes,landLook,limit,shift,SIGNS,provinceNumber,neighbors,emptyGrid,put,squareCell,checkGrid,readGrid,validatedGridCopy,editGrid};
})();
