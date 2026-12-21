// «Сообщить об ошибке»: форма Issue в репозитории игры и запись партии в буфер. Ключа GitHub на странице нет и быть не может:
// его увидел бы любой игрок, поэтому Issue отправляет сам игрок своей учётной записью. Запись сжата, иначе не влезет в описание.
import { powerName } from './names.ts';
import { saveParty, type Party } from './party.ts';

export const ISSUES = 'https://github.com/WalentinG/imp/issues/new';
/** Метка записи в описании Issue: по ней её находит `scripts/bug-save.mjs`. */
export const MARK = 'imp-save:';

const toBase64 = (bytes: Uint8Array): string => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

const through = async (text: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([text as BlobPart]).stream().pipeThrough(stream)).arrayBuffer());

/** Запись партии: gzip и base64. */
export const packSave = async (party: Party): Promise<string> => toBase64(await through(new TextEncoder().encode(saveParty(party)), new CompressionStream('gzip')));

/** Обратно — текст записи для `loadParty`. */
export const unpackSave = async (packed: string): Promise<string> =>
  new TextDecoder().decode(await through(Uint8Array.from(atob(packed.replace(/\s/g, '')), (c) => c.charCodeAt(0)), new DecompressionStream('gzip')));

/** Где и когда: держава, год, ход, экран. */
export const placeOf = (party: Party, screen: string): string => `${powerName(party.me)}, ${party.game.state.year} год, ход ${party.game.state.turn} · экран ${screen}`;

/** Адрес формы: заголовок и короткое описание; запись туда не влезет — она в буфере. */
export const issueUrl = (party: Party, screen: string): string => {
  const body = ['**Что случилось:**', '', '', '**Что ожидал:**', '', '', '---', placeOf(party, screen), '⬇ Вставьте сюда запись партии — она уже скопирована (⌘V / «Вставить»):', ''].join('\n');
  return `${ISSUES}?${new URLSearchParams({ title: `Ошибка: ${powerName(party.me)}, ход ${party.game.state.turn}`, body })}`;
};

/** Что кладётся в буфер: запись свёрнутым блоком. */
export const clipText = (packed: string): string => `<details><summary>Запись партии</summary>\n\n${MARK}${packed}\n\n</details>\n`;

/** Касание кнопки: буфер и форма — оба в том же касании, иначе Safari на телефоне не даст. */
export function reportBug(party: Party): void {
  const text = packSave(party).then(clipText);
  const screen = `${innerWidth}×${innerHeight}`;
  try {
    void navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]).catch(() => text.then((t) => navigator.clipboard.writeText(t)));
  } catch {
    void text.then((t) => navigator.clipboard.writeText(t));
  }
  open(issueUrl(party, screen), '_blank', 'noopener');
}
