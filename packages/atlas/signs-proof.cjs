// Знаки на настоящей партии в окне телефона 390×844: node signs-proof.cjs [x y приближение] → world-signs.png.
const [x=40,y=18.4,zoom=.68]=process.argv.slice(2).map(Number),width=390,height=844,dpr=2
require('./harness.cjs')(`
initialize().then(()=>{
 const party=new Function(fs.readFileSync('dist/party.js','utf8')+';return party')()
 K=Math.SQRT1_2
 install(generateWorld(party.grid))
 setBoard(active,party.all)
 cx=(${x}+.5)*S;cy=(${y}+.5)*S*K;zoom=${zoom}
 resize()
 fs.writeFileSync('overlay.png',canvas.toBuffer('image/png'))
 require('child_process').execFileSync('python',['gles.py','signs'],{env:{...process.env,ATLAS_SIZE:'${width*dpr}x${height*dpr}'}})
 console.log('world-signs.png')
})`,width,height,dpr)
