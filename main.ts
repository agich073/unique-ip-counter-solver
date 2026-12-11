import { openSync, fstatSync, readSync, closeSync, writeFileSync, readdirSync } from 'node:fs';

function shouldUseRadix(buf: Buffer, dv: DataView, len: number): boolean {
  const seen = new Uint8Array(32768); // 32 KiB L1-resident bitset for /18 prefixes
  let uniquePrefixes = 0;
  let lines = 0;
  let i = 0;
  const limit = len - 18;

  while (i <= limit && lines < 2048) {
    if (buf[i] < 48) { i++; continue; }

    let w = dv.getUint32(i, true);
    let m = (~w & 0x10101000) >>> 0;
    let d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    let s = (3 - d) << 3;
    let x = (w & (0xffffff >>> s)) << s;
    const o1 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o2 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o3 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    i += d + 1;

    const hi = ((o1 << 10) | (o2 << 2) | (o3 >>> 6)) & 0x3ffff;
    const idx = hi >>> 3;
    const bit = 1 << (hi & 7);
    if ((seen[idx] & bit) === 0) {
      seen[idx] |= bit;
      uniquePrefixes++;
    }
    lines++;
  }
  return lines >= 512 && uniquePrefixes < (lines * 0.6);
}

function countSlabRadix(buf: Buffer, dv: DataView, len: number): number {
  const MAX_SLABS = 4096; // Cap physical arena footprint at 8 MiB
  const dir = new Uint32Array(262144); // 1 MiB
  const arena = new Uint32Array(MAX_SLABS * 512);
  let nextSlab = 1;
  let distinct = 0;
  let i = 0;
  const fastLimit = len - 18;

  while (i <= fastLimit) {
    if (buf[i] < 48) { i++; continue; }

    let w = dv.getUint32(i, true);
    let m = (~w & 0x10101000) >>> 0;
    let d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    let s = (3 - d) << 3;
    let x = (w & (0xffffff >>> s)) << s;
    const o1 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o2 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o3 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o4 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    const hi = ((o1 << 10) | (o2 << 2) | (o3 >>> 6)) & 0x3ffff;
    const lo = ((o3 & 0x3f) << 8) | o4;
    const entry = dir[hi];

    if (entry === 0) {
      dir[hi] = lo + 1;
      distinct++;
    } else if ((entry | 0) > 0) {
      const prevLo = entry - 1;
      if (prevLo !== lo) {
        if (nextSlab >= MAX_SLABS) return -1; // Bail out before page-fault cliff
        const slabId = nextSlab++;
        const base = slabId << 9;
        dir[hi] = (0x80000000 | slabId) >>> 0;
        arena[base + (prevLo >>> 5)] |= 1 << (prevLo & 31);
        arena[base + (lo >>> 5)] |= 1 << (lo & 31);
        distinct++;
      }
    } else {
      const idx = ((entry & 0x7fffffff) << 9) + (lo >>> 5);
      const bit = 1 << (lo & 31);
      const word = arena[idx];
      if ((word & bit) === 0) {
        arena[idx] = word | bit;
        distinct++;
      }
    }
  }

  // Tail <= 18 bytes
  let cur = 0, oct = 0, dirty = false;
  for (; i <= len; i++) {
    const c = i < len ? buf[i] : 10;
    if (c >= 48) { oct = oct * 10 + (c - 48); }
    else if (c === 46) { cur = (cur << 8) | oct; oct = 0; dirty = true; }
    else if (dirty) {
      const v = ((cur << 8) | oct) >>> 0;
      const hi = v >>> 14;
      const lo = v & 0x3fff;
      const entry = dir[hi];
      if (entry === 0) { dir[hi] = lo + 1; distinct++; }
      else if ((entry | 0) > 0) {
        const prevLo = entry - 1;
        if (prevLo !== lo) {
          if (nextSlab >= MAX_SLABS) return -1;
          const slabId = nextSlab++;
          const base = slabId << 9;
          dir[hi] = (0x80000000 | slabId) >>> 0;
          arena[base + (prevLo >>> 5)] |= 1 << (prevLo & 31);
          arena[base + (lo >>> 5)] |= 1 << (lo & 31);
          distinct++;
        }
      } else {
        const idx = ((entry & 0x7fffffff) << 9) + (lo >>> 5);
        const bit = 1 << (lo & 31);
        const word = arena[idx];
        if ((word & bit) === 0) { arena[idx] = word | bit; distinct++; }
      }
      cur = 0; oct = 0; dirty = false;
    }
  }
  return distinct;
}

function countHash(buf: Buffer, dv: DataView, len: number): number {
  const BITS = 20, SIZE = 1 << BITS, MASK = SIZE - 1, SHIFT = 32 - BITS;
  const vals = new Uint32Array(SIZE);
  let distinct = 0, hasZero = false, i = 0;
  const fastLimit = len - 18;

  while (i <= fastLimit) {
    if (buf[i] < 48) { i++; continue; }

    let w = dv.getUint32(i, true);
    let m = (~w & 0x10101000) >>> 0;
    let d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    let s = (3 - d) << 3;
    let x = (w & (0xffffff >>> s)) << s;
    const o1 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o2 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o3 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    w = dv.getUint32(i, true);
    m = (~w & 0x10101000) >>> 0;
    d = 3 - (Math.clz32((m & -m) >>> 0) >>> 3);
    s = (3 - d) << 3;
    x = (w & (0xffffff >>> s)) << s;
    const o4 = (x & 0x0f) * 100 + ((x >>> 8) & 0x0f) * 10 + ((x >>> 16) & 0x0f);
    i += d + 1;

    const v = ((o1 << 24) | (o2 << 16) | (o3 << 8) | o4) >>> 0;
    if (v === 0) { if (!hasZero) { hasZero = true; distinct++; } }
    else {
      let z = v ^ (v >>> 16);
      let h = Math.imul(z, 0x85ebca6b) >>> SHIFT;
      while (true) {
        const slot = vals[h];
        if (slot === 0) { vals[h] = v; distinct++; break; }
        if (slot === v) break;
        h = (h + 1) & MASK;
      }
    }
  }

  let cur = 0, oct = 0, dirty = false;
  for (; i <= len; i++) {
    const c = i < len ? buf[i] : 10;
    if (c >= 48) { oct = oct * 10 + (c - 48); }
    else if (c === 46) { cur = (cur << 8) | oct; oct = 0; dirty = true; }
    else if (dirty) {
      const v = ((cur << 8) | oct) >>> 0;
      if (v === 0) { if (!hasZero) { hasZero = true; distinct++; } }
      else {
        let z = v ^ (v >>> 16);
        let h = Math.imul(z, 0x85ebca6b) >>> SHIFT;
        while (true) {
          const slot = vals[h];
          if (slot === 0) { vals[h] = v; distinct++; break; }
          if (slot === v) break;
          h = (h + 1) & MASK;
        }
      }
      cur = 0; oct = 0; dirty = false;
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

const dv = new DataView(data.buffer, data.byteOffset, size);
let res = shouldUseRadix(data, dv, size) ? countSlabRadix(data, dv, size) : -1;
if (res < 0) res = countHash(data, dv, size);

writeFileSync('/output/' + name.slice(0, -3) + '.out', res + '\n');