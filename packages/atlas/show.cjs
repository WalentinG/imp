// npm run -s show -- <тип клетки> [эталон]. По умолчанию лёгкий reference-small.jpg.
// Остров 4×4 из клеток одного типа, справа эталон. Верхний ряд — уровни 1–4 без дороги,
// нижний — 4–1 с дорогой сквозь клетки: видно и группу соседних построек, и место под дорогу. Печатает только путь к PNG.
const type=process.argv[2]||'',reference=process.argv[3]||'reference-small.jpg';
if(type!=='port'&&(type.length!==1||!'.gphrsFbMwutcind'.includes(type))){console.error('show: укажи тип клетки, один из .gphrsFbMwutcind или port');process.exit(1)}
require('./harness.cjs')(`
initialize().then(async()=>{
 const type=${JSON.stringify(type)},out='dist/show-'+(type==='.'?'plain':type)+'.png';
 // Картинки построек этого типа: размер и прозрачный фон проверяются до снимка.
 for(const level of [1,2,3,4]){
  const s=buildingSprite[type+level];
  if(!s)continue;
  const w=s.image.width,h=s.image.height,probe=createCanvas(w,h).getContext('2d');
  if(w<128||w>640)throw Error('assets/sprites/'+s.file+': ширина '+w+' px, нужно от 128 до 640');
  probe.drawImage(s.image,0,0);
  for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])if(probe.getImageData(x,y,1,1).data[3]>24)throw Error('assets/sprites/'+s.file+': фон не прозрачный, угол '+x+','+y);
 }
 const port=type==='port';
 const sea=(x,y)=>x<1||x>4||y<1||y>4;
 const cells=Array.from({length:6},(_,y)=>Array.from({length:6},(_,x)=>sea(x,y)?'~':port?'.':type).join(''));
 install(generateWorld({version:1,w:6,h:6,layout:'staggered',seed:79,cellSize:128,cells,levels:port?{}:{'1,1':1,'2,1':2,'3,1':3,'4,1':4,'1,3':4,'2,3':3,'3,3':2,'4,3':1},ports:port?[{x:2,y:1},{x:1,y:2},{x:4,y:3},{x:3,y:4}]:[],towns:[],rivers:[]}));
 for(const x of port?[2,3]:[1,2,3])setRoad(active,x,3,x+1,3);
 cx=(W+.5)*S/2;cy=H*S*K/2;zoom=port?1.45:2.3;resize();
 if(port){
  const ship=sprite['ship-frigate'].image
  ctx.save();ctx.resetTransform()
  ctx.drawImage(ship,650,195,90,90*ship.height/ship.width)
  ctx.restore()
 }
 fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'));
 require('child_process').execFileSync('python',['gles.py','show'],{env:{...process.env,ATLAS_SIZE:innerWidth+'x'+innerHeight}});
 const sheet=createCanvas(1200,innerHeight),pen=sheet.getContext('2d');
 pen.drawImage(await loadImage('world-show.png'),0,0);
 pen.font='bold 18px sans-serif';pen.textAlign='center';pen.lineWidth=4;pen.strokeStyle='#000';pen.fillStyle='#fff';
 if(!port)for(const [column,row,level] of [1,2,3,4].flatMap(n=>[[n,1,n],[n,3,5-n]])){
  const [u,v]=project(column+shift(row)+.5,row+.98),x=(u-cx)*zoom+innerWidth/2,y=(v-cy)*zoom+innerHeight/2;
  pen.strokeText(String(level),x,y);pen.fillText(String(level),x,y);
 }
 pen.fillStyle='#1b2326';pen.fillRect(innerWidth,0,1200-innerWidth,innerHeight);
 const ref=await loadImage(${JSON.stringify(reference)}),room=1200-innerWidth-16,k=Math.min(room/ref.width,(innerHeight-48)/ref.height);
 pen.drawImage(ref,innerWidth+8+(room-ref.width*k)/2,40,ref.width*k,ref.height*k);
 pen.fillStyle='#fff';pen.fillText('эталон',innerWidth+(1200-innerWidth)/2,26);
 fs.writeFileSync(out,sheet.toBuffer('image/png'));fs.rmSync('world-show.png');
 console.log(out);
})`,800,600);
