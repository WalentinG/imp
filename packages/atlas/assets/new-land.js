'use strict';
// Земля Нового Света без своих картинок: пятно оттенка и россыпь растений, нарисованные кодом один раз на вид и вариант.
// Под ней — знакомая земля из src/grid.js (landLook).
function createNewLand({S,shift,live}){
const VARIANTS=3,SIZE=S*1.5,SCALE=3;
// Пятно, затем рисунок одного куста вокруг нуля; n — сколько их на клетке.
const LANDS={
 u:{patch:'#7f9a3e',n:30,plant(c,r){ // тростник
  for(const x of [-2,0,2]){c.strokeStyle=r()>.5?'#a9c25a':'#5f7f2c';c.lineWidth=1.1;c.beginPath();c.moveTo(x,0);c.lineTo(x+r()*2-1,-9-r()*3);c.stroke()}
  c.strokeStyle='#d9cf8e';c.lineWidth=1.3;c.beginPath();c.moveTo(0,-9);c.lineTo(1,-13);c.stroke()}},
 t:{patch:'#6b7a34',n:26,plant(c,r){ // табак
  for(const a of [-1.2,-.4,.4,1.2]){c.save();c.rotate(a);c.fillStyle=r()>.5?'#8fae4c':'#557a31';c.beginPath();c.ellipse(0,-4,1.7,4.2,0,0,Math.PI*2);c.fill();c.restore()}
  c.fillStyle='#e6b8c2';c.fillRect(-.6,-8.5,1.3,1.6)}},
 c:{patch:'#77803f',n:28,plant(c,r){ // хлопок
  c.fillStyle='#4d6a2e';c.beginPath();c.ellipse(0,-2.5,4,3,0,0,Math.PI*2);c.fill()
  for(let i=0;i<5;i++){c.fillStyle='#f6f1e4';c.beginPath();c.arc(r()*6-3,-1-r()*4.5,1.15,0,Math.PI*2);c.fill()}}},
 n:{patch:'#c9d3d3',n:20,plant(c,r){ // тундра
  c.fillStyle=r()>.4?'#f3f7f7':'#8b9a8c';c.beginPath();c.ellipse(0,0,3+r()*4,1.2+r()*1.3,0,0,Math.PI*2);c.fill()}},
 i:{patch:'#8a6f3a',n:20,plant(c,r){ // пряности
  c.fillStyle='#3f6a35';c.beginPath();c.ellipse(0,-3,4.4,3.6,0,0,Math.PI*2);c.fill()
  for(let i=0;i<5;i++){c.fillStyle=r()>.5?'#d9542b':'#f0a63a';c.beginPath();c.arc(r()*6-3,-1-r()*5,.95,0,Math.PI*2);c.fill()}}},
 d:{patch:'#dcb870',n:13,plant(c,r){ // пустыня
  const w=8+r()*7;c.lineWidth=1;c.strokeStyle='#a97f3d';c.beginPath();c.moveTo(-w,0);c.quadraticCurveTo(0,-4,w,0);c.stroke()
  c.strokeStyle='#f3dca0';c.beginPath();c.moveTo(-w,1.2);c.quadraticCurveTo(0,-2.8,w,1.2);c.stroke()}}
};
const tiles=new Map();
function tile(kind,n){
 const key=kind+n
 if(tiles.has(key))return tiles.get(key)
 const image=document.createElement('canvas'),land=LANDS[kind]
 let seed=kind.charCodeAt(0)*31+n
 const rand=()=>(seed=(seed*16807+11)%2147483647)/2147483647
 for(let i=0;i<5;i++)rand()
 image.width=image.height=SIZE*SCALE
 const c=image.getContext('2d');c.scale(SCALE,SCALE);c.translate(SIZE/2,SIZE/2);c.lineCap='round'
 // Пятно с мягким краем: соседние клетки сливаются.
 const glow=c.createRadialGradient(0,0,S*.35,0,0,S*.75)
 glow.addColorStop(0,land.patch+(kind==='d'||kind==='n'?'e0':'a0'));glow.addColorStop(1,land.patch+'00')
 c.fillStyle=glow;c.fillRect(-SIZE/2,-SIZE/2,SIZE,SIZE)
 const spots=Array.from({length:land.n},()=>[(rand()-.5)*S*.98,(rand()-.5)*S*.98]).sort((a,b)=>a[1]-b[1])
 for(const [x,y] of spots){
  c.save();c.translate(x,y+3)
  if(kind!=='d'&&kind!=='n'){c.fillStyle='#1d200e66';c.beginPath();c.ellipse(1.5,.5,4.5,1.6,0,0,Math.PI*2);c.fill()}
  land.plant(c,rand);c.restore()
 }
 tiles.set(key,image);return image
}
let grid,cells=[];
return function drawNewLand(ctx,visible){
 const {active,K}=live
 if(grid!==active.grid.cells){
  grid=active.grid.cells;cells=[]
  grid.forEach((row,y)=>[...row].forEach((kind,x)=>{if(LANDS[kind])cells.push([x,y,kind,(x*7+y*13)%VARIANTS])}))
 }
 for(const [x,y,kind,n] of cells){
  const u=(x+shift(y)+.5)*S,v=(y+.5)*S*K
  if(visible(u,v))ctx.drawImage(tile(kind,n),u-SIZE/2,v-SIZE*K/2,SIZE,SIZE*K)
 }
}
}
