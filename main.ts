import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const name = readdirSync('/input')[0];
const data = readFileSync('/input/' + name);
const BITS = 21, SIZE = 1 << BITS, MASK = SIZE - 1, SHIFT = 32 - BITS;
const vals = new Uint32Array(SIZE);
const used = new Uint8Array(SIZE);
let distinct = 0, cur = 0, oct = 0, dirty = false;
const len = data.length;
// One pass, treating end-of-input as a final LF so a last line with no
// trailing newline goes through the same insert path as every other
// line. A line is inserted only when it held digits or dots (the dirty
// flag), so blank lines and the LF half of a CRLF pair insert nothing.
for (let i = 0; i <= len; i++) {
  const c = i < len ? data[i] : 10;
  if (c >= 48) {
    oct = oct * 10 + (c - 48); dirty = true;
  } else if (c === 46) {
    cur = (cur << 8) | oct; oct = 0; dirty = true;
  } else if (dirty) {
    const v = ((cur << 8) | oct) >>> 0;
    let h = ((v * 2654435761) >>> 0) >>> SHIFT;
    while (used[h]) {
      if (vals[h] === v) { h = -1; break; }
      h = (h + 1) & MASK;
    }
    if (h >= 0) { used[h] = 1; vals[h] = v; distinct++; }
    cur = 0; oct = 0; dirty = false;
  }
}
writeFileSync('/output/' + name.slice(0, -3) + '.out', distinct + '\n');
