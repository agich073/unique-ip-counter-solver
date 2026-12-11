import { openSync, fstatSync, readSync, closeSync, writeFileSync, readdirSync } from 'node:fs';

function countUnique(buf, len) {
  const BITS = 20, SIZE = 1 << BITS, MASK = SIZE - 1, SHIFT = 32 - BITS;
  const vals = new Uint32Array(SIZE);
  let distinct = 0, hasZero = false, i = 0;
  const fastLimit = len - 18;
  while (i <= fastLimit) {
    let c = buf[i];
    if (c < 48) { i++; continue; }
    let o1 = c - 48; c = buf[i + 1];
    if (c >= 48) { o1 = o1 * 10 + (c - 48); c = buf[i + 2];
      if (c >= 48) { o1 = o1 * 10 + (c - 48); i += 4; } else i += 3;
    } else i += 2;
    let o2 = buf[i] - 48; c = buf[i + 1];
    if (c >= 48) { o2 = o2 * 10 + (c - 48); c = buf[i + 2];
      if (c >= 48) { o2 = o2 * 10 + (c - 48); i += 4; } else i += 3;
    } else i += 2;
    let o3 = buf[i] - 48; c = buf[i + 1];
    if (c >= 48) { o3 = o3 * 10 + (c - 48); c = buf[i + 2];
      if (c >= 48) { o3 = o3 * 10 + (c - 48); i += 4; } else i += 3;
    } else i += 2;
    let o4 = buf[i] - 48; c = buf[i + 1];
    if (c >= 48) { o4 = o4 * 10 + (c - 48); c = buf[i + 2];
      if (c >= 48) { o4 = o4 * 10 + (c - 48); i += 3; } else i += 2;
    } else i += 1;
    const v = ((o1 << 24) | (o2 << 16) | (o3 << 8) | o4) >>> 0;
    if (v === 0) { if (!hasZero) { hasZero = true; distinct++; } }
    else {
      let h = Math.imul(v, 2654435761) >>> SHIFT;
      while (true) {
        const slot = vals[h];
        if (slot === 0) { vals[h] = v; distinct++; break; }
        if (slot === v) break;
        h = (h + 1) & MASK;
      }
    }
  }
  let c2 = 0, oct = 0, dirty = false;
  for (; i <= len; i++) {
    const c = i < len ? buf[i] : 10;
    if (c >= 48) oct = oct * 10 + (c - 48);
    else if (c === 46) { c2 = (c2 << 8) | oct; oct = 0; dirty = true; }
    else if (dirty) {
      const v = ((c2 << 8) | oct) >>> 0;
      if (v === 0) { if (!hasZero) { hasZero = true; distinct++; } }
      else {
        let h = Math.imul(v, 2654435761) >>> SHIFT;
        while (true) {
          const slot = vals[h];
          if (slot === 0) { vals[h] = v; distinct++; break; }
          if (slot === v) break;
          h = (h + 1) & MASK;
        }
      }
      c2 = 0; oct = 0; dirty = false;
    }
  }
  return distinct;
}

const name = readdirSync('/input')[0];
const fd = openSync('/input/' + name, 'r');
const size = fstatSync(fd).size;
const data = Buffer.allocUnsafe(size);
readSync(fd, data, 0, size, 0);
closeSync(fd);
writeFileSync('/output/' + name.slice(0, -3) + '.out', countUnique(data, size) + '\n');
