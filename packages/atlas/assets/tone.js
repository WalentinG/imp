'use strict';
// Тон природы: каждой картинке — тонкая вуаль своего цвета. Она разом гасит контраст, поднимает тени и прижимает снег,
// поэтому земля остаётся фоном под городами и отрядами. Сила вуали — от 0 до 1.
const NATURE_TONES=[
 [/^(firs|fir-|nw-taiga)/,'#4f7550',.34],
 [/^(oaks|forest-|shrubs)/,'#809040',.38],
 [/^nw-(woods|jungle|palm|yunga)/,'#809040',.27],
 [/^(scrub-tree|nw-thorn)/,'#a39550',.32],
 [/^nw-autumn/,'#95854a',.42],
 [/^(peak|massif|crag|spur|saddle|rock|slope|hillock|nw-(andes|granite|cordillera|sierra|scarp))/,'#98957f',.34],
 [/^nw-red/,'#b08d70',.32],
 [/^(sheep|cow|horses)/,'#9c9468',.24],
 [/^nw-(cane|tobacco|cotton|spice|orchard|reed)/,'#97994f',.2],
 [/^nw-(dune|mesa|tundra)/,'#bfa079',.25]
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
