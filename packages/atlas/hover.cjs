// Курсор и контуры: клетка под мышью, корабль по картинке, линия клеток. Кадр карты от этого не рисуется.
const assert=require('node:assert/strict'),fs=require('fs')
module.exports=async function hover(page,{grid,all}){
 const view=page(),{canvas}=view,seen=[],taps=[]
 const map=await view.run(fs.readFileSync('dist/map.js','utf8')+';return Atlas').openMap({frame:false,onHover:c=>seen.push(c),onCell:c=>taps.push(c)})
 map.open(grid);map.show(all)
 const fleet=all.fleets.find(f=>grid.cells[f.y][f.x]!=='~');map.look(fleet.x,fleet.y,1);view.paint()
 const move=(x,y,pointerType='mouse')=>canvas.onpointermove({type:'pointermove',x,y,pointerType,button:0,pointerId:1}),frames=map.paintCount()
 move(195,422);move(196,422);assert.equal(seen.length,1,'та же клетка — один раз');assert.deepEqual([seen[0].x,seen[0].y],[fleet.x,fleet.y])
 move(30,30,'touch');assert.equal(seen.length,1,'у касания наведения нет')
 // Корабль дома стоит на воде рядом со столицей: по картинке находится его флот.
 const spot=map.portrait({...fleet,kind:'fleet'},{grow:1,glow:false}),mid=spot.x+spot.width/2,row=spot.y+spot.height*.6
 const px=195+(mid-fleet.x-(fleet.y&1)/2-.5)*64,py=422+(row-fleet.y-.5)*64
 move(px,py);assert.equal(seen.at(-1).ship?.owner,fleet.owner)
 const at=type=>({type,x:px,y:py,pointerType:'mouse',button:0,pointerId:1});canvas.onpointerdown(at('pointerdown'));canvas.onpointerup(at('pointerup'))
 assert.deepEqual([taps[0].ship.x,taps[0].ship.y],[fleet.x,fleet.y])
 canvas.onpointerleave();assert.equal(seen.at(-1),null)
 const town=all.towns[0];assert(map.townGlow(town.x,town.y));assert.equal(map.townGlow(0,0),null)
 const [hx,hy]=Object.entries(all.levels).find(([,level])=>level>0)[0].split(',').map(Number),rim=map.houseGlow(hx,hy)
 assert(rim.image.startsWith('data:')&&rim.x>hx-.6&&rim.x+rim.width<hx+2.1&&rim.y>hy-1&&rim.y+rim.height<hy+1.6);assert.equal(map.houseGlow(0,0),null)
 view.paint();assert.equal(map.paintCount(),frames)
 // Полк стоит левее города, над соседней клеткой: касание фигуры называет его, а касание рядом — нет.
 const army=all.armies.find(a=>grid.cells[a.y][a.x-1]!=='~');map.look(army.x,army.y,1);view.paint()
 const foot=map.foot({...army,kind:'army'}),touch=(u,v)=>{const x=195+(u-army.x-(army.y&1)/2-.5)*64,y=422+(v-army.y-.5)*64,e=type=>({type,x,y,pointerType:'touch',button:0,pointerId:2});canvas.onpointerdown(e('pointerdown'));canvas.onpointerup(e('pointerup'));return taps.at(-1)}
 const hit=touch(foot.x-.15,foot.y-.4);assert.equal(hit.x,army.x-1);assert.deepEqual({...hit.who},{x:army.x,y:army.y,owner:army.owner,kind:'army'})
 assert.notEqual(touch(foot.x-.8,foot.y-.4).who?.kind,'army')
 // Контур: одна петля у соседних клеток, две у разрозненных, дырка — ещё одна; линия держится своей клетки.
 const loops=cells=>map.outline(cells).split('M').length-1
 assert.equal(loops([{x:5,y:5}]),1);assert.equal(loops([{x:5,y:5},{x:6,y:5},{x:5,y:6}]),1);assert.equal(loops([{x:5,y:5},{x:9,y:5}]),2)
 assert.equal(loops([[4,5],[6,5],[5,4],[6,4],[5,6],[6,6]].map(([x,y])=>({x,y}))),2)
 for(const p of map.outline([{x:5,y:4}]).slice(1,-1).split('L')){const [x,y]=p.split(' ').map(Number);assert(x>4.7&&x<6.3&&y>3.7&&y<5.3)}
}
