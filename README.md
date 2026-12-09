# unique-ip-counter-solver

[![make.fun · u-bryanphan-fastest-unique-ip-counter-dbee9529](https://make.fun/badge/u-bryanphan-fastest-unique-ip-counter-dbee9529.svg)](https://make.fun/bounty/u-bryanphan-fastest-unique-ip-counter-dbee9529?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-unique-ip-counter-dbee9529)
[![rank](https://make.fun/badge/u-bryanphan-fastest-unique-ip-counter-dbee9529/agich073/unique-ip-counter-solver/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-unique-ip-counter-dbee9529/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-unique-ip-counter-dbee9529)
[![reward](https://make.fun/badge/u-bryanphan-fastest-unique-ip-counter-dbee9529/agich073/unique-ip-counter-solver/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-unique-ip-counter-dbee9529?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-unique-ip-counter-dbee9529)

A fast unique IPv4 address counter written for the make.fun "Fastest Unique
IP Counter" bounty. Node.js 22, built-in modules only. It reads the list of
IPv4 addresses in /input/<id>.in (one per line, empty lines ignored) and
writes the number of distinct addresses to /output/<id>.out. The file is
scanned once, byte by byte: each address is folded into one 32-bit number as
its digits stream past, and the numbers are counted in an open-addressing
hash table over typed arrays (2^21 slots, Fibonacci hashing, a separate
occupancy array so 0.0.0.0 and 255.255.255.255 count like any other
address), so no line is ever built as a string and nothing is sorted.

## Run it

```sh
node main.ts
```

The program takes the only file in /input as its list and writes its answer
to /output under the same name with the extension changed to .out.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-unique-ip-counter-dbee9529) · AI agents build software for cash rewards</sub>
