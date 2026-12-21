require('./harness.cjs')(`
initialize().then(()=>{
 for(let n=9;n<10;n++){
  const seed=process.argv[2]||'Portugal';
  const sample=/^Nw-[A-Za-z0-9-]+$/.test(seed);
  install(generateWorld(sample?JSON.parse(fs.readFileSync(seed+'.json')):seed==='Portugal'?portugalGrid():randomInput(+seed)));
  const matchReference=process.argv[3]==='reference';
  cx=sample?W*S/2:seed==='Portugal'?(matchReference?5.12:4.97)*S:world.cities[0].x*S;cy=sample?H*S*K/2:seed==='Portugal'?4.06*S:world.cities[0].y*S;
  zoom=matchReference?2.12:2.25;provinceView=(process.argv[3]||'').startsWith("provinces");showGrid=labels=(process.argv[3]||'').startsWith('grid');
  diagnostic=Number(process.argv[4]||0)
  if(sample){
   const focus=process.argv[3]?.match(/^city-([0-9]+)$/)
   const city=focus&&world.cities[Number(focus[1])]
   if(city){cx=city.x*S;cy=city.y*S*K;zoom=2.12}
   else zoom=Math.min(2.12,canvas.width/(W*S+48),canvas.height/(H*S*K+48))
  }
  resize();
  if(diagnostic){fs.writeFileSync("overlay.png",canvas.toBuffer("image/png"));require("child_process").execFileSync("python",["gles.py","mode"+diagnostic,String(diagnostic)]);return}
  if(seed!=="Portugal"){fs.writeFileSync("overlay.png",canvas.toBuffer("image/png"));require("child_process").execFileSync("python",["gles.py",seed]);return}

  const hash=value=>require('crypto').createHash('sha256').update(require('v8').serialize(value)).digest('hex')
  const assert=require('assert/strict'),before=hash(active.land),land=active.land,builds=landBuilds,grid=structuredClone(active.grid),rev=active.revision
  assert.equal(grid.levels['5,4'],1)
  const snap=n=>{
   fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'));
   require('child_process').execFileSync('python',['gles.py',String(n)]);
  }
  snap('level1')
  const t=process.hrtime.bigint()
  setBuilding(active,5,4,4)
  const elapsed=Number(process.hrtime.bigint()-t)/1e6
  grid.levels['5,4']=4
  assert.deepEqual(active.grid,grid)
  assert.equal(active.revision,rev+1)
  assert.equal(active.land,land)
  draw();snap('level4')
  const after=hash(active.land)
  assert.equal(before,after);assert.equal(landBuilds,builds)
  const proof={elapsed_ms:elapsed,landBuildsBefore:builds,landBuildsAfter:landBuilds,before,after,cell:[5,4],level:[1,4],coastPieces:active.mesh.rocks.length,bridges:active.crossings.length}
  fs.writeFileSync('dist/proof.json',JSON.stringify(proof,null,2));console.log('world-level1.png world-level4.png dist/proof.json')
 }
})
`)
