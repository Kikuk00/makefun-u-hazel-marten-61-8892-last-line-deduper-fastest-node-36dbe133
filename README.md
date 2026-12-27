# Last-Line Deduper — backwards byte walk, exact hash table

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/Kikuk00/makefun-u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/Kikuk00/makefun-u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-last-line-deduper-fastest-node-36dbe133)

Keeps each distinct line's **last** occurrence, in the order of those last
places, byte-exactly, with as little CPU as possible.

## How it works

- Reads the one file in `/input` as raw bytes and never decodes it, so lines
  compare byte-exactly (trailing blanks/tabs, combining accents, BOM,
  U+2028, `__proto__`, leading zeros — all distinct, all preserved).
- Walks the bytes **backwards** line by line: the first time a line is met
  from the end is its last occurrence, so it is kept and earlier copies are
  dropped. No second pass, no sort.
- Seen lines live in a custom open-addressing hash table (linear probing,
  grows at 70% load) storing start offsets. The hash packs short lines
  whole and samples first/middle/last four bytes plus length for longer
  ones, but every slot hit is confirmed by comparing **all** bytes —
  collisions can only cost time, never correctness. Under 8 MiB, the slot's
  spare high byte carries a hash fingerprint so most probes never touch the
  input bytes.
- Kept lines are compacted in place toward the end of the buffer (the kept
  suffix is never longer than the scanned suffix), then written to
  `/output/<id>.out` in a single write. A single-line file is detected with
  a native `indexOf` and written straight through.

Node 22, standard library only (`node:fs`), no arguments, exit 0.

Exact byte-compare on every hash hit: collisions cost time, never correctness.
