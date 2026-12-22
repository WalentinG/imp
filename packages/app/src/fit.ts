// Масштаб экрана партии: сцена ПК — 1440 единиц в ширину и от 900 в высоту, телефона — 390 в ширину. Единица сцены — `--k` точек окна; лишняя ширина окна достаётся дереву.
/** ПК или телефон: по этому делению живут каркас и все стили (`.is-pc`, `.is-ph` на `.game`). */
export const isPc = (): boolean => matchMedia('(min-width:1000px)').matches;

/** `k` — масштаб сцены, `tall` — её высота в единицах, `dock` — масштаб меню-ленты (на планшете карта с панелью узкая, лента меньше сцены). */
export interface Scale {
  readonly k: number;
  readonly tall: number;
  readonly dock: number;
}

export function scaleOf(width: number, height: number, pc: boolean): Scale {
  const k = pc ? Math.min(width / 1440, height / 900) : Math.min(width / 390, Math.max(1, height / 700));
  return { k, tall: height / k, dock: !pc && width >= 700 ? 0.9 : k };
}

/** Следит за размером партии и пишет масштаб в её стили; `turned` — сменился вид, ПК на телефон или обратно. */
export function fit(game: HTMLElement, turned: () => void): void {
  let was: boolean | null = null;
  const set = (): void => {
    if (!game.offsetWidth) return;
    const pc = isPc();
    const { k, tall, dock } = scaleOf(game.offsetWidth, game.offsetHeight, pc);
    for (const [name, value] of [['--k', k], ['--dk', dock], ['--tall', `${tall}px`]] as const) game.style.setProperty(name, String(value));
    game.classList.toggle('is-pc', pc);
    game.classList.toggle('is-ph', !pc);
    if (was !== null && was !== pc) turned();
    was = pc;
  };
  new ResizeObserver(set).observe(game);
}
