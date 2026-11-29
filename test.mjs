// Local tests for main.ts (NOT part of the graded entrypoint).
// Usage: node test.mjs [perf] — runs the kit's 6 public examples, edge cases,
// and a randomised cross-check against an independent reference implementation.
// With `perf`, also times 5 MiB natural text and 1.4 MiB / 250k distinct words.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const KIT = "/home/hatch/workspace/makefun/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4-kit";
const REPO = "/home/hatch/workspace/makefun-word-counter";
let failures = 0;

function runCase(id, inputBuf) {
  rmSync("/input", { recursive: true, force: true });
  rmSync("/output", { recursive: true, force: true });
  mkdirSync("/input", { recursive: true });
  mkdirSync("/output", { recursive: true });
  writeFileSync(`/input/${id}.in`, inputBuf);
  const r = spawnSync("node", ["main.ts"], { cwd: REPO, encoding: "utf8", timeout: 30000 });
  if (r.status !== 0) return { error: `exit ${r.status}: ${r.stderr}` };
  const outPath = `/output/${id}.out`;
  if (!existsSync(outPath)) return { error: "no output file" };
  return { out: readFileSync(outPath) };
}

// Independent reference: string-based, deliberately different from main.ts.
function reference(inputBuf) {
  const s = inputBuf.toString("latin1").toLowerCase();
  const counts = new Map();
  for (const m of s.matchAll(/[a-z]+/g)) {
    const w = m[0];
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, 10)
    .map(([w, c]) => `${w} ${c}`)
    .join("\n") + (counts.size ? "\n" : "");
}

function check(name, id, inputBuf, expectedBuf) {
  const r = runCase(id, inputBuf);
  if (r.error) { console.log(`FAIL ${name}: ${r.error}`); failures++; return; }
  if (!r.out.equals(expectedBuf)) {
    console.log(`FAIL ${name}:\n  got:      ${JSON.stringify(r.out.toString())}\n  expected: ${JSON.stringify(expectedBuf.toString())}`);
    failures++;
  } else console.log(`ok ${name}`);
}

// 1. Kit public examples, byte-for-byte against the reference outputs.
for (const id of ["ex1-brief", "ex2-brief", "ex3-no-letters", "ex4-ties-case-digits", "ex5-non-ascii", "ex6-long-word"]) {
  check(`kit ${id}`, id, readFileSync(`${KIT}/examples/input/${id}.in`), readFileSync(`${KIT}/examples/reference/${id}.out`));
}

// 2. Edge cases.
check("empty", "t-empty", Buffer.alloc(0), Buffer.from(""));
check("only-separators", "t-sep", Buffer.from("123 \t\n\r!@#$%^&*()_+-=[]{}|;':\",./<>?`~\x00\x01\xff\x80"), Buffer.from(""));
check("single-word-no-newline", "t-one", Buffer.from("Hello"), Buffer.from("hello 1\n"));
check("word-at-eof", "t-eof", Buffer.from("a b a"), Buffer.from("a 2\nb 1\n"));
check("all-same-word", "t-same", Buffer.from("Test TEST tEsT test."), Buffer.from("test 4\n"));
check("tie-byte-order", "t-tie", Buffer.from("abb aba ab ab aba abb"), Buffer.from("ab 2\naba 2\nabb 2\n"));
check("kelvin-sign", "t-kelvin", Buffer.from("K K\u212A kK"), Buffer.from("k 2\nkk 1\n"));
check("1000-letter-word", "t-long", Buffer.from("x".repeat(1000) + " " + "y".repeat(999)), Buffer.from(`${"x".repeat(1000)} 1\n${"y".repeat(999)} 1\n`));
check("digits-split", "t-dig", Buffer.from("abc123def456abc"), Buffer.from("abc 2\ndef 1\n"));
check("crlf", "t-crlf", Buffer.from("One\r\none\r\ntwo"), Buffer.from("one 2\ntwo 1\n"));

// 3. Randomised cross-check vs the independent reference (incl. adversarial bytes).
let seed = 123456789;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let t = 0; t < 30; t++) {
  const len = Math.floor(rnd() * 5000);
  const buf = Buffer.alloc(len);
  for (let i = 0; i < len; i++) {
    const r = rnd();
    if (r < 0.55) buf[i] = 97 + Math.floor(rnd() * 26);          // lower letter
    else if (r < 0.65) buf[i] = 65 + Math.floor(rnd() * 26);     // upper letter
    else if (r < 0.75) buf[i] = 48 + Math.floor(rnd() * 10);     // digit
    else if (r < 0.9) buf[i] = 32 + Math.floor(rnd() * 95);      // printable punct/space
    else buf[i] = 128 + Math.floor(rnd() * 128);                 // high byte
  }
  // Sprinkle multi-byte UTF-8 (Kelvin, Angstrom, Ohm, long s, CJK, emoji).
  const specials = ["\u212A", "\u212B", "\u2126", "\u017F", "\u4E2D", "\uD83D\uDE00", "\u00E9", "\u03B1"];
  let s = buf.toString("latin1");
  for (let k = 0; k < 5; k++) {
    const pos = Math.floor(rnd() * s.length);
    s = s.slice(0, pos) + specials[Math.floor(rnd() * specials.length)] + s.slice(pos);
  }
  const input = Buffer.from(s, "latin1");
  const expected = Buffer.from(reference(input), "utf8");
  check(`random-${t}`, `t-rand${t}`, input, expected);
}

// 4. Performance (only with `perf`).
if (process.argv.includes("perf")) {
  const words = ["the", "quick", "brown", "fox", "jumps", "over", "lazy", "dog", "hello", "world", "make", "fun", "speed", "node", "word", "count", "test", "data", "code", "fast"];
  const parts = [];
  let bytes = 0;
  while (bytes < 5 * 1024 * 1024) {
    const w = words[Math.floor(Math.random() * words.length)];
    const chunk = (Math.random() < 0.5 ? w : w.toUpperCase()) + (Math.random() < 0.85 ? " " : ", ");
    parts.push(chunk);
    bytes += chunk.length;
  }
  const perf5 = Buffer.from(parts.join("").slice(0, 5 * 1024 * 1024));
  const t0 = process.hrtime.bigint();
  const r1 = runCase("perf5", perf5);
  const t1 = process.hrtime.bigint();
  console.log(`perf 5 MiB natural text: ${Number(t1 - t0) / 1e6} ms wall (status ${r1.error ?? "ok"})`);

  // 250k distinct random words, random case, 1.4 MiB.
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const seen = new Set();
  const bigParts = [];
  let bigLen = 0;
  while (seen.size < 250000 && bigLen < 1.4 * 1024 * 1024) {
    const n = 4 + Math.floor(Math.random() * 6);
    let w = "";
    for (let i = 0; i < n; i++) w += letters[Math.floor(Math.random() * 26)];
    if (seen.has(w)) continue;
    seen.add(w);
    const chunk = (Math.random() < 0.5 ? w : w.toUpperCase()) + " ";
    bigParts.push(chunk);
    bigLen += chunk.length;
  }
  const big = bigParts.join("");
  const t2 = process.hrtime.bigint();
  const r2 = runCase("perf250k", Buffer.from(big));
  const t3 = process.hrtime.bigint();
  console.log(`perf 250k distinct (${(big.length / 1024).toFixed(0)} KiB): ${Number(t3 - t2) / 1e6} ms wall (status ${r2.error ?? "ok"})`);
}

console.log(failures === 0 ? "ALL TESTS PASSED" : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
