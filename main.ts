// Last-Line Deduper: keep each distinct line's last occurrence, in order.
// Raw bytes only (never decoded), walked backwards: the first meeting from
// the end is the last occurrence. Seen lines sit in a custom open-addressing
// table keyed by a sampled hash, but every hit is confirmed byte-for-byte,
// so collisions cost time only. Kept lines compact in place to the buffer's
// tail and are written in one write.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const id = readdirSync('/input')[0];
const buf = readFileSync('/input/' + id);
const n = buf.length;
const b = new Uint8Array(buf.buffer, buf.byteOffset, n);
const small = n < 8388608; // start offset + fingerprint fits one int32

// A single line is its own answer; indexOf stops at the first LF, so this
// costs nothing on multi-line files and skips the byte walk on one-liners.
if (buf.indexOf(10) === n - 1) {
  writeFileSync('/output/' + id.slice(0, -3) + '.out', buf);
  process.exit(0);
}

let cap = 1024;
while (cap * 6 < n) cap <<= 1;
let mask = cap - 1;
let shift = 32 - Math.log2(cap);
let limit = (cap * 0.7) | 0;
let table = new Int32Array(cap);
let distinct = 0;
let w = n; // compaction write pointer; answer is buf[w..n]

function hashOf(s, e) {
  const L = e - s;
  if (L <= 4) {
    let v = 0;
    for (let i = L - 1; i >= 0; i--) v = (v << 8) | b[s + i];
    return Math.imul(v ^ (L * 0x9e3779b1), 0x85ebca6b);
  }
  let a = 0, c = 0;
  for (let i = 0; i < 4; i++) { a = (a << 8) | b[s + i]; c = (c << 8) | b[e - 4 + i]; }
  if (L <= 8) return Math.imul(a ^ Math.imul(c, 0x27d4eb2f) ^ L, 0x85ebca6b);
  let d = 0;
  const m = s + (L >> 1);
  for (let i = 0; i < 4; i++) d = (d << 8) | b[m + i];
  return Math.imul(a ^ Math.imul(c, 0x27d4eb2f) ^ Math.imul(d, 0x165667b1) ^ L, 0x85ebca6b);
}

function grow() {
  const old = table;
  cap <<= 1; mask = cap - 1; shift--; limit = (cap * 0.7) | 0;
  table = new Int32Array(cap);
  for (let i = 0; i < old.length; i++) {
    const t = old[i];
    if (!t) continue;
    const s = (small ? t & 0x7fffff : t) - 1;
    let e = s;
    while (b[e] !== 10) e++;
    let slot = (hashOf(s, e) >>> shift) & mask;
    while (table[slot]) slot = (slot + 1) & mask;
    table[slot] = t;
  }
}

let end = n - 1; // index of the LF ending the current line
for (let i = n - 2; i >= -1; i--) {
  if (i >= 0 && b[i] !== 10) continue;
  const s = i + 1, e = end;
  end = i;
  const L = e - s;
  const h = hashOf(s, e);
  const fp = small ? ((h >>> 24) & 0xff) << 23 : 0;
  let slot = (h >>> shift) & mask;
  for (;;) {
    const t = table[slot];
    if (t === 0) {
      w -= L + 1;
      if (w !== s) for (let j = L; j >= 0; j--) b[w + j] = b[s + j];
      table[slot] = fp | (w + 1);
      if (++distinct > limit) grow();
      break;
    }
    if (!small || (t & 0x7f800000) === fp) {
      const os = (small ? t & 0x7fffff : t) - 1;
      if (b[os + L] === 10) {
        let same = true;
        for (let j = 0; j < L; j++) if (b[os + j] !== b[s + j]) { same = false; break; }
        if (same) break;
      }
    }
    slot = (slot + 1) & mask;
  }
}

writeFileSync('/output/' + id.slice(0, -3) + '.out', buf.subarray(w, n));
