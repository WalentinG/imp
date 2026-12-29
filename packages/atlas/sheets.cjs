// npm run -s sheets -- old|mines|nw [масштаб] [подписи 1|0]. Остров со всеми постройками: строка — ресурс, столбцы — уровни 0–4. Пишет dist/sheet-<лист>-<масштаб>.png.
const [,,name,z='3',labels='1']=process.argv;
const S={
 old:{title:'Старый Свет',rows:[['g','Зерно'],['p','Мясо'],['h','Шерсть'],['F','Лес'],['rs','Лошади','Кустарник']]},
 mines:{title:'Заводы',rows:[['b','Медь','copper'],['b','Железо','iron'],['b','Уголь','coal'],['w','Олово','tin'],['b','Серебро','silver'],['b','Золото','gold'],['b','Самоцветы','gems']]},
 nw:{title:'Новый Свет',rows:[['u','Сахар'],['t','Табак'],['c','Хлопок'],['i','Пряности'],['n','Меха'],['d','Бриллианты']]}
}[name];
if(!S){console.error('sheets: укажи лист — old, mines или nw');process.exit(1)}
const n=S.rows.length,zoom=+z,wide=Math.round(8.7*64*zoom),high=Math.round((n+3.1)*64*zoom);
require('./harness.cjs')(`
initialize().then(async()=>{
 const rows=${JSON.stringify(S.rows)},n=rows.length,levels={},deposits={};
 const cells=['~~~~~~~~~~','~~.......~',...rows.map(([t,,ore],i)=>{
  if(t==='rs'){levels['4,'+(i+2)]=1;levels['6,'+(i+2)]=1;return '~~.rrss..~'}
  for(let k=1;k<5;k++){levels[(k+3)+','+(i+2)]=k;if(ore&&t==='b')deposits[(k+3)+','+(i+2)]=ore}
  return '~~.'+t.repeat(5)+'.~'}),'~~.......~','~~~~~~~~~~'];
 const world=generateWorld({version:1,w:10,h:n+4,layout:'staggered',seed:79,cellSize:128,cells,levels,ports:[],towns:[],rivers:[]});
 world.board={deposits,levels};
 install(world);
 zoom=${zoom};cx=5.45*S;cy=(n/2+2)*S*K;resize();
 fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'));
 require('child_process').execFileSync('python',['gles.py','sheet'],{env:{...process.env,ATLAS_SIZE:innerWidth+'x'+innerHeight}});
 const sheet=createCanvas(innerWidth,innerHeight),pen=sheet.getContext('2d');
 pen.drawImage(await loadImage('world-sheet.png'),0,0);
 fs.rmSync('world-sheet.png');
 if(${labels}){
 pen.lineJoin='round';pen.strokeStyle='rgba(0,0,0,.85)';pen.fillStyle='#fff';
 const put=(t,x,y,px,a)=>{pen.font='bold '+px+'px sans-serif';pen.textAlign=a;pen.lineWidth=px/5;pen.strokeText(t,x,y);pen.fillText(t,x,y)};
 const at=(c,r)=>{const L=houseSlots(active,c,r),mx=L.reduce((a,q)=>a+q[0],0)/L.length,my=Math.max(...L.map(q=>q[1]));return [((c+shift(r)+.5+mx)*S-cx)*zoom+innerWidth/2,((r+.5+my)*S-cy)*zoom+innerHeight/2+26]};
 put(${JSON.stringify(S.title)},20,44,32,'left');
 rows.forEach(([t,a,b],i)=>{const r=i+2,y=((r+.75)*S-cy)*zoom+innerHeight/2;
  if(t==='rs'){for(const [c,w] of [[4,a],[6,b]]){const [x,yy]=at(c,r);put(w+': 1',x,yy,22,'center')}return}
  put('0',((3+shift(r)+.5)*S-cx)*zoom+innerWidth/2,((r+.93)*S-cy)*zoom+innerHeight/2,22,'center');put(a,20,y,28,'left');
  for(let k=1;k<5;k++){const [x,yy]=at(k+3,r);put(String(k),x,yy,22,'center')}
 });}
 fs.writeFileSync('dist/sheet-${name}-${z}.png',sheet.toBuffer('image/png'));console.log('dist/sheet-${name}-${z}.png');
})`,wide,high);
