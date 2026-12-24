'use strict';
// Тон природы: каждой картинке — тонкая вуаль своего цвета. Внутри леса или горы она гасит пестроту, а сами вуали разные по глубине:
// лес тёмный, луг светлый, поле золотое. Так земля спокойна и не бледна. Вуаль не светлее самой картинки, иначе уходят тени. Сила — от 0 до 1.
const NATURE_TONES=[
 [/^(firs|fir-|nw-taiga)/,'#28512f',.36],
 [/^(oaks|forest-|shrubs)/,'#47691f',.36],
 [/^nw-palm/,'#336427',.55],
 [/^nw-(woods|jungle|yunga)/,'#386326',.4],
 [/^(scrub-tree|nw-thorn)/,'#7d7430',.28],
 [/^nw-autumn/,'#8e6a28',.36],
 [/^(peak|massif|crag|spur|saddle|rock|slope|hillock|nw-(andes|granite|cordillera|sierra|scarp))/,'#77715f',.26],
 [/^nw-red/,'#96664a',.28],
 [/^(sheep|cow|horses)/,'#8a7c4a',.12],
 [/^nw-cane/,'#a9b844',.42],
 [/^nw-(tobacco|cotton|spice|orchard|reed)/,'#98a048',.34],
 [/^nw-(dune|mesa|tundra)/,'#b18c5c',.22]
];
function veil(c,color,strength){
 c.save();c.setTransform(1,0,0,1,0,0)
 c.globalCompositeOperation='source-atop';c.globalAlpha=strength
 c.fillStyle=color;c.fillRect(0,0,c.canvas.width,c.canvas.height);c.restore()
}
function toneNature(sprites){
 for(const s of sprites){
  const tone=!s.type&&!s.use&&NATURE_TONES.find(([names])=>names.test(s.name))
  if(!tone)continue
  const tile=document.createElement('canvas'),c=tile.getContext('2d')
  tile.width=s.image.width;tile.height=s.image.height
  c.drawImage(s.image,0,0);veil(c,tone[1],tone[2]);s.image=tile
 }
}
