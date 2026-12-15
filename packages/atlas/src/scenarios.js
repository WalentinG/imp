const {types,scenes,cityNames,randomInput,sampleScene}=(()=>{
const types=['Море','Равнина','Пашня','Пастбище','Плодородные холмы','Конный выгон','Кустарник','Лес','Голые холмы','Горы','Болото'];
const scenes=['Одинокая гора','Хребет из 5 гор','Массив 3 × 3','Предгорье','Роща','Лес из 12 клеток','Горный лес','Два берега','Шесть полей','Одинокая пашня','Мыс с кустарником','Болото у леса'];
const cityNames='Лиссабон Порту Брага Коимбра Эвора Фару Авейру Синтра Томар Лейрия Лагуш Визеу Сетубал Бежа Гуарда Элваш'.split(' ');
function randomInput(seed){
const W=64,H=48;
const index=(i,j)=>i<0||j<0||i>=W||j>=H?-1:i+j*W;
const blank=(type=1)=>Array.from({length:W*H},()=>({type,level:0,city:null}));
 const {rand,noise}=randomField(seed),cells=blank(0),sites=[];
 cells.forEach((t,k)=>{
  const i=k%W,j=Math.floor(k/W);
  const coast=17-Math.hypot((i-32)*.73,j-24)+7*noise(i,j,10)+3*noise(i,j,4)+1.3*noise(i,j,1.6);
  if(coast<0||i<2||i>=W-2||j<2||j>=H-2)return;
  const moisture=noise(i,j,4,2),farm=noise(i,j,3,3);
  const ridge=Math.abs(noise(i+j*.45,j,7,4)+.15*noise(i,j,2))*3+Math.max(0,-noise(i,j,8,7));
  t.type=ridge<.35?10:ridge<.52?9:moisture>.32?(noise(i,j,6,8)>.05?8:7):
   farm>.38?2:moisture<-.63?11:farm<-.72?5:farm<-.4?3:moisture<-.32?6:ridge<.85?4:1;
  if(t.type===2)t.level=Math.floor(rand(i,j,9)*3);
  if([3,5].includes(t.type)&&rand(i,j,10)<.15)t.level=1;
  if(coast>1&&[1,2,3,4].includes(t.type))sites.push({i,j,k,score:rand(i,j,13)});
 });
 // Favor sheltered settlement sites near farmland, forest and accessible coast.
 for(const site of sites){
  let woods=0,sea=0,fields=0,steep=0;
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
   const type=cells[index(site.i+a,site.j+b)]?.type;
   if(type===0)sea++;
   if(type===7||type===8)woods++;
   if(type===2||type===3)fields++;
   if(type===10&&Math.abs(a)+Math.abs(b)<3)steep++;
  }
  site.score+=Math.min(sea,5)*.13+Math.min(woods,5)*.09+Math.min(fields,6)*.11-steep*.15;
 }
 const cities=[];
 for(const s of sites.sort((a,b)=>b.score-a.score)){
  if(cities.some(p=>Math.hypot(p.i-s.i,p.j-s.j)<6))continue;
  cells[s.k]={type:1,level:0,city:cityNames[cities.length]};
  cities.push(s);
  if(cities.length===16)break;
 }
 // Local suitability chooses land use and limits workers to one per neighborhood.
 const atlas=cells.map(c=>c.type);
 for(let k=0;k<cells.length;k++){
  const tile=cells[k],i=k%W,j=Math.floor(k/W);
  if(!tile.type||tile.city)continue;
  const near=cities.some(t=>(t.i-i)**2+(t.j-j)**2<=10);
  let farms=0,forest=0,rock=0,sea=0,leader=true;
  for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
   const m=atlas[index(i+dx,j+dy)];
   if(Math.max(Math.abs(dx),Math.abs(dy))===1&&m===0)sea++;
   if(Math.abs(dx)+Math.abs(dy)<=1){
    farms+=+(m===2);forest+=+(m===7||m===8);rock+=+(m===10);
   }
   if(m===tile.type&&rand(i+dx,j+dy,72)>rand(i,j,72))leader=false;
  }
  // Keep wind-exposed headlands clear and extend farms toward sheltered valleys.
  if(tile.type===1&&near&&farms>=1&&!rock&&sea===0)tile.type=2;
  if(tile.type===2&&(sea>=3||rock>=2||sea===2&&farms<3)){
   tile.type=rock?4:sea>=4?6:1;
   tile.level=0;
  }
  if(tile.type===1&&rock>=1)tile.type=4;
  if([3,5].includes(tile.type)&&noise(i,j,1.2,95)<-.15){tile.type=1;tile.level=0}
  if(near&&leader&&(tile.type===2||forest>=2&&[7,8].includes(tile.type)))tile.level=3;
 }
 const g=emptyGrid(W,H,seed);
 cities.forEach(({i:x,j:y,k},n)=>g.towns.push({x,y,type:n?'town':'capital',province:n+1,name:cells[k].city}));
 const p=[];
 for(let j=0;j<H;j++){
  let line='',row='';
  for(let i=0;i<W;i++){
   const {type,level}=cells[index(i,j)],c='~.gphrsFFbMw'[type];line+=c;
   if(level)g.levels[[i,j]]=Math.min(limit(c),level);
   let best=Infinity,num=0;
   if(type)g.towns.forEach(t=>{let d=(i-t.x)**2+(j-t.y)**2;if(d<best){best=d;num=t.province}});
   row+=num.toString(36);
  }
  g.cells[j]=line;p.push(row)
 }
 g.provinces=p;
 const q=[],next=new Map();
 g.cells.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='~'){q.push([x,y]);next.set(x+','+y,null)}}));
 for(const [x,y] of q)for(const a of neighbors(x,y)){
  const c=g.cells[a[1]]?.[a[0]];
  if(c&&!next.has(String(a))&&!g.towns.some(t=>t.x===a[0]&&t.y===a[1])){next.set(String(a),[x,y]);q.push(a)}
 }
 for(let a of q.reverse()){
  if(g.rivers.length>=9)break;
  if(g.cells[a[1]][a[0]]!=='M'||g.rivers.some(([b])=>Math.hypot(b[0]-a[0],b[1]-a[1])<7))continue;
  let path=[];while(a){path.push(a);a=next.get(String(a))}
  if(path.length>4)g.rivers.push(path)
 }
 return g
}
function sampleScene(n){
 if(n===9)return portugalGrid();
 const g=emptyGrid();
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
 let c='.';
 if(n===0&&x===3&&y===4||n===1&&y>=1&&y<=5&&x===2+Math.floor(y/2)||n===2&&x>=2&&x<=4&&y>=3&&y<=5)c='M';
 if(n===3)c=x===3&&y===4?'h':[[2,3],[3,3],[4,4]].some(([a,b])=>a===x&&b===y)?'M':'.';
 if(n===4&&x===3&&y===4||n===5&&[0,0,2,4,3,3,0,0][y]>x-2&&x>=2)c='F';
 if(n===6&&y>=3&&y<=5&&x>=1&&x<=5)c=x<4?'F':'M';
 if(n===7)c=y>=5?'~':x>=4&&y>=3?'b':'.';
 if(n===8&&x>=2&&x<=4&&y>=3&&y<=4)c='g';
 if(n===10&&x===3&&y===4)c='g';
 if(n===11)c=y<3||x>4||x>2&&y>4?'~':x>=2&&y<5?'s':y===5?'h':'.';
 if(n===12)c=y===6&&x>3||y>6?'~':y>=3&&y<6&&x>=3&&x<=4?'w':y>=2&&y<=4&&x>=1&&x<=2?'F':'.';
 put(g,x,y,c)
 }
 if(n===12)g.riverSquares=[[[6,7],[7,7],[7,8],[8,8],[8,9],[8,10],[8,11],[8,12]]];
 if(n===8)g.levels['3,4']=4;
 return g
}

return {types,scenes,cityNames,randomInput,sampleScene};
})();
