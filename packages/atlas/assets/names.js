'use strict';
// Имена стран поверх карты. Размер держится на экране, место ищет placeNames и меняет только с масштабом или снимком.
function createNames({ctx,S,shift,live,placeNames,provinceNumber}){
const SIZES=[19,16,13,11,9,8],STEP=1.25; // пикселей экрана; ступень масштаба — как у кнопок «+» и «−»
let board,step,marks,placed=[];
const font=px=>'bold '+px+'px Georgia,serif';
// Прямоугольники, которые имя не закрывает: города с подписями, фигуры, знаки и закрытое.
function taken(signs){
 const {active,objects,world}=live,list=signs.map(({s,x,y,k,picture})=>s.kind==='unit'&&!picture?[x-.4*S,y-.55*S,x+.4*S,y+.35*S]:[x-13*k,y-10*k,x+13*k,y+10*k]); // отряд издали бережёт место фигуры
 for(const o of objects)if(o.layer>=4){
  const h=o.w*o.sprite.image.height/o.sprite.image.width*1.07,[ax,ay]=o.sprite.anchor;
  list.push([o.u-o.w*ax,o.v-h*ay,o.u+o.w*(1-ax),o.v+h*(1-ay)+4])
 }
 ctx.font='bold 12px Georgia';
 world.cities.forEach((city,n)=>{
  const town=active.grid.towns[n],w=ctx.measureText(city.city).width/2+2,x=city.x*S,y=(town.y+.98)*S*live.K;
  list.push([x-w,y-26,x+w,y+30])
 });
 // Закрытые клетки лежат под тенью страницы: имя под ней не прочесть. Соседние в ряду — одним куском.
 const closed=new Set(active.board.hidden);
 for(const key of closed){
  const [x,y]=key.split(',').map(Number);if(closed.has(x-1+','+y))continue;
  let end=x+1;while(closed.has(end+','+y))end++;
  list.push([(x+shift(y))*S,y*S*live.K,(end+shift(y))*S,(y+1)*S*live.K])
 }
 return list
}
function place(signs){
 const {active,K}=live,zoom=STEP**step,names=active.board.names||{};
 const land=active.provinceSquares.map(row=>[...row].map(sign=>board.owners?.[provinceNumber(sign)]));
 ctx.save();
 const wanted=Object.entries(names).map(([owner,lines])=>({owner,sizes:SIZES.map(px=>{
  ctx.font=font(px);
  const wide=ctx.measureText(lines[0]).width,second=lines[1]?(ctx.font=font(px*.72),ctx.measureText(lines[1]).width):0;
  return [(Math.max(wide,second)+6)/zoom,px*(lines[1]?2:1.2)/zoom]
 })}));
 placed=placeNames(land,[S/2,S*K/2],wanted,taken(signs),[330/zoom,420/zoom]).map(p=>({...p,lines:names[p.owner],mine:p.owner===board.me}));
 ctx.restore()
}
// signsAt(zoom) — середины и размер знаков при этом масштабе.
function draw(visible,signsAt){
 const {active,zoom}=live;
 if(!active.board?.names)return;
 // Ступень снизу: до следующей имя и знаки на земле только мельче, чем при расчёте.
 const now=Math.floor(Math.log(zoom)/Math.log(STEP)+1e-6);
 if(active.board!==board||now!==step||marks!==live.objects){board=active.board;step=now;marks=live.objects;place(signsAt(STEP**step))}
 ctx.save();ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#1c1208e6';
 for(const {x,y,size,lines,mine} of placed){
  if(!visible(x,y))continue;
  const px=SIZES[size]/zoom;
  const line=(text,px,y)=>{ctx.font=font(px);ctx.lineWidth=px*.24;ctx.strokeText(text,x,y);ctx.fillStyle=mine?'#ffd84d':'#fff6dc';ctx.fillText(text,x,y)};
  line(lines[0],px,y+(lines[1]?-.1:.34)*px);
  if(lines[1])line(lines[1],px*.72,y+.8*px)
 }
 ctx.restore()
}
return {draw};
}
