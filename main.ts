// Fastest Top-10 Word Counter — make.fun entry (harness program/v1, node22).
//
// Reads the case text from <input>/<id>.in (the only file in <input>) and writes
// the 10 most frequent words to <output>/<id>.out, where <input> and <output>
// are $MAKEFUN_INPUT_DIR / $MAKEFUN_OUTPUT_DIR when the harness sets them
// (the process driver passes its per-case directories that way; a container
// sets them to /input and /output), defaulting to /input and /output.
// Standard input is closed and standard output is not read, so this program
// uses files only.
//
// A word is a maximal run of ASCII letters (a-z, A-Z). Words are compared
// case-insensitively and printed in lower case; every other byte (digits,
// punctuation, whitespace, bytes >= 128) separates words. Output is up to 10
// lines `word count`, sorted by count descending, ties by word in byte order.
//
// Speed: one pass over the input bytes. Each byte is classified with a single
// `| 32` + range check; letters are lower-cased in place in the buffer, and a
// rolling 32-bit hash is accumulated per word as it is scanned. A word is
// counted by hash in a table whose buckets hold (start, end, count) spans into
// the buffer — a repeat word is recognised by comparing its bytes with the
// stored span, so no word string is ever materialised during counting. Hash
// collisions are resolved exactly by that byte comparison, never trusted.
// The top 10 are picked with a 10-element min-heap (worst entry on top), so
// selection is O(distinct) instead of a full sort; only the final 10 words
// are materialised as strings. No whole-input string copy, no regex.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const inputFiles = readdirSync(inputDir).filter((f) => f.endsWith(".in"));
if (inputFiles.length > 0) {
  const id = inputFiles[0].slice(0, -3);
  const buf = readFileSync(`${inputDir}/${inputFiles[0]}`);

  type Ent = { start: number; end: number; count: number };
  const table = new Map<number, Ent[]>();

  let start = -1;
  let h = 0;
  // One extra iteration with a virtual separator flushes a word at end of file.
  for (let i = 0; i <= buf.length; i++) {
    const c = i < buf.length ? buf[i] : 32;
    // (c | 32) folds A-Z onto a-z; exactly the ASCII letters land in 97..122.
    // Every other byte (including all bytes >= 128) falls outside the range.
    const l = c | 32;
    if (l >= 97 && l <= 122) {
      if (start < 0) {
        start = i;
        h = 0;
      }
      buf[i] = l;
      h = ((h * 31 + l) | 0);
    } else if (start >= 0) {
      let bucket = table.get(h);
      if (bucket === undefined) {
        bucket = [];
        table.set(h, bucket);
      }
      let found: Ent | undefined;
      for (const e of bucket) {
        if (e.end - e.start !== i - start) continue;
        let same = true;
        for (let j = 0; j < i - start; j++) {
          if (buf[e.start + j] !== buf[start + j]) {
            same = false;
            break;
          }
        }
        if (same) {
          found = e;
          break;
        }
      }
      if (found !== undefined) found.count++;
      else bucket.push({ start, end: i, count: 1 });
      start = -1;
    }
  }

  // Byte-order compare of two words, as spans into the (lower-cased) buffer.
  const cmpSpan = (a: Ent, b: Ent): number => {
    const n = Math.min(a.end - a.start, b.end - b.start);
    for (let j = 0; j < n; j++) {
      const d = buf[a.start + j] - buf[b.start + j];
      if (d !== 0) return d;
    }
    return a.end - a.start - (b.end - b.start);
  };
  // "Worse" entry: lower count, or same count and larger word. Heap top = worst.
  const worse = (a: Ent, b: Ent): boolean =>
    a.count < b.count || (a.count === b.count && cmpSpan(a, b) > 0);
  const heap: Ent[] = [];
  const siftDown = (i: number): void => {
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < heap.length && worse(heap[l], heap[m])) m = l;
      if (r < heap.length && worse(heap[r], heap[m])) m = r;
      if (m === i) break;
      const t = heap[i];
      heap[i] = heap[m];
      heap[m] = t;
      i = m;
    }
  };
  for (const bucket of table.values()) {
    for (const e of bucket) {
      if (heap.length < 10) {
        heap.push(e);
        let i = heap.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (!worse(heap[i], heap[p])) break;
          const t = heap[i];
          heap[i] = heap[p];
          heap[p] = t;
          i = p;
        }
      } else if (worse(heap[0], e)) {
        heap[0] = e;
        siftDown(0);
      }
    }
  }
  heap.sort((a, b) => b.count - a.count || cmpSpan(a, b));

  let out = "";
  for (const e of heap) out += `${buf.toString("latin1", e.start, e.end)} ${e.count}\n`;
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(`${outputDir}/${id}.out`, out);
}
