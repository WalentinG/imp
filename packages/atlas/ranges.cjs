require('./harness.cjs')(`
initialize().then(()=>{
 for(const n of [1,2,99]){
  const g=sampleScene(n===99?2:n)
  if(n===99)g.riverSquares=[Array.from({length:16},(_,i)=>[5,i])]
  install(generateWorld(g))
  cx=3.74*S;cy=(n===1?3.36:4.36)*S
  zoom=2.6;resize()
  fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
  require('child_process').execFileSync('python',['gles.py','ridge'+n])
 }
})
`)
