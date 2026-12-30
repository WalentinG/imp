// Черновик «Бой 2»: тот же каркас раундов, новые цели, взаимодействие родов, земля, штурм стены.
const R = new URL('../../packages/rules/src/', import.meta.url).pathname;
const { COVER, FIELD_ROUNDS, GUNS, LINE, REGIMENTS, SIEGE_ROUNDS } = await import(R + 'content/index.ts');
const { breakingPoint, strengthOf } = await import(R + 'modules/army/api.ts');
export type Ground = 'open' | 'forest' | 'hills' | 'mountains' | 'swamp';
export interface Opt { ground?: Ground; landing?: boolean }
const CAV = new Set(['heavyCavalry', 'lanceCavalry', 'lightCavalry']);
const REAR = new Set(['archers', 'lightArtillery', 'heavyArtillery']);
const GROUND = { open: { fire: 100, attack: 100, cav: 100, charge: true }, forest: { fire: 70, attack: 100, cav: 75, charge: false }, hills: { fire: 100, attack: 85, cav: 100, charge: true }, mountains: { fire: 100, attack: 70, cav: 50, charge: false }, swamp: { fire: 100, attack: 80, cav: 50, charge: false } };
export function battle2(A: any[], D: any[], fort: number, roll = (b: number, _a: boolean) => b, opt: Opt = {}) {
  const g = GROUND[opt.ground ?? 'open'];
  const mk = (f: any, attacker: boolean) => { const s = REGIMENTS[f.kind]; return { ...s, id: f.id, kind: f.kind, shots: 0, attacker, gun: false, cav: CAV.has(s.arm), rear: REAR.has(s.arm), art: s.arm.endsWith('Artillery'), heavy: s.arm === 'heavyArtillery', pike: s.arm === 'lineInfantry' && s.fire === 0, place: LINE.indexOf(s.arm), limit: breakingPoint(0), before: f.losses ?? 0, losses: f.losses ?? 0 }; };
  const guns = Array.from({ length: fort }, () => ({ ...GUNS.royal, melee: 0, id: null, attacker: false, gun: true, cav: false, rear: false, art: true, heavy: true, pike: false, place: -1, limit: 50, before: 0, losses: 0, arm: 'gun', kind: 'gun', shots: 0 }));
  const ours = A.map((f) => mk(f, true)).sort((a, b) => a.place - b.place);
  const theirs: any[] = [...guns, ...D.map((f) => mk(f, false)).sort((a, b) => a.place - b.place)];
  const alive = (p: any) => p.losses < p.limit;
  let rounds = 0, melees = 0;
  const dist = fort ? SIEGE_ROUNDS : opt.ground === 'forest' ? FIELD_ROUNDS.slice(1) : FIELD_ROUNDS;
  for (const d of dist) {
    if (!ours.some(alive) || !theirs.some(alive)) break;
    rounds++;
    const wall = guns.some(alive);
    if (d === 1) melees++;
    const after = new Map([...ours, ...theirs].map((p) => [p, p.losses]));
    const open = (e: any) => after.get(e)! < e.limit;
    for (const [side, enemies] of [[ours, theirs], [theirs, ours]] as const) {
      const front = enemies.filter((e: any) => alive(e) && !e.rear && !e.gun);
      const mine = side.filter((p: any) => alive(p) && !p.rear && !p.gun);
      let through = Math.max(0, mine.length - front.length); // сколько конных пройдёт мимо заслона
      side.filter(alive).forEach((p: any, k: number) => {
        const moving = p.attacker && p.heavy && rounds % 2 === 1;
        const hill = !p.attacker && opt.ground === 'hills' ? 1 : 0;
        let fire = p.range + hill >= d && !moving ? p.fire : 0;
        const storm = wall && p.attacker && d === 1 && !p.cav && !p.art; // штурм стены
        const melee = d === 1 && (!wall || storm) && !p.gun ? p.melee : 0;
        if (wall && !p.attacker && !p.gun && d > 1 && false) fire = 0;
        const both = p.arm === 'heavyCavalry' && d === 1 && melees === 1 && !wall ? p.fire : 0;
        const useMelee = melee > fire && !(p.art && fire); const blow = p.art && d === 1 && !wall ? p.melee : Math.max(fire, melee) + both;
        if (!blow) return;
        const byFire = !useMelee && fire > 0 && !(p.art && d === 1 && !wall);
        let pool = enemies.filter(open);
        if (!p.attacker && wall && d > 3) pool = pool.filter((e: any) => e.fire > 0); // издали форт бьёт по опасным
        let target: any, mult = 100;
        if (byFire) target = p.art && !p.attacker ? pool.find((e: any) => e.art) ?? pool[0] : pool[0]; // пушки защитника — сперва по пушкам
        else {
          const rear = pool.filter((e: any) => e.rear || e.gun), fr = pool.filter((e: any) => !e.rear && !e.gun);
          if (storm) target = pool.find((e: any) => e.gun) ?? fr[0];
          else if (p.cav && rear.length && through > 0) { target = rear[rear.length - 1]; through--; mult = 200; }
          else if (fr.length) { const i = mine.indexOf(p); target = p.pike ? fr.find((e: any) => e.cav) ?? fr[i % fr.length] : fr[i % fr.length]; if (i >= fr.length && !target.gun) mult = 125; }
          else { target = rear[0]; if (target && p.cav) mult = 200; }
          if (target && p.cav) { mult = (mult * g.cav) / 100; if (target.pike) mult = mult; else if (g.charge && melees === 1 && !opt.landing && !wall) mult = (mult * (p.arm === 'lanceCavalry' ? 200 : 130)) / 100; }
          if (target && p.pike && target.cav) mult = (mult * 150) / 100;
        }
        if (!target) return;
        if (p.art && !byFire && target.cav) return; // прислуга под саблями: орудие коннице не отвечает
        let bare = false; // кого стена не укрывает
        if (byFire) {
          if (target.arm === 'lightInfantry' && target.fire > 0) mult = (mult * 2) / 3; // рассыпной строй
          if (target.arm === 'lightCavalry') mult /= 2; // на скаку
          if (p.arm === 'heavyInfantry' && (!p.attacker || p.shots > 0)) mult = (mult * 125) / 100; // залп с места
          if (p.arm === 'lightArtillery' && d <= 3) mult = (mult * 150) / 100; // картечь
          if (p.heavy && p.attacker && target.gun) { mult *= 2; bare = true; } // пролом
          if (p.arm === 'archers') bare = true; // навесом
          p.shots++;
        } else {
          if (target.arm === 'heavyCavalry') mult = (mult * 3) / 4; // кираса
          if (p.kind === 'clubmen') mult = (mult * (100 + 10 * Math.min(3, side.filter((q: any) => alive(q) && q.kind === 'clubmen').length - 1))) / 100; // толпа
        }
        if (p.kind === 'grenadiers' || p.kind === 'guards') bare = true; // штурм
        if (byFire) mult = (mult * g.fire) / 100;
        if (p.gun && d > 5) mult /= 2; // издали пушки форта бьют вполсилы
        if (p.attacker) mult = (mult * g.attack * (opt.landing && rounds <= 2 ? 80 : 100)) / 10000;
        if (p.attacker && p.art && opt.ground === 'swamp') mult /= 2;
        let hit = Math.floor((strengthOf(p.losses, 0) * blow * 10 * (9 - target.armor) * mult) / 100000);
        if (wall && p.attacker && !bare) hit = Math.floor((hit * (100 - COVER[fort])) / 100);
        after.set(target, Math.min(target.limit, after.get(target)! + (hit ? roll(hit, p.attacker) : 0)));
      });
    }
    for (const [p, l] of after) p.losses = l;
  }
  return { won: ours.some(alive) && !theirs.some(alive), rounds, broken: ours.filter((p) => !alive(p)).length, hurt: Math.round(ours.reduce((s, p) => s + p.losses - p.before, 0)), dbroken: theirs.filter((p) => !p.gun && !alive(p)).length };
}
