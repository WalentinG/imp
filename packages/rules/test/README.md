# Карты, боты и партии в тестах

Боты живут только в тестах, в `src` их нет. Советы для ботов — `docs/engine/Стратегии для ботов.md`; чем принята каждая часть — `docs/engine/DONE.md`. Журналы партий сверяются с хешами в `test/journals.json`.

- Шесть ботов — только в тестах: карта на шесть держав `test/six.ts`, бот `test/bot.ts` (партия, держава → приказы), партия и журнал `test/journal4.ts`.
- Партия науки на той же карте — `test/journal5.ts`, партия учёных ботов — `test/journal5b.ts`, сам учёный бот — `test/scholar.ts`.
- Бот-хозяин, который нанимает и строит, — `test/steward.ts`; советы для ботов — `docs/engine/Стратегии для ботов.md`.
- Партия путейца на `portugal.json` — `test/journalRails.ts`.
- Карта на шесть держав и шесть малых стран — `test/twelve.ts`.
- Бот-дипломат (с пактами) — `test/diplomat.ts`, его партия — `test/journalDiplomat.ts`, приёмка пактов — `test/stage7d.test.ts`; карта тестов дипломатии — `test/lands.ts`.
- Партия с полками и фортом на `portugal.json` — `test/stage7a.test.ts`, партия с войной за Порту — `test/stage7b.test.ts`.
- Карта тестов войны — `test/front.ts`.
- Карта на шесть держав с сухими границами, где Саксония продаёт лошадей, — `test/border.ts`, бот-воин — `test/warrior.ts`, его партия — `test/journalWar.ts`.
- Карта четырёх держав и Альбы для союзов и заступничества — `test/league.ts` (на карте `front.ts`).
- Карта на шесть держав и шесть стран с сухими границами — `test/neighbours.ts`, воин с союзником и дипломат-заступник — `test/sworn.ts`, их партия — `test/journalTreaties.ts`.
- Карта с общим морем — `test/sea.ts`, помощники флота — `test/fleets.ts`.
- Корабли в тестах: `nav(game)` и `fleet(n)` — флот ровно на `n` трюмов — в `test/helpers.ts`.
- Карта островов (шесть держав по три области и общее море) — `test/islands.ts`, воин с флотом — `test/admiral.ts` (переходы кораблей — `test/fleetmoves.ts`), его партия — `test/journalSea.ts`.
- Карта с Новым Светом (две державы, Альба, ацтеки и тупи) — `test/tribes.ts`; приёмки частей 9а, 9б и 9в — `test/stage9a.test.ts`, `test/stage9b.test.ts`, `test/stage9v.test.ts`. Полки и флот у берегов этой карты — `test/raiders.ts`. Помощники там же: `charted` — всё открыто, `stand` — отряды на клетках, `embassies` — посольства с начала.
- Карта баланса с Новым Светом (шесть держав по области, шесть стран по три, пять одинаковых племён по две; места раздаются) — `test/newWorld.ts`, её проверка — `test/newWorld.test.ts`. Партии на ней играют боты `packages/bots`.
