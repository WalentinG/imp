'use strict';
// Тон природы: каждой картинке — свой тон. Внутри леса или горы он ровняет крупные пятна, а сами тона разные по глубине:
// лес тёмный, луг светлый, поле золотое. Так земля спокойна и не бледна. Сила — от 0 до 1.
const NATURE_TONES=[
 [/^(firs|fir-|nw-taiga)/,'#2b5a30',.24],
 [/^(oaks|forest-|shrubs)/,'#4d7420',.24],
 [/^nw-palm/,'#47722b',.32],
 [/^nw-(jungle|yunga)/,'#24542b',.32],
 [/^nw-woods/,'#386326',.4],
 [/^(scrub-tree|nw-thorn)/,'#7d7430',.28],
 [/^nw-autumn/,'#8e6a28',.36],
 [/^(peak|massif|crag|spur|saddle|rock|slope|hillock|nw-(andes|granite|cordillera|sierra|scarp))/,'#7d7664',.16],
 [/^nw-red/,'#96664a',.28],
 [/^(sheep|cow|horses)/,'#8a7c4a',.12],
 [/^nw-cane/,'#a9b844',.42],
 [/^nw-(tobacco|cotton|spice|orchard|reed)/,'#98a048',.34],
 [/^nw-(dune|mesa|tundra)/,'#b18c5c',.22]
];
// Краска ложится только на крупные пятна картинки: из точки вычитается размытый цвет вокруг неё и добавляется тон.
// Мелкая фактура — хвоя, грани скал, колосья — остаётся целой и чуть усилена (crisp): сплошная вуаль мутила бы её, как плёнка.
function calm(image,color,strength,crisp,canopy){
 const w=image.width,h=image.height,layer=(a,b)=>{const t=document.createElement('canvas');t.width=a;t.height=b;return [t,t.getContext('2d')]};
 const [tile,c]=layer(w,h),[small,s]=layer(Math.max(2,Math.round(w/22)),Math.max(2,Math.round(h/22))),[wide,b]=layer(w,h);
 c.drawImage(image,0,0);s.imageSmoothingQuality='high';s.drawImage(image,0,0,small.width,small.height);
 b.drawImage(small,0,0,w,h);
 const frame=c.getImageData(0,0,w,h),p=frame.data,q=b.getImageData(0,0,w,h).data;
 const tone=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const sunlight=[29,31,9]
 for(let i=0;i<p.length;i+=4)if(p[i+3]&&q[i+3]){
  // Deepen shaded foliage while retaining warm sunlit tips.
  const lift=canopy?clamp((q[i+1]-42)/103)-.51:0
  for(let j=0;j<3;j++){
   const base=q[i+j]
   p[i+j]=base+(tone[j]-base)*strength+(p[i+j]-base)*crisp+lift*sunlight[j]
  }
 }
 c.putImageData(frame,0,0);return tile
}
// The cutouts are used at very different sizes: prepare leaf lighting once,
// before the small canopy copies are cached by the map renderer.
function tintFlora(s){
 const src=s.image,can=document.createElement('canvas')
 can.width=src.width;can.height=src.height
 const ctx=can.getContext('2d')
 ctx.drawImage(src,0,0)
 const data=ctx.getImageData(0,0,can.width,can.height),d=data.data
 const cane=s.name==='flora-cane',palm=/-(pair|palm)$/.test(s.name)
 for(let i=0;i<d.length;i+=4){
  if(!d[i+3])continue
  const v=(i>>2)/can.width/can.height
  const light=clamp((d[i+1]-65)/155)
  const k=(cane ? .62 : .86)+.46*light-.15*v
  d[i]*=k*(cane ? .92 : 1)
  d[i+1]*=k*(cane ? .89 : 1)
  d[i+2]*=k*.87
  if(!palm)d[i+3]*=smooth(clamp((1-v)*7))
 }
 ctx.putImageData(data,0,0);s.image=can
}
function toneNature(sprites){
 for(const s of sprites){
  if(s.name.startsWith("flora-"))tintFlora(s)
  const tone=!s.type&&!s.use&&NATURE_TONES.find(([names])=>names.test(s.name))
  const canopy=/^nw-(jungle|yunga|palm)/.test(s.name) // тропики: свои тени кроны, резкость прежняя
  if(tone)s.image=calm(s.image,tone[1],tone[2],canopy?1.12:1.32,canopy)
 }
}
