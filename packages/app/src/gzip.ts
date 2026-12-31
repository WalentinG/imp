// Сжатие в браузере: gzip текста и обратно. DOM нет.
const through = async (bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer());

export const gzip = (text: string): Promise<Uint8Array> => through(new TextEncoder().encode(text), new CompressionStream('gzip'));
export const gunzip = async (bytes: Uint8Array): Promise<string> => new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip')));
