// Сборка: dist/world.js из src/, dist/sprite-data.js из assets/sprites.json, dist/map.js — карта без редактора, Atlas-79.html одним файлом.
const fs=require('node:fs')
process.chdir(__dirname)
const read=file=>fs.readFileSync(file,'utf8')
const fail=text=>{console.error('build: '+text);process.exit(1)}

// Нулевой байт в первой строке: grep и rg считают собранный файл двоичным и не печатают его строки.
const BUILT='//\0 собрано build.cjs, не править и не читать\n'
const modules=['math','grid','scenarios','water','regions','mountains','relief','lighting','surface','placement','slots','game','berths','signs','names','world']
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/world.js',BUILT+"'use strict';\n"+modules.map(m=>read('src/'+m+'.js')).join('\n'))

// Таблица спрайтов: одна запись — одна строка файла, поэтому ошибка называет строку.
const TABLE='assets/sprites.json',MAGIC={png:'89504e47',webp:'52494646'}
const KEYS=['name','file','sheet','cell','cut','use','cols','fade','dim','id','anchor','type','ore','cast','reach','ground','ridge','shade','lit','treeline','foot','edge','canopy','mapScale','high']
const ENUM={use:['texture','sheet','coast','ship'],cast:['tree','herd','unit','field','town','building'],ground:['wide'],lit:['flat'],foot:['forest','low','summit','plain'],canopy:['leaf','scrub']}
const CELLS='.gphrsFbMwutcind' // типы клеток grid v1, на которых бывают постройки
let rows
try{rows=JSON.parse(read(TABLE))}catch(e){fail(TABLE+': '+e.message)}
const byName=new Map(rows.map(row=>[row.name,row])),names=new Set(),ids=new Set(),sites=new Set()
const table=rows.map((row,n)=>{
 const bad=text=>fail(TABLE+', строка '+(n+2)+' ('+(row.name||'без имени')+'): '+text)
 const unknown=Object.keys(row).find(key=>!KEYS.includes(key))
 if(unknown)bad('неизвестное поле '+unknown)
 if(!/^[a-z0-9-]+$/i.test(row.name||''))bad('имя — латинские буквы, цифры и дефис')
 if(names.has(row.name))bad('имя уже занято')
 names.add(row.name)
 for(const key in ENUM)if(key in row&&!ENUM[key].includes(row[key]))bad(key+': '+ENUM[key].join(', '))
 if(['file','sheet','cut'].filter(key=>key in row).length!==1)bad('нужно ровно одно из полей file, sheet, cut')
 const out={...row}
 if('file' in row){
  const ext=String(row.file).split('.').pop(),path='assets/sprites/'+row.file
  if(!MAGIC[ext])bad('файл должен быть .png или .webp')
  if(!fs.existsSync(path))bad('нет файла '+path)
  const bytes=fs.readFileSync(path)
  if(bytes.subarray(0,4).toString('hex')!==MAGIC[ext])bad(path+' не является '+ext)
  out.url='data:image/'+ext+';base64,'+bytes.toString('base64')
 }
 if('sheet' in row){
  const sheet=byName.get(row.sheet)
  if(sheet?.use!=='sheet')bad('sheet: нет листа '+row.sheet)
  if(!Number.isInteger(row.cell)||row.cell<0||row.cell>=sheet.cols**2)bad('cell: номер клетки листа от 0 до '+(sheet.cols**2-1))
 }
 if('cut' in row&&!(byName.get(row.cut[0])?.file&&row.cut.length===5&&row.cut.slice(1).every(Number.isInteger)))bad('cut: [имя спрайта с файлом, x, y, ширина, высота]')
 if(row.use){
  if(row.use==='sheet'&&!Number.isInteger(row.cols))bad('cols: сколько клеток в ряду листа')
  return out
 }
 if(!(Array.isArray(row.anchor)&&row.anchor.length===2&&row.anchor.every(v=>typeof v==='number'&&v>=0&&v<=1)))bad('anchor — [x,y] долями ширины и высоты, от 0 до 1')
 if('type' in row){
  if('id' in row)bad('постройке типа клетки поле id не нужно')
  if(row.type.length!==1||!CELLS.includes(row.type))bad('type: один тип клетки из '+CELLS)
  if(sites.has(row.type+(row.ore??'')))bad('для типа '+row.type+' домик уже задан')
  if('mapScale' in row&&!(row.mapScale>0&&row.mapScale<=2))bad('mapScale: ширина на карте в клетках, больше 0 и до 2')
  sites.add(row.type+(row.ore??''))
 }else{
  if('high' in row&&!(row.high>=1&&row.high<=2))bad('high: во сколько раз кадр выше стоящего человека, от 1 до 2')
  if(!Number.isInteger(row.id)||ids.has(row.id))bad('id — целое число, не занятое другой записью (или type для постройки)')
  ids.add(row.id)
 }
 return out
})
// Layer images are decoded by loadSprites, without reserving world variant IDs.
// Все слои — PNG одного квадрата, 256 или 512: одна рамка, иначе форт сдвинет ядро.
let citySide=0
for(const file of fs.readdirSync('assets/cities').sort()){
 if(!file.endsWith('.png'))continue
 const bytes=fs.readFileSync('assets/cities/'+file),side=bytes.readUInt32BE(16)
 if(bytes.subarray(0,4).toString('hex')!==MAGIC.png||side!==bytes.readUInt32BE(20)||![256,512].includes(side))fail(file+' — нужен PNG 256×256 или 512×512')
 if((citySide||=side)!==side)fail(file+' — '+side+'×'+side+', а прочие слои '+citySide+'×'+citySide+': у всех один размер')
 table.push({name:'city/'+file.slice(0,-4),url:'data:image/png;base64,'+bytes.toString('base64')})
}
fs.writeFileSync('dist/sprite-data.js',BUILT+'const spriteTable='+JSON.stringify(table)+';\n')

// Карта без редактора: те же модули, что на странице редактора. Всё внутри функции, наружу — одно имя Atlas.
const page=[...read('index.html').matchAll(/<script src="([^"]+)">/g)].map(m=>m[1]).filter(file=>!file.endsWith('editor.js'))
fs.writeFileSync('dist/map.js',BUILT+"const Atlas={openMap:async options=>{'use strict';\n"+[...page,'assets/map.js'].map(read).join('\n')+'\nreturn openMap(options)\n}}\n')

fs.writeFileSync('Atlas-79.html',read('index.html').replace(/<script src="((?:assets|dist)\/[^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'\n</script>'))
