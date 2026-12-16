// Реальный кадр движка: одна и та же земля до и после последовательных дорожных рёбер.
require('./harness.cjs')(`
initialize().then(()=>{
 const assert=require('node:assert/strict')
 const g=portugalGrid()
 // From the coastal scrub through the capital, grain and river, into woodland,
 // with a southern branch through grazing land and hills.
 g.levels['5,4']=3;g.levels['4,3']=2
 install(generateWorld(g));cx=4.97*S;cy=4.06*S;zoom=2.25;resize()
 const snap=name=>{
  draw();fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
  require('child_process').execFileSync('python',['gles.py',name])
 }
 snap('roads-before')
 const land=active.land,builds=landBuilds
 const route=[[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[5,1]]
 const branch=[[4,3],[5,3],[5,4],[4,5],[4,6],[3,6],[3,5],[3,4]]
 for(const path of [route,branch])for(let n=1;n<path.length;n++)setRoad(active,...path[n-1],...path[n])
 snap('roads-after')
 assert.equal(active.land,land);assert.equal(landBuilds,builds)
 assert.equal(tracks.length,route.length+branch.length-2)
 console.log('bridges:',roadBridges.length,'edges:',tracks.length)
})
`)
