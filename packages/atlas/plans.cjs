// Приказы черновика на карте: серый отряд, пунктир дорог по их будущему пути, доска стройки; земля и дороги не пересчитываются.
const assert=require('node:assert/strict'),fs=require('fs')
module.exports=async function plans(page,{grid,boards}){
 const view=page(),first=boards[0],last=boards.at(-1)
 const same=(a,b)=>String(a)===String(b)
 const roads=last.roads.filter(r=>!first.roads.some(q=>same(q,r))).slice(0,3)
 const map=await view.run(fs.readFileSync('dist/map.js','utf8')+';return Atlas').openMap({})
 map.open(grid);map.look(roads[0][0],roads[0][1],1.4)
 const shot=board=>{map.show(board);return view.paint()}
 const builds=map.buildCount(),plain=shot(first)
 const one=shot({...first,plans:{roads:roads.slice(0,1),works:[]}})
 assert(!one.equals(plain),'дорога черновика не видна')
 map.look(roads.at(-1)[0],roads.at(-1)[1],1.4)
 const far=shot({...first,plans:{roads:roads.slice(0,1),works:[]}})
 assert(!shot({...first,plans:{roads,works:[]}}).equals(far),'видна только одна дорога')
 const [x,y]=roads[0];map.look(x,y,1.4)
 assert(!shot({...first,plans:{roads:[],works:[{x,y,kind:'port',turns:2}]}}).equals(plain),'не видна стройка черновика')
 const u=first.units[0];map.look(u.x,u.y,1.4)
 const usual=shot(first),grey=shot({...first,units:first.units.map(v=>v===u?{...v,ordered:true}:v)})
 assert(!grey.equals(usual),'отряд с приказом не отличается')
 assert(shot(first).equals(usual),'отмена не вернула прежний кадр')
 assert.equal(map.buildCount(),builds)
}
