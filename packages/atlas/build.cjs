const fs=require('node:fs')
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,'utf8')
const modules=['math','grid','scenarios','water','regions','mountains','relief','lighting','surface','placement','game','world']
fs.writeFileSync('assets/world.js',"'use strict';\n"+modules.map(m=>read('src/'+m+'.js')).join('\n'))
fs.writeFileSync('Atlas-79.html',read('index.html').replace(/<script src="(assets\/[^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>'))
