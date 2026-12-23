/* Runs the experiments shown on the result slides and writes src/data.json. Usage: node src/experiments.js */
const E = require("./engine.js");
const fs = require("fs");
const R = 8, C = 10, N = 64;

function hall(seed, skew) { return new E.Hall(R, C, E.makeClass({ N, skew, seed })); }
function timed(f) { const t = process.hrtime.bigint(); const v = f(); return [v, Number(process.hrtime.bigint() - t) / 1e6]; }
const avg = a => a.reduce((s, x) => s + x, 0) / a.length;

/* 1. method comparison, 10 classes */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const methods = { id: [], random: [], greedy: [], tabu: [] }, times = { greedy: [], tabu: [] }, iters = [], hardZero = [];
for (const s of SEEDS) {
  for (const k of ["id", "random", "greedy"]) {
    const h = hall(s); const [, ms] = timed(() => E.layout(h, k, s));
    methods[k].push(h.total().hard); if (k === "greedy") times.greedy.push(ms);
  }
  const h = E.layout(hall(s), "id", s);
  const [ts, ms] = timed(() => new E.Tabu(h, { seed: s }).run(6000));
  methods.tabu.push(h.total().hard); times.tabu.push(ms); iters.push(ts.it);
  const g = E.layout(hall(s), "id", s), tz = new E.Tabu(g, { seed: s });
  while (g.total().hard > 0 && tz.it < 6000) tz.step();
  hardZero.push(tz.it);
}
const compare = Object.fromEntries(Object.entries(methods).map(([k, v]) => [k, +avg(v).toFixed(1)]));

/* 2. tenure sweep on a tight class (largest major 31%), random start, no shakes, 6 classes each */
const TEN = [0, 2, 5, 8, 12, 20, 50, 200];
const sweep = TEN.map(t => {
  const best = [], toZero = [], solved = [];
  for (const s of [1, 2, 3, 4, 5, 6]) {
    const h = E.layout(hall(s, 0.31), "random", s);
    const ts = new E.Tabu(h, { tenure: t, seed: s, stall: 10 ** 9 });
    let z = null;
    while (ts.it < 2000) { ts.step(); if (z === null && ts.best < E.H) z = ts.it; }
    best.push(ts.best); toZero.push(z === null ? 2000 : z); solved.push(z === null ? 0 : 1);
  }
  return { t, best: Math.round(avg(best)), toZero: Math.round(avg(toZero)), solved: solved.reduce((x, y) => x + y, 0) };
});

/* 3. difficulty curve: share of the largest major */
const SK = [0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.8];
const diff = SK.map(k => {
  const out = { skew: k, random: [], greedy: [], tabu: [] };
  for (const s of [1, 2, 3]) {
    out.random.push(Math.floor(E.layout(hall(s, k), "random", s).total().cost / E.H));
    out.greedy.push(Math.floor(E.layout(hall(s, k), "greedy", s).total().cost / E.H));
    const h = E.layout(hall(s, k), "greedy", s); new E.Tabu(h, { seed: s }).run(3000); out.tabu.push(Math.floor(h.total().cost / E.H));
  }
  return { skew: k, random: +avg(out.random).toFixed(1), greedy: +avg(out.greedy).toFixed(1), tabu: +avg(out.tabu).toFixed(1) };
});

/* 4. one reference run, for the cost chart and the move strip */
const h = E.layout(hall(7), "id", 7);
const start = h.total();
const ts = new E.Tabu(h, { seed: 7, trace: true }).run(6000);
const tr = ts.trace;
const end = h.total();
const hard0 = (() => { const g = E.layout(hall(7), "id", 7); const t2 = new E.Tabu(g, { seed: 7 }); while (g.total().hard > 0 && t2.it < 6000) t2.step(); return t2.it; })();
const kinds = tr.kind.slice(1);
const ref = {
  start, end, iters: ts.it, hardZeroAt: hard0,
  final: Array.from(h.occ, s => s < 0 ? -1 : h.stu[s].m),
  cur: tr.cur.map(v => Math.round(v * 10) / 10), best: tr.best.map(v => Math.round(v * 10) / 10), cand: tr.cand, kind: tr.kind, asp: tr.asp, kick: tr.kick,
  share: { better: kinds.filter(x => x > 0).length, worse: kinds.filter(x => x < 0).length, flat: kinds.filter(x => x === 0).length }
};

const data = { hardZero, compare, times: { greedy: +avg(times.greedy).toFixed(1), tabu: Math.round(avg(times.tabu)) }, tabuIters: Math.round(avg(iters)), sweep, diff, ref };
fs.writeFileSync(__dirname + "/data.json", JSON.stringify(data));
console.log(JSON.stringify({ hardZero, compare: data.compare, times: data.times, tabuIters: data.tabuIters, sweep, diff, ref: { start, end, iters: ts.it, hardZeroAt: hard0, share: ref.share, asp: tr.asp.length, kick: tr.kick.length, points: tr.cur.length } }, null, 1));
