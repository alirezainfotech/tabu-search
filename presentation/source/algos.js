/* The contenders: every algorithm runs on the same Hall, with the same cost function and the same
   budget of work units (Hall.work: one unit = scoring one seat), so the comparison does not depend on
   how fast the computer is or how well each one is coded.
   Each runner has advance(targetUnits): it works until the hall's counter reaches the target or it is done. */
var SeatAlgos = (function (E) {
  var H = E.H;

  function clone(h) { var c = new E.Hall(h.R, h.C, h.stu); c.occ.set(h.occ); return c; }
  function shuffle(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function randomFill(h, r) { var seats = []; for (var i = 0; i < h.S; i++) seats.push(i); shuffle(seats, r); h.occ.fill(-1); for (i = 0; i < h.N; i++) h.occ[seats[i]] = i; }
  function sameKind(h, a, b) {
    var x = h.occ[a], y = h.occ[b];
    if (x < 0 || y < 0) return x === y;
    return h.stu[x].m === h.stu[y].m && h.stu[x].f === h.stu[y].f;
  }

  /* shared bookkeeping */
  function base(self, h, name) {
    self.h = h; self.name = name; self.best = Infinity; self.bestOcc = null; self.done = false; self.note = "";
  }
  function keep(self, cost) { if (cost < self.best - 1e-9) { self.best = cost; self.bestOcc = self.h.occ.slice(); } }
  function advance(target) { while (!this.done && this.h.work < target) this.step(); }

  /* ---- Tabu Search: the engine's own Tabu, unchanged ---- */
  function TS(h, o) {
    base(this, h, "Tabu Search"); o = o || {};
    this.t = new E.Tabu(h, { seed: o.seed || 7, tenure: o.tenure == null ? 12 : o.tenure });
    keep(this, this.t.best);
  }
  TS.prototype.step = function () {
    var mv = this.t.step();
    if (this.t.best < this.best - 1e-9) { this.best = this.t.best; this.bestOcc = this.t.bestOcc.slice(); }
    if (mv.a < 0 || this.best === 0) this.done = true;
  };
  TS.prototype.advance = advance;

  /* ---- Hill climbing: same neighbourhood as Tabu Search, but only improving moves; restart when stuck ---- */
  function HC(h, o) {
    base(this, h, "Hill climbing"); o = o || {};
    this.r = E.rng((o.seed || 7) * 31 + 1); this.cur = h.total().cost; this.restarts = 0; keep(this, this.cur);
  }
  HC.prototype.step = function () {
    var h = this.h, S = h.S, all = [];
    for (var p = 0; p < S; p++) if (h.occ[p] >= 0 && h.seatCost(p) > 0) all.push(p);
    if (!all.length) { this.done = true; return; }
    shuffle(all, this.r);
    var bd = 0, ba = -1, bb = -1;
    for (var k = 0; k < Math.min(40, all.length); k++) {
      var a = all[k];
      for (var b = 0; b < S; b++) {
        if (b === a || sameKind(h, a, b)) continue;
        var d = h.delta(a, b);
        if (d < bd - 1e-9) { bd = d; ba = a; bb = b; }
      }
    }
    if (ba >= 0) { h.swap(ba, bb); this.cur += bd; keep(this, this.cur); return; }
    /* local optimum: no swap helps. Start again from a random layout. */
    this.restarts++; randomFill(h, this.r); this.cur = h.total().cost; keep(this, this.cur);
  };
  HC.prototype.advance = advance;

  /* ---- Simulated annealing: random swap, accept worse moves with probability exp(-delta / T) ---- */
  function SA(h, o) {
    base(this, h, "Simulated annealing"); o = o || {};
    this.r = E.rng((o.seed || 7) * 17 + 3); this.budget = o.budget || 1e7;
    this.T0 = o.T0 || 2000; this.T1 = o.T1 || 0.3; this.cur = h.total().cost; this.start = h.work; keep(this, this.cur);
  }
  SA.prototype.step = function () {
    var h = this.h, S = h.S, r = this.r;
    for (var i = 0; i < 200; i++) {
      var a = Math.floor(r() * S), b = Math.floor(r() * S);
      if (a === b || sameKind(h, a, b)) continue;
      var d = h.delta(a, b);
      this.T = this.T0 * Math.pow(this.T1 / this.T0, Math.min(1, (h.work - this.start) / this.budget));
      if (d <= 0 || r() < Math.exp(-d / this.T)) { h.swap(a, b); this.cur += d; if (this.cur < this.best - 1e-9) keep(this, this.cur); }
    }
    if (this.best === 0) this.done = true;
  };
  SA.prototype.advance = advance;

  /* ---- Genetic algorithm: permutations of seats, tournament selection, order crossover, swap mutation ---- */
  function GA(h, o) {
    base(this, h, "Genetic algorithm"); o = o || {};
    this.r = E.rng((o.seed || 7) * 13 + 5); this.P = o.pop || 40; this.gen = 0;
    this.pop = []; this.fit = [];
    for (var i = 0; i < this.P; i++) {
      var g = new Int16Array(h.S); for (var j = 0; j < h.S; j++) g[j] = j;
      shuffle(g, this.r); this.pop.push(g); this.fit.push(this.eval(g));
    }
  }
  GA.prototype.eval = function (g) {
    var h = this.h, N = h.N;
    for (var p = 0; p < h.S; p++) h.occ[p] = g[p] < N ? g[p] : -1;
    var c = h.total().cost; keep(this, c); return c;
  };
  GA.prototype.pick = function () {
    var best = -1;
    for (var k = 0; k < 3; k++) { var i = Math.floor(this.r() * this.P); if (best < 0 || this.fit[i] < this.fit[best]) best = i; }
    return this.pop[best];
  };
  GA.prototype.ox = function (p1, p2) {
    var S = p1.length, r = this.r, i = Math.floor(r() * S), j = Math.floor(r() * S);
    if (i > j) { var t = i; i = j; j = t; }
    var c = new Int16Array(S).fill(-1), used = new Uint8Array(S);
    for (var k = i; k <= j; k++) { c[k] = p1[k]; used[p1[k]] = 1; }
    var w = (j + 1) % S;
    for (var m = 0; m < S; m++) { var v = p2[(j + 1 + m) % S]; if (used[v]) continue; c[w] = v; w = (w + 1) % S; }
    return c;
  };
  GA.prototype.step = function () {
    var order = this.fit.map(function (f, i) { return i; }).sort(function (a, b) { return this.fit[a] - this.fit[b]; }.bind(this));
    var next = [this.pop[order[0]], this.pop[order[1]]], nf = [this.fit[order[0]], this.fit[order[1]]];
    while (next.length < this.P) {
      var c = this.r() < 0.9 ? this.ox(this.pick(), this.pick()) : this.pick().slice();
      var swaps = this.r() < 0.8 ? 1 + Math.floor(this.r() * 2) : 0;
      for (var s = 0; s < swaps; s++) { var a = Math.floor(this.r() * c.length), b = Math.floor(this.r() * c.length), t = c[a]; c[a] = c[b]; c[b] = t; }
      next.push(c); nf.push(this.eval(c));
    }
    this.pop = next; this.fit = nf; this.gen++;
    var g = this.pop[nf.indexOf(Math.min.apply(null, nf))];
    for (var p = 0; p < this.h.S; p++) this.h.occ[p] = g[p] < this.h.N ? g[p] : -1;
    if (this.best === 0) this.done = true;
  };
  GA.prototype.advance = advance;

  /* ---- Tree search shared by DFS and BFS: fill seats in order, choosing a *kind* of student
     (major + flagged or not) or an empty seat. Students of the same kind are interchangeable, so they
     are not branched on separately. A choice is cut if it breaks a hard rule with seats already filled. ---- */
  function kinds(h) {
    var ks = [], idx = {};
    for (var s = 0; s < h.N; s++) {
      var key = h.stu[s].m + ":" + (h.stu[s].f ? 1 : 0);
      if (idx[key] == null) { idx[key] = ks.length; ks.push({ m: h.stu[s].m, f: h.stu[s].f, ids: [] }); }
      ks[idx[key]].ids.push(s);
    }
    if (h.S > h.N) ks.push({ m: -1, f: false, ids: new Array(h.S - h.N).fill(-1) });
    return ks;
  }
  /* soft cost added by putting kind k at seat p, or -1 if it breaks a hard rule. asg holds kinds of seats < p. */
  function place(h, ks, asg, p, k) {
    var K = ks[k]; if (K.m < 0) return 0;
    var C = h.C, R = h.R, r = Math.floor(p / C), c = p % C;
    if (K.f && r > 1) return -1;
    var same = function (q) { var j = asg[q]; return j >= 0 && ks[j].m === K.m; };
    if (c > 0 && same(p - 1)) return -1;
    if (r > 0) { if (same(p - C)) return -1; if (c > 0 && same(p - C - 1)) return -1; if (c < C - 1 && same(p - C + 1)) return -1; }
    var add = 0, w = E.RING * (1 + 0.5 * r / Math.max(1, R - 1));
    if (c > 1 && same(p - 2)) add += w;
    if (r > 1 && same(p - 2 * C)) add += w;
    return add;
  }

  /* ---- DFS with branch and bound: first finds any valid layout, then keeps searching for cheaper ones,
     cutting branches that already cost more than the best so far. If it finishes, the answer is proven optimal. ---- */
  function DFS(h, o) {
    base(this, h, "DFS (backtracking)");
    this.ks = kinds(h); this.rem = this.ks.map(function (k) { return k.ids.length; });
    this.flagLeft = 0; for (var s = 0; s < h.N; s++) if (h.stu[s].f) this.flagLeft++;
    this.asg = new Int8Array(h.S).fill(-1); this.acc = new Float64Array(h.S + 1);
    this.opts = []; this.idx = new Int32Array(h.S); this.p = 0; this.proven = false; this.nodes = 0;
    h.occ.fill(-1); this.enter(0);
  }
  DFS.prototype.enter = function (p) {
    var rem = this.rem, o = [];
    for (var k = 0; k < rem.length; k++) if (rem[k] > 0) o.push(k);
    o.sort(function (a, b) { return rem[b] - rem[a]; });
    this.opts[p] = o; this.idx[p] = 0;
  };
  DFS.prototype.undo = function (p) {
    var k = this.asg[p], K = this.ks[k]; this.rem[k]++; if (K.f) this.flagLeft++;
    this.asg[p] = -1; this.h.occ[p] = -1;
  };
  DFS.prototype.step = function () {
    var h = this.h, S = h.S, C = h.C;
    for (var n = 0; n < 400 && !this.done; n++) {
      var p = this.p;
      if (p < 0) { this.done = true; this.proven = true; return; }
      if (p === S) {
        if (this.acc[S] < this.best - 1e-9) { this.best = this.acc[S]; this.bestOcc = h.occ.slice(); }
        this.p = S - 1; this.undo(S - 1); continue;
      }
      if (this.idx[p] >= this.opts[p].length) { this.p = p - 1; if (p > 0) this.undo(p - 1); continue; }
      var k = this.opts[p][this.idx[p]++], K = this.ks[k];
      h.work++; this.nodes++;
      var add = place(h, this.ks, this.asg, p, k);
      if (add < 0 || this.acc[p] + add >= this.best - 1e-9) continue;
      var flagAfter = this.flagLeft - (K.f ? 1 : 0);
      if (flagAfter > Math.max(0, 2 * C - (p + 1))) continue;          /* flagged students must still fit in front */
      this.asg[p] = k; this.rem[k]--; if (K.f) this.flagLeft--;
      h.occ[p] = K.m < 0 ? -1 : K.ids[K.ids.length - this.rem[k] - 1];
      this.acc[p + 1] = this.acc[p] + add; this.p = p + 1;
      if (p + 1 < S) this.enter(p + 1);
    }
  };
  DFS.prototype.advance = advance;

  /* ---- BFS: the same tree, level by level. It must keep the whole frontier in memory. ---- */
  function BFS(h, o) {
    base(this, h, "BFS"); o = o || {};
    this.ks = kinds(h); this.cap = o.cap || 250000; this.depth = 0;
    this.front = [new Int8Array(0)]; this.facc = [0]; this.next = []; this.nacc = []; this.i = 0; this.peak = 1;
    this.proven = false; this.outOfMemory = false; h.occ.fill(-1);
  }
  BFS.prototype.step = function () {
    var h = this.h, ks = this.ks, S = h.S, C = h.C;
    for (var n = 0; n < 200 && !this.done; n++) {
      if (this.i >= this.front.length) {                     /* level finished */
        this.front = this.next; this.facc = this.nacc; this.next = []; this.nacc = []; this.i = 0; this.depth++;
        if (!this.front.length) { this.done = true; this.proven = true; return; }
        if (this.depth === S) {
          var bi = 0; for (var j = 1; j < this.facc.length; j++) if (this.facc[j] < this.facc[bi]) bi = j;
          this.best = this.facc[bi]; this.show(this.front[bi]); this.bestOcc = h.occ.slice();
          this.done = true; this.proven = true; return;
        }
        this.show(this.front[0]); continue;
      }
      var st = this.front[this.i], acc = this.facc[this.i++], d = st.length;
      var rem = ks.map(function (k) { return k.ids.length; }), flag = 0;
      for (var q = 0; q < d; q++) rem[st[q]]--;
      for (var k2 = 0; k2 < ks.length; k2++) if (ks[k2].f) flag += rem[k2];
      for (var k = 0; k < ks.length; k++) {
        if (!rem[k]) continue;
        h.work++;
        var add = place(h, ks, st, d, k);
        if (add < 0) continue;
        if (flag - (ks[k].f ? 1 : 0) > Math.max(0, 2 * C - (d + 1))) continue;
        var child = new Int8Array(d + 1); child.set(st); child[d] = k;
        this.next.push(child); this.nacc.push(acc + add);
        if (this.front.length - this.i + this.next.length > this.cap) {
          this.done = true; this.outOfMemory = true; this.peak = this.cap; return;
        }
      }
      this.peak = Math.max(this.peak, this.front.length - this.i + this.next.length);
    }
  };
  BFS.prototype.show = function (st) {
    var h = this.h, ks = this.ks, used = ks.map(function () { return 0; });
    h.occ.fill(-1);
    for (var p = 0; p < st.length; p++) { var K = ks[st[p]]; h.occ[p] = K.m < 0 ? -1 : K.ids[used[st[p]]++]; }
  };
  BFS.prototype.advance = advance;

  /* ---- Greedy: one pass, no search ---- */
  function Greedy(h, o) {
    base(this, h, "Greedy"); E.layout(h, "greedy", (o && o.seed) || 7); keep(this, h.total().cost); this.done = true;
  }
  Greedy.prototype.step = function () {};
  Greedy.prototype.advance = advance;

  var make = { ts: TS, hc: HC, sa: SA, ga: GA, dfs: DFS, bfs: BFS, greedy: Greedy };
  /* Start an algorithm on its own copy of a class. Search methods start from the by-ID layout. */
  function start(key, stu, R, C, o) {
    var h = new E.Hall(R, C, stu); E.layout(h, "id", 1); h.work = 0;
    return new make[key](h, o || {});
  }
  /* Hard violations of a layout, measured on a scratch hall so it costs no work units. */
  function hardOf(R, C, stu, occ) {
    if (!occ) return null;
    var h = new E.Hall(R, C, stu); h.occ.set(occ); return h.total().hard;
  }
  return { start: start, make: make, hardOf: hardOf, clone: clone };
})(typeof SeatEngine !== "undefined" ? SeatEngine : require("./engine.js"));
if (typeof module !== "undefined") module.exports = SeatAlgos;
