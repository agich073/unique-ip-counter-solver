import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const name = readdirSync('/input')[0];
const data = readFileSync('/input/' + name);
const BITS = 21, SIZE = 1 << BITS, MASK = SIZE - 1, SHIFT = 32 - BITS;
const vals = new Uint32Array(SIZE);
const used = new Uint8Array(SIZE);
let distinct = 0, cur = 0, oct = 0;
const len = data.length;
for (let i = 0; i < len; i++) {
  const c = data[i];
  if (c >= 48) {
    oct = oct * 10 + (c - 48);
  } else if (c === 46) {
    cur = (cur << 8) | oct; oct = 0;
  } else if (i > 0 && data[i - 1] !== 10) {
    const v = ((cur << 8) | oct) >>> 0;
    let h = ((v * 2654435761) >>> 0) >>> SHIFT;
    while (used[h]) {
      if (vals[h] === v) { h = -1; break; }
      h = (h + 1) & MASK;
    }
    if (h >= 0) { used[h] = 1; vals[h] = v; distinct++; }
    cur = 0; oct = 0;
  }
}
if (len > 0 && data[len - 1] !== 10) {
  const v = ((cur << 8) | oct) >>> 0;
  let h = ((v * 2654435761) >>> 0) >>> SHIFT;
  while (used[h]) {
    if (vals[h] === v) { h = -1; break; }
    h = (h + 1) & MASK;
  }
  if (h >= 0) { distinct++; }
}
writeFileSync('/output/' + name.slice(0, -3) + '.out', distinct + '\n');
