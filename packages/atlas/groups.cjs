// npm run -s groups -- <тип клетки>. Постройки в разных формах групп при игровом масштабе (zoom 1).
// Одиночки, пары, линии, «Г», квадрат 2×2, одинаковые уровни рядом, пашня без постройки (0) рядом с улучшенной и дорога. Цифра — уровень. Печатает путь к PNG.
const type=process.argv[2]||'';
if(type.length!==1||!'gphrsFbMwutcind'.includes(type)){console.error('groups: укажи тип клетки, один из gphrsFbMwutcind');process.exit(1)}
require('./harness.cjs')(`
initialize().then(async()=>{
 const type=${JSON.stringify(type)},out='dist/groups-'+type+'.png';
 const plan=['~~~~~~~~~','~g.gg.gg~','~.......~','~gg.gggg~','~g..gg.g~','~.......~','~ggg.ggg~','~~~~~~~~~'];
 const cap='sr'.includes(type)?1:4;
 const cells=plan.map(r=>r.replaceAll('g',type));
 const levels={'1,1':1,'3,1':2,'4,1':3,'6,1':4,'7,1':1,'1,3':4,'2,3':1,'1,4':3,'4,3':2,'5,3':2,'4,4':4,'5,4':3,'7,3':3,'7,4':3,'1,6':2,'3,6':4,'5,6':3,'6,6':2,'7,6':1};
 for(const k in levels)levels[k]=Math.min(cap,levels[k]);
 install(generateWorld({version:1,w:9,h:8,layout:'staggered',seed:83,cellSize:128,cells,levels,ports:[],towns:[],rivers:[]}));
 for(const x of [4,5,6])setRoad(active,x,6,x+1,6);
 cx=(W+.5)*S/2;cy=H*S*K/2;zoom=1;resize();
 fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'));
 require('child_process').execFileSync('python',['gles.py','groups'],{env:{...process.env,ATLAS_SIZE:innerWidth+'x'+innerHeight}});
 const sheet=createCanvas(innerWidth,innerHeight),pen=sheet.getContext('2d');
 pen.drawImage(await loadImage('world-groups.png'),0,0);
 pen.font='bold 14px sans-serif';pen.textAlign='center';pen.lineWidth=3;pen.strokeStyle='#000';pen.fillStyle='#fff';
 for(const [key,level] of Object.entries({...levels,'6,3':0,'2,6':0})){
  const [column,row]=key.split(',').map(Number);
  const [u,v]=project(column+shift(row)+.5,row+.98),x=(u-cx)*zoom+innerWidth/2,y=(v-cy)*zoom+innerHeight/2;
  pen.strokeText(String(level),x,y);pen.fillText(String(level),x,y);
 }
 fs.writeFileSync(out,sheet.toBuffer('image/png'));fs.rmSync('world-groups.png');
 console.log(out);
})`,900,640);
