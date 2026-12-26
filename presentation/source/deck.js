{
const E = SeatEngine, D = DATA;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fa = x => String(x);
const faN = (n, d = 0) => {
  const neg = n < 0, v = Math.abs(n), s = v.toFixed(d).split(".");
  const i = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "−" : "") + i + (s[1] ? "." + s[1] : "");
};
const MC = ["#4C7DFF", "#F4B42A", "#25B86C", "#FF6F91", "#9A7BFF"];
const NS = "http://www.w3.org/2000/svg";
const mk = (tag, attrs, parent, html) => {
  const e = tag.startsWith("svg:") ? document.createElementNS(NS, tag.slice(4)) : document.createElement(tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
};
const PRINT = /[?&]print/.test(location.search) || location.hash === "#print";
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lg = v => Math.log10(1 + Math.max(0, v));

/* timers that die with the slide */
class Ctx {
  constructor(live) { this.live = live; this.t = []; this.alive = true; }
  every(ms, f) { if (!this.live) return; this.t.push(setInterval(() => this.alive && f(), ms)); }
  after(ms, f) { if (!this.live) return; this.t.push(setTimeout(() => this.alive && f(), ms)); }
  frame(f) { if (!this.live) return; const g = now => { if (this.alive && f(now) !== false) requestAnimationFrame(g); }; requestAnimationFrame(g); }
  stop() { this.alive = false; this.t.forEach(i => { clearInterval(i); clearTimeout(i); }); }
}

/* ---------- hall view: draws a Hall and runs Tabu Search on it ---------- */
function heatCol(c) {
  if (c <= 0) return "#CDEEDC";
  const t = clamp(lg(c) / lg(9000), 0, 1), A = [255, 224, 138], B = [245, 158, 75], C = [229, 72, 77];
  const m = (x, y, u) => x.map((v, i) => Math.round(v + (y[i] - v) * u));
  const rgb = t < .5 ? m(A, B, t * 2) : m(B, C, (t - .5) * 2);
  return `rgb(${rgb})`;
}
class HallView {
  constructor(el, o) {
    this.el = el; this.o = o; this.R = o.R || 8; this.C = o.C || 10; this.seed = o.seed || 7; this.heat = !!o.heat;
    this.build();
  }
  build() {
    const o = this.o, R = this.R, C = this.C, w = o.w || 720;
    const stu = o.majors ? o.majors.map(m => ({ m, f: false })) : E.makeClass({ N: o.N || 64, skew: o.skew ?? 0.28, seed: this.seed, flags: o.flags ?? 4 });
    this.h = new E.Hall(R, C, stu);
    E.layout(this.h, o.start || "id", this.seed);
    this.ts = null;
    const u = w / C; this.cw = u * .86; this.ch = u * .64; const gy = u * .22;
    this.x = p => (p % C) * u + (u - this.cw) / 2;
    this.y = p => Math.floor(p / C) * (this.ch + gy);
    const el = this.el; el.innerHTML = ""; el.classList.add("hv"); if (w / C < 60) el.classList.add("small");
    el.style.width = w + "px"; el.style.height = (R * (this.ch + gy) - gy) + "px";
    this.svg = mk("svg:svg", { width: w, height: R * (this.ch + gy) }, el);
    this.cells = [];
    for (let p = 0; p < this.h.S; p++) {
      const c = mk("div", { class: "seat" }, el);
      c.style.cssText = `left:${this.x(p)}px;top:${this.y(p)}px;width:${this.cw}px;height:${this.ch}px`;
      this.cells.push(c);
    }
    this.draw();
  }
  draw() {
    const h = this.h, lines = [];
    for (let p = 0; p < h.S; p++) {
      const s = h.occ[p], c = this.cells[p];
      if (s < 0) { c.className = "seat e"; c.textContent = ""; c.style.background = ""; continue; }
      const st = h.stu[s]; let cls = "seat" + (st.f ? " f" : "");
      c.textContent = E.MAJORS[st.m];
      if (this.heat) c.style.background = heatCol(h.seatCost(p));
      else { c.style.background = MC[st.m]; if (h.hardAt(p)) cls += " x"; }
      c.className = cls;
      if (this.o.links && !this.heat) {
        const a = h.nb[p];
        for (let i = 0; i < a.length; i += 2) if (a[i] > p && h.same(p, a[i])) {
          const q = a[i], w = a[i + 1];
          lines.push(`<line x1="${this.x(p) + this.cw / 2}" y1="${this.y(p) + this.ch / 2}" x2="${this.x(q) + this.cw / 2}" y2="${this.y(q) + this.ch / 2}" stroke-width="${[0, 3.5, 5.5, 7.5][w]}"/>`);
        }
      }
    }
    this.svg.innerHTML = lines.join("");
  }
  fly(a, b) {
    for (const [from, to] of [[a, b], [b, a]]) {
      const s = this.h.occ[to]; if (s < 0) continue;
      const m = this.h.stu[s].m, f = mk("div", { class: "fly" }, this.el, E.MAJORS[m]);
      f.style.cssText = `left:${this.x(from)}px;top:${this.y(from)}px;width:${this.cw}px;height:${this.ch}px;background:${this.heat ? heatCol(this.h.seatCost(to)) : MC[m]}`;
      const cell = this.cells[to]; cell.style.visibility = "hidden";
      requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = `translate(${this.x(to) - this.x(from)}px,${this.y(to) - this.y(from)}px)`; }));
      setTimeout(() => { f.remove(); cell.style.visibility = ""; }, 260);
    }
  }
  tabu() { return this.ts || (this.ts = new E.Tabu(this.h, { seed: this.seed, tenure: this.o.tenure ?? 12 })); }
  step(anim) {
    const mv = this.tabu().step();
    if (mv.a >= 0) { this.draw(); if (anim) this.fly(mv.a, mv.b); }
    return mv;
  }
  finish(limit = 3000) { const t = this.tabu(); while (t.it < limit && this.h.total().hard > 0) t.step(); this.draw(); }
  reset(seed) { if (seed != null) this.seed = seed; this.build(); }
}
const statHTML = (t, it) => t.hard ? `hard violations: <em>${t.hard}</em> · step ${it}` : `no hard violations! · <em>${it}</em> steps`;

const W = {};

W.hall = (el, o, ctx) => {
  const hv = new HallView(el, o);
  let st = null;
  if (o.stat) { st = el.parentNode.querySelector(":scope > .stat") || mk("p", { class: "stat" }, el.parentNode); }
  const dEl = o.delta ? el.closest(".s").querySelector("[data-delta]") : null;
  const show = () => { if (st) { const t = hv.h.total(); st.innerHTML = statHTML(t, hv.ts ? hv.ts.it : 0); st.classList.toggle("ok", !t.hard); } };
  show();
  if (dEl) dEl.textContent = "Δ = 0";
  if (!o.run) return;
  if (!ctx.live) { hv.finish(); show(); return; }
  let hold = 0;
  ctx.every(o.ms || 260, () => {
    if (hv.h.total().hard === 0) {
      if (++hold > 3000 / (o.ms || 260)) { hold = 0; if (o.loop) { hv.reset(o.majors ? hv.seed : hv.seed + 1); if (dEl) dEl.textContent = "Δ = 0"; show(); } }
      return;
    }
    const mv = hv.step(true); show();
    if (dEl && mv.a >= 0) { dEl.textContent = "Δ = " + faN(mv.d); dEl.style.color = mv.d < 0 ? "var(--green)" : mv.d > 0 ? "var(--coral)" : "var(--muted)"; }
  });
};

W.count = (el, o, ctx) => {
  const to = o.to, t0 = performance.now();
  el.textContent = fa(ctx.live ? 0 : to);
  ctx.frame(now => { const t = clamp((now - t0 - 300) / 1400, 0, 1); el.textContent = fa(Math.round(to * ease(t))); return t < 1; });
};

W.desks = el => {
  el.innerHTML = Array.from({ length: 32 }, (_, i) => `<i style="--c:${MC[(i * 7 + (i >> 3)) % 5]};--d:${(i * 13) % 32}"></i>`).join("");
};

W.space = el => {
  const rows = [["Seconds since the Big Bang", 17, "#8D9BB8"], ["Atoms in the universe", 80, "var(--violet)"], ["Layouts of our hall", 105, "var(--coral)"]];
  el.innerHTML = `<div class="bars">${rows.map((r, i) => `<div class="b" style="grid-template-columns:330px 1fr 150px"><span>${r[0]}</span><i style="--i:${i};width:${r[1] / 105 * 100}%;background:${r[2]}"></i><strong>10<sup style="font-size:.6em">${r[1]}</sup></strong></div>`).join("")}</div>`;
};

/* landscape with balls */
W.land = (el, o, ctx) => {
  const H = o.h || 440, Y = x => 120 + 120 * Math.exp(-(((x - 260) / 75) ** 2)) + 220 * Math.exp(-(((x - 700) / 95) ** 2)) - 38 * Math.exp(-(((x - 480) / 70) ** 2));
  let d = "M0," + Y(0); for (let x = 5; x <= 1000; x += 5) d += ` L${x},${Y(x).toFixed(1)}`;
  const both = o.mode === "both";
  el.innerHTML = `<svg viewBox="0 0 1000 ${H}" style="width:100%;height:auto;display:block;overflow:visible">
   <defs><linearGradient id="lg${both ? 1 : 0}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFDCFF"/><stop offset="1" stop-color="#F5F8FF"/></linearGradient></defs>
   <path d="${d} L1000,${H} L0,${H} Z" fill="url(#lg${both ? 1 : 0})"/>
   <path d="${d}" fill="none" stroke="#2457E6" stroke-width="6" stroke-linecap="round"/>
   <text x="40" y="${Y(40) - 44}" text-anchor="middle" font-size="24" fill="#6E80A3" font-family="Vazirmatn">start</text>
   <g class="mk"></g>
   <text class="l1" x="260" y="${Y(260) + 56}" text-anchor="middle" font-size="26" font-weight="700" fill="#E5484D" font-family="Vazirmatn" opacity="0">stuck!</text>
   ${both ? `<text class="l2" x="480" y="${Y(480) - 56}" text-anchor="middle" font-size="26" font-weight="700" fill="#2457E6" font-family="Vazirmatn" opacity="0">worse step, but allowed</text>
   <text class="l3" x="700" y="${Y(700) + 60}" text-anchor="middle" font-size="26" font-weight="700" fill="#109A55" font-family="Vazirmatn" opacity="0">best answer</text>` :
   `<text x="700" y="${Y(700) + 60}" text-anchor="middle" font-size="24" fill="#6E80A3" font-family="Vazirmatn">the deeper valley is here…</text>`}
   <circle class="b1" r="18" fill="#8D9BB8" stroke="#fff" stroke-width="4"/>
   ${both ? `<circle class="b2" r="18" fill="#2457E6" stroke="#fff" stroke-width="4"/>` : ""}
  </svg>`;
  const s = el.firstElementChild, b1 = $(".b1", s), b2 = $(".b2", s), mkG = $(".mk", s);
  const put = (b, x) => { if (b) { b.setAttribute("cx", x); b.setAttribute("cy", Y(x) - 20); } };
  const marks = [260, 330, 405];
  const setMarks = n => { mkG.innerHTML = marks.slice(0, n).map(x => `<text x="${x}" y="${Y(x) + 8}" text-anchor="middle" font-size="30" font-weight="800" fill="#E5484D">×</text>`).join(""); };
  const lab = (c, on) => { const t = $(c, s); if (t) t.setAttribute("opacity", on ? 1 : 0); };
  const frame = t => {
    put(b1, 40 + 220 * ease(clamp(t / 1.8, 0, 1)));
    lab(".l1", t > 2);
    if (both) {
      let x;
      if (t < .6) x = 40; else if (t < 2.4) x = 40 + 220 * ease((t - .6) / 1.8);
      else if (t < 3) x = 260; else if (t < 5) x = 260 + 220 * ease((t - 3) / 2); else x = 480 + 220 * ease(clamp((t - 5) / 1.6, 0, 1));
      put(b2, x); setMarks(t > 4.6 ? 3 : t > 3.9 ? 2 : t > 3.2 ? 1 : 0); lab(".l2", t > 3.6 && t < 6.2); lab(".l3", t > 6.6);
    }
  };
  if (!ctx.live || STILL) { frame(20); return; }
  const L = both ? 10 : 6; let t0 = performance.now();
  ctx.frame(now => { let t = (now - t0) / 1000; if (t > L) { t0 = now; t = 0; } frame(t); });
};

/* neighbourhood: random pair swaps on a 2x4 grid */
W.nswap = (el, o, ctx) => {
  const maj = [0, 1, 2, 0, 3, 2, 1, 4], u = 150, hgt = 112, gap = 22;
  el.style.cssText = `position:relative;width:${4 * u + 3 * gap}px;height:${2 * hgt + gap + 70}px`;
  el.innerHTML = "";
  const pos = i => [(i % 4) * (u + gap), Math.floor(i / 4) * (hgt + gap)];
  const at = maj.map((_, i) => i), chips = maj.map((m, i) => {
    const c = mk("div", { class: "m" }, el, E.MAJORS[m]);
    c.style.cssText = `position:absolute;width:${u}px;height:${hgt}px;border-radius:16px;display:grid;place-items:center;font:700 30px var(--mono);background:${MC[m]};box-shadow:inset 0 -8px 0 rgba(0,0,0,.13);transition:left .7s cubic-bezier(.4,.1,.3,1),top .7s cubic-bezier(.4,.1,.3,1),outline-color .3s;outline:6px solid transparent;outline-offset:3px`;
    return c;
  });
  const cap = mk("p", { class: "stat" }, el); cap.style.cssText = "position:absolute;left:0;right:0;bottom:0";
  const place = () => chips.forEach((c, i) => { const [x, y] = pos(at[i]); c.style.left = x + "px"; c.style.top = y + "px"; });
  place(); cap.innerHTML = "layout <em style='color:var(--blue)'>x</em>";
  let n = 0;
  ctx.every(2200, () => {
    chips.forEach(c => c.style.outlineColor = "transparent");
    let i = Math.floor(Math.random() * 8), j; do j = Math.floor(Math.random() * 8); while (j === i || maj[i] === maj[j]);
    [at[i], at[j]] = [at[j], at[i]]; chips[i].style.outlineColor = chips[j].style.outlineColor = "var(--ink)"; place();
    cap.innerHTML = `neighbour <em style="color:var(--blue)">#${++n}</em> of 28`;
  });
};

/* generic SVG chart frame */
function frame(el, w, h, pad) {
  const p = Object.assign({ l: 100, r: 30, t: 30, b: 70 }, pad || {});
  const s = mk("svg:svg", { viewBox: `0 0 ${w} ${h}`, class: "chart", style: "width:100%;height:auto;display:block;overflow:visible" }, el);
  return { s, p, iw: w - p.l - p.r, ih: h - p.t - p.b, w, h };
}
const txt = (x, y, t, a = {}) => `<text x="${x}" y="${y}" ${Object.entries(Object.assign({ "text-anchor": "middle" }, a)).map(([k, v]) => `${k}="${v}"`).join(" ")}>${t}</text>`;
const poly = (pts, cls, extra = "") => `<polyline class="${cls}" pathLength="1" points="${pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")}" ${extra}/>`;

/* cost trace window around the first shake */
W.kick = el => {
  el.innerHTML = "";
  const k = D.ref.kick[0], a = Math.max(1, k - 460), b = Math.min(D.ref.cur.length - 1, k + 160);
  const F = frame(el, 1000, 520, { l: 90, b: 80 });
  const mx = lg(Math.max(...D.ref.cur.slice(a, b + 1)));
  const X = i => F.p.l + (i - a) / (b - a) * F.iw, Y = v => F.p.t + F.ih - lg(v) / mx * F.ih;
  const cur = [], best = []; for (let i = a; i <= b; i++) { cur.push([X(i), Y(D.ref.cur[i])]); best.push([X(i), Y(D.ref.best[i])]); }
  const last = k - 401;
  F.s.innerHTML = `
   <line class="gl" x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${F.p.t + F.ih}" y2="${F.p.t + F.ih}"/>
   <rect x="${X(last)}" y="${F.p.t}" width="${X(k) - X(last)}" height="${F.ih}" fill="#EEF2FB"/>
   ${txt((X(last) + X(k)) / 2, F.p.t + 40, "400 steps without a new record", { class: "lbl" })}
   ${poly(cur, "ln cur drawn")}${poly(best, "ln bst drawn")}
   <line x1="${X(k)}" x2="${X(k)}" y1="${F.p.t}" y2="${F.p.t + F.ih}" stroke="#6D53E0" stroke-width="5"/>
   ${txt(X(k), F.h - 20, "shake!", { class: "lbl", fill: "#6D53E0" })}
   ${txt(F.p.l, F.h - 20, "step " + a, {})}${txt(F.w - F.p.r, F.h - 20, "step " + b, {})}`;
};

/* highlight code lines in a loop */
function pyHL(line) {
  const re = /(#.*$)|("[^"]*"|'[^']*')|(?<=\bdef )(\w+)|\b(def|class|for|in|if|elif|else|return|not|and|or|is|None|True|False|import|from|while|break|continue|lambda|assert|yield)\b|\b(\d+)\b/g;
  let out = "", last = 0, m;
  const esc = t => t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  while ((m = re.exec(line))) {
    out += esc(line.slice(last, m.index));
    const cls = m[1] ? "cm" : m[2] ? "st" : m[3] ? "fn" : m[4] ? "kw" : "nu";
    out += `<span class="${cls}">${esc(m[0])}</span>`; last = re.lastIndex;
  }
  return out + esc(line.slice(last));
}
function prepCode(pre) {
  if (pre.dataset.ready) return;
  pre.dataset.ready = 1;
  if (!pre.classList.contains("py")) return;
  const fn = $(".fname", pre), head = fn ? fn.outerHTML : "", txt0 = pre.textContent.slice(fn ? fn.textContent.length : 0);
  pre.innerHTML = head + txt0.split("\n").map(l => `<span class="ln">${pyHL(l) || " "}</span>`).join("");
}
W.cycle = (el, o, ctx) => {
  prepCode(el);
  const lines = $$(".ln", el), seq = o.seq || [];
  let k = 0;
  const go = () => { lines.forEach(l => l.classList.remove("hl")); const i = seq[k % seq.length]; if (lines[i]) lines[i].classList.add("hl"); k++; };
  if (!ctx.live) return;
  go(); ctx.every(o.ms || 1100, go);
};

/* algorithm flowchart */
function flowchart(el, nodes, edges, seq, ctx, opt = {}) {
  const Wd = opt.w || 1680, Ht = opt.h || 720;
  if (opt.mirror) {
    const mx = x => Wd - x;
    for (const n of Object.values(nodes)) n.x = mx(n.x);
    for (const e of edges) { e.p = e.p.map(q => [mx(q[0]), q[1]]); if (e.l) e.l = [mx(e.l[0]), e.l[1], e.l[2]]; }
  }
  const s = mk("svg:svg", { viewBox: `0 0 ${Wd} ${Ht}`, class: "flow", style: `width:100%;height:${opt.fit || 660}px;display:block` }, el);
  let g = `<defs><marker id="ah${opt.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#8597C2"/></marker></defs>`;
  if (opt.pre) g += opt.pre;
  for (const e of edges) {
    g += `<polyline class="ed" points="${e.p.map(q => q.join(",")).join(" ")}" marker-end="url(#ah${opt.id})" ${e.dash ? 'stroke-dasharray="10 9"' : ""}/>`;
    if (e.l) g += txt(e.l[0], e.l[1], e.l[2], { class: "lb" });
  }
  for (const [id, n] of Object.entries(nodes)) {
    const w = n.w || (n.k === "dia" ? 320 : 380), h = n.h || (n.k === "dia" ? 120 : 72);
    let shape;
    if (n.k === "dia") shape = `<path d="M${n.x} ${n.y - h / 2}L${n.x + w / 2} ${n.y}L${n.x} ${n.y + h / 2}L${n.x - w / 2} ${n.y}Z"/>`;
    else shape = `<rect x="${n.x - w / 2}" y="${n.y - h / 2}" width="${w}" height="${h}" rx="${n.k === "pill" ? h / 2 : 16}" ${n.c ? `style="fill:${n.c[0]};stroke:${n.c[1]}"` : ""}/>`;
    const lines = n.t.split("\n");
    g += `<g class="nd ${n.k || ""}" data-id="${id}">${shape}${lines.map((l, i) => txt(n.x, n.y + 8 + (i - (lines.length - 1) / 2) * 30, l, { "font-size": n.fs || (n.k === "dia" ? 23 : 24), "font-weight": 700, fill: "#0D1A3A", direction: n.ltr ? "ltr" : "rtl", "font-family": n.ltr ? "JetBrains Mono" : "Vazirmatn" }).replace('direction="rtl"', 'direction="ltr"')).join("")}</g>`;
  }
  g += `<circle class="tok" r="15" cx="0" cy="0"/>`;
  s.innerHTML = g;
  const tok = $(".tok", s), nd = id => $(`.nd[data-id="${id}"]`, s);
  let k = 0;
  const go = () => {
    $$(".nd", s).forEach(n => n.classList.remove("on"));
    const id = seq[k % seq.length], n = nodes[id], w = n.w || (n.k === "dia" ? 320 : 380);
    nd(id).classList.add("on");
    tok.style.transform = `translate(${n.x - w / 2 - 6}px,${n.y - (n.h || 72) / 2 + 6}px)`;
    k++;
  };
  go();
  if (ctx.live) ctx.every(opt.ms || 950, go);
}
W.flow = (el, o, ctx) => {
  el.innerHTML = "";
  const N = {
    st: { x: 1330, y: 56, t: "Start: an initial layout", k: "pill" },
    ev: { x: 1330, y: 176, t: "Find conflicted seats" },
    ge: { x: 1330, y: 296, t: "Score every swap with Δ" },
    d1: { x: 1330, y: 440, t: "Tabu?", k: "dia" },
    d2: { x: 900, y: 440, t: "New record?", k: "dia" },
    pk: { x: 1330, y: 610, t: "Make the best allowed move" },
    up: { x: 640, y: 610, t: "Update the tabu list" },
    d3: { x: 640, y: 470, t: "Better than best?", k: "dia" },
    b3: { x: 230, y: 470, t: "Save as best", k: "side", w: 300 },
    d4: { x: 640, y: 330, t: "Stuck?", k: "dia" },
    b4: { x: 230, y: 330, t: "Shake: 6 swaps", k: "side", w: 300 },
    d5: { x: 640, y: 190, t: "Time to stop?", k: "dia" },
    en: { x: 230, y: 190, t: "Return the best", k: "pill", w: 300 }
  };
  const E2 = [
    { p: [[1330, 92], [1330, 138]] }, { p: [[1330, 212], [1330, 258]] }, { p: [[1330, 332], [1330, 378]] },
    { p: [[1170, 440], [1062, 440]], l: [1116, 426, "yes"] },
    { p: [[1330, 500], [1330, 572]], l: [1300, 545, "no"] },
    { p: [[900, 500], [900, 610], [1138, 610]], l: [930, 560, "yes"] },
    { p: [[900, 380], [900, 296], [1138, 296]], l: [1010, 282, "no: next move"] },
    { p: [[1330, 646], [1330, 690], [640, 690], [640, 648]] },
    { p: [[640, 574], [640, 532]] },
    { p: [[480, 470], [382, 470]], l: [432, 456, "yes"] },
    { p: [[640, 410], [640, 392]], l: [612, 404, "no"] },
    { p: [[230, 434], [230, 400], [630, 400]] },
    { p: [[480, 330], [382, 330]], l: [432, 316, "yes"] },
    { p: [[640, 270], [640, 252]], l: [612, 264, "no"] },
    { p: [[230, 294], [230, 261], [630, 261]] },
    { p: [[480, 190], [382, 190]], l: [432, 176, "yes"] },
    { p: [[640, 130], [640, 110], [1060, 110], [1060, 176], [1138, 176]], l: [850, 96, "no: next round"] }
  ];
  flowchart(el, N, E2, ["st", "ev", "ge", "d1", "d2", "ge", "d1", "pk", "up", "d3", "b3", "d4", "d5", "ev", "ge", "d1", "pk", "up", "d3", "d4", "b4", "d5", "en"], ctx, { id: "f", h: 720, mirror: 1 });
};

/* four seats, by hand */
W.manual = (el, o, ctx) => {
  el.innerHTML = `<div class="col" style="gap:30px">
   <div class="row mid" style="gap:60px;align-items:flex-start">
    <div class="col mid" style="flex:0 0 640px;gap:14px"><div class="mini" data-seats></div><div class="mini" style="gap:16px">${[1, 2, 3, 4].map(i => `<span class="sm" style="width:120px;text-align:center">seat ${i}</span>`).join("")}</div>
     <p class="stat" data-cost></p></div>
    <div class="col grow" style="gap:12px"><table class="mtab" data-tab></table></div>
    <div class="card" style="flex:0 0 360px;gap:10px"><h3 style="font-size:30px">Tabu list</h3><div data-tabu class="col" style="gap:10px"><p class="sm">empty for now</p></div></div>
   </div>
   <p class="lead" data-cap style="text-align:center"></p><div class="dots" data-dots>${"<i></i>".repeat(4)}</div></div>`;
  const seats = $("[data-seats]", el), tab = $("[data-tab]", el), tabu = $("[data-tabu]", el), cap = $("[data-cap]", el), cost = $("[data-cost]", el), dots = $$("[data-dots] i", el);
  const draw = (L, bad) => { seats.innerHTML = L.map((m, i) => `<span class="m${bad[i] ? " x" : ""}" style="background:${MC[m]}">${E.MAJORS[m]}</span>`).join(""); };
  const rows = [["1 ↔ 2", "same major, pointless"], ["1 ↔ 3", -3000], ["1 ↔ 4", -6000], ["2 ↔ 3", -6000], ["2 ↔ 4", -3000], ["3 ↔ 4", "same major, pointless"]];
  const steps = [
    () => { draw([0, 0, 1, 1], [1, 1, 1, 1]); cost.innerHTML = "cost: <em>6,000</em>"; tab.innerHTML = ""; tabu.innerHTML = '<p class="sm">empty for now</p>'; cap.textContent = "Two pairs of classmates sit side by side: 3 × 1000 each."; },
    () => { tab.innerHTML = rows.map(r => typeof r[1] === "string" ? `<tr style="opacity:.45"><td>swap ${r[0]}</td><td style="font-family:var(--text)">${r[1]}</td></tr>` : `<tr><td>swap ${r[0]}</td><td>Δ = ${faN(r[1])}</td></tr>`).join(""); cap.textContent = "Score every swap: compute Δ for each one."; },
    () => { $$("tr", tab)[3].classList.add("pick"); cap.textContent = "Best move: swap seats 2 and 3. Swapping 1 and 4 is just as good; we pick one."; },
    () => { draw([0, 1, 0, 1], [0, 0, 0, 0]); cost.innerHTML = "cost: <em>0</em>"; cost.classList.add("ok"); tabu.innerHTML = `<div class="q" style="min-height:0;flex-direction:column;align-items:stretch"><div class="it new">CS ✗ seat 2<small>for 3 steps</small></div><div class="it new">EE ✗ seat 3<small>for 3 steps</small></div></div>`; cap.textContent = "Done. Now these two can't go back to their old seats for a few steps."; }
  ];
  let k = 0;
  const go = () => { if (k % 4 === 0) cost.classList.remove("ok"); steps[k % 4](); dots.forEach((d, i) => d.classList.toggle("on", i === k % 4)); k++; };
  if (!ctx.live) { steps.forEach(f => f()); dots.forEach((d, i) => d.classList.toggle("on", i === 3)); return; }
  go(); ctx.every(3000, go);
};

/* tabu list as a queue */
W.queue = (el, o, ctx) => {
  el.innerHTML = `<div class="qcap"><span>← newest</span><span data-it></span><span>oldest →</span></div><div class="q" data-q></div>`;
  const q = $("[data-q]", el), itEl = $("[data-it]", el);
  const names = ["Ali", "Sara", "Reza", "Mina", "Nima", "Zahra", "Omid", "Parisa"], seatsN = [12, 3, 47, 8, 25, 60, 31, 19];
  let it = 0, items = [], n = 0;
  const render = () => {
    q.innerHTML = items.map((x, i) => `<div class="it${x.fresh ? " new" : ""}${x.left === 1 ? " last" : ""}"><span>${x.name} ✗ seat ${x.seat}</span><small>${x.left === 1 ? "free next step" : x.left + " steps left"}</small></div>`).join("");
    items.forEach(x => x.fresh = false); itEl.textContent = "step " + it;
  };
  const tick = () => {
    it++; items.forEach(x => x.left--); items = items.filter(x => x.left > 0);
    items.unshift({ name: names[n % 8], seat: seatsN[n % 8], left: 5, fresh: true }); n++;
    render();
  };
  for (let i = 0; i < 4; i++) tick();
  if (ctx.live) ctx.every(1500, tick);
};

/* weighted graph of a 3x4 hall */
W.graph = (el, o, ctx) => {
  const M = [[0, 1, 0, 2], [1, 0, 2, 3], [3, 2, 2, 0]], R = 3, C = 4, X = c => 80 + c * 190, Y = r => 70 + r * 175;
  let e = "", nds = "", lab = "";
  const ed = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const rr = r + dr, cc = c + dc; if (rr >= R || cc < 0 || cc >= C) continue;
    const w = dr === 0 ? 3 : dc === 0 ? 2 : 1; ed.push({ r, c, rr, cc, w, bad: M[r][c] === M[rr][cc] });
  }
  ed.forEach((g, i) => {
    e += `<line class="ge${g.bad ? " bad" : ""}" pathLength="1" x1="${X(g.c)}" y1="${Y(g.r)}" x2="${X(g.cc)}" y2="${Y(g.rr)}" stroke-width="${[0, 4, 7, 10][g.w]}" style="--i:${i}"/>`;
    if (g.w > 1) lab += txt((X(g.c) + X(g.cc)) / 2 + (g.w === 2 ? 22 : 0), (Y(g.r) + Y(g.rr)) / 2 + (g.w === 3 ? -14 : 8), fa(g.w), { "font-size": 22, "font-weight": 700, fill: "#6E80A3" });
  });
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) nds += `<circle cx="${X(c)}" cy="${Y(r)}" r="44" fill="${MC[M[r][c]]}" stroke="#fff" stroke-width="5"/>` + txt(X(c), Y(r) + 9, E.MAJORS[M[r][c]], { "font-size": 26, "font-weight": 700, "font-family": "JetBrains Mono", fill: "#0D1A3A" });
  el.innerHTML = `<svg viewBox="0 0 720 470" style="width:760px;height:auto;display:block"><style>.ge{stroke:#B9C8EA;stroke-linecap:round;stroke-dasharray:1;animation:draw .6s ease-out both;animation-delay:calc(var(--i)*60ms + 200ms);transition:stroke .5s}.ge.bad.on{stroke:#E5484D}</style>${e}${lab}${nds}</svg>`;
  const red = () => $$(".ge.bad", el).forEach(l => l.classList.add("on"));
  if (ctx.live) ctx.after(2600, red); else red();
};

/* why H = 1000 */
W.scale = (el, o, ctx) => {
  const h = new E.Hall(8, 10, E.makeClass({ seed: 1 }));
  let soft = 0; for (let p = 0; p < h.S; p++) for (let i = 1; i < h.rg[p].length; i += 2) soft += h.rg[p][i];
  soft /= 2;
  el.innerHTML = `<div class="bars">
   <div class="b" style="grid-template-columns:520px 1fr 170px"><span>Smallest hard violation (one diagonal pair)</span><i style="--i:0;width:100%;background:var(--coral)"></i><strong>${faN(1000)}</strong></div>
   <div class="b" style="grid-template-columns:520px 1fr 170px"><span>Every soft violation in the hall, combined</span><i style="--i:1;width:${soft / 10}%;background:var(--amber)"></i><strong>≈ ${faN(soft)}</strong></div></div>`;
};

/* worked example: six seats */
W.calc = (el, o, ctx) => {
  const L = [[0, 0, 1], [1, 0, 2]], u = 200, hh = 140, gp = 34, X = c => c * (u + gp), Y = r => r * (hh + gp);
  const cx = c => X(c) + u / 2, cy = r => Y(r) + hh / 2;
  const pairs = [[[0, 0], [0, 1], 3, "side by side", "+3,000"], [[0, 1], [1, 1], 2, "front / back", "+2,000"], [[0, 0], [1, 1], 1, "diagonal", "+1,000"]];
  el.innerHTML = `<div class="row mid" style="gap:90px">
   <div style="position:relative;width:${3 * u + 2 * gp}px;height:${2 * hh + gp}px" data-g>
    ${L.flatMap((row, r) => row.map((m, c) => `<span class="m" style="position:absolute;left:${X(c)}px;top:${Y(r)}px;width:${u}px;height:${hh}px;border-radius:18px;display:grid;place-items:center;font:700 36px var(--mono);background:${MC[m]};box-shadow:inset 0 -8px 0 rgba(0,0,0,.13)">${E.MAJORS[m]}</span>`)).join("")}
    <svg width="${3 * u + 2 * gp}" height="${2 * hh + gp}" style="position:absolute;inset:0;overflow:visible" data-s></svg></div>
   <div class="col grow" data-sum style="gap:18px"></div></div>`;
  const S = $("[data-s]", el), sum = $("[data-sum]", el);
  const show = n => {
    S.innerHTML = pairs.slice(0, n).map(p => `<line x1="${cx(p[0][1])}" y1="${cy(p[0][0])}" x2="${cx(p[1][1])}" y2="${cy(p[1][0])}" stroke="#E5484D" stroke-width="${[0, 6, 9, 12][p[2]]}" stroke-linecap="round" opacity=".9"/>`).join("");
    sum.innerHTML = pairs.slice(0, n).map(p => `<p class="txt rise"><bdi dir="ltr" class="bad" style="font:800 44px var(--head)">${p[4]}</bdi> &nbsp; ${p[3]} (weight ${p[2]} × 1000)</p>`).join("") +
      (n === 3 ? `<p class="big rise" style="font-size:86px">= 6,000</p><p class="sm rise">The other majors don't touch each other, so nothing else is added.</p>` : "");
  };
  if (!ctx.live) { show(3); return; }
  let k = 0; show(0); ctx.every(1800, () => { k = (k + 1) % 6; show(Math.min(k, 3)); });
};

/* delta neighbourhood glow */
W.delta = (el, o, ctx) => {
  const R = 8, C = 10, cnt = el.closest(".s").querySelector("[data-dcount]");
  el.className = "dg"; el.innerHTML = Array.from({ length: R * C }, (_, i) => `<i style="background:${MC[(i * 7 + (i / 10 | 0) * 3) % 5]}"></i>`).join("");
  const cells = $$("i", el);
  const near = (p, q) => { const dr = Math.abs((p / C | 0) - (q / C | 0)), dc = Math.abs(p % C - q % C); return Math.max(dr, dc) <= 1 || (dr === 0 && dc === 2) || (dc === 0 && dr === 2); };
  const go = () => {
    let a = Math.floor(Math.random() * 80), b; do b = Math.floor(Math.random() * 80); while (Math.abs(a - b) < 14);
    let n = 0; cells.forEach((c, i) => { const z = near(i, a) || near(i, b); c.classList.toggle("z", z); c.classList.toggle("sw", i === a || i === b); if (z) n++; });
    if (cnt) cnt.innerHTML = `this time only <em style="color:var(--blue)">${n}</em> of 80 seats`;
  };
  go(); ctx.every(2000, go);
};

/* tabu matrix student x seat */
W.tmat = (el, o, ctx) => {
  const names = ["Ali", "Sara", "Reza", "Mina", "Nima", "Zahra", "Omid"], S = 10;
  el.innerHTML = `<div class="tm" style="grid-template-columns:100px repeat(${S},58px)"><b style="font-size:18px;color:var(--muted)">seat →</b>${Array.from({ length: S }, (_, j) => `<span class="hd2">${j + 1}</span>`).join("")}${names.map((n, i) => `<b>${n}</b>` + Array.from({ length: S }, (_, j) => `<span data-c="${i * S + j}"></span>`).join("")).join("")}</div>`;
  const T = new Array(names.length * S).fill(0), cells = {};
  $$("[data-c]", el).forEach(c => cells[c.dataset.c] = c);
  const draw = () => T.forEach((v, i) => { const c = cells[i]; c.textContent = v ? fa(v) : ""; c.style.background = v ? `rgba(36,87,230,${.25 + v / 9})` : "#EEF2FB"; });
  const tick = () => {
    for (let i = 0; i < T.length; i++) if (T[i]) T[i]--;
    for (let k = 0; k < 2; k++) { const i = Math.floor(Math.random() * T.length); if (!T[i]) T[i] = 5 + Math.floor(Math.random() * 3); }
    draw();
  };
  for (let i = 0; i < 4; i++) tick();
  ctx.every(1000, tick);
};

/* candidates per step, from the reference run */
W.cand = el => {
  el.innerHTML = "";
  const n = 120, v = D.ref.cand.slice(1, n + 1), mx = Math.max(...v), z = D.ref.hardZeroAt;
  const F = frame(el, 1060, 560);
  const X = i => F.p.l + i / (n - 1) * F.iw, Y = y => F.p.t + F.ih - y / mx * F.ih;
  const pts = v.map((y, i) => [X(i), Y(y)]);
  let g = "";
  for (let k = 0; k <= mx; k += 20) g += `<line class="gl" x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${Y(k)}" y2="${Y(k)}"/>` + txt(F.p.l - 18, Y(k) + 8, k, { "text-anchor": "end" });
  g += `<polygon points="${pts.map(p => p.join(",")).join(" ")} ${X(n - 1)},${Y(0)} ${X(0)},${Y(0)}" fill="#DCE6FF"/>` + poly(pts, "ln bst drawn");
  g += `<line x1="${X(z - 1)}" x2="${X(z - 1)}" y1="${F.p.t}" y2="${Y(0)}" stroke="#109A55" stroke-width="4" stroke-dasharray="10 8"/>` + txt(X(z - 1) + 14, F.p.t + 30, `step ${z}: zero hard violations`, { "text-anchor": "start", class: "lbl", fill: "#109A55" });
  for (const k of [1, 30, 60, 90, 120]) g += txt(X(k - 1), F.h - 30, k);
  g += txt(F.p.l + F.iw / 2, F.h, "step", { class: "ax" });
  F.s.innerHTML = g;
};

/* three starting layouts */
W.starts = (el, o, ctx) => {
  const kinds = [["id", "By student ID", "the usual way"], ["random", "Random", "a lottery!"], ["greedy", "Greedy", "each person takes the cheapest free seat"]];
  el.innerHTML = `<div class="row" style="gap:34px;align-items:stretch">${kinds.map((k, i) => `<div class="card grow rise" style="--i:${i + 2};align-items:center"><h3>${k[1]}</h3><p class="sm">${k[2]}</p><div data-h="${k[0]}"></div><p class="stat" data-n></p></div>`).join("")}</div>`;
  $$("[data-h]", el).forEach(d => {
    const hv = new HallView(d, { seed: 7, start: d.dataset.h, w: 470, links: 1 });
    const t = hv.h.total(), st = d.parentNode.querySelector("[data-n]");
    st.innerHTML = `hard violations: <em>${t.hard}</em>`; st.classList.toggle("ok", !t.hard);
  });
};

/* the lab */
W.lab = (el, o, ctx) => {
  el.innerHTML = `<div class="lab">
   <div class="cv-v" style="padding:22px 26px 18px"><div class="board">board · proctor</div><div data-h></div></div>
   <div class="col grow" style="gap:18px">
    <div class="ctl"><button class="pri" data-run>▶ Run</button><button data-step>Step</button><button data-new>New class</button>
     <select data-start aria-label="Starting layout"><option value="id">Start: by ID</option><option value="random">Start: random</option><option value="greedy">Start: greedy</option></select></div>
    <div class="ctl" style="gap:28px"><label>Tenure <input type="range" min="0" max="30" value="12" data-ten><strong data-tv>12</strong></label>
     <label>Speed <input type="range" min="1" max="6" value="3" data-sp></label>
     <label><input type="checkbox" data-heat style="width:24px;height:24px;accent-color:var(--blue)"> Risk map</label></div>
    <div class="kv"><div><small>Step</small><strong data-k="it">0</strong></div><div><small>Hard</small><strong data-k="hard" class="bad">0</strong></div><div><small>Soft</small><strong data-k="soft">0</strong></div><div><small>Cost</small><strong data-k="cost">0</strong></div><div><small>Best</small><strong data-k="best" style="color:var(--blue)">0</strong></div></div>
    <p class="sm" data-status style="margin:-6px 0 0">Press Run. It stops by itself when it has nothing left to gain.</p>
    <div class="card" style="padding:16px 20px;gap:6px"><p class="sm">Cost over time (log scale)</p><svg data-ch viewBox="0 0 700 200" style="width:100%;height:auto;display:block"></svg></div>
    <div class="card" style="padding:16px 20px;gap:6px"><p class="sm">Last 120 moves: <span class="good">green</span> better, <span class="bad">red</span> worse, grey no change</p><div class="strip" data-strip style="height:56px"></div></div>
   </div></div>`;
  const q = s => $(s, el), hvEl = q("[data-h]");
  let hv, seed = 7, running = false, curH = [], bestH = [], kinds = [], lastBest = 0, finished = false;
  const STALL = 500, LIMIT = 6000;
  const status = (t, cls) => { const p = q("[data-status]"); p.textContent = t; p.className = "sm " + (cls || ""); };
  const mkHall = () => { hv = new HallView(hvEl, { seed, start: q("[data-start]").value, w: 800, links: 1, tenure: +q("[data-ten]").value, heat: q("[data-heat]").checked }); curH = []; bestH = []; kinds = []; lastBest = 0; finished = false; status("Press Run. It stops by itself when it has nothing left to gain."); const c = hv.h.total().cost; curH.push(c); bestH.push(c); stats(); chart(); };
  const stats = () => {
    const t = hv.h.total(), it = hv.ts ? hv.ts.it : 0, best = hv.ts ? hv.ts.best : t.cost;
    const set = (k, v) => q(`[data-k="${k}"]`).textContent = v;
    set("it", fa(it)); set("hard", fa(t.hard)); set("soft", fa(t.soft)); set("cost", faN(t.cost)); set("best", faN(best));
    q('[data-k="hard"]').className = t.hard ? "bad" : "good";
  };
  const chart = () => {
    const s = q("[data-ch]"), n = curH.length, from = Math.max(0, n - 600), a = curH.slice(from), b = bestH.slice(from);
    const mx = Math.max(lg(Math.max(...curH)), 1), X = i => 10 + i / Math.max(1, a.length - 1) * 680, Y = v => 190 - lg(v) / mx * 180;
    const P = arr => arr.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
    s.innerHTML = `<line x1="10" x2="690" y1="190" y2="190" stroke="#E1E8F5"/><polyline points="${P(a)}" fill="none" stroke="#A7B5D6" stroke-width="2"/><polyline points="${P(b)}" fill="none" stroke="#2457E6" stroke-width="4"/>`;
    q("[data-strip]").innerHTML = kinds.slice(-120).map(k => `<i class="${k > 0 ? "u" : k < 0 ? "dn" : "fl"}"></i>`).join("");
  };
  /* one step; returns false when the search should stop */
  const one = anim => {
    if (finished) return false;
    const before = hv.ts ? hv.ts.best : Infinity, mv = hv.step(anim), t = hv.ts;
    if (mv.a >= 0) { curH.push(t.cur); bestH.push(t.best); kinds.push(mv.d < 0 ? 1 : mv.d > 0 ? -1 : 0); }
    if (t.best < before - 1e-9) lastBest = t.it;
    const why = mv.a < 0 ? "no allowed move left" : t.best === 0 ? "a perfect layout (cost 0)"
      : t.best < E.H && t.it - lastBest >= STALL ? `no new best for ${STALL} steps, with zero hard violations`
      : t.it >= LIMIT ? `the ${faN(LIMIT)}-step limit` : null;
    if (why) { finished = true; status(`Done after ${faN(t.it)} steps: ${why}. Best cost ${faN(t.best)}.`, t.best < E.H ? "good" : "bad"); }
    else if (running) status(`Running… step ${faN(t.it)}`);
    return !why;
  };
  const runBtn = q("[data-run]");
  const setRun = v => { running = v; runBtn.textContent = v ? "⏸ Pause" : finished ? "↻ Run again" : "▶ Run"; };
  mkHall();
  if (!ctx.live) { hv.finish(400); stats(); return; }
  const SP = [[400, 1], [200, 1], [100, 1], [50, 1], [50, 4], [50, 12]];
  let acc = 0;
  ctx.every(50, () => {
    if (!running) return;
    const [ms, k] = SP[+q("[data-sp]").value - 1]; acc += 50; if (acc < ms) return; acc = 0;
    for (let i = 0; i < k; i++) if (!one(ms >= 100)) { setRun(false); break; }
    stats(); chart();
  });
  el.addEventListener("click", e => e.stopPropagation());
  runBtn.onclick = () => { if (finished) mkHall(); setRun(!running); };
  q("[data-step]").onclick = () => { setRun(false); one(true); stats(); chart(); };
  q("[data-new]").onclick = () => { setRun(false); seed++; mkHall(); };
  q("[data-start]").onchange = () => { setRun(false); mkHall(); };
  q("[data-ten]").oninput = e => { q("[data-tv]").textContent = fa(e.target.value); setRun(false); mkHall(); };
  q("[data-heat]").onchange = e => { hv.heat = e.target.checked; hv.draw(); };
};

/* cost chart of the reference run, with a zoom inset */
W.costchart = el => {
  el.innerHTML = "";
  const cur = D.ref.cur, best = D.ref.best, n = cur.length, F = frame(el, 1680, 560, { l: 110, b: 60 });
  const mx = lg(Math.max(...cur)), X = i => F.p.l + i / (n - 1) * F.iw, Y = v => F.p.t + F.ih - lg(v) / mx * F.ih;
  let g = "";
  for (const v of [0, 10, 100, 1000, 10000, 100000]) g += `<line class="gl" x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${Y(v)}" y2="${Y(v)}"/>` + txt(F.p.l - 16, Y(v) + 8, faN(v), { "text-anchor": "end" });
  g += poly(cur.map((v, i) => [X(i), Y(v)]), "ln cur drawn") + poly(best.map((v, i) => [X(i), Y(v)]), "ln bst drawn");
  D.ref.kick.forEach(k => g += `<line x1="${X(k)}" x2="${X(k)}" y1="${F.p.t}" y2="${F.p.t + 26}" stroke="#6D53E0" stroke-width="5"/>`);
  D.ref.asp.forEach(k => g += `<circle cx="${X(k)}" cy="${Y(best[k])}" r="9" fill="#109A55"/>`);
  for (const k of [0, 1000, 2000, 3000, 4000, 5000, 6000]) g += txt(X(k), F.h - 16, faN(k));
  /* inset: first 60 steps */
  const ix = 1060, iy = 70, iw = 520, ih = 250, m = 60, IX = i => ix + i / m * iw, IY = v => iy + ih - lg(v) / mx * ih;
  g += `<rect x="${ix - 20}" y="${iy - 46}" width="${iw + 40}" height="${ih + 100}" rx="18" fill="#fff" stroke="#D8E1F3"/>` + txt(ix + iw / 2, iy - 14, "zoom: first 60 steps", { class: "lbl" });
  g += poly(cur.slice(0, m + 1).map((v, i) => [IX(i), IY(v)]), "ln cur drawn") + poly(best.slice(0, m + 1).map((v, i) => [IX(i), IY(v)]), "ln bst drawn");
  const z = D.ref.hardZeroAt;
  g += `<line x1="${IX(z)}" x2="${IX(z)}" y1="${iy}" y2="${iy + ih}" stroke="#109A55" stroke-width="3" stroke-dasharray="8 6"/>` + txt(IX(z) + 10, iy + ih - 70, `step ${z}: zero hard violations`, { "text-anchor": "start", fill: "#109A55", "font-weight": 700, "font-size": 22 });
  g += txt(IX(0), iy + ih + 34, 0, { "font-size": 20 }) + txt(IX(m), iy + ih + 34, m, { "font-size": 20 });
  F.s.innerHTML = g;
};

/* move strip and shares */
W.moves = el => {
  const k = D.ref.kind.slice(1, 241), s = D.ref.share, tot = s.better + s.worse + s.flat, pc = v => Math.round(v / tot * 100) + "%";
  el.innerHTML = `<div class="card fade" style="--i:2;padding:24px 28px"><p class="sm">First 240 moves of that run</p><div class="strip" style="height:150px;gap:3px">${k.map((x, i) => `<i class="${x > 0 ? "u" : x < 0 ? "dn" : "fl"}" style="animation:growY .4s both;animation-delay:${i * 6}ms;transform-origin:bottom"></i>`).join("")}</div></div>
   <div class="row" style="align-items:stretch">
    <div class="card grow rise" style="--i:3"><p class="big" style="color:var(--green)">${pc(s.better)}</p><h3>improved</h3></div>
    <div class="card grow rise" style="--i:4"><p class="big" style="color:var(--coral)">${pc(s.worse)}</p><h3>worse on purpose</h3></div>
    <div class="card grow rise" style="--i:5"><p class="big" style="color:#8D9BB8">${pc(s.flat)}</p><h3>no change in cost</h3></div>
   </div><p class="txt fade" style="--i:6">${faN(tot)} steps in total. Local search would only accept the green ones and stop right at the start.</p>`;
};

/* heatmap before / after */
W.heat = el => {
  el.innerHTML = `<div class="row" style="gap:40px;justify-content:center">
   <div class="col mid"><h3>Before: by student ID</h3><div class="cv-v" style="padding:22px"><div class="board">board · proctor</div><div data-a></div></div><p class="stat" data-sa></p></div>
   <div class="col mid"><h3>After: Tabu Search</h3><div class="cv-v" style="padding:22px"><div class="board">board · proctor</div><div data-b></div></div><p class="stat ok" data-sb></p></div>
   <div class="col cen" style="gap:12px;align-self:center"><div style="width:34px;height:300px;border-radius:12px;background:linear-gradient(#E5484D,#F59E4B,#FFE08A,#CDEEDC)"></div></div>
   </div><div class="legend" style="justify-content:center"><span>green: safe</span><span>yellow: low risk</span><span>red: high risk</span></div>`;
  const a = new HallView($("[data-a]", el), { seed: 7, start: "id", w: 640, heat: true });
  const b = new HallView($("[data-b]", el), { seed: 7, start: "id", w: 640, heat: true });
  new E.Tabu(b.h, { seed: 7 }).run(1500); b.draw();
  $("[data-sa]", el).innerHTML = `cost: <em>${faN(a.h.total().cost)}</em>`;
  $("[data-sb]", el).innerHTML = `cost: <em>${faN(b.h.total().cost)}</em>`;
};

/* method comparison */
W.compare = el => {
  const c = D.compare, mx = c.id, zs = D.hardZero;
  const rows = [["By student ID", c.id, "#B7C6E8"], ["Random", c.random, "var(--amber)"], ["Greedy", c.greedy, "var(--cyan)"], ["Tabu Search", c.tabu, "var(--green)"]];
  el.innerHTML = `<p class="txt rise" style="--i:2;margin-bottom:26px">Average hard violations over 10 classes of 64 students:</p><div class="bars">${rows.map((r, i) => `<div class="b" style="grid-template-columns:330px 1fr 190px"><span>${r[0]}</span><i style="--i:${i};width:${Math.max(.8, r[1] / mx * 100)}%;background:${r[2]}"></i><strong>${r[1] ? faN(r[1], 1) : "0 ✓"}</strong></div>`).join("")}</div>
   <div class="row" style="margin-top:40px;align-items:stretch"><div class="card grow rise" style="--i:6"><p class="d">Tabu Search hit zero in <b>all 10 classes</b>, after <b>${Math.min(...zs)}</b> to <b>${Math.max(...zs)}</b> steps.</p></div>
   <div class="card grow rise" style="--i:7"><p class="d">Time: greedy under 1 ms; Tabu Search about <b>${faN(D.times.tabu / 1000, 1)}</b> s for all 6,000 steps.</p></div></div>`;
};

/* tenure sweep */
W.sweep = el => {
  el.innerHTML = "";
  const sw = D.sweep, F = frame(el, 1060, 600, { l: 90, b: 90, t: 80 }), n = sw.length, bw = F.iw / n * .6;
  const X = i => F.p.l + (i + .5) * F.iw / n, Y = v => F.p.t + F.ih - v / 6 * F.ih;
  let g = "";
  for (let v = 0; v <= 6; v += 2) g += `<line class="gl" x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${Y(v)}" y2="${Y(v)}"/>` + txt(F.p.l - 18, Y(v) + 8, v, { "text-anchor": "end" });
  sw.forEach((d, i) => {
    const col = d.solved === 6 ? "#109A55" : d.solved > 3 ? "#E2940A" : "#E5484D";
    g += `<rect x="${X(i) - bw / 2}" y="${Y(d.solved)}" width="${bw}" height="${Y(0) - Y(d.solved)}" rx="10" fill="${col}" style="transform-origin:${X(i)}px ${Y(0)}px;animation:growY .8s cubic-bezier(.2,.7,.2,1) both;animation-delay:${200 + i * 120}ms"/>`;
    g += txt(X(i), Y(d.solved) - 14, d.solved + " / 6", { "font-weight": 700, fill: "#0D1A3A" }) + txt(X(i), F.h - 50, d.t, { "font-weight": 700, "font-size": 26, fill: d.t === 12 ? "#2457E6" : "#3A4A6F" });
  });
  g += txt(F.p.l + F.iw / 2, F.h - 6, "tenure", { class: "ax" }) + txt(X(4), Y(6) - 50, "our pick ↓", { class: "lbl", fill: "#2457E6" });
  F.s.innerHTML = g;
};

/* difficulty curve */
W.diff = el => {
  el.innerHTML = "";
  const df = D.diff, F = frame(el, 1140, 580, { l: 90, b: 90, r: 120 }), mx = Math.max(...df.map(d => d.random));
  const X = k => F.p.l + (k - .2) / .6 * F.iw, Y = v => F.p.t + F.ih - v / mx * F.ih;
  let g = `<rect x="${X(.3125)}" y="${F.p.t}" width="${X(.8) - X(.3125)}" height="${F.ih}" fill="#FDECEC"/>` + txt((X(.3125) + X(.8)) / 2, F.p.t + 34, "no perfect layout exists", { class: "lbl", fill: "#E5484D" });
  for (let v = 0; v <= mx; v += 50) g += `<line class="gl" x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${Y(v)}" y2="${Y(v)}"/>` + txt(F.p.l - 18, Y(v) + 8, v, { "text-anchor": "end" });
  const L = [["random", "#E2940A", "random"], ["greedy", "#0B9DAE", "greedy"], ["tabu", "#2457E6", "tabu"]];
  L.forEach(([k, c, name]) => {
    const pts = df.map(d => [X(d.skew), Y(d[k])]);
    g += poly(pts, "ln drawn", `stroke="${c}" stroke-width="${k === "tabu" ? 6 : 4}" fill="none"`) + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="6" fill="${c}"/>`).join("");
    const lp = pts[pts.length - 1], dy = { random: 8, greedy: -10, tabu: 30 }[k]; g += txt(lp[0] + 16, lp[1] + dy, name, { "text-anchor": "start", fill: c, "font-weight": 700 });
  });
  g += `<line x1="${X(.3125)}" x2="${X(.3125)}" y1="${F.p.t}" y2="${F.p.t + F.ih}" stroke="#E5484D" stroke-width="3" stroke-dasharray="10 8"/>` + txt(X(.3125), F.p.t + F.ih + 36, "31%", { fill: "#E5484D", "font-weight": 800 });
  for (const k of [.2, .4, .5, .6, .7, .8]) g += txt(X(k), F.h - 50, Math.round(k * 100) + "%");
  g += txt(F.p.l + F.iw / 2, F.h - 8, "share of the largest major", { class: "ax" }) + txt(30, F.p.t + F.ih / 2, "hard penalty ÷ 1000", { class: "ax", transform: `rotate(-90 30 ${F.p.t + F.ih / 2})` });
  F.s.innerHTML = g;
};
W.checker = el => {
  let d = 0; el.innerHTML = `<div class="chk">${Array.from({ length: 80 }, (_, i) => { const on = (i / 10 | 0) % 2 === 0 && i % 2 === 0; return `<i class="${on ? "on" : ""}" style="--d:${on ? d++ : 0}"></i>`; }).join("")}</div>`;
};

/* code call flow */
W.callflow = (el, o, ctx) => {
  el.innerHTML = "";
  const C = { main: ["#EEE9FF", "#8E79E8"], model: ["#E3ECFF", "#6C96FF"], greedy: ["#DFF5EA", "#4BC487"], tabu: ["#FFF1D9", "#F0B44C"], cost: ["#FFE4E6", "#F07F84"] };
  const N = {
    main: { x: 1530, y: 70, t: "main()", ltr: 1, w: 260, c: C.main },
    mk: { x: 1200, y: 70, t: "make_class()", ltr: 1, w: 290, c: C.model },
    init: { x: 860, y: 70, t: "greedy()", ltr: 1, w: 260, c: C.greedy },
    ts: { x: 520, y: 70, t: "tabu_search()", ltr: 1, w: 300, c: C.tabu },
    rep: { x: 170, y: 70, t: "report()", ltr: 1, w: 260, c: C.main },
    bm: { x: 800, y: 300, t: "best_move()", ltr: 1, w: 280, c: C.tabu },
    fb: { x: 500, y: 300, t: "forbid()", ltr: 1, w: 240, c: C.tabu },
    sw: { x: 220, y: 300, t: "swap", ltr: 1, w: 220, c: C.tabu },
    cf: { x: 880, y: 480, t: "conflicted_seats()", ltr: 1, w: 330, fs: 22, c: C.tabu },
    dl: { x: 560, y: 480, t: "delta()", ltr: 1, w: 220, c: C.cost },
    it: { x: 300, y: 480, t: "is_tabu()", ltr: 1, w: 240, c: C.tabu },
    sh: { x: 220, y: 610, t: "shake()", ltr: 1, w: 220, c: C.tabu }
  };
  const Ed = [
    { p: [[1400, 70], [1350, 70]] }, { p: [[1055, 70], [995, 70]] }, { p: [[730, 70], [675, 70]] }, { p: [[370, 70], [305, 70]] },
    { p: [[520, 106], [520, 180], [800, 180], [800, 262]] },
    { p: [[660, 300], [625, 300]] }, { p: [[380, 300], [335, 300]] },
    { p: [[880, 336], [880, 442]], dash: 1 }, { p: [[760, 336], [600, 442]], dash: 1 }, { p: [[720, 336], [340, 442]], dash: 1 },
    { p: [[220, 336], [220, 572]], l: [300, 560, "if stuck"] },
    { p: [[110, 300], [70, 300], [70, 220], [940, 220], [940, 262]], l: [500, 208, "next step"] }
  ];
  const pre = `<rect x="630" y="160" width="1010" height="500" rx="26" fill="#F7F9FE" stroke="#D8E1F3" stroke-width="3" stroke-dasharray="12 10"/>` + txt(1120, 690, "main loop: every step, up to 6,000 times", { class: "lb" }) +
    [["main.py", C.main], ["model.py", C.model], ["greedy.py", C.greedy], ["tabu.py", C.tabu], ["cost.py", C.cost]].map((f, i) => `<rect x="120" y="${250 + i * 76}" width="44" height="44" rx="10" fill="${f[1][0]}" stroke="${f[1][1]}" stroke-width="3"/>` + txt(184, 281 + i * 76, f[0], { "text-anchor": "start", "font-family": "JetBrains Mono", "font-size": 26, fill: "#0D1A3A" })).join("");
  flowchart(el, N, Ed, ["main", "mk", "init", "ts", "bm", "cf", "dl", "it", "bm", "fb", "sw", "bm", "cf", "dl", "it", "fb", "sw", "sh", "rep"], ctx, { id: "c", h: 720, pre, ms: 1000, mirror: 1 });
};

/* terminal */
W.term = (el, o, ctx) => {
  const r = D.ref, row = i => "| " + r.final.slice(i * 10, i * 10 + 10).reverse().map(m => m < 0 ? "__" : E.MAJORS[m]).join(" | ") + " |";
  const pad = (s, n) => s + " ".repeat(Math.max(1, n - s.length));
  const fmt = v => Math.round(v).toLocaleString("en-US");
  const out = [
    ["dim", "loading 64 students, hall 8 x 10, seed 7"],
    ["", pad("start  (by student id)", 28) + pad("hard " + r.start.hard, 11) + "cost " + fmt(r.start.cost)],
    ["", pad("iter " + r.hardZeroAt, 28) + pad("hard 0", 11) + "cost " + fmt(r.best[r.hardZeroAt])],
    ["", pad("iter " + r.iters, 28) + pad("hard 0", 11) + "cost " + fmt(r.end.cost)],
    ["", ""], ["dim", "front of the hall:"], ["", row(0)], ["", row(1)], ["", row(2)], ["", ""],
    ["ok", "saved  seating.csv  cost.png"]
  ];
  const cmd = "python main.py --rows 8 --cols 10 --students 64 --seed 7";
  el.className = "term";
  if (!ctx.live) { el.innerHTML = `<span class="p">$</span> ${cmd}\n` + out.map(l => `<span class="${l[0]}">${l[1]}</span>`).join("\n"); return; }
  let i = 0, j = 0;
  const draw = c => { el.innerHTML = `<span class="p">$</span> ${cmd.slice(0, i)}${j ? "\n" + out.slice(0, j).map(l => `<span class="${l[0]}">${l[1]}</span>`).join("\n") : ""}${c ? '<span class="cur"></span>' : ""}`; };
  draw(1);
  ctx.every(35, () => { if (i < cmd.length) { i++; draw(1); } });
  ctx.after(35 * cmd.length + 500, () => { ctx.every(380, () => { if (j < out.length) { j++; draw(j < out.length); } }); });
};

/* ---------- Part 3: the comparison ---------- */
const AL = {
  bfs: { n: "BFS", c: "#8C9AB6", fam: "exact", d: "Fills seats one by one, level by level. Keeps the whole frontier in memory; finishing proves the optimum." },
  dfs: { n: "DFS", c: "#6D53E0", fam: "exact", d: "Same tree, depth first, backtracking on hard rules and pruning anything costlier than the best (branch and bound)." },
  greedy: { n: "Greedy", c: "#0B9DAE", fam: "constructive", d: "Flagged students first, then each student takes the cheapest free seat. One pass, never undoes a choice." },
  hc: { n: "Hill climbing", c: "#E2940A", fam: "local search", d: "Same swaps and candidate list as TS, but only improving moves. Restarts from a random layout when stuck." },
  sa: { n: "Simulated annealing", c: "#E5484D", fam: "local search", d: "One random swap at a time; a worse one is accepted with probability e^(−Δ/T), while T cools from 2000 to 0.3." },
  ga: { n: "Genetic algorithm", c: "#109A55", fam: "population", d: "40 layouts; tournament selection, order crossover, swap mutation, 2 elites kept each generation." },
  ts: { n: "Tabu Search", c: "#2457E6", fam: "local search", d: "Best allowed swap among conflicted seats, tabu tenure 12 + rand(0..6), aspiration, a shake after 400 steps." }
};
const ORDER = ["bfs", "dfs", "greedy", "hc", "sa", "ga", "ts"];
const CT = D.contest;
const cost1 = v => v == null || v === Infinity ? "—" : faN(v, v < 100 && v % 1 ? 1 : 0);

W.contenders = el => {
  const fc = { exact: "violet", constructive: "cyan", "local search": "", population: "green" };
  el.innerHTML = ORDER.map((k, i) => `<div class="card rise" style="--i:${2 + i};border-top:6px solid ${AL[k].c}"><span class="chip ${fc[AL[k].fam]}">${AL[k].fam}</span><h3>${AL[k].n}</h3><p class="d">${AL[k].d}</p></div>`).join("") +
    `<div class="card rise" style="--i:9;background:#F1F5FD"><h3>Four families</h3><p class="d"><b>Exact</b> can prove the optimum. <b>Constructive</b> builds once. <b>Local search</b> improves one layout. <b>Population</b> evolves many.</p></div>`;
};

W.scaletab = el => {
  const sci = x => `10<sup>${faN(x, x % 1 ? 1 : 0)}</sup>`;
  const tsTxt = r => r.ts.best >= E.H ? `<span class="no">${Math.round(r.ts.best / E.H)} hard</span>` : `<span class="ok">${cost1(r.ts.best)}</span>`;
  const bfs = r => r.bfs.proven ? `<span class="ok">optimal, cost ${cost1(r.bfs.best)}</span>` : `<span class="no">out of memory</span> at seat ${r.bfs.depth + 1}`;
  const dfs = r => r.dfs.proven ? (r.dfs.best == null ? `<span class="ok">proved: impossible</span>` : `<span class="ok">optimal, cost ${cost1(r.dfs.best)}</span>`)
    : r.dfs.best == null ? `<span class="no">no valid layout</span>` : `best ${cost1(r.dfs.best)}, <span class="no">not proven</span>`;
  const time = r => r.dfs.proven ? `${faN(r.dfs.nodes)} nodes` : `gave up at ${faN(r.dfs.nodes / 1e6)}M`;
  el.innerHTML = `<table class="tbl"><tr><th>Hall</th><th>Students</th><th>Layouts</th><th>BFS, max 1M states</th><th>DFS, max 50M nodes</th><th>DFS work</th><th>Tabu Search cost</th></tr>${CT.scale.map(r =>
    `<tr><td><b>${r.hall}</b></td><td class="n">${r.students}</td><td class="n">${sci(r.layouts)}</td><td>${bfs(r)}</td><td>${dfs(r)}</td><td class="sm">${time(r)}</td><td>${tsTxt(r)}</td></tr>`).join("")}</table>
   <p class="sm" style="margin-top:12px"><b>All numbers are the cost f(x) in penalty points:</b> 0 = perfect, small numbers = only soft penalties (e.g. 2 = two classmates sitting two seats apart), 1000+ = a hard rule is broken. "1 hard" = one hard violation left. "Optimal" = proven best possible.</p>`;
};

W.results = el => {
  const R = CT.runs, mxl = lg(4000);
  const keys = ["ts", "sa", "hc", "ga", "greedy", "dfs", "bfs"];
  el.innerHTML = `<div class="res">${keys.map((k, i) => {
    const r = R[k], dots = r.hard.map(h => `<i class="${h === 0 ? "y" : h == null ? "nn" : ""}"></i>`).join("");
    const val = r.mean == null ? `<span class="no">${k === "bfs" ? `out of memory at seat ${+String(r.extra[0]).match(/\d+/)[0] + 1}` : "no valid layout found"}</span>` : `<strong>${cost1(r.mean)}</strong> <span class="sm">± ${cost1(r.sd)}</span>`;
    const w = r.mean == null ? 0 : Math.max(1.5, lg(r.mean) / mxl * 100);
    return `<div class="rr rise" style="--i:${2 + i}"><span class="nm" style="color:${AL[k].c}">${AL[k].n}</span><span class="dt">${dots}</span><span class="bw"><i style="width:${w}%;background:${AL[k].c}"></i></span><span class="vl">${val}</span><span class="tm2">${r.time ? faN(r.time) + " ms" : ""}</span></div>`;
  }).join("")}</div>
  <div class="row" style="margin-top:6px;gap:40px"><p class="sm"><span class="dk y"></span> class finished with zero hard violations &nbsp; <span class="dk"></span> hard violations left &nbsp; <span class="dk nn"></span> no complete layout</p><p class="sm">Bar: final cost, log scale. Shorter is better. ${faN(CT.budget / 1e6)}M units each.</p></div>`;
};

W.anytime = el => {
  el.innerHTML = "";
  const cp = CT.checkpoints, F = frame(el, 1180, 600, { l: 150, b: 80, r: 170, t: 30 });
  const lx = v => Math.log10(v), x0 = lx(cp[0]), x1 = lx(cp[cp.length - 1]), ymax = lg(250000);
  const X = v => F.p.l + (lx(v) - x0) / (x1 - x0) * F.iw, Y = v => F.p.t + F.ih - lg(v) / ymax * F.ih;
  let g = "";
  for (const v of [0, 10, 100, 1000, 10000, 100000]) g += `<line class="gl" x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${Y(v)}" y2="${Y(v)}"/>` + txt(F.p.l - 16, Y(v) + 8, faN(v), { "text-anchor": "end" });
  for (const v of [1e4, 1e5, 1e6, 1e7]) g += txt(X(v), F.h - 40, `10${["⁴", "⁵", "⁶", "⁷"][Math.log10(v) - 4]}`);
  g += `<line x1="${F.p.l}" x2="${F.w - F.p.r}" y1="${Y(1000)}" y2="${Y(1000)}" stroke="#E5484D" stroke-width="3" stroke-dasharray="10 8"/>`;
  const ends = [];
  for (const k of ["greedy", "ga", "sa", "hc", "ts"]) {
    const cv = CT.runs[k].curve, pts = cp.map((u, i) => [X(u), Y(cv[i])]);
    g += poly(pts, "ln drawn", `stroke="${AL[k].c}" stroke-width="${k === "ts" ? 7 : 4}" fill="none"`);
    ends.push([k, pts[pts.length - 1][1]]);
  }
  ends.sort((a, b) => a[1] - b[1]); let last = -99;
  ends.forEach(([k, y]) => { const yy = Math.max(y + 8, last + 30); last = yy; g += txt(F.w - F.p.r + 14, yy, AL[k].n.replace("Simulated annealing", "Sim. annealing").replace("Genetic algorithm", "Genetic alg."), { "text-anchor": "start", fill: AL[k].c, "font-weight": 800 }); });
  g += txt(F.p.l + F.iw / 2, F.h - 4, "work units spent (log scale)", { class: "ax" }) + txt(26, F.p.t + F.ih / 2, "best cost, mean of 10 classes", { class: "ax", transform: `rotate(-90 26 ${F.p.t + F.ih / 2})` });
  F.s.innerHTML = g;
};

W.succ = el => {
  const keys = ["ts", "sa", "hc", "ga", "dfs", "greedy"], S = CT.succ;
  el.innerHTML = `<table class="tbl sg"><tr><th>Largest major →</th>${S.map(r => `<th style="text-align:center">${Math.round(r.skew * 100)}%</th>`).join("")}</tr>${keys.map((k, i) =>
    `<tr class="rise" style="--i:${2 + i}"><td style="color:${AL[k].c};font-weight:800">${AL[k].n}</td>${S.map(r => { const v = r[k]; return `<td class="cell" style="background:${v === 8 ? "#CDEEDC" : v ? "#FFF1D6" : "#FDECEC"}">${v} / 8</td>`; }).join("")}</tr>`).join("")}</table>`;
};

/* the live race */
W.race = (el, o, ctx) => {
  const A = SeatAlgos, R = 8, C = 10, STEPS = 170;
  el.innerHTML = `<div class="col" style="gap:14px">
   <div class="rctl"><button class="pri" data-go>▶ Start race</button><button data-new>New class</button>
    <select data-b aria-label="Budget"><option value="1000000">Budget: 1M units</option><option value="3000000" selected>Budget: 3M units</option><option value="10000000">Budget: 10M units</option></select>
    <span class="sm" data-msg>Every algorithm gets the same class and the same budget. The race ends when the budget is spent.</span></div>
   <div class="race">${ORDER.map(k => `<div class="ln2" data-l="${k}"><h4>${AL[k].n}<span style="background:${AL[k].c}">${AL[k].fam}</span></h4><div class="mh" style="grid-template-columns:repeat(${C},28px)">${"<i></i>".repeat(R * C)}</div><div class="st2"><span data-s1></span><strong data-s2></strong></div><div class="pb"><i style="background:${AL[k].c}"></i></div></div>`).join("")}
    <div class="ln2"><h4>Best cost so far <span style="background:var(--ink)">log</span></h4><svg data-ch viewBox="0 0 400 268" style="width:100%;height:auto"></svg></div></div></div>`;
  let seed = 7, run = null;
  const q = s => $(s, el);
  const setup = () => {
    const B = +q("[data-b]").value, stu = E.makeClass({ N: 64, seed });
    run = { B, stu, i: 0, done: false, hist: {}, rs: {} };
    ORDER.forEach(k => { run.rs[k] = A.start(k, stu, R, C, { seed, budget: B }); run.hist[k] = []; });
    $$(".rank", el).forEach(e => e.remove());
    draw();
  };
  const lane = k => {
    const r = run.rs[k], L = q(`[data-l="${k}"]`), cells = $$(".mh i", L), h = r.h;
    for (let p = 0; p < h.S; p++) {
      const s = h.occ[p];
      cells[p].style.background = s < 0 ? "#EEF2FB" : MC[h.stu[s].m];
      cells[p].className = s >= 0 && h.hardAt(p) > 0 ? "x" : "";
    }
    let s1, s2;
    if (k === "bfs") { s1 = r.outOfMemory ? `out of memory, seat ${r.depth + 1}` : r.done ? "finished" : `seat ${r.depth + 1} · ${faN(r.front.length - r.i + r.next.length)} states`; s2 = r.best === Infinity ? "—" : cost1(r.best); }
    else if (k === "dfs") { s1 = r.best === Infinity ? `searching… seat ${Math.max(0, r.p) + 1} of 80` : "best complete layout"; s2 = cost1(r.best); }
    else { const hd = A.hardOf(R, C, run.stu, r.bestOcc); s1 = hd == null ? "" : hd ? `${hd} hard left` : "0 hard ✓"; s2 = cost1(r.best); }
    $("[data-s1]", L).textContent = s1; $("[data-s2]", L).textContent = s2;
    $(".pb i", L).style.width = Math.min(100, (r.done && !r.outOfMemory && k !== "dfs" ? Math.max(r.h.work, run.B * run.i / STEPS) : r.h.work) / run.B * 100) + "%";
  };
  const chart = () => {
    const s = q("[data-ch]"), W2 = 400, H2 = 268, l = 8, mx = lg(250000), n = STEPS;
    const X = i => l + i / n * (W2 - 2 * l), Y = v => H2 - 10 - lg(v) / mx * (H2 - 30);
    let g = `<line x1="${l}" x2="${W2 - l}" y1="${Y(1000)}" y2="${Y(1000)}" stroke="#E5484D" stroke-width="1.5" stroke-dasharray="6 5"/><text x="${W2 - l}" y="${Y(1000) - 6}" text-anchor="end" font-size="14" fill="#E5484D" font-family="Vazirmatn">no hard violations below</text>`;
    ORDER.forEach(k => { const hs = run.hist[k].map((v, i) => [i, v]).filter(p => p[1] !== Infinity); if (hs.length > 1) g += `<polyline points="${hs.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")}" fill="none" stroke="${AL[k].c}" stroke-width="${k === "ts" ? 4 : 2.5}"/>`; });
    s.innerHTML = g;
  };
  const draw = () => { ORDER.forEach(lane); chart(); };
  const finish = () => {
    run.done = true;
    const rank = ORDER.slice().sort((a, b) => run.rs[a].best - run.rs[b].best);
    rank.forEach((k, i) => { if (run.rs[k].best === Infinity) return; mk("div", { class: "rank r" + (i + 1) }, q(`[data-l="${k}"]`), String(i + 1)); });
    const w = run.rs[rank[0]];
    q("[data-msg]").innerHTML = `Finished: <b>${AL[rank[0]].n}</b> wins with cost ${cost1(w.best)}, then ${AL[rank[1]].n} (${cost1(run.rs[rank[1]].best)}) and ${AL[rank[2]].n} (${cost1(run.rs[rank[2]].best)}).`;
    q("[data-go]").textContent = "↻ Race again";
  };
  const tick = () => {
    run.i++;
    const target = run.B * run.i / STEPS;
    ORDER.forEach(k => { const r = run.rs[k]; if (!r.done) r.advance(target); run.hist[k].push(r.best); });
    draw();
    q("[data-msg]").textContent = `Spent ${faN(target / 1e6, 1)}M of ${faN(run.B / 1e6)}M units each…`;
    if (run.i >= STEPS) finish();
  };
  setup();
  if (!ctx.live) { while (run.i < STEPS) { run.i++; const t = run.B * run.i / STEPS; ORDER.forEach(k => { const r = run.rs[k]; if (!r.done) r.advance(t); run.hist[k].push(r.best); }); } draw(); finish(); return; }
  let going = false;
  ctx.every(65, () => { if (going && run && !run.done) tick(); if (run && run.done) going = false; });
  el.addEventListener("click", e => e.stopPropagation());
  q("[data-go]").onclick = () => { if (run.done || run.i > 0 && !going) { if (run.done) setup(); } going = !going || run.done; if (run.done) { setup(); going = true; } q("[data-go]").textContent = going ? "⏸ Pause" : "▶ Resume"; };
  q("[data-new]").onclick = () => { going = false; seed++; setup(); q("[data-go]").textContent = "▶ Start race"; q("[data-msg]").textContent = `New class (seed ${seed}). Press Start.`; };
  q("[data-b]").onchange = () => { going = false; setup(); q("[data-go]").textContent = "▶ Start race"; };
};

/* ---------- deck shell ---------- */
const slides = $$("#deck > .s"), N = slides.length;
const PART = { 0: "Intro", 1: "Part 1 · The problem", 2: "Part 2 · Tabu Search", 3: "Part 3 · Our hall", 4: "Part 4 · Comparison", 5: "Part 5 · Code" };
slides.forEach((s, i) => {
  if (i > 0) mk("div", { class: "ft" }, s, `<span>${PART[s.dataset.part] || ""}</span><span class="pg">${i + 1} / ${N}</span>`);
  mk("i", { class: "pbar", style: `width:${(i + 1) / N * 100}%` }, s);
  $$("pre.code", s).forEach(prepCode);
  $$("[data-desks]", s).forEach(W.desks);
});
let cur = 0, ctx = null;
function init(root, c) {
  for (const el of $$("[data-w]", root)) {
    const f = W[el.dataset.w]; if (!f) continue;
    try { f(el, el.dataset.o ? JSON.parse(el.dataset.o) : {}, c); } catch (e) { console.error(el.dataset.w, e); }
  }
}
function fit() { const v = $("#view"), k = Math.min(v.clientWidth / 1920, v.clientHeight / 1080); $("#deck").style.transform = `scale(${k})`; }
function show(i) {
  i = clamp(i, 0, N - 1);
  if (ctx) ctx.stop();
  slides[cur].classList.remove("on"); cur = i; slides[cur].classList.add("on");
  ctx = new Ctx(true); init(slides[cur], ctx);
  $("#count").textContent = `${cur + 1} / ${N}`;
  try { history.replaceState(null, "", "#" + (cur + 1)); } catch (e) {}
}
if (PRINT) {
  document.documentElement.classList.add("print");
  slides.forEach(s => { s.classList.add("on"); init(s, new Ctx(false)); });
} else {
  addEventListener("resize", fit); fit();
  $("#prev").onclick = () => show(cur - 1);
  $("#next").onclick = () => show(cur + 1);
  $("#fs").onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) {} };
  addEventListener("keydown", e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); show(cur + 1); }
    else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); show(cur - 1); }
    else if (e.key === "Home") show(0); else if (e.key === "End") show(N - 1);
    else if (e.key === "f" || e.key === "F") $("#fs").click();
  });
  addEventListener("hashchange", () => { const n = parseInt(location.hash.slice(1)); if (n && n - 1 !== cur) show(n - 1); });
  show((parseInt(location.hash.slice(1)) || 1) - 1);
}
}
