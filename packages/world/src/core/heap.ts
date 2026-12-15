/** Двоичная куча «наименьший сверху» для поиска путей: хранит пары (номер узла, цена). */
export class MinHeap {
  private readonly ids: number[] = [];
  private readonly keys: number[] = [];
  get size(): number { return this.ids.length; }
  push(id: number, key: number): void {
    const ids = this.ids, keys = this.keys;
    let i = ids.length;
    ids.push(id); keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p]; keys[i] = keys[p];
      i = p;
    }
    ids[i] = id; keys[i] = key;
  }
  /** Снимает узел с наименьшей ценой: [номер, цена]. */
  pop(): [number, number] {
    const ids = this.ids, keys = this.keys, top: [number, number] = [ids[0], keys[0]];
    const id = ids.pop()!, key = keys.pop()!, n = ids.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let ch = 2 * i + 1;
        if (ch >= n) break;
        if (ch + 1 < n && keys[ch + 1] < keys[ch]) ch++;
        if (keys[ch] >= key) break;
        ids[i] = ids[ch]; keys[i] = keys[ch];
        i = ch;
      }
      ids[i] = id; keys[i] = key;
    }
    return top;
  }
}
