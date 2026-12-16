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
 for(let n=9;n<10;n++){
  const seed=process.argv[2]||'Portugal';
  install(generateWorld(seed==='Portugal'?portugalGrid():randomInput(+seed)));
  const matchReference=process.argv[3]==='reference';
  cx=seed==='Portugal'?(matchReference?5.12:4.97)*S:world.cities[0].x*S;cy=seed==='Portugal'?4.06*S:world.cities[0].y*S;
  zoom=matchReference?2.12:2.25;provinceView=(process.argv[3]||'').startsWith("provinces");showGrid=labels=(process.argv[3]||'').startsWith('grid');
  diagnostic=Number(process.argv[4]||0)
  resize();
  if(diagnostic){fs.writeFileSync("overlay.png",canvas.toBuffer("image/png"));require("child_process").execFileSync("python",["gles.py","mode"+diagnostic,String(diagnostic)]);return}
  if(seed!=="Portugal"){fs.writeFileSync("overlay.png",canvas.toBuffer("image/png"));require("child_process").execFileSync("python",["gles.py",seed]);return}

  const hash=value=>require('crypto').createHash('sha256').update(require('v8').serialize(value)).digest('hex')
  const assert=require('assert/strict'),before=hash(active.land),land=active.land,builds=landBuilds,grid=structuredClone(active.grid),rev=active.revision
  assert.equal(grid.levels['5,4'],1)
  const snap=n=>{
   fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'));
   require('child_process').execFileSync('python',['gles.py',String(n)]);
  }
  snap('level1')
  const t=process.hrtime.bigint()
  setBuilding(active,5,4,4)
  const elapsed=Number(process.hrtime.bigint()-t)/1e6
  grid.levels['5,4']=4
  assert.deepEqual(active.grid,grid)
  assert.equal(active.revision,rev+1)
  assert.equal(active.land,land)
  draw();snap('level4')
  const after=hash(active.land)
  assert.equal(before,after);assert.equal(landBuilds,builds)
  const proof={elapsed_ms:elapsed,landBuildsBefore:builds,landBuildsAfter:landBuilds,before,after,cell:[5,4],level:[1,4],coastPieces:active.mesh.rocks.length,bridges:active.crossings.length}
  fs.writeFileSync('dist/proof.json',JSON.stringify(proof,null,2));console.log(proof)
 }
})
`)(require,fs,loadImage,createCanvas,Path2D,innerWidth,innerHeight,devicePixelRatio,window,document,requestAnimationFrame)
