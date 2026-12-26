/* Runs the algorithm comparison shown in the "Why Tabu Search?" part and stores it in data.json under "contest".
   Usage: node --max-old-space-size=4096 contest.js
   Every algorithm gets the same class, the same cost function and the same budget of work units
   (one unit = scoring one seat), so results do not depend on the computer. */
const E = require("./engine.js"), A = require("./algos.js"), fs = require("fs");
const file = __dirname + "/data.json", data = JSON.parse(fs.readFileSync(file, "utf8"));
const R = 8, C = 10, N = 64, BUDGET = 1e7;
const KEYS = ["bfs", "dfs", "greedy", "hc", "sa", "ga", "ts"];
const ms = f => { const t = process.hrtime.bigint(); const v = f(); return [v, Number(process.hrtime.bigint() - t) / 1e6]; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
const fin = v => (v === Infinity ? null : Math.round(v * 10) / 10);
const log = (...a) => console.error(...a);

/* 1. Ten classes, equal budget: final result, time, and an anytime curve (best cost after each checkpoint). */
const CP = Array.from({ length: 19 }, (_, i) => Math.round(10 ** (4 + i / 6)));   /* 10^4 .. 10^7 */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const runs = {};
for (const k of KEYS) {
  const best = [], hard = [], time = [], curves = [], extra = [];
  for (const s of SEEDS) {
    const stu = E.makeClass({ N, seed: s });
    const [a, t] = ms(() => {
      const a = A.start(k, stu, R, C, { seed: s, budget: BUDGET }), curve = [];
      for (const c of CP) { a.advance(c); curve.push(fin(a.best)); }
      a.curve = curve; return a;
    });
    best.push(fin(a.best)); hard.push(A.hardOf(R, C, stu, a.bestOcc)); time.push(Math.round(t)); curves.push(a.curve);
    extra.push(k === "bfs" ? (a.outOfMemory ? "out of memory at seat " + a.depth : "done") : k === "hc" ? a.restarts : k === "ga" ? a.gen : k === "dfs" ? a.nodes : null);
  }
  const solved = hard.filter(h => h === 0).length;
  const curve = CP.map((_, i) => { const v = curves.map(c => c[i]).filter(x => x !== null); return v.length === SEEDS.length ? +mean(v).toFixed(1) : null; });
  const ok = best.filter(b => b !== null);
  runs[k] = { best, hard, solved, time: Math.round(mean(time)), mean: ok.length === SEEDS.length ? +mean(ok).toFixed(1) : null, sd: ok.length === SEEDS.length ? +sd(ok).toFixed(1) : null, curve, extra };
  log(k, "solved", solved, "mean", runs[k].mean, "sd", runs[k].sd, "ms", runs[k].time, extra.slice(0, 3));
}

/* 2. Harder and harder classes: how often each method reaches zero hard violations (8 classes each, half the budget). */
const SK = [0.22, 0.25, 0.28, 0.30, 0.31, 0.33];
const succ = SK.map(skew => {
  const row = { skew };
  for (const k of ["dfs", "greedy", "hc", "sa", "ga", "ts"]) {
    let ok = 0;
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const stu = E.makeClass({ N, skew, seed: s }), a = A.start(k, stu, R, C, { seed: s, budget: BUDGET / 2 });
      a.advance(BUDGET / 2); if (A.hardOf(R, C, stu, a.bestOcc) === 0) ok++;
    }
    row[k] = ok;
  }
  log("skew", skew, JSON.stringify(row));
  return row;
});

/* 3. Exact search vs hall size: number of different layouts, what BFS and DFS manage, and what Tabu Search finds. */
function layouts(stu, S) {                                  /* S! / (count of each kind)! ... (empty seats)! */
  const cnt = {}; stu.forEach(s => { const k = s.m + ":" + s.f; cnt[k] = (cnt[k] || 0) + 1; });
  const lf = n => { let x = 0; for (let i = 2; i <= n; i++) x += Math.log10(i); return x; };
  let v = lf(S) - lf(S - stu.length); Object.values(cnt).forEach(c => { v -= lf(c); }); return +v.toFixed(1);
}
const HALLS = [[3, 3, 9, 0.34, 1], [3, 4, 11, 0.37, 1], [3, 4, 12, 0.34, 1], [4, 4, 14, 0.36, 1], [4, 5, 16, 0.28, 2], [5, 6, 24, 0.28, 2], [8, 10, 64, 0.28, 4]];
const scale = HALLS.map(([r, c, n, skew, flags]) => {
  const stu = E.makeClass({ N: n, skew, seed: 1, flags });
  const [d, dt] = ms(() => { const d = A.start("dfs", stu, r, c, {}); d.advance(5e7); return d; });
  const [b, bt] = ms(() => { const b = A.start("bfs", stu, r, c, { cap: 1e6 }); b.advance(5e7); return b; });
  const t = A.start("ts", stu, r, c, { seed: 1 }); t.advance(1e6);
  const row = {
    hall: r + "×" + c, students: n, layouts: layouts(stu, r * c),
    dfs: { proven: d.proven, best: fin(d.best), nodes: d.nodes, ms: Math.round(dt) },
    bfs: { proven: b.proven, best: fin(b.best), peak: b.peak, oom: b.outOfMemory, depth: b.depth, ms: Math.round(bt) },
    ts: { best: fin(t.best), units: t.h.work }
  };
  log(JSON.stringify(row));
  return row;
});

data.contest = { budget: BUDGET, checkpoints: CP, seeds: SEEDS.length, runs, succ, scale };
fs.writeFileSync(file, JSON.stringify(data));
log("saved data.contest");
