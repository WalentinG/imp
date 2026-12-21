// «Сообщить об ошибке»: игрок пишет, что случилось, прямо в игре, а текст и запись партии уходят в приёмник `relay/bug.js`.
// Ключа GitHub на странице нет и быть не может: его увидел бы любой игрок. Issue заводит приёмник, игрок GitHub не видит.
import { powerName } from './names.ts';
import { saveParty, type Party } from './party.ts';

/** Адрес приёмника (Cloudflare Worker, см. relay/README.md); пусто — отправка ещё не подключена. */
export const RELAY = '';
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

/** Что уходит в приёмник: заголовок, описание игрока, где и когда, сжатая запись. */
export const bugLetter = (party: Party, text: string, screen: string, save: string) => ({
  title: `Ошибка: ${powerName(party.me)}, ход ${party.game.state.turn}`,
  text,
  place: placeOf(party, screen),
  save,
});

/** Отправить; вернёт номер Issue или бросит с понятной игроку причиной. */
export async function sendBug(party: Party, text: string, relay = RELAY): Promise<number> {
  if (!relay) throw new Error('Отправка ещё не подключена');
  const letter = bugLetter(party, text, `${innerWidth}×${innerHeight}`, await packSave(party));
  const answer = await fetch(relay, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(letter) }).catch(() => null);
  if (!answer) throw new Error('Нет связи — попробуйте ещё раз');
  const { number, error } = (await answer.json().catch(() => ({}))) as { number?: number; error?: string };
  if (!answer.ok || !number) throw new Error(error ? `Не отправилось: ${error}` : 'Не отправилось — попробуйте ещё раз');
  return number;
}
