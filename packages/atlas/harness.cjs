// Стенд для снимков: собирает пакет и запускает код отрисовки в Node с подменой браузера.
// run(body) выполняет body после загрузки модулей; WebGL-слой пишется в файлы vs, fs, verts, ids, hardness, view для gles.py.
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas'),fs=require('fs');
require('./build.cjs');
// Состав и порядок модулей берётся из index.html; редактор снимкам не нужен.
const FILES=[...fs.readFileSync(__dirname+'/index.html','utf8').matchAll(/<script src="([^"]+)">/g)].map(m=>m[1]).filter(f=>!f.endsWith('editor.js'));
// Ошибка: причина и место (файл:строка), без текста исходника — в собранных файлах строки по мегабайту.
function report(error){
 const at=/<anonymous>:(\d+)/.exec(error?.stack||'');
 let line=at?+at[1]-2:0,place='';
 for(const file of FILES){
  const n=fs.readFileSync(file,'utf8').split('\n').length;
  if(line>0&&line<=n){place=' ('+file+':'+line+')';break}
  line-=n;
 }
 console.error('ошибка: '+String(error?.message||error).slice(0,300)+place);
 process.exit(1);
}
process.on('uncaughtException',report);
module.exports=function run(body,innerWidth=1319,innerHeight=1193,devicePixelRatio=1){
 const window={},control={value:'Portugal'};
 const overlay=createCanvas(innerWidth,innerHeight);
 const mock=new Proxy({VERTEX_SHADER:'vs',FRAGMENT_SHADER:'fs',createShader:t=>t,shaderSource:(t,s)=>fs.writeFileSync(t,s),bufferData:(t,data)=>fs.writeFileSync(data instanceof Float32Array?'verts':data instanceof Uint8Array?'hardness':'ids',Buffer.from(data.buffer)),uniform4f:(t,...v)=>fs.writeFileSync('view',v.join(' '))},{get:(o,k)=>o[k]||(()=>true)});
 const document={querySelector:s=>s==='#map'?overlay:s==='#land'?{getContext:()=>mock}:control,createElement:()=>createCanvas(96,96)};
 function requestAnimationFrame(f){f()}
 const code=FILES.map(s=>fs.readFileSync(s,'utf8')).join('\n')+'\nfunction decodeImage(row){const bytes=Buffer.from(row.url.split(",")[1],"base64");return loadImage(bytes[0]===137?(row.file?"assets/sprites/"+row.file:"assets/cities/"+row.name.slice(5)+".png"):bytes)}\nreturn ';
 return new Function('require','fs','loadImage','createCanvas','Path2D','innerWidth','innerHeight','devicePixelRatio','window','document','requestAnimationFrame',code+body.trim())(require,fs,loadImage,createCanvas,Path2D,innerWidth,innerHeight,devicePixelRatio,window,document,requestAnimationFrame).catch(report);
};
