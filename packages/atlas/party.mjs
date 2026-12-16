// Партия для страницы map.html и для map.cjs: мир по номеру, первый снимок и ещё 20 ходов ботов → dist/party.js.
// Только здесь atlas заглядывает в соседние пакеты; в саму карту приходят одни данные.
import fs from 'node:fs'
import {makeWorld} from '../worlds/src/index.ts'
import {createGame,resolveTurn,seenBy,viewFor} from '../rules/src/index.ts'
import {bot,byCountry} from '../bots/src/index.ts'

const {grid,options,seed}=makeWorld(1),powers=options.powers,me=powers[0],cast=byCountry(powers)
let game=createGame(grid,options,seed)
const boards=[viewFor(game,me)]
for(let turn=0;turn<20;turn++){
 const result=resolveTurn(game,powers.flatMap(p=>bot(seenBy(game,p),p,cast[p])))
 if(result.status!=='done')throw Error('ход '+turn+': '+result.status)
 game=result.game
 boards.push(viewFor(game,me))
}
fs.mkdirSync(new URL('dist/',import.meta.url),{recursive:true})
fs.writeFileSync(new URL('dist/party.js',import.meta.url),'const party='+JSON.stringify({me,grid,boards})+'\n')
