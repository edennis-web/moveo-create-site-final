/**
 * line.js — the moveo create line, ported 1:1 from the website (website/js/main.js + trail.js).
 *
 * One pen: a chisel (square-tip) marker held at one angle, PHI = -38°. Broad where the stroke runs across the tip,
 * narrow where it runs along it (LO = 0.42 of the width), so the line swells and thins as it turns. The change is
 * eased along the stroke so it never trembles. Going right it is exactly the line's width w. Both ends are cut
 * straight across. Every path is smoothed first (smoothPath, the site's exact fairing), so there is no kink anywhere.
 *
 * Also here: the site's loops (LOOP_S, LOOP_K), the story's gestures (STORY), the basket (BASKET_*), the colours.
 * No dependencies. window.MoveoLine.
 */
(() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const PHI = (-38 * Math.PI) / 180, LO = 0.42;
  const FH = LO + (1 - LO) * Math.abs(Math.sin(PHI)); // going right = the full width

  const C = { ink: '#111111', paper: '#e2e2e2', card: '#f4f4f1', white: '#ffffff', aqua: '#3ddbd0', blue: '#4f6bff', violet: '#9b6bff', pink: '#ff5fa8', peach: '#ff9e6e', red: '#e5484d' };

  /* ---------- the site's smoothing (verbatim from main.js) ---------- */
  function bspline(K, step = 3) {
    const Q = [K[0], K[0], ...K, K[K.length - 1], K[K.length - 1]], dense = [];
    for (let i = 0; i < Q.length - 3; i++) {
      const p0 = Q[i], p1 = Q[i + 1], p2 = Q[i + 2], p3 = Q[i + 3];
      for (let j = 0; j < 48; j++) {
        const t = j / 48, t2 = t * t, t3 = t2 * t;
        const b0 = (1 - t) ** 3 / 6, b1 = (3 * t3 - 6 * t2 + 4) / 6, b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, b3 = t3 / 6;
        dense.push({ x: b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0], y: b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1], u: i + t });
      }
    }
    const e = K[K.length - 1]; dense.push({ x: e[0], y: e[1], u: Q.length - 3 });
    const out = [{ x: dense[0].x, y: dense[0].y, u: 0 }]; let acc = 0;
    for (let i = 1; i < dense.length; i++) {
      const a = dense[i - 1], b = dense[i], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 1e-6) continue;
      let rem = d, px = a.x, py = a.y;
      while (acc + rem >= step) { const f = (step - acc) / rem; px += (b.x - px) * f; py += (b.y - py) * f; rem -= step - acc; acc = 0; out.push({ x: px, y: py, u: a.u + (b.u - a.u) * (1 - rem / d) }); }
      acc += rem;
    }
    const lp = out[out.length - 1]; if (Math.hypot(e[0] - lp.x, e[1] - lp.y) > step * 0.3) out.push({ x: e[0], y: e[1], u: Q.length - 3 });
    return out;
  }
  function throughK(D) {
    const n = D.length - 1; if (n < 2) return D.map((p) => [...p]);
    const K = D.map((p) => [...p]), m = n - 1, c = new Float64Array(m), dx = new Float64Array(m), dy = new Float64Array(m);
    for (let i = 0; i < m; i++) { dx[i] = 6 * D[i + 1][0]; dy[i] = 6 * D[i + 1][1]; }
    dx[0] -= D[0][0]; dy[0] -= D[0][1]; dx[m - 1] -= D[n][0]; dy[m - 1] -= D[n][1];
    c[0] = 1 / 4; dx[0] /= 4; dy[0] /= 4;
    for (let i = 1; i < m; i++) { const den = 4 - c[i - 1]; c[i] = 1 / den; dx[i] = (dx[i] - dx[i - 1]) / den; dy[i] = (dy[i] - dy[i - 1]) / den; }
    for (let i = m - 2; i >= 0; i--) { dx[i] -= c[i] * dx[i + 1]; dy[i] -= c[i] * dy[i + 1]; }
    for (let i = 0; i < m; i++) K[i + 1] = [dx[i], dy[i]];
    return K;
  }
  function smoothPath(D, w, step = 3, hCtl = Math.max(10, w * 0.32)) {
    const n = D.length - 1, raw = [];
    const get = (i) => (i < 0 ? [2 * D[0][0] - D[1][0], 2 * D[0][1] - D[1][1]] : i > n ? [2 * D[n][0] - D[n - 1][0], 2 * D[n][1] - D[n - 1][1]] : D[i]);
    for (let i = 0; i < n; i++) {
      const p0 = get(i - 1), p1 = D[i], p2 = D[i + 1], p3 = get(i + 2);
      const tj = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
      const t1 = tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
      const m = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.5));
      for (let j = 0; j < m; j++) {
        const t = t1 + ((t2 - t1) * j) / m, L = (a, b, ta, tb) => [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)];
        const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3), C0 = L(B1, B2, t1, t2);
        raw.push({ x: C0[0], y: C0[1], u: i + j / m });
      }
    }
    raw.push({ x: D[n][0], y: D[n][1], u: n });
    const even = (Q) => {
      const out = [{ ...Q[0] }]; let acc = 0;
      for (let i = 1; i < Q.length; i++) {
        const a = Q[i - 1], b = Q[i], d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1e-6) continue;
        let rem = d;
        while (acc + rem >= step) { const f = 1 - (rem - (step - acc)) / d; rem -= step - acc; acc = 0; out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, u: a.u + (b.u - a.u) * f }); }
        acc += rem;
      }
      const e = Q[Q.length - 1], l = out[out.length - 1]; if (Math.hypot(e.x - l.x, e.y - l.y) > step * 0.3) out.push({ ...e });
      return out;
    };
    const h = hCtl, ev = even(raw), ctl = [ev[0]];
    { let acc = 0;
      for (let i = 1; i < ev.length; i++) { acc += Math.hypot(ev[i].x - ev[i - 1].x, ev[i].y - ev[i - 1].y); if (acc >= h) { ctl.push({ ...ev[i] }); acc = 0; } }
      if (acc < h * 0.5 && ctl.length > 2) ctl.pop();
      ctl.push({ ...ev[ev.length - 1] }); }
    { const N = ctl.length, X0 = Float64Array.from(ctl, (q) => q.x), Y0 = Float64Array.from(ctl, (q) => q.y);
      const X = X0.slice(), Y = Y0.slice(); const LX = new Float64Array(N), LY = new Float64Array(N);
      for (let it = 0; it < 260; it++) {
        for (let i = 1; i < N - 1; i++) { LX[i] = X[i - 1] + X[i + 1] - 2 * X[i]; LY[i] = Y[i - 1] + Y[i + 1] - 2 * Y[i]; }
        LX[0] = LX[N - 1] = LY[0] = LY[N - 1] = 0;
        for (let i = 2; i < N - 2; i++) {
          X[i] -= 0.1 * (LX[i - 1] + LX[i + 1] - 2 * LX[i]) - 0.0025 * (X0[i] - X[i]);
          Y[i] -= 0.1 * (LY[i - 1] + LY[i + 1] - 2 * LY[i]) - 0.0025 * (Y0[i] - Y[i]);
        }
      }
      ctl.forEach((q, i) => { q.x = X[i]; q.y = Y[i]; }); }
    const S = bspline(ctl.map((q) => [q.x, q.y]), step), m = ctl.length - 1;
    return S.map((q) => { const j = clamp(q.u - 1, 0, m), k = Math.floor(j), f = j - k, b = ctl[Math.min(m, k + 1)]; return { x: q.x, y: q.y, u: ctl[k].u + (b.u - ctl[k].u) * f }; });
  }

  /* ---------- the chisel nib: half-width per point (the site's block "the square-tip marker, held at one angle") ----------
     ease = how far the thick-thin is eased along the stroke, in widths (the site's story: ~3.3; the pointer trail: ~1.25) */
  function nib(P, w, ease = 3.3) {
    const n = P.length - 1, step = n > 0 ? Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y) || 3 : 3, r = 3;
    const f = new Float32Array(n + 1), g = new Float32Array(n + 1);
    for (let k = 0; k <= n; k++) { const p = P[Math.max(0, k - r)], q = P[Math.min(n, k + r)]; f[k] = (LO + (1 - LO) * Math.abs(Math.sin(Math.atan2(q.y - p.y, q.x - p.x) - PHI))) / FH; }
    const R = Math.max(3, Math.round((w * ease) / step)), wt = []; for (let j = -R; j <= R; j++) wt.push(Math.exp(-((j / R) ** 2) * 2.5));
    for (let k = 0; k <= n; k++) { let sm = 0, c = 0; for (let j = -R; j <= R; j++) { const i = Math.min(n, Math.max(0, k + j)); sm += f[i] * wt[j + R]; c += wt[j + R]; } g[k] = sm / c; }
    return Array.from(g, (v) => (w / 2) * 1.04 * v);
  }
  /** both edges (the site's edgesOf, with its round nib: the width is all in A) */
  function edges(P, A) {
    const L = [], R = [], n = P.length - 1;
    for (let k = 0; k <= n; k++) {
      const p = P[Math.max(0, k - 2)], q = P[Math.min(n, k + 2)];
      let tx = q.x - p.x, ty = q.y - p.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
      const hw = A[k];
      L.push([P[k].x - ty * hw, P[k].y + tx * hw]); R.push([P[k].x + ty * hw, P[k].y - tx * hw]);
    }
    return { L, R };
  }
  /** the stroke as small quads, all turned the same way, so loops, crossings and tight turns fill solid */
  function quads(P, A) {
    const { L, R } = edges(P, A), Q = [];
    for (let k = 0; k < P.length - 1; k++) {
      const q = [L[k], L[k + 1], R[k + 1], R[k]];
      let ar = 0; for (let j = 0; j < 4; j++) { const a = q[j], b = q[(j + 1) % 4]; ar += a[0] * b[1] - b[0] * a[1]; }
      Q.push(ar < 0 ? q.reverse() : q);
    }
    return Q;
  }
  /** for small drawings (icons): corners rounded with radius r, then one centripetal Catmull-Rom curve through it all,
   *  evenly resampled. No fairing, so a short stroke keeps its exact ends and its corners stay where they are drawn. */
  function cornerPath(D, r, step = 3) {
    const Q = [D[0]];
    for (let i = 1; i < D.length - 1; i++) {
      const a = D[i - 1], p = D[i], b = D[i + 1];
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const ang = Math.acos(clamp(((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (da * db || 1), -1, 1));
      if (ang > Math.PI * 0.8 || da < 1e-6 || db < 1e-6) { Q.push(p); continue; } // nearly straight: keep
      const k = Math.min(r / Math.tan(ang / 2), da * 0.45, db * 0.45);
      const s0 = [p[0] + ((a[0] - p[0]) / da) * k, p[1] + ((a[1] - p[1]) / da) * k], e0 = [p[0] + ((b[0] - p[0]) / db) * k, p[1] + ((b[1] - p[1]) / db) * k];
      for (let t = 0; t <= 1.0001; t += 1 / 8) { const m = 1 - t; Q.push([m * m * s0[0] + 2 * m * t * p[0] + t * t * e0[0], m * m * s0[1] + 2 * m * t * p[1] + t * t * e0[1]]); }
    }
    Q.push(D[D.length - 1]);
    const n = Q.length - 1, raw = [];
    const get = (i) => (i < 0 ? [2 * Q[0][0] - Q[1][0], 2 * Q[0][1] - Q[1][1]] : i > n ? [2 * Q[n][0] - Q[n - 1][0], 2 * Q[n][1] - Q[n - 1][1]] : Q[i]);
    for (let i = 0; i < n; i++) {
      const p0 = get(i - 1), p1 = Q[i], p2 = Q[i + 1], p3 = get(i + 2);
      const tj = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
      const t1 = tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
      const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.5));
      for (let j = 0; j < m; j++) {
        const t = t1 + ((t2 - t1) * j) / m, L = (a, b, ta, tb) => [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta)];
        const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3), C0 = L(B1, B2, t1, t2);
        raw.push({ x: C0[0], y: C0[1], u: i + j / m });
      }
    }
    raw.push({ x: Q[n][0], y: Q[n][1], u: n });
    const out = [{ ...raw[0] }]; let acc = 0;
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1e-6) continue;
      let rem = d;
      while (acc + rem >= step) { const f = 1 - (rem - (step - acc)) / d; rem -= step - acc; acc = 0; out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, u: a.u + (b.u - a.u) * f }); }
      acc += rem;
    }
    const e = raw[raw.length - 1], l = out[out.length - 1]; if (Math.hypot(e.x - l.x, e.y - l.y) > step * 0.3) out.push({ ...e });
    return out;
  }
  /** a stroke: points through which the hand moves → { pts, A, Q } (smoothed, nib widths, quads) */
  function stroke(D, w, { step = 3, hCtl, ease = 3.3, corner = 0 } = {}) {
    const pts = corner ? cornerPath(D, corner, step) : D.length > 2 ? smoothPath(D, w, step, hCtl ?? Math.max(10, w * 0.32)) : smoothPath([D[0], [(D[0][0] + D[1][0]) / 2, (D[0][1] + D[1][1]) / 2], D[1]], w, step, hCtl ?? Math.max(10, w * 0.32));
    let len = 0; pts.forEach((p, i) => { if (i) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); p.len = len; });
    const A = nib(pts, w, ease);
    return { pts, A, Q: quads(pts, A), len };
  }
  /** fill quads [from, to) on a canvas (to may be fractional: the pen's head; its end is cut straight) */
  function fill(c, S, upto = Infinity) {
    const n = Math.min(S.Q.length, Math.floor(upto)), fr = n < S.Q.length ? upto - n : 0;
    c.beginPath();
    for (let k = 0; k < n; k++) { const q = S.Q[k]; c.moveTo(q[0][0], q[0][1]); c.lineTo(q[1][0], q[1][1]); c.lineTo(q[2][0], q[2][1]); c.lineTo(q[3][0], q[3][1]); c.closePath(); }
    if (fr > 0.001 && n >= 0) { const q = S.Q[n]; // (the last bit grows smoothly, not a whole piece at a time)
      c.moveTo(q[0][0], q[0][1]); c.lineTo(q[0][0] + (q[1][0] - q[0][0]) * fr, q[0][1] + (q[1][1] - q[0][1]) * fr); c.lineTo(q[3][0] + (q[2][0] - q[3][0]) * fr, q[3][1] + (q[2][1] - q[3][1]) * fr); c.lineTo(q[3][0], q[3][1]); c.closePath(); }
    c.fill('nonzero');
  }
  /** the stroke as one SVG path (dp decimals) */
  function svgD(S, dp = 1) {
    const f = (v) => (+v.toFixed(dp)).toString();
    return S.Q.map((q) => `M${f(q[0][0])} ${f(q[0][1])}L${f(q[1][0])} ${f(q[1][1])}L${f(q[2][0])} ${f(q[2][1])}L${f(q[3][0])} ${f(q[3][1])}Z`).join('');
  }
  /** index along the stroke at a length */
  const indexAt = (S, L) => { const P = S.pts; let lo = 0, hi = P.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].len < L) lo = m + 1; else hi = m; } return lo; };
  /** colour ramp (the site's Ribbon.ramp) */
  const hex = (h) => { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  function ramp(stops) {
    const s = stops.map(([p, c]) => [p, hex(c)]);
    return (v) => {
      if (v <= s[0][0]) return `rgb(${s[0][1]})`;
      for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const [p0, a] = s[i - 1], [p1, b] = s[i], t = (v - p0) / (p1 - p0 || 1); return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * t)).join(',')})`; }
      return `rgb(${s[s.length - 1][1]})`;
    };
  }

  /** a ramp whose changes are spread over ±r (a soft blur of the stops): each colour melts slowly into the next,
   *  never a visible step */
  function softRamp(stops, r, n = 25) {
    const s = stops.map(([p, c]) => [p, hex(c)]);
    const at = (v) => {
      if (v <= s[0][0]) return s[0][1];
      for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const [p0, a] = s[i - 1], [p1, b] = s[i], t = (v - p0) / (p1 - p0 || 1); return a.map((x, k) => x + (b[k] - x) * t); }
      return s[s.length - 1][1];
    };
    return (v) => {
      const acc = [0, 0, 0]; let wsum = 0;
      for (let j = 0; j < n; j++) { const f = (j / (n - 1)) * 2 - 1, wt = Math.exp(-f * f * 2.2), c = at(v + f * r); for (let k = 0; k < 3; k++) acc[k] += c[k] * c[k] * wt; wsum += wt; }
      return `rgb(${acc.map((x) => Math.round(Math.sqrt(x / wsum))).join(',')})`; // (mixed as light mixes: no muddy middle)
    };
  }

  /* ---------- the site's scribbles ---------- */
  // a handwritten loop, like an ℓ: in rising gently, up and over, down across its own entry, out level (STORY's LOOP_S)
  const LOOP_S = [[-0.6, 0.0], [0.1, 0.18], [0.5, 0.7], [0.3, 1.1], [-0.15, 1.05], [-0.33, 0.62], [-0.18, 0.2], [0.12, 0.02], [0.55, -0.015], [0.95, 0.0]];
  // the flourish on the logos' box corner (LOOP_K, placed along any direction)
  const LOOP_K = [[-0.6, 0.0], [0.1, 0.18], [0.5, 0.7], [0.3, 1.1], [-0.15, 1.05], [-0.3, 0.55], [-0.05, 0.02], [0.5, -0.03], [0.95, 0.0]];
  const ell2 = (cx, base, wd, h, below = false) => LOOP_S.map(([x, y]) => [cx + x * wd, base + (below ? 1 : -1) * y * h]);
  const loopK = (cx, cy, ang, h, wd, dir = -1) => {
    const ax = Math.cos(ang), ay = Math.sin(ang), nx = -ay * -dir, ny = ax * -dir;
    return LOOP_K.map(([x, y]) => [cx + ax * x * wd - nx * y * h, cy + ay * x * wd - ny * y * h]);
  };
  // the story, scene by scene (x in screen heights from where the line starts, y 0–1 with 0.5 the middle) — main.js STORY
  const STORY = (b) => [
    [null, [[0.3, b], [0.65, b + 0.008], [1.0, b + 0.025], [1.35, 0.57], [1.7, 0.66], [2.0, 0.72]]],
    ['loop', ell2(2.5, 0.73, 0.36, 0.33)],
    [null, [[3.1, 0.72], [3.35, 0.68], [3.6, 0.63], [3.82, 0.65], [4.0, 0.735], [4.12, 0.785]]],
    ['loop', [[4.22, 0.77], [4.28, 0.68], [4.3, 0.59], [4.33, 0.5], [4.42, 0.43], [4.56, 0.43], [4.7, 0.54], [4.84, 0.675], [4.95, 0.712], [5.08, 0.715]]],
    [null, [[5.32, 0.705], [5.58, 0.67], [5.8, 0.6], [5.97, 0.49], [6.1, 0.4], [6.22, 0.365], [6.34, 0.43], [6.45, 0.58], [6.56, 0.7]]],
    ['loop', ell2(6.85, 0.73, 0.3, 0.3)],
    [null, [[7.42, 0.728], [7.75, 0.724]]],
    ['hot', ell2(8.32, 0.71, 0.42, 0.31)],
    [null, [[8.95, 0.7], [9.25, 0.62], [9.45, 0.545]]],
    ['hot', ell2(9.82, 0.51, 0.32, 0.24, true)],
    [null, [[10.4, 0.545], [10.7, 0.62], [10.9, 0.67]]],
    ['hot', ell2(11.3, 0.69, 0.26, 0.3)],
    [null, [[11.75, 0.675]]],
  ];
  // colour along the story, by x: black until "We make it all flow.", then blue, pink, violet, blue
  const COLOR = [[0, C.ink], [7.7, C.ink], [8.08, C.blue], [9.2, C.blue], [9.45, C.pink], [10.55, C.pink], [10.85, C.violet], [11.65, C.violet], [11.85, C.blue]];
  const LOOPS = [{ c: C.blue, text: 'the thinking' }, { c: C.pink, text: 'the craft' }, { c: C.violet, text: 'the doing' }];
  // the basket, in her drawing's units (capabilities-brush.svg): the bowl, its two loops, out to the right, and the tags
  const BASKET_LINE = '468,637 484,634 499,628 512,620 525,610 538,597 548,584 558,570 568,555 577,540 586,522 596,507 605,492 616,478 627,466 639,456 653,448 667,442 684,440 703,439 721,441 736,445 753,455 763,465 772,478 778,490 784,507 788,525 790,540 792,558 792,575 792,592 793,609 793,626 795,644 798,661 801,677 807,695 814,712 822,729 831,745 842,760 852,775 862,788 874,802 887,816 900,828 914,840 928,852 943,862 959,872 974,881 990,889 1007,897 1022,904 1040,910 1056,916 1073,921 1091,926 1109,930 1126,934 1144,937 1162,940 1178,942 1198,944 1215,945 1234,946 1251,947 1268,947 1287,947 1306,946 1323,945 1341,944 1360,942 1376,939 1394,936 1412,933 1430,929 1448,925 1465,920 1482,914 1499,908 1515,900 1531,892 1546,884 1562,875 1576,865 1590,855 1603,844 1617,832 1629,819 1641,806 1653,792 1663,779 1674,763 1684,748 1694,733 1703,718 1712,701 1720,686 1728,670 1735,652 1742,637 1749,621 1756,603 1762,586 1768,570 1775,552 1781,535 1787,518 1793,501 1800,482 1806,467 1814,450 1821,434 1829,418 1838,402 1847,386 1856,371 1866,356 1877,342 1888,327 1899,314 1910,302 1924,290 1937,281 1950,274 1967,269 1982,266 1996,266 2017,267 2038,273 2055,281 2072,292 2087,302 2102,314 2116,325 2130,337'.split(' ').map((q) => q.split(',').map(Number));
  const BASKET_LOOPS = [
    [[1905, 292], [1950, 225], [1992, 150], [2015, 85], [1998, 30], [1940, 5], [1872, 15], [1828, 62], [1825, 140], [1862, 220], [1940, 295]],
    [[2040, 360], [2140, 425], [2200, 510], [2185, 600], [2110, 640], [2040, 610], [2020, 535], [2060, 465], [2145, 420], [2250, 398]],
  ];
  const BASKET_OUT = [[2370, 395], [2490, 405], [2610, 420], [2730, 440]];
  /** the basket's path as the site builds it: every 6th point of the bowl up to x 1866, then the loops, then out */
  function basketD() {
    const D = [], cut = BASKET_LINE.findIndex(([x]) => x >= 1866);
    for (let i = 0; i < cut; i += 6) D.push(BASKET_LINE[i]);
    D.push(BASKET_LINE[cut]);
    BASKET_LOOPS[0].forEach((p) => D.push(p)); BASKET_LOOPS[1].forEach((p) => D.push(p)); BASKET_OUT.forEach((p) => D.push(p));
    return D;
  }
  // [centre x, centre y, angle, width, colour, tag] — every tag 48 high, corner 9; the black one last, on top
  const BASKET = [
    [1463.0, 447.8, 38.04, 188.4, '#9b6bff', 'tone of voice'], [1154.4, 873.7, 12.16, 192.2, '#ff9e6e', 'custom GPTs'], [1039.3, 807.5, 5.70, 169.8, '#9b6bff', 'AI strategy'],
    [1414.9, 804.9, -21.57, 245.2, '#ff5fa8', 'web development'], [1209.5, 835.6, 14.52, 171.8, '#4f6bff', 'storytelling'], [1174.0, 775.4, 15.63, 221.5, '#3ddbd0', 'design systems'],
    [1340.5, 787.0, -20.67, 106.9, '#9b6bff', 'MVPs'], [1220.2, 725.0, 15.31, 220.8, '#4f6bff', 'lead generation'], [1316.1, 703.5, 16.41, 172.8, '#ff9e6e', 'pitch decks'],
    [1446.2, 741.5, -21.83, 97.4, '#4f6bff', 'apps'], [1313.3, 653.8, 17.34, 131.0, '#ff5fa8', 'content'], [1400.9, 639.0, 37.52, 184.6, '#3ddbd0', 'brand books'],
    [930.7, 714.8, 32.07, 184.3, '#ff5fa8', 'social media'], [1249.5, 584.9, -57.68, 240.4, '#9b6bff', 'product strategy'], [1546.1, 683.9, 33.96, 183.6, '#ff9e6e', 'e-commerce'],
    [1177.5, 610.9, -56.25, 147.2, '#ff5fa8', 'analytics'], [1040.6, 736.8, -86.72, 94.2, '#ff9e6e', 'CRM'],
    [995.4, 665.0, 1.55, 149.8, '#4f6bff', 'AI agents'], [1395.2, 575.8, 37.38, 191.3, '#4f6bff', 'AI workflows'], [1090.2, 582.8, -25.70, 190.3, '#3ddbd0', 'automations'],
    [913.4, 617.0, 1.08, 168.5, '#9b6bff', 'influencers'], [993.2, 530.5, 78.53, 125.6, '#ff9e6e', 'naming'], [1077.2, 537.0, -25.63, 111.1, '#4f6bff', 'UX / UI'],
    [900.6, 569.6, 0.95, 147.2, '#ff5fa8', 'chatbots'], [1597.1, 660.1, 35.17, 201.9, '#3ddbd0', 'visual identity'], [905.5, 462.7, -88.78, 166.7, '#ff9e6e', 'paid media'],
    [1506.1, 574.4, -52.56, 89.4, '#ff5fa8', 'CRO'], [1630.6, 625.5, 35.12, 168.3, '#9b6bff', 'positioning'], [1206.6, 479.5, -21.27, 171.1, '#ff5fa8', 'logo design'],
    [1398.9, 518.1, 38.09, 192.0, '#ff9e6e', 'go-to-market'], [1158.8, 447.1, -21.23, 170.9, '#3ddbd0', 'vibe coding'], [999.8, 428.3, 49.14, 215.1, '#9b6bff', 'product design'],
    [1271.2, 395.1, 38.67, 161.3, '#4f6bff', 'packaging'], [1432.9, 484.6, 38.12, 178.1, '#3ddbd0', 'prototyping'], [1645.2, 524.3, 0.70, 216.2, '#ff9e6e', 'brand strategy'],
    [856, 476, -88, 102.0, '#4f6bff', 'SaaS'], [1498, 412, 36, 177.0, '#ff5fa8', 'dashboards'], [1576, 408, 36, 189.5, '#3ddbd0', 'newsletters'],
    [1690, 412, -88, 152.0, '#9b6bff', 'AI video'], [1738, 368, -88, 127.0, '#ff9e6e', 'motion'], [1666, 592, 36, 77.0, '#ff5fa8', '3D'],
    [1090, 416, -14, 89.5, '#9b6bff', 'CMS'], [1467.1, 830.0, -21.69, 369.6, '#111111', 'and all the other buzzwords'],
  ];
  /** text colour on a tag: ink on peach and aqua, white on the rest */
  const tagInk = (col) => (col === C.peach || col === C.aqua ? C.ink : '#ffffff');

  window.MoveoLine = { PHI, LO, C, smoothPath, cornerPath, bspline, throughK, nib, quads, stroke, fill, svgD, indexAt, ramp, softRamp, clamp,
    LOOP_S, LOOP_K, ell2, loopK, STORY, COLOR, LOOPS, BASKET_LINE, BASKET_LOOPS, BASKET_OUT, BASKET, basketD, tagInk };
})();
