// Партия для страницы map.html и для map.cjs: мир из party-world.json, первый снимок и ещё 20 ходов → dist/party.js.
// Приказы этих ходов записаны в party-orders.json: их отдал бот 21.12.2026. Живого бота здесь нет — его правка не должна ронять карту.
// Это мир 1 из @imp/worlds до Нового Света: его клетки (u t c n i d) atlas ещё не рисует.
// Только здесь atlas заглядывает в соседние пакеты; в саму карту приходят одни данные.
import fs from 'node:fs'
import {createGame,resolveTurn,viewFor} from '../rules/src/index.ts'
import {REGIMENT_KINDS,SHIP_KINDS} from '../rules/src/content/index.ts'

const {grid,options,seed}=JSON.parse(fs.readFileSync(new URL('party-world.json',import.meta.url),'utf8')),powers=options.powers,me=powers[0]
const turns=JSON.parse(fs.readFileSync(new URL('party-orders.json',import.meta.url),'utf8'))
let game=createGame(grid,options,seed)
const boards=[viewFor(game,me)]
for(const [turn,orders] of turns.entries()){
 const result=resolveTurn(game,orders)
 if(result.status!=='done')throw Error('ход '+turn+': '+result.status)
 game=result.game
 boards.push(viewFor(game,me))
}
// Снимок со всеми знаками: последний снимок партии и то, чего в ней к этому ходу нет, — положено руками у берегов Англии.
const last=boards.at(-1),all=structuredClone(last),other=powers[1]
// На общей клетке нужен и свой отряд: стоит ли он там к этому ходу, решают боты.
if(!all.units.some(u=>u.x===40&&u.y===18&&u.owner===me))all.units.push({x:40,y:18,owner:me,kind:'builder'})
all.units.push({x:40,y:18,owner:other,kind:'merchant'},{x:39,y:20,owner:me,kind:'railBuilder'},{x:38,y:18,owner:me,kind:'merchant'})
all.works.push({x:40,y:18,kind:'road',turnsLeft:2},{x:41,y:19,kind:'level',turnsLeft:1},{x:39,y:20,kind:'rail',turnsLeft:3},{x:37,y:15,kind:'port',turnsLeft:2},{x:36,y:17,kind:'town',turnsLeft:4},{x:39,y:16,kind:'fort',turnsLeft:5})
Object.assign(all.deposits,{'38,14':'silver','36,15':'gold','36,19':'gems','36,20':'diamonds','38,16':'iron'})
for(const [x,y,level] of [[39,16,2],[36,17,3],[38,21,4]])all.forts.find(f=>f.x===x&&f.y===y).level=level
all.fleets.push({x:43,y:21,owner:me,size:2},{x:43,y:21,owner:other,size:12})
// Вид сильнейшего корабля и полка в снимок кладёт хозяин карты (packages/app, mapData.ts); здесь — все виды по очереди.
all.fleets.forEach((f,n)=>{f.kind=SHIP_KINDS[n%SHIP_KINDS.length]})
all.armies.forEach((a,n)=>{a.kind=REGIMENT_KINDS[n%REGIMENT_KINDS.length]})
fs.mkdirSync(new URL('dist/',import.meta.url),{recursive:true})
fs.writeFileSync(new URL('dist/party.js',import.meta.url),'const party='+JSON.stringify({me,grid,boards,all})+'\n')
