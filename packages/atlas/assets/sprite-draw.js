'use strict';
// Общие приёмы для спрайтов: уменьшенные копии, подсветка, пятно и падающая тень.
// live — текущие значения камеры и мира (zoom, dpr, K, world, active).
function createSpritePainter({ctx,clamp,SUN,live}){
// Downsample oversized assets in stages to preserve fine foliage at map scale.
const reduced=new Map();
function spriteAt(s,span){
 let image=s.image,step=0;
 while(image.width>span*2.15&&image.width>60){
  const key=(s.cityKey||s.name)+'/'+(++step);
  if(!reduced.has(key)){
   const tile=document.createElement('canvas');
   tile.width=Math.ceil(image.width/2);
   tile.height=Math.ceil(image.height/2);
   tile.getContext('2d').drawImage(image,0,0,tile.width,tile.height);
   reduced.set(key,tile);
  }
  image=reduced.get(key);
 }
 return image;
}

const shadow=document.createElement('canvas');
shadow.width=shadow.height=96;
const pen=shadow.getContext('2d'),shade=pen.createRadialGradient(48,48,0,48,48,48);
shade.addColorStop(0,'#110d05bf');shade.addColorStop(1,'#15110300');
pen.fillStyle=shade;pen.fillRect(0,0,96,96);
// Cache a soft alpha silhouette per sprite, shared by all instances and zooms.
const silhouettes=new Map();
const lit=createTileStore(24*1048576)
// Свет места: тень умножает краски, солнце их поднимает. Краска поверх картинки мутила бы её, как пелена.
// keep:false — картинку хранит тот, кто просил (пашня).
function illuminate(source,light,keep=true){
 const level=Math.round(clamp(1.1-light,-.42,.6)*10)
 if(!level)return source
 const key=keep&&lit.id(source)+'/'+level,ready=keep&&lit.get(key)
 if(ready)return ready
 const tile=document.createElement('canvas')
 tile.width=source.width;tile.height=source.height
 const c=tile.getContext('2d');c.drawImage(source,0,0)
 c.globalCompositeOperation=level>0?'multiply':'soft-light'
 c.globalAlpha=level>0?level*.055:-level*.09
 c.fillStyle=level>0?'#46506a':'#ffe9bd'
 c.fillRect(0,0,tile.width,tile.height)
 c.globalCompositeOperation='destination-in';c.globalAlpha=1
 c.drawImage(source,0,0)
 return keep?lit.put(key,tile):tile
}
// Дерево: тёмно-зелёная тень кроны и мягкое пятно у ствола. crowd — сколько теней ложится на это место:
// каждая бледнее, и вместе лес затеняет землю не сильнее одного дерева.
const LEAF='#14260f',glade=document.createElement('canvas');
glade.width=glade.height=96;
{
 const c=glade.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,LEAF);g.addColorStop(1,LEAF+'00');c.fillStyle=g;c.fillRect(0,0,96,96)
}
function treeShade(s,u,v,w,h,ax,ay,light,crowd){
 const share=a=>1-(1-a)**(1/crowd),before=ctx.globalAlpha;
 ctx.globalAlpha=share(.42*clamp(light,.6,1.12));
 slant(silhouette(s,LEAF),s.reach??REACH.tree,u,v,w,h,ax,ay);
 ctx.globalAlpha=share(.5);
 ctx.drawImage(glade,u-w*.52,v-h*.2,w*1.14,h*.36);
 ctx.globalAlpha=before
}
const REACH={town:.32,tree:.54,herd:.69,unit:.68,building:.44};
function silhouette(s,color){
 if(!silhouettes.has(s)){
  const tile=document.createElement('canvas');
  tile.width=tile.height=96;
  const c=tile.getContext('2d');
  const source=spriteAt(s,84);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    c.globalAlpha=.15/(1+.24*(i*i+j*j));
    c.drawImage(source,5+i,5+j,86,86)
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-in';
  c.fillStyle=color;c.fillRect(0,0,96,96);silhouettes.set(s,tile)
 }
 return silhouettes.get(s)
}
// Силуэт, положенный на землю от солнца: наклон запечён в картинку заранее, и на кадр уходит один drawImage
// без save и transform. Наклон берётся ступенями по 1/200 — тень сдвигается меньше чем на точку экрана.
// У леса наклонов больше сотни на силуэт: предел — по памяти, а не по числу, иначе издали они строились бы заново каждый кадр.
const slanted=createTileStore(12*1048576),HIGH=48;
function slant(shape,reach,u,v,w,h,ax,ay){
 const lean=Math.round(reach*h/w*200),k=lean/200,drop=reach*SUN.y/SUN.x*live.K,key=slanted.id(shape)+'/'+lean;
 let tile=slanted.get(key);
 if(!tile){
  tile=document.createElement('canvas');
  tile.width=Math.ceil(96*(1+k));tile.height=HIGH;
  const c=tile.getContext('2d'),a=tile.width/(96*(1+k));
  c.setTransform(a,0,-a*k,-HIGH/96,a*96*k,HIGH);c.drawImage(shape,0,0);
  slanted.put(key,tile)
 }
 // Низ силуэта лежит точно, вся неточность ступени — у вершины тени.
 const wide=w*96/86,tall=h*96/86,low=tall-h*(ay+5/86);
 ctx.drawImage(tile,u-w*(ax+5/86)-k*w/h*low,v-drop*low,wide*(1+k),drop*tall)
}
function castShadow(s,u,v,w,h,ax,ay,light){
 const kind=s.cast;
 if(!kind)return;
 const herd=kind==='herd',unit=kind==='unit',before=ctx.globalAlpha;
 if(kind==='field'){
  ctx.globalAlpha=.55;
  ctx.drawImage(silhouette(s,'#10100b'),u+w*.029-w*(ax+5/86),v+h*.065-h*(ay+5/86),w*96/86,h*96/86)
 }else{
  ctx.globalAlpha=(herd?.60:.49)*clamp(light,.47,1.12);
  slant(silhouette(s,'#10100b'),s.reach??REACH[kind],u,v,w,h,ax,ay)
 }
 ctx.globalAlpha=before;
 if(herd||unit){
  ctx.globalAlpha=.88;
  ctx.drawImage(shadow,u-w*.49,v-h*.12,w*1.07,h*.26);
  ctx.globalAlpha=1
 }
}
return {spriteAt,illuminate,castShadow,treeShade,shadow};
}
