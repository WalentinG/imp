const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas'),fs=require('fs');
const innerWidth=1319,innerHeight=1193,devicePixelRatio=1,window={},control={value:'Portugal'};
const overlay=createCanvas(innerWidth,innerHeight);
const mock=new Proxy({VERTEX_SHADER:'vs',FRAGMENT_SHADER:'fs',createShader:t=>t,shaderSource:(t,s)=>fs.writeFileSync(t,s),bufferData:(t,data)=>fs.writeFileSync(data instanceof Float32Array?'verts':'ids',Buffer.from(data.buffer)),uniform4f:(t,...v)=>fs.writeFileSync('view',v.join(' '))},{get:(o,k)=>o[k]||(()=>true)});
const document={querySelector:s=>s==='#map'?overlay:s==='#land'?{getContext:()=>mock}:control,createElement:()=>createCanvas(96,96)};
function requestAnimationFrame(f){f()}
require('./build.cjs');
const code=['dist/sprites','assets/portugal','assets/farmland','dist/world','assets/scene','assets/wheat','assets/render'].map(s=>fs.readFileSync(s+'.js','utf8')).join('\n').replace('const img=new Image();img.src=entry[2];await img.decode();return img;', 'const bytes=Buffer.from(entry[2].split(",")[1],"base64");if(bytes[0]!==137)return loadImage(bytes);const path="texture-"+sources.indexOf(entry)+".png";fs.writeFileSync(path,bytes);return loadImage(path)')
new Function('require','fs','loadImage','createCanvas','Path2D','innerWidth','innerHeight','devicePixelRatio','window','document','requestAnimationFrame',code.replaceAll('const item=new Image();item.src=url;await item.decode();return item;', 'return loadImage(url)')+`
initialize().then(()=>{
 for(const n of [1,2,99]){
  const g=sampleScene(n===99?2:n)
  if(n===99)g.riverSquares=[Array.from({length:16},(_,i)=>[5,i])]
  install(generateWorld(g))
  cx=3.74*S;cy=(n===1?3.36:4.36)*S
  zoom=2.6;resize()
  fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
  require('child_process').execFileSync('python',['gles.py','ridge'+n])
 }
})
`)(require,fs,loadImage,createCanvas,Path2D,innerWidth,innerHeight,devicePixelRatio,window,document,requestAnimationFrame)
