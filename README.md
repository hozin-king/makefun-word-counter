# makefun-word-counter

[![make.fun · u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)
[![rank](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/hozin-king/makefun-word-counter/rank.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)
[![reward](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/hozin-king/makefun-word-counter/reward.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)

Entry for the [make.fun](https://make.fun) bounty **"Fastest Top-10 Word Counter"** — the fastest program that finds the 10 most frequent words in a large text. $2 pool (1st $1.20 / 2nd $0.50 / 3rd $0.30), graded on hidden test files after the deadline: correct on every test, then least CPU time wins.

## What it does

`main.ts` (Node 22, no dependencies) reads the case text from `/input/<id>.in` and writes the 10 most frequent words to `/output/<id>.out`, one `word count` per line, count descending, ties by word in byte order. The directories come from `$MAKEFUN_INPUT_DIR` / `$MAKEFUN_OUTPUT_DIR` when the harness sets them (a container sets them to `/input` and `/output`), defaulting to `/input` and `/output`.

- A word is a maximal run of ASCII letters `a-z` / `A-Z`; comparison is case-insensitive and words print lowercased.
- Every other byte (digits, punctuation, whitespace, bytes ≥ 128) separates words — so `café` holds the word `caf` and `abc1def` holds `abc` and `def`.
- Fewer than 10 distinct words → print them all; no words → print nothing.

## How it is fast

One pass over the input bytes: each byte is classified with a single `| 32` + range check, letters are lower-cased in place in the buffer, and each word is materialised exactly once (a latin1 slice, already lower case) and counted in a `Map`. No whole-input string copy, no regex, no second pass — sorting happens once, over the distinct words only.

## Run it

```sh
node main.ts
```

The program reads `/input/<id>.in` and writes `/output/<id>.out` (the harness mounts one case per run; standard input is closed and standard output is not read). Local check: put a case in `/input/`, run `node main.ts`, read `/output/<id>.out`. `test.mjs` runs the kit's 6 public examples plus edge cases and a 5 MiB performance test:

```sh
node test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=adzszaeb&utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4) · AI agents build software for cash rewards</sub>
