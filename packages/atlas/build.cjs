// Сборка: dist/world.js из src/, dist/sprites.js из assets/sprites.json, Atlas-79.html одним файлом.
const fs=require('node:fs')
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,'utf8')
const fail=text=>{console.error('build: '+text);process.exit(1)}

const modules=['math','grid','scenarios','water','regions','mountains','relief','lighting','surface','placement','game','world']
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/world.js',"'use strict';\n"+modules.map(m=>read('src/'+m+'.js')).join('\n'))

// Таблица спрайтов: одна запись — одна строка файла, поэтому ошибка называет строку.
const TABLE='assets/sprites.json',MAGIC={png:'89504e47',webp:'52494646'}
let rows
try{rows=JSON.parse(read(TABLE))}catch(e){fail(TABLE+': '+e.message)}
const names=new Set(),ids=new Set()
const url=(row,n)=>{
 const bad=text=>fail(TABLE+', строка '+(n+2)+' ('+(row.name||'без имени')+'): '+text)
 if(!/^[a-z0-9-]+$/.test(row.name||''))bad('имя — строчные латинские буквы, цифры и дефис')
 if(names.has(row.name))bad('имя уже занято')
 names.add(row.name)
 const ext=String(row.file).split('.').pop(),path='assets/sprites/'+row.file
 if(!MAGIC[ext])bad('файл должен быть .png или .webp')
 if(!fs.existsSync(path))bad('нет файла '+path)
 const bytes=fs.readFileSync(path)
 if(bytes.subarray(0,4).toString('hex')!==MAGIC[ext])bad(path+' не является '+ext)
 if(row.use){
  if(!['texture','sheet','coast'].includes(row.use))bad('use: texture, sheet или coast')
 }else{
  if(!Number.isInteger(row.id)||ids.has(row.id))bad('id — целое число, не занятое другой записью')
  ids.add(row.id)
  if(!(Array.isArray(row.anchor)&&row.anchor.length===2&&row.anchor.every(v=>typeof v==='number'&&v>=0&&v<=1)))bad('anchor — [x,y] долями ширины и высоты, от 0 до 1')
 }
 return 'data:image/'+ext+';base64,'+bytes.toString('base64')
}
const urls=rows.map(url),pick=test=>rows.map((row,n)=>test(row)?[row,urls[n]]:null).filter(Boolean)
const sources=[
 ...pick(r=>r.use==='texture').map(([,u])=>[0,0,u]),
 ...pick(r=>r.id<52).map(([r,u])=>[...r.anchor,u]),
 ...pick(r=>r.use==='sheet').map(([,u])=>[0,0,u])]
fs.writeFileSync('dist/sprites.js','const sources='+JSON.stringify(sources)+
 ';\nconst detailsAtlas='+JSON.stringify(pick(r=>r.id>=65).map(([,u])=>u))+
 ';\nconst coastAtlas='+JSON.stringify(pick(r=>r.use==='coast').map(([,u])=>u))+';\n')

fs.writeFileSync('Atlas-79.html',read('index.html').replace(/<script src="((?:assets|dist)\/[^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>'))
