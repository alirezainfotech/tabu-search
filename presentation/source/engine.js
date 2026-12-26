/* Exam-seating model and Tabu Search, shared by the slide widgets and the offline experiments. */
var SeatEngine = (function () {
  var H = 1000, RING = 2;
  var MAJORS = ["CS", "EE", "ME", "CE", "CH"];

  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  /* A class of N students. The largest major has `skew` of the students; the rest share the remainder. */
  function makeClass(o) {
    var N = o.N || 64, skew = o.skew == null ? 0.28 : o.skew, flags = o.flags == null ? 4 : o.flags, r = rng(o.seed || 1);
    var big = Math.round(N * skew), rest = N - big, k = MAJORS.length - 1, counts = [big];
    for (var i = 0; i < k; i++) counts.push(Math.floor(rest / k) + (i < rest % k ? 1 : 0));
    var stu = [];
    counts.forEach(function (c, m) { for (var j = 0; j < c; j++) stu.push({ m: m, f: false }); });
    var idx = stu.map(function (_, i) { return i; });
    for (var f = 0; f < flags; f++) { var p = f + Math.floor(r() * (idx.length - f)); var t = idx[f]; idx[f] = idx[p]; idx[p] = t; stu[idx[f]].f = true; }
    return stu;
  }

  function Hall(R, C, stu) {
    this.R = R; this.C = C; this.S = R * C; this.stu = stu; this.N = stu.length;
    this.work = 0; /* work units: one unit = scoring one seat */
    this.occ = new Int16Array(this.S).fill(-1);
    var nb = [], rg = [];
    for (var p = 0; p < this.S; p++) {
      var r = Math.floor(p / C), c = p % C, a = [], b = [];
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= R || cc >= C) continue;
        a.push(rr * C + cc, dr === 0 ? 3 : dc === 0 ? 2 : 1);
      }
      [[0, 2], [0, -2], [2, 0], [-2, 0]].forEach(function (d) {
        var rr = r + d[0], cc = c + d[1];
        if (rr < 0 || cc < 0 || rr >= R || cc >= C) return;
        var far = Math.max(r, rr) / Math.max(1, R - 1);
        b.push(rr * C + cc, RING * (1 + 0.5 * far));
      });
      nb.push(a); rg.push(b);
    }
    this.nb = nb; this.rg = rg;
  }
  Hall.prototype.row = function (p) { return Math.floor(p / this.C); };
  Hall.prototype.unary = function (p) {
    var s = this.occ[p];
    return s >= 0 && this.stu[s].f && this.row(p) > 1 ? H : 0;
  };
  Hall.prototype.same = function (p, q) {
    var a = this.occ[p], b = this.occ[q];
    return a >= 0 && b >= 0 && this.stu[a].m === this.stu[b].m;
  };
  /* Cost of every term that touches seat p (pairs counted in full). */
  Hall.prototype.seatCost = function (p) {
    this.work++;
    if (this.occ[p] < 0) return 0;
    var c = this.unary(p), a = this.nb[p], b = this.rg[p], i;
    for (i = 0; i < a.length; i += 2) if (this.same(p, a[i])) c += H * a[i + 1];
    for (i = 0; i < b.length; i += 2) if (this.same(p, b[i])) c += b[i + 1];
    return c;
  };
  Hall.prototype.hardAt = function (p) {
    if (this.occ[p] < 0) return 0;
    var c = this.unary(p) ? 1 : 0, a = this.nb[p];
    for (var i = 0; i < a.length; i += 2) if (this.same(p, a[i])) c++;
    return c;
  };
  Hall.prototype.local = function (x, y) {
    this.work += 2;
    var c = this.unary(x) + this.unary(y), a, i;
    a = this.nb[x]; for (i = 0; i < a.length; i += 2) if (this.same(x, a[i])) c += H * a[i + 1];
    a = this.nb[y]; for (i = 0; i < a.length; i += 2) if (a[i] !== x && this.same(y, a[i])) c += H * a[i + 1];
    a = this.rg[x]; for (i = 0; i < a.length; i += 2) if (this.same(x, a[i])) c += a[i + 1];
    a = this.rg[y]; for (i = 0; i < a.length; i += 2) if (a[i] !== x && this.same(y, a[i])) c += a[i + 1];
    return c;
  };
  Hall.prototype.swap = function (x, y) { var t = this.occ[x]; this.occ[x] = this.occ[y]; this.occ[y] = t; };
  Hall.prototype.delta = function (x, y) {
    var b = this.local(x, y); this.swap(x, y); var a = this.local(x, y); this.swap(x, y); return a - b;
  };
  /* Full evaluation: cost, number of same-major adjacent pairs, misplaced flagged students, soft pairs. */
  Hall.prototype.total = function () {
    var cost = 0, pairs = 0, flag = 0, soft = 0;
    this.work += this.S;
    for (var p = 0; p < this.S; p++) {
      if (this.occ[p] < 0) continue;
      if (this.unary(p)) { cost += H; flag++; }
      var a = this.nb[p], b = this.rg[p], i;
      for (i = 0; i < a.length; i += 2) if (a[i] > p && this.same(p, a[i])) { cost += H * a[i + 1]; pairs++; }
      for (i = 0; i < b.length; i += 2) if (b[i] > p && this.same(p, b[i])) { cost += b[i + 1]; soft++; }
    }
    return { cost: Math.round(cost * 1000) / 1000, pairs: pairs, flag: flag, hard: pairs + flag, soft: soft };
  };

  function layout(h, kind, seed) {
    var r = rng(seed || 1), S = h.S, N = h.N, i;
    h.occ.fill(-1);
    if (kind === "id") { for (i = 0; i < N; i++) h.occ[i] = i; return h; }
    if (kind === "random") {
      var seats = []; for (i = 0; i < S; i++) seats.push(i);
      for (i = S - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = seats[i]; seats[i] = seats[j]; seats[j] = t; }
      for (i = 0; i < N; i++) h.occ[seats[i]] = i; return h;
    }
    /* greedy: flagged students first, then everyone into the cheapest free seat */
    var order = []; for (i = 0; i < N; i++) order.push(i);
    order.sort(function (a, b) { return (h.stu[b].f ? 1 : 0) - (h.stu[a].f ? 1 : 0) || r() - 0.5; });
    order.forEach(function (s) {
      var best = Infinity, pick = -1, ties = 0;
      for (var p = 0; p < S; p++) {
        if (h.occ[p] >= 0) continue;
        h.occ[p] = s; var c = h.seatCost(p); h.occ[p] = -1;
        if (c < best) { best = c; pick = p; ties = 1; } else if (c === best && r() < 1 / (++ties)) pick = p;
      }
      h.occ[pick] = s;
    });
    return h;
  }

  function Tabu(h, o) {
    o = o || {};
    this.h = h; this.r = rng(o.seed || 7);
    this.tenure = o.tenure == null ? 12 : o.tenure; this.stall = o.stall || 400; this.kickN = o.kick || 6;
    this.maxCand = o.maxCand || 40;
    this.T = new Int32Array(h.N * h.S);
    this.it = 0; this.cur = h.total().cost; this.best = this.cur; this.bestOcc = h.occ.slice(); this.lastImp = 0;
    this.trace = o.trace ? { cur: [this.cur], best: [this.best], kind: [0], cand: [0], asp: [], kick: [] } : null;
  }
  Tabu.prototype.done = function () { return this.best === 0; };
  Tabu.prototype.conflicted = function () {
    var h = this.h, out = [];
    for (var p = 0; p < h.S; p++) if (h.occ[p] >= 0 && h.seatCost(p) > 0) out.push(p);
    for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(this.r() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  };
  /* One Tabu Search iteration. Returns the move it made. */
  Tabu.prototype.step = function () {
    var h = this.h, S = h.S, T = this.T, it = ++this.it;
    var all = this.conflicted(), cand = all.slice(0, this.maxCand);
    var bd = Infinity, ba = -1, bb = -1, basp = false, ties = 0;
    for (var k = 0; k < cand.length; k++) {
      var a = cand[k], sa = h.occ[a];
      for (var b = 0; b < S; b++) {
        if (b === a) continue;
        var sb = h.occ[b];
        if (sb >= 0 && h.stu[sb].m === h.stu[sa].m && h.stu[sb].f === h.stu[sa].f) continue;
        var d = h.delta(a, b);
        var tabu = T[sa * S + b] > it || (sb >= 0 && T[sb * S + a] > it);
        var asp = tabu && this.cur + d < this.best;
        if (tabu && !asp) continue;
        if (d < bd) { bd = d; ba = a; bb = b; basp = asp; ties = 1; }
        else if (d === bd && this.r() < 1 / (++ties)) { ba = a; bb = b; basp = asp; }
      }
    }
    var mv = { a: ba, b: bb, d: bd, asp: basp, kick: false, cand: all.length };
    if (ba < 0) return mv;
    var s1 = h.occ[ba], s2 = h.occ[bb];
    h.swap(ba, bb);
    var ten = this.tenure + Math.floor(this.r() * (this.tenure / 2 + 1));
    T[s1 * S + ba] = it + ten;
    if (s2 >= 0) T[s2 * S + bb] = it + ten;
    this.cur += bd;
    if (this.cur < this.best) { this.best = this.cur; this.bestOcc = h.occ.slice(); this.lastImp = it; }
    else if (it - this.lastImp > this.stall) {
      for (var q = 0; q < this.kickN; q++) h.swap(Math.floor(this.r() * S), Math.floor(this.r() * S));
      this.cur = h.total().cost; this.lastImp = it; mv.kick = true;
    }
    if (this.trace) {
      var t = this.trace;
      t.cur.push(this.cur); t.best.push(this.best); t.kind.push(bd < 0 ? 1 : bd > 0 ? -1 : 0); t.cand.push(all.length);
      if (basp) t.asp.push(it);
      if (mv.kick) t.kick.push(it);
    }
    return mv;
  };
  Tabu.prototype.run = function (maxIt) {
    while (this.it < maxIt && this.best > 0) this.step();
    this.h.occ.set(this.bestOcc);
    return this;
  };

  return { H: H, RING: RING, MAJORS: MAJORS, rng: rng, makeClass: makeClass, Hall: Hall, layout: layout, Tabu: Tabu };
})();
if (typeof module !== "undefined") module.exports = SeatEngine;
