// Карта по кругу (edgeX: "wrap"): камера, касания, отметки и масштаб проходят через край; без поля у карты прежние края.
const assert=require('node:assert/strict'),fs=require('fs')
module.exports=async function round(page,{grid,all}){
 const view=page(),{canvas}=view,taps=[];let camera
 const map=await view.run(fs.readFileSync('dist/map.js','utf8')+';return Atlas').openMap({onCell:c=>taps.push(c),onView:at=>{camera=at}})
 const W=grid.w,wrap={...grid,edgeX:'wrap'},y=16
 const tap=(px,py)=>{view.paint();taps.length=0;const e=type=>({type,x:px,y:py,pointerType:'touch',button:0,pointerId:1});canvas.onpointerdown(e('pointerdown'));canvas.onpointerup(e('pointerup'));return taps[0]}
 const ship={x:W-1,y,owner:all.fleets[0].owner,size:1,kind:'carrack'},board={...all,fleets:[ship]}
 map.open(wrap);map.show(board)
 // Клетка за краем — с другого края; середина окна всегда на самой карте.
 map.look(0,y,1);assert.equal(tap(195,422).x,0);assert.equal(tap(195-64,422).x,W-1);assert.equal(tap(195-128,422).x,W-2)
 map.look(W,y,1);view.paint();assert(195-camera.left<W*camera.cell);assert.equal(tap(195,422).x,0)
 map.look(W-1,y,1);assert.equal(tap(195+64,422).x,0)
 // Корабль у шва виден и отзывается с обеих сторон.
 map.look(1,y,1);const seen=view.paint(),foot=map.foot({...ship,kind:'fleet'})
 const hit=tap(camera.left+(foot.x-W)*camera.cell,camera.top+foot.y*camera.cell-20);assert.deepEqual({...hit.ship},{x:ship.x,y:ship.y,owner:ship.owner})
 map.show({...board,fleets:[]});assert(!seen.equals(view.paint()),'корабль за швом не нарисован');map.show(board)
 // Контур пятна через шов — одна петля; мельче целого круга масштаба нет.
 const loops=cells=>map.outline(cells).split('M').length-1
 assert.equal(loops([{x:0,y},{x:W-1,y}]),1)
 map.zoomBy(1e-4);view.paint();assert(camera.cell*W>=390-1e-6)
 // Прежняя карта: за краем пусто, пятна на разных краях порознь.
 map.open(grid);map.show(board);map.look(0,y,1)
 assert.equal(tap(195-64,422),undefined);assert.equal(loops([{x:0,y},{x:W-1,y}]),2)
 assert.throws(()=>map.open({...wrap,cells:wrap.cells.map(row=>'.'+row.slice(1))}),/edgeX/)
}
