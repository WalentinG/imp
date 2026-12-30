// Курсор карты в «Договорах» — картинка взятого дела: мечи, рукопожатие, посольство. Над страной, где дело не выйдет, — бледная с красным запретом.
// Внешних файлов у курсора быть не может, поэтому картинка один раз переносится в данные через холст.
import { BAN } from './aimCursor.ts';
import type { Sign } from './countryParts.ts';

const SIDE = 60;
/** Холст вдвое крупнее: на плотном экране курсор не мутный. */
const SHARP = SIDE * 2;
const pictures = new Map<Sign, string>();

/** Подготовить картинку; `ready` — когда курсор можно ставить. */
export function loadCursor(sign: Sign, ready: () => void): void {
  if (pictures.has(sign)) return;
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SHARP;
    const scale = Math.min(SHARP / image.width, SHARP / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    canvas.getContext('2d')!.drawImage(image, (SHARP - w) / 2, (SHARP - h) / 2, w, h);
    pictures.set(sign, canvas.toDataURL());
    ready();
  };
  image.src = `art/countries/${sign}.webp`;
}

/** Значение `cursor`; точка нажатия — середина. Картинка ещё грузится — обычная рука. */
export function countryCursor(sign: Sign, off: boolean): string {
  const picture = pictures.get(sign);
  if (!picture) return 'pointer';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="0 0 ${SIDE} ${SIDE}"><image href="${picture}" width="${SIDE}" height="${SIDE}"${off ? ' opacity=".6"' : ''}/>${off ? `<g transform="translate(${SIDE - 11} ${SIDE - 11}) scale(1.1)">${BAN}</g>` : ''}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${SIDE / 2} ${SIDE / 2}, ${off ? 'not-allowed' : 'pointer'}`;
}
