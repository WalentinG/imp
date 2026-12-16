import { playSea } from './journalSea.ts'; import { shelf, arm, nav, tec } from './helpers.ts'; import { foodIncome, shipsOf, workersOf } from './steward.ts';
const w=playSea(1);
for (const p of ['england','spain']) for (const t of [2,5,10,20,30,40,50,60,80,100,110]) { const g=w.games[t-1]!; const s=shelf(g,p); console.log(p,t,'lum',s.lumber,'iron',s.castIron,'cloth',s.cloth,'bronze',s.bronze,'$',s.money,'ships',shipsOf(g,p),'w',workersOf(g,p),'reg',arm(g).filter(r=>r.owner===p).length,'food',foodIncome(g,p), (tec(g) as any)[p].known.join(' ')); }
