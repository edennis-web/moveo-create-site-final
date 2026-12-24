/**
 * main.js — moveo create, concept P "the path" (v3, the Eclipse logo).
 *   The line site's scroll and flat line + the circle site's colours.
 *   The logo is Eclipse: "moveo create" with a big circle behind the end of "create" — where the letters cross
 *   it, they flip. Scroll, and first the circle slides out from behind the word and settles below it at the
 *   line's width; only then does it become the line, which draws the story sideways like the line site.
 *   Captions (Instrument Sans + Instrument Serif Italic) slide in step with the line; some words are written on it; the three loops fill with
 *   colour on hover / tap and their words ride through them. The line flows down into a calm contact section.
 *
 *   initStory   the circle, the line (canvas), copy, words on the line, loops
 *   initEnd     contact: soft rise, gentle reveal, faint haze, form
 * Copy: SAYS (above the line), ONLINE (on the line), LOOPS (riding the loops). Path: PATH. Colour: COLOR.
 *
 * Lifecycle (for React): the whole site is started by MoveoCreate.mount(root?) and stopped by the function it
 * returns. Everything it starts (listeners, observers, timers, animation frames, layers it adds to the page) is
 * tracked and undone by that function, so it can be mounted and unmounted any number of times (React StrictMode
 * mounts twice in development). Set window.MOVEO_MANUAL_MOUNT = true before this script to stop the automatic mount.
 */
(() => {
const { ramp, inside, indexAt, compose, closedIn } = window.Ribbon;
let ROOT = document;
const $ = (s, el = ROOT) => el.querySelector(s);
const $$ = (s, el = ROOT) => [...el.querySelectorAll(s)];

/* ---------- lifecycle: every frame, timer, listener, observer and added layer belongs to the current mount ---------- */
let life = null;
const RAF = (fn) => { const L = life; if (!L || L.dead) return 0; return window.requestAnimationFrame((t) => { if (!L.dead) fn(t); }); };
const later = (fn, ms) => { const L = life; if (!L || L.dead) return 0; return window.setTimeout(() => { if (!L.dead) fn(); }, ms); };
const withSignal = (o) => (o && typeof o === 'object' ? { ...o, signal: life.signal } : { capture: !!o, signal: life.signal });
const on = (target, type, fn, o) => target.addEventListener(type, fn, withSignal(o));
const addEventListener = (type, fn, o) => on(window, type, fn, o); // the window listeners below
const watch = (obs) => { life.undo.push(() => obs.disconnect()); return obs; };
const keep = (...nodes) => { life.undo.push(() => nodes.forEach((n) => n.remove())); return nodes[0]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// ?still renders every frame finished and in place (for stills of the site, e.g. the brand board) — same as reduced motion
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still\b/.test(location.search);
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* The circle site's colours: aqua → blue → violet → pink → peach. (Keep in sync with :root in styles.css.) */
const C = { ink: '#111111', paper: '#eeede8', aqua: '#3ddbd0', blue: '#4f6bff', violet: '#9b6bff', pink: '#ff5fa8', peach: '#ff9e6e' };

/**
 * The living circle — like the circle site's dot, a little more: slow, low waves run around its edge and every
 * few seconds a soft bulge swells on one side and sinks back. It is never quite perfect, but always clearly a
 * circle, and every motion is slow and continuous (no jitter). amt scales it; dir / stretch let the end of the
 * line lean a little forward.
 */
function alive(ctx, x, y, R, T, { amt = 1, dir = 0, stretch = 0, seed = 0 } = {}) {
  const n = clamp(Math.round(R * 2.4), 40, 160);
  const p = ((T + seed * 1.9) % 4.6) / 4.6;
  const pulse = p < 0.65 ? Math.pow(Math.sin(Math.PI * p / 0.65), 2) : 0;
  const phi = -0.7 + 1.1 * Math.sin(T * 0.17 + seed);
  ctx.beginPath();
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2;
    let da = Math.atan2(Math.sin(a - phi), Math.cos(a - phi));
    const wave = 0.032 * Math.sin(2 * a + T * 0.45 + seed) + 0.02 * Math.sin(3 * a - T * 0.33 + 1.3 + seed) + 0.012 * Math.sin(4 * a + T * 0.6 + 2);
    const bud = 0.07 * pulse * Math.exp(-(da / 0.6) * (da / 0.6));
    const f = Math.cos(a - dir);
    const r = R * (1 + 0.012 * Math.sin(T * 0.9 + seed) + amt * (wave + bud) + stretch * Math.max(0, f) * f);
    k ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

/* ------------------------------------------------------------------ the scribble
 * The logo's mark is the H4 "more growth" scribble from the logos-d board (variant m5): the Moveo square, standing
 * straight, dragged back and forth in five strokes. Same maths as logos-d/make_variants.py.
 * It is drawn top to bottom, as the hand drew it; the line then carries on from its last stroke.
 */
const tri = (t, n, k) => Math.asin(k * Math.sin(t * n * Math.PI)) / Math.asin(k);
const hand = (p1 = 1, p2 = 2, a1 = 0.18, a2 = 0.1, tilt = 0) => (t) => 1 + a1 * Math.sin(t * 17.3 + p1) + a2 * Math.sin(t * 41 + p2) + tilt * (t - 0.5);
function scribbleFn(n, h, spacing, angle = -30, k = 0.97, amp = null, wobble = 0, wphase = 0.7) {
  const L = spacing * n, th0 = (angle * Math.PI) / 180;
  let ax = -Math.sin(th0), ay = Math.cos(th0);
  if (ay < 0 || (ay === 0 && ax < 0)) { ax = -ax; ay = -ay; }
  return (t) => {
    const th = ((angle + wobble * Math.sin(t * 9.1 + wphase)) * Math.PI) / 180;
    const q = h * (amp ? amp(t) : 1) * tri(t, n, k), along = (t - 0.5) * L;
    return [ax * along + Math.cos(th) * q, ay * along + Math.sin(th) * q];
  };
}
/** evenly spaced points along f(t), t 0→1 */
function sampleFn(f, step, dense = 3000) {
  const d = []; for (let i = 0; i <= dense; i++) d.push(f(i / dense));
  const out = [d[0]]; let carry = 0;
  for (let i = 1; i < d.length; i++) {
    const [x0, y0] = d[i - 1], [x1, y1] = d[i], L = Math.hypot(x1 - x0, y1 - y0);
    let pos = step - carry;
    while (pos <= L) { const t = pos / L; out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); pos += step; }
    carry = L - (pos - step);
  }
  out.push(d[d.length - 1]);
  return out;
}
const NIB = 15, NIB_RC = 0.1;
// H4 "more growth" (logos-d m5), all five strokes: the last zigzag comes down, and from there the line goes out to
// the right — "H4 into a line" from the logo board (logos-r). tailLen = how far the line runs, in the mark's units.
function makeMark(tailLen) {
  const S = sampleFn(scribbleFn(5, 42, NIB * 1.02 * 1.1, -26, 0.94, hand(2.6, 1.2, 0.1, 0.06, 0.85), 8, 0.9), 0.6);
  const e = S[S.length - 1];
  const tail = sampleFn((u) => [e[0] + u * tailLen, e[1] - 4 * Math.sin(u * Math.PI) - 6 * u * (tailLen / 120)], 0.6).slice(1);
  const pts = S.concat(tail), pad = NIB / 2;
  const box = (P) => { const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); return { l: Math.min(...xs) - pad, r: Math.max(...xs) + pad, t: Math.min(...ys) - pad, b: Math.max(...ys) + pad }; };
  return { pts, cut: S.length, bb: box(pts), sbb: box(S) };
}
const MARK = makeMark(120); // the opening (hero): the long run carries on as the line
const LOGO = makeMark(70);  // the logo itself (nav, contact, brand page): still runs right, but shorter
const LOGO_AR = (LOGO.bb.r - LOGO.bb.l) / (LOGO.bb.b - LOGO.bb.t);
const MARK_AR = (MARK.bb.r - MARK.bb.l) / (MARK.bb.b - MARK.bb.t); // width / height of the whole mark
const MARK_GAP = 0.16; // gap after "create", in em of create
const MARK_H = 1.0, MARK_TOP = -0.02; // height and top of the mark, in em of create (a touch taller than the letters)
/** convex hull (monotone chain) — the area an upright square sweeps between two points */
function hull(P) {
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const sweep2 = (x0, y0, a0, x1, y1, a1) => hull([[x0 - a0, y0 - a0], [x0 + a0, y0 - a0], [x0 + a0, y0 + a0], [x0 - a0, y0 + a0], [x1 - a1, y1 - a1], [x1 + a1, y1 - a1], [x1 + a1, y1 + a1], [x1 - a1, y1 + a1]]);
/**
 * The line's pen: a smooth marker with a square tip — a softly rounded square, held a little turned, as a hand
 * holds it. So the line is never quite even: a touch wider in one direction than the other (a few %), never more,
 * and every turn stays smooth (no corners catching on the curves).
 */
const TIP_N = 64, TIP_POW = 2.5, TIP_ASPECT = 0.95, TIP_ROT = (-28 * Math.PI) / 180;
const TIP_U = Array.from({ length: TIP_N }, (_, i) => {
  const t = (i / TIP_N) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / TIP_POW), y = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / TIP_POW) * TIP_ASPECT;
  return [x * Math.cos(TIP_ROT) - y * Math.sin(TIP_ROT), x * Math.sin(TIP_ROT) + y * Math.cos(TIP_ROT)];
});
const tip2_ = (x0, y0, a0, x1, y1, a1) => hull(TIP_U.map(([p, q]) => [x0 + p * a0, y0 + q * a0]).concat(TIP_U.map(([p, q]) => [x1 + p * a1, y1 + q * a1])));
/** half the width the tip leaves across a stroke whose normal is (nx, ny) — the same width the swept hulls have */
/**
 * The brush (her reference: the white script on yellow): a soft oval nib held at an angle — strokes going down-right
 * come out full, strokes going up-right a little lighter, and the width only ever changes gradually with the line's
 * direction, so it never trembles. Ends stay cut straight across.
 */
const NIB_OVAL = 1, NIB_ROT = (-32 * Math.PI) / 180, NIB_C = Math.cos(NIB_ROT), NIB_S = Math.sin(NIB_ROT);
const tipHalf = (a, nx, ny) => a * Math.hypot(nx * NIB_C + ny * NIB_S, (-nx * NIB_S + ny * NIB_C) * NIB_OVAL);
/** both edges of a stroke (points P, half-sizes A): left and right offset by the nib's width across it */
function edgesOf(P, A) {
  const L = [], R = [], n = P.length - 1;
  for (let k = 0; k <= n; k++) {
    const p = P[Math.max(0, k - 2)], q = P[Math.min(n, k + 2)];
    let tx = q.x - p.x, ty = q.y - p.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const hw = tipHalf(A[k], -ty, tx);
    L.push([P[k].x - ty * hw, P[k].y + tx * hw]); R.push([P[k].x + ty * hw, P[k].y - tx * hw]);
  }
  return { L, R };
}
/** the stroke as small quads between its two edges (filled together, so loops and crossings stay solid) */
function quadsOf(P, A) {
  const { L, R } = edgesOf(P, A), Q = []; Q.L = L; Q.R = R;
  for (let k = 0; k < P.length - 1; k++) {
    const q = [L[k], L[k + 1], R[k + 1], R[k]];
    let ar = 0; for (let j = 0; j < 4; j++) { const a = q[j], b = q[(j + 1) % 4]; ar += a[0] * b[1] - b[0] * a[1]; }
    Q.push(ar < 0 ? q.reverse() : q);
  }
  return Q;
}
/** the whole stroke as one SVG outline */
function outlineD(P, A) {
  const { L, R } = edgesOf(P, A), f = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  return 'M' + L.map(f).join('L') + 'L' + R.reverse().map(f).join('L') + 'Z';
}
/**
 * A smooth curve through a hand-placed set of points (a cubic B-spline: it follows them softly, its bend changes
 * continuously, so there is no kink, step or wobble anywhere), resampled to a point every `step` px. Each point
 * keeps `u`: where on the control polygon it came from (control k ≈ u = k + 1).
 */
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
/** control points for bspline() that make its curve pass exactly through every point of D (still one C2 curve:
 *  its bend changes continuously, so no kink, step or wobble anywhere). D[0] → u 0, D[i] → u i + 1, D[n] → u n + 2 */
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
/**
 * The brush pen (a Fudenosuke, a size up): full on the way down, lighter on the way up — the thick-thin of a real
 * hand. Read over a stretch about the line's width and eased over three times that, so it never trembles.
 * Returns a factor per point (lo … 1).
 */
function brushF(P, a0, lo = 0.78) {
  const n = P.length - 1, step = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y) || 3;
  const a = Math.max(2, Math.round((a0 * 0.9) / step)), f = new Float32Array(n + 1);
  for (let k = 0; k <= n; k++) {
    const p = P[Math.max(0, k - a)], q = P[Math.min(n, k + a)], d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const s = 0.5 + (0.5 * (q.y - p.y)) / d; // 1 straight down, 0 straight up
    f[k] = lo + (1 - lo) * s * s * (3 - 2 * s);
  }
  const r = Math.max(3, Math.round((a0 * 6) / step)), g = new Float32Array(n + 1), wt = [];
  for (let j = -r; j <= r; j++) wt.push(Math.exp(-((j / r) ** 2) * 3));
  for (let k = 0; k <= n; k++) { let sm = 0, cn = 0; for (let j = -r; j <= r; j++) { const i = Math.min(n, Math.max(0, k + j)); sm += f[i] * wt[j + r]; cn += wt[j + r]; } g[k] = sm / cn; }
  return g;
}
/**
 * The line through the points D, as ONE smooth stroke a point every `step` px, never bending tighter than a marker
 * this wide can (rMin) — so no corner, notch or fold anywhere:
 * 1) a centripetal Catmull-Rom curve through D (no overshoot where the points are spaced unevenly), 2) eased with a
 * small Gaussian so its bend changes gradually, 3) any bend still tighter than rMin rounded off locally, 4) resampled
 * evenly. Every point keeps u: D[i] is at u = i.
 */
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
  const blur = (Q, sig, mask) => {
    const N = Q.length, r = Math.ceil(sig * 2.5), wt = []; for (let j = -r; j <= r; j++) wt.push(Math.exp(-(j * j) / (2 * sig * sig)));
    return Q.map((q, k) => {
      const m = mask ? mask[k] : 1; if (m <= 0 || k === 0 || k === N - 1) return q;
      const rr = Math.min(r, k, N - 1 - k); let sx = 0, sy = 0, c = 0; // (symmetric near the ends, so they stay put)
      for (let j = -rr; j <= rr; j++) { const p = Q[k + j], g = wt[j + r]; sx += p.x * g; sy += p.y * g; c += g; }
      return { x: q.x + (sx / c - q.x) * m, y: q.y + (sy / c - q.y) * m, u: q.u };
    });
  };
  // the shape (through every point), then ONE cubic B-spline on evenly spaced controls along it: its bend changes
  // continuously everywhere, so the edges never ripple, and no turn is tighter than the controls' spacing allows
  // even controls along the shape, then FAIRED: a bi-Laplacian flow (the way type designers fair a curve) irons out
  // every small lump and uneven bend, while big forms — loops, waves, the bowl — keep their shape. Ends stay put.
  const h = hCtl, ev = even(raw), ctl = [ev[0]];
  { let acc = 0;
    for (let i = 1; i < ev.length; i++) { acc += Math.hypot(ev[i].x - ev[i - 1].x, ev[i].y - ev[i - 1].y); if (acc >= h) { ctl.push({ ...ev[i] }); acc = 0; } }
    if (acc < h * 0.5 && ctl.length > 2) ctl.pop();
    ctl.push({ ...ev[ev.length - 1] }); }
  { const N = ctl.length, X0 = Float64Array.from(ctl, (q) => q.x), Y0 = Float64Array.from(ctl, (q) => q.y);
    let X = X0.slice(), Y = Y0.slice(); const LX = new Float64Array(N), LY = new Float64Array(N);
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
/** a handwritten loop, as control points (x along the way the line goes, y up), for a unit size: like an "l" or an
 *  "e" — up the right side, over the top, down the left, across itself and on */
const LOOP_K = [[-0.6, 0.0], [0.1, 0.18], [0.5, 0.7], [0.3, 1.1], [-0.15, 1.05], [-0.3, 0.55], [-0.05, 0.02], [0.5, -0.03], [0.95, 0.0]];
/** the loop placed at (cx, cy), the line going along angle ang; dir -1 = to the left of the way it goes (above, going
 *  right), 1 = to the right (below) */
const loopK = (cx, cy, ang, h, wd, dir = -1) => {
  const ax = Math.cos(ang), ay = Math.sin(ang), nx = -ay * -dir, ny = ax * -dir;
  return LOOP_K.map(([x, y]) => [cx + ax * x * wd - nx * y * h, cy + ay * x * wd - ny * y * h]);
};
/** a smooth (Gaussian) read of a list: sig in points, or one per point */
function gauss(F, sig) {
  const n = F.length, out = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const s = typeof sig === 'number' ? sig : sig[k]; if (s < 0.3) { out[k] = F[k]; continue; }
    const r = Math.ceil(s * 3), q = 1 / (2 * s * s); let sm = 0, c = 0;
    for (let j = -r; j <= r; j++) { const g = Math.exp(-j * j * q); sm += F[k + j < 0 ? 0 : k + j >= n ? n - 1 : k + j] * g; c += g; }
    out[k] = sm / c;
  }
  return out;
}
/** add the stroke's quads from point a up to `to` (may lie between two points) to the path: the last one is cut
 *  straight across exactly there, so the tip moves and turns continuously. One path for body and tip, nothing to flicker */
function quadsTo(c, P, H, a, to, cam, lo = -Infinity, hi = Infinity) {
  const n = P.length - 1, end = Math.min(n, Math.floor(to)), f = to - end;
  for (let k = a; k < end; k++) {
    const p = P[k], q = P[k + 1]; if (Math.max(p.x, q.x) < lo || Math.min(p.x, q.x) > hi) continue;
    const h = H[k]; c.moveTo(h[0][0] - cam, h[0][1]); for (let j = 1; j < 4; j++) c.lineTo(h[j][0] - cam, h[j][1]); c.closePath();
  }
  if (f > 1e-4 && end < n && end >= a) {
    const { L, R } = H, l = [lerp(L[end][0], L[end + 1][0], f), lerp(L[end][1], L[end + 1][1], f)], g = [lerp(R[end][0], R[end + 1][0], f), lerp(R[end][1], R[end + 1][1], f)];
    const q = [L[end], l, g, R[end]]; let ar = 0; for (let j = 0; j < 4; j++) { const u = q[j], v = q[(j + 1) % 4]; ar += u[0] * v[1] - v[0] * u[1]; }
    if (ar < 0) q.reverse();
    c.moveTo(q[0][0] - cam, q[0][1]); for (let j = 1; j < 4; j++) c.lineTo(q[j][0] - cam, q[j][1]); c.closePath();
  }
}
const sweep = (x0, y0, x1, y1, a) => hull([[x0 - a, y0 - a], [x0 + a, y0 - a], [x0 + a, y0 + a], [x0 - a, y0 + a], [x1 - a, y1 - a], [x1 + a, y1 - a], [x1 + a, y1 + a], [x1 - a, y1 + a]]);
/** draw the mark up to `upto` (0–1 of its length). The square is inset by its corner radius, and the whole shape is
 *  stroked with that radius, round-joined — so every corner comes out softly rounded, like the Moveo square. */
function drawMark(c, m, upto, cam) {
  const n = m.pts.length - 1, at = clamp(upto, 0, 1) * n, i = Math.floor(at), f = at - i;
  c.beginPath();
  const poly = (P) => { c.moveTo(P[0][0] - cam, P[0][1]); for (let k = 1; k < P.length; k++) c.lineTo(P[k][0] - cam, P[k][1]); c.closePath(); };
  for (let k = 0; k < Math.min(i, m.hulls.length); k++) poly(m.hulls[k]);
  const p = m.pts[Math.min(i, n)], q = m.pts[Math.min(i + 1, n)];
  poly(sweep(p[0], p[1], lerp(p[0], q[0], f), lerp(p[1], q[1], f), m.a));
  c.fill();
  c.lineWidth = m.rc * 2; c.lineJoin = 'round'; c.stroke();
}

/* ------------------------------------------------------------------ the pen
 * The line is drawn as a calm, steady hand draws it: the pen's direction only ever changes smoothly — how fast it
 * turns rises and falls softly, it never jumps — so every loop, wave and turn is one continuous gesture, with no
 * kink, no step and no tremble anywhere. A move is a length and how the heading turns along it (y is down, so a
 * positive turn is clockwise).
 */
const ease0 = (t) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI); // 0 → 1, flat at both ends: turning starts and stops softly
function Pen(x, y, th = 0, step = 3) {
  const pts = [{ x, y }];
  const self = {
    x, y, th, pts,
    go(len, f = () => 0) {
      const n = Math.max(1, Math.round(len / step)), ds = len / n, base = self.th, from = pts.length - 1;
      for (let i = 1; i <= n; i++) { const a = base + f((i - 0.5) / n); self.x += Math.cos(a) * ds; self.y += Math.sin(a) * ds; pts.push({ x: self.x, y: self.y }); }
      self.th = base + f(1);
      return { from, to: pts.length - 1 };
    },
    line: (len) => self.go(len),
    /** a smooth bend to a new direction */
    turn: (len, ang) => self.go(len, (t) => ang * ease0(t)),
    /** out and back: the line ends shifted sideways (to the pen's right for ang > 0), going the same way again */
    bump: (len, ang) => self.go(len, (t) => ang * Math.sin(Math.PI * t) ** 2),
    /** one full loop (dir -1 anticlockwise: above the line when it runs right), like a handwritten "e": the turning
     *  swells and fades over the whole loop (never sudden), so it opens wide and round; lean > 0 tips it forward */
    loop: (len, dir = -1, lean = 0.3) => self.go(len, (t) => dir * Math.PI * (1 - Math.cos(Math.PI * (t + lean * t * (1 - t))))),
    /** a smooth curve through K (absolute points; it starts where the pen is) — returns its range and a way to find
     *  the point that came from control k */
    spline(K) {
      const from = pts.length - 1, S = bspline([[self.x, self.y], ...K], step);
      for (let i = 1; i < S.length; i++) pts.push({ x: S[i].x, y: S[i].y });
      const a = S[S.length - 2], b = S[S.length - 1];
      self.x = b.x; self.y = b.y; self.th = Math.atan2(b.y - a.y, b.x - a.x);
      // control k of K is control k + 1 of the curve, at u ≈ k + 2
      const at = (k) => { const uu = k + 2; let i = 0; while (i < S.length - 1 && S[i].u < uu) i++; return from + i; };
      return { from, to: pts.length - 1, at };
    },
    save: () => ({ x: self.x, y: self.y, th: self.th, n: pts.length }),
    restore: (k) => { self.x = k.x; self.y = k.y; self.th = k.th; pts.length = k.n; },
  };
  return self;
}
/** a loop's size for its length: its height (across the way it goes) and how far it gets along */
const loopShape = (() => {
  const memo = {};
  return (dir, lean) => {
    const key = `${dir}|${lean}`;
    if (!memo[key]) { const q = Pen(0, 0, 0, 1); q.loop(1000, dir, lean); let lo = 0, hi = 0; q.pts.forEach((p) => { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }); memo[key] = { h: (hi - lo) / 1000, adv: q.x / 1000 }; }
    return memo[key];
  };
})();
/** the bump that moves the line d sideways over len (and how far forward that gets it) */
function bumpFor(len, d) {
  const off = (a) => { let sn = 0, cs = 0; for (let i = 0; i < 48; i++) { const h = a * Math.sin((Math.PI * (i + 0.5)) / 48) ** 2; sn += Math.sin(h); cs += Math.cos(h); } return [(len * sn) / 48, (len * cs) / 48]; };
  let lo = -1.4, hi = 1.4;
  for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (off(mid)[0] < d) lo = mid; else hi = mid; }
  const a = (lo + hi) / 2;
  return { a, fwd: off(a)[1] };
}
/** a box around part of a line (with the line's own width) */
function boxOf(P, from, to, pad = 0) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (let i = from; i <= to; i++) { const p = P[i]; if (p.x < l) l = p.x; if (p.x > r) r = p.x; if (p.y < t) t = p.y; if (p.y > b) b = p.y; }
  l -= pad; t -= pad; r += pad; b += pad;
  return { l, t, r, b, w: r - l, h: b - t, cx: (l + r) / 2, cy: (t + b) / 2 };
}

/* ------------------------------------------------------------------ content */

/** stacked logo: "moveo" sized so both words are exactly the same width (measured on the letters' ink) */
const inkCtx = document.createElement('canvas').getContext('2d');
/** where a word's letters really start and end, from its own left edge (letter-spacing added by hand, so it works
 *  in every browser, also where canvas letterSpacing isn't supported) */
function inkOf(el) {
  const cs = getComputedStyle(el), text = el.textContent, ls = parseFloat(cs.letterSpacing) || 0;
  inkCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if ('letterSpacing' in inkCtx) inkCtx.letterSpacing = '0px';
  const m = inkCtx.measureText(text);
  const left = -m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight + (text.length - 1) * ls;
  return { left, width: right - left };
}
function evenStack(lk, on) {
  const mv = lk.querySelector('.moveo');
  mv.style.fontSize = ''; mv.style.marginLeft = '';
  if (!on) return;
  // stacked: "moveo" as wide as "create" (the outlines are cropped to the ink, so the edges meet exactly)
  mv.style.fontSize = `${(LOGO_W.c / LOGO_W.m).toFixed(4)}em`;
}
/* her final logo (logo/moveo-create-horizontal-*.svg), as outlines: 1000 units = 1em, so the lockup sizes with
   font-size like type did. Two pieces, so it can also stack; they share one baseline (LOGO_BASE of the height). */
const LOGO_GAP = 0.1760, LOGO_BASE = 0.97841, LOGO_W = { m: 3.0090, c: 3.6700 };
const LOCKUP_IN = '<span class="moveo"><svg viewBox="80 -652.5 3009 666.9" style="width:3.0090em;height:0.6669em" aria-hidden="true" focusable="false"><path fill="currentColor" d="M508.0 -295.0C508.0 -377.0 557.0 -423.0 622.0 -423.0C688.0 -423.0 736.0 -377.0 736.0 -295.0V0.0H836.0V-295.0C836.0 -436.0 746.0 -520.0 626.0 -520.0C553.0 -520.0 493.0 -488.0 458.0 -432.0C423.0 -488.0 363.0 -520.0 290.0 -520.0C171.0 -520.0 80.0 -436.0 80.0 -295.0V0.0H180.0V-295.0C180.0 -377.0 229.0 -423.0 294.0 -423.0C360.0 -423.0 408.0 -377.0 408.0 -295.0V0.0H508.0ZM1179.0 10.0C1334.0 10.0 1446.0 -100.0 1446.0 -255.0C1446.0 -409.0 1334.0 -520.0 1179.0 -520.0C1025.0 -520.0 912.0 -409.0 912.0 -255.0C912.0 -100.0 1025.0 10.0 1179.0 10.0ZM1179.0 -87.0C1083.0 -87.0 1014.0 -158.0 1014.0 -255.0C1014.0 -352.0 1083.0 -423.0 1179.0 -423.0C1276.0 -423.0 1344.0 -352.0 1344.0 -255.0C1344.0 -158.0 1276.0 -87.0 1179.0 -87.0ZM1804.0 -64.0 1978.0 -510.0H1872.0L1728.0 -112.0C1726.0 -107.0 1723.0 -104.0 1719.0 -104.0C1714.0 -104.0 1711.0 -107.0 1709.0 -112.0L1562.0 -510.0H1454.0L1630.0 -64.0C1650.0 -10.0 1678.0 5.0 1717.0 5.0C1755.0 5.0 1782.0 -7.0 1804.0 -64.0ZM2502.0 -154.0H2403.0C2376.0 -101.0 2315.0 -79.0 2254.0 -79.0C2158.0 -79.0 2091.0 -143.0 2091.0 -198.0C2091.0 -214.0 2100.0 -222.0 2118.0 -222.0H2501.0C2505.0 -240.0 2507.0 -258.0 2507.0 -279.0C2507.0 -419.0 2402.0 -520.0 2255.0 -520.0C2099.0 -520.0 1986.0 -411.0 1986.0 -255.0C1986.0 -100.0 2096.0 10.0 2250.0 10.0C2365.0 10.0 2464.0 -42.0 2502.0 -154.0ZM2256.0 -434.0C2348.0 -434.0 2408.0 -373.0 2408.0 -320.0C2408.0 -308.0 2400.0 -301.0 2388.0 -301.0H2088.0C2100.0 -382.0 2165.0 -434.0 2256.0 -434.0ZM2822.0 10.0C2977.0 10.0 3089.0 -100.0 3089.0 -255.0C3089.0 -409.0 2977.0 -520.0 2822.0 -520.0C2668.0 -520.0 2555.0 -409.0 2555.0 -255.0C2555.0 -100.0 2668.0 10.0 2822.0 10.0ZM2822.0 -87.0C2726.0 -87.0 2657.0 -158.0 2657.0 -255.0C2657.0 -352.0 2726.0 -423.0 2822.0 -423.0C2919.0 -423.0 2987.0 -352.0 2987.0 -255.0C2987.0 -158.0 2919.0 -87.0 2822.0 -87.0Z"/></svg></span><span class="wordmark"><span class="cr"><svg viewBox="3265 -652.5 3670 666.9" style="width:3.6700em;height:0.6669em" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3903.3 -216.9Q3896.1 -147.6 3852.9 -95.4Q3809.7 -43.2 3740.8 -14.4Q3672.0 14.4 3586.5 14.4Q3492.0 14.4 3420.0 -19.8Q3348.0 -54.0 3307.5 -115.2Q3267.0 -176.4 3267.0 -256.5Q3267.0 -337.5 3307.5 -398.7Q3348.0 -459.9 3420.0 -494.6Q3492.0 -529.2 3586.5 -529.2Q3672.0 -529.2 3740.8 -500Q3809.7 -470.7 3852.9 -418.9Q3896.1 -367.2 3903.3 -297.0H3720.6Q3710.7 -342.9 3674.7 -367.7Q3638.7 -392.4 3586.5 -392.4Q3546.0 -392.4 3515.8 -376.7Q3485.7 -360.9 3469.1 -330.8Q3452.4 -300.6 3452.4 -256.5Q3452.4 -213.3 3469.1 -183.2Q3485.7 -153.0 3515.8 -137.2Q3546.0 -121.5 3586.5 -121.5Q3638.7 -121.5 3675.1 -147.6Q3711.6 -173.7 3720.6 -216.9ZM3941.8 -513.9H4129L4159.6 -330.3V0.0H3976V-341.1ZM4400.8 -522.0V-365.4Q4373.8 -370.8 4350 -373.1Q4326.1 -375.3 4306.3 -375.3Q4266.7 -375.3 4233.4 -359.6Q4200.1 -343.8 4179.9 -307.8Q4159.6 -271.8 4159.6 -211.5L4124.5 -254.7Q4131.7 -310.5 4146.1 -359.6Q4160.5 -408.6 4185.3 -446.9Q4210 -485.1 4246.9 -507.2Q4283.8 -529.2 4336.9 -529.2Q4352.2 -529.2 4368.4 -527.4Q4384.6 -525.6 4400.8 -522.0ZM4745.2 14.4Q4651.6 14.4 4578.2 -19.8Q4504.9 -54.0 4462.6 -115.7Q4420.3 -177.3 4420.3 -259.2Q4420.3 -339.3 4460.8 -400.1Q4501.3 -460.8 4571.9 -495.0Q4642.6 -529.2 4731.7 -529.2Q4824.4 -529.2 4889.6 -489.2Q4954.9 -449.1 4990.4 -376.2Q5026 -303.3 5026 -204.3H4568.8V-315.0H4922.5L4862.2 -276.3Q4858.6 -315.9 4842.4 -343.4Q4826.2 -370.8 4799.6 -385.2Q4773.1 -399.6 4736.2 -399.6Q4695.7 -399.6 4666.9 -383.4Q4638.1 -367.2 4621.9 -338.9Q4605.7 -310.5 4605.7 -272.7Q4605.7 -224.1 4627.7 -190.3Q4649.8 -156.6 4692.5 -138.6Q4735.3 -120.6 4797.4 -120.6Q4854.1 -120.6 4910.3 -135.5Q4966.6 -150.3 5012.5 -177.3V-60.3Q4959.4 -24.3 4891.4 -5Q4823.5 14.4 4745.2 14.4ZM5561.5 0.0 5538.1 -185.4 5562.4 -256.5 5538.1 -327.6 5561.5 -513.9H5752.3L5719.9 -257.4L5752.3 0.0ZM5604.7 -256.5Q5592.1 -175.5 5554.7 -114.3Q5517.4 -53.1 5460.2 -19.4Q5403.1 14.4 5330.2 14.4Q5254.6 14.4 5197.4 -19.4Q5140.3 -53.1 5107.9 -114.8Q5075.5 -176.4 5075.5 -256.5Q5075.5 -338.4 5107.9 -399.6Q5140.3 -460.8 5197.4 -495.0Q5254.6 -529.2 5330.2 -529.2Q5403.1 -529.2 5460.2 -495.5Q5517.4 -461.7 5555.2 -400.9Q5593 -340.2 5604.7 -256.5ZM5261.8 -256.5Q5261.8 -218.7 5277.5 -189.0Q5293.3 -159.3 5321.2 -142.7Q5349.1 -126.0 5385.1 -126.0Q5422.9 -126.0 5456.2 -142.7Q5489.5 -159.3 5514.7 -189.0Q5539.9 -218.7 5552.5 -256.5Q5539.9 -295.2 5514.7 -324.9Q5489.5 -354.6 5456.2 -371.7Q5422.9 -388.8 5385.1 -388.8Q5349.1 -388.8 5321.2 -371.7Q5293.3 -354.6 5277.5 -324.9Q5261.8 -295.2 5261.8 -256.5ZM5788.3 -378.0V-458.1L5892.7 -500.4L5971.9 -652.5H6076.3V-513.9H6292.3V-378.0H6076.3V-226.8Q6076.3 -171.0 6098.8 -148.5Q6121.3 -126.0 6180.7 -126.0Q6218.5 -126.0 6247.7 -132.8Q6277 -139.5 6301.3 -150.3V-11.7Q6274.3 -1.8 6230.2 6.3Q6186.1 14.4 6139.3 14.4Q6053.8 14.4 5999.3 -11.7Q5944.9 -37.8 5918.8 -86.9Q5892.7 -135.9 5892.7 -201.6V-378.0ZM6653.9 14.4Q6560.3 14.4 6486.9 -19.8Q6413.6 -54.0 6371.3 -115.7Q6329 -177.3 6329 -259.2Q6329 -339.3 6369.5 -400.1Q6410 -460.8 6480.6 -495.0Q6551.3 -529.2 6640.4 -529.2Q6733.1 -529.2 6798.3 -489.2Q6863.6 -449.1 6899.1 -376.2Q6934.7 -303.3 6934.7 -204.3H6477.5V-315.0H6831.2L6770.9 -276.3Q6767.3 -315.9 6751.1 -343.4Q6734.9 -370.8 6708.3 -385.2Q6681.8 -399.6 6644.9 -399.6Q6604.4 -399.6 6575.6 -383.4Q6546.8 -367.2 6530.6 -338.9Q6514.4 -310.5 6514.4 -272.7Q6514.4 -224.1 6536.4 -190.3Q6558.5 -156.6 6601.2 -138.6Q6644 -120.6 6706.1 -120.6Q6762.8 -120.6 6819 -135.5Q6875.3 -150.3 6921.2 -177.3V-60.3Q6868.1 -24.3 6800.1 -5Q6732.2 14.4 6653.9 14.4Z"/></svg></span></span><span class="sr">moveo create</span>';
const LOCKUP = `<span class="lk">${LOCKUP_IN}</span>`;

/** Above the line. x in screen heights (u) from where the line starts; y 0–1 (0.5 = middle). */
const SAYS = [
  { cue: true, html: 'scroll →', cls: 'say--small say--cue' },
  // what the client comes with — one at a time, always in the same place (top left)
  // two lines, one size: the start light, the end bold (her pick "B" from the caption board)
  { x: 1.85, html: '<span class="l1">A new product</span><span class="l2"><em>to launch.</em></span>' },
  { x: 3.6, html: '<span class="l1">Sales that need</span><span class="l2"><em>a push.</em></span>' },
  { x: 5.2, html: '<span class="l1">A brand nobody</span><span class="l2">scrolls past… <em>yet.</em></span>' },
  // and what we bring: it stays up through the three loops (the thinking · the craft · the doing) until the burst
  { x: 7.3, html: '<span class="l1">We make it</span><span class="l2"><em>all flow.</em></span>' },
];

/**
 * The capabilities. After the story's last loop the line turns down to the right, and the scroll follows it on the
 * diagonal: every screen on the way is one big scribble of the line with a group of what we do written along it
 * (DM Mono, a dot between them), sliding slowly along the line. Last: the buzzwords — and from there the line runs
 * straight down, out of the story, and on under the clients' box.
 * Each scribble is drawn by the pen in its own unit g; the build scales each one to fill its screen.
 */
const CAPS = [
  { c: C.violet, tx: '#fff', words: ['brand strategy', 'positioning', 'naming', 'messaging', 'branding', 'visual identity', 'logo design', 'tone of voice', 'brand books', 'storytelling', 'packaging', 'print', 'pitch decks', 'presentations', 'investor decks'] },
  { c: C.pink, tx: '#fff', words: ['product strategy', 'discovery', 'research', 'user interviews', 'workshops', 'UX', 'UI', 'product design', 'user flows', 'wireframes', 'prototyping', 'MVPs', 'design systems', 'usability testing', 'accessibility', 'web design', 'web development', 'landing pages', 'e-commerce', 'apps', 'SaaS', 'dashboards', 'no-code', 'CMS', 'vibe coding'] },
  { c: C.blue, tx: '#fff', words: ['go-to-market', 'launches', 'campaigns', 'performance marketing', 'paid social', 'PPC', 'content strategy', 'content', 'copywriting', 'social media', 'community', 'influencers', 'email marketing', 'newsletters', 'CRM', 'lead generation', 'funnels', 'CRO', 'A/B testing', 'analytics', 'data', 'growth', 'retention', 'sales enablement', 'events'] },
  { c: C.peach, tx: C.ink, words: ['AI strategy', 'AI agents', 'AI workflows', 'custom GPTs', 'chatbots', 'prompt design', 'AI content', 'AI video', 'AI images', 'voice AI', 'personalization at scale', 'automations', 'integrations', 'marketing automation', 'video', 'motion', 'animation', '3D', 'illustration', 'photography', 'sound'] },
];
/* one scribble per screen, each a different gesture (the pen starts and ends each one going down the diagonal) */
const CAP_SHAPES = [
  // two big loops, both hanging below the line
  (p, g) => { p.loop(4.4 * g, 1, 0.15); p.line(0.3 * g); p.loop(3.2 * g, 1, 0.2); },
  // up, one big loop, over a round hump and down
  (p, g) => { p.turn(0.8 * g, -1.3); p.loop(4.6 * g, 1, 0.2); p.turn(1.6 * g, 2.2); p.line(0.6 * g); p.turn(0.8 * g, -0.9); },
  // a loop, a long easy wave, and a loop the other way
  (p, g) => { p.loop(3.8 * g, 1, 0.25); p.bump(2.4 * g, -1.1); p.loop(3.2 * g, -1, 0.3); },
  // one wide loop under a calm wave
  (p, g) => { p.turn(1.2 * g, -1.0); p.loop(5.4 * g, 1, 0.05); p.turn(1.2 * g, 1.0); },
];
/* and on every screen, more lines cross it (as in "take the scenic route"): each comes in from outside the screen,
   writes a loop or two and leaves again, in another brand colour, with its own share of the words. Points are in
   screen fractions (x of the width, y of the height); a loop {at, h, wd, dir} sits where it is, turned along the way
   the line goes there (h and wd in screen fractions of the shorter side). */
const XTRA = [
  [[-0.15, 0.3], [0.08, 0.28], { at: [0.27, 0.34], h: 0.36, wd: 0.22 }, [0.5, 0.42], [0.74, 0.3], [1.15, 0.2]],
  [[0.12, 1.15], [0.2, 0.92], { at: [0.36, 0.68], h: 0.3, wd: 0.2 }, [0.58, 0.58], { at: [0.78, 0.42], h: 0.26, wd: 0.17, dir: 1 }, [1.15, 0.22]],
  [[0.64, -0.15], [0.68, 0.12], { at: [0.74, 0.55], h: 0.3, wd: 0.19, dir: 1 }, [0.55, 0.82], [0.3, 0.9], [-0.15, 0.78]],
  [[1.15, 0.86], [0.9, 0.84], { at: [0.62, 0.78], h: 0.3, wd: 0.18 }, [0.36, 0.7], [0.14, 0.52], [-0.15, 0.46]],
];
const XTRA_FOR = [[0, 2, 3], [3, 1, 0], [2, 0, 1], [1, 3, 2]]; // which crossing lines each screen gets (phones: the first two)
const BUZZ = 'all the other buzzwords';
/* the tags that fall into the basket (the last one lands last, on top) */
const PILLS = ['tone of voice', 'custom GPTs', 'storytelling', 'MVPs', 'AI strategy', 'design systems', 'apps', 'lead generation', 'content', 'pitch decks',
  'brand books', 'e-commerce', 'AI agents', 'social media', 'product strategy', 'AI workflows', 'CRO', 'UX / UI', 'positioning', 'CRM',
  'analytics', 'automations', 'go-to-market', 'influencers', 'chatbots', 'naming', 'logo design', 'visual identity', 'paid media', 'product design',
  'vibe coding', 'packaging', 'prototyping', 'web development', 'brand strategy', 'and all the other buzzwords'];
/* the basket, as she composed it (capabilities-brush.svg, 2000 × 1015): [centre x, centre y, angle, width, colour, tag],
   every tag 48 high, in the order they lie (the first at the bottom); the black one last, on top.
   */
const BASKET = [
  [1463.0, 447.8, 38.04, 188.4, '#9b6bff', 'tone of voice'],
  [1154.4, 873.7, 12.16, 192.2, '#ff9e6e', 'custom GPTs'],
  [1039.3, 807.5, 5.70, 169.8, '#9b6bff', 'AI strategy'],
  [1414.9, 804.9, -21.57, 245.2, '#ff5fa8', 'web development'],
  [1209.5, 835.6, 14.52, 171.8, '#4f6bff', 'storytelling'],
  [1174.0, 775.4, 15.63, 221.5, '#3ddbd0', 'design systems'],
  [1340.5, 787.0, -20.67, 106.9, '#9b6bff', 'MVPs'],
  [1220.2, 725.0, 15.31, 220.8, '#4f6bff', 'lead generation'],
  [1316.1, 703.5, 16.41, 172.8, '#ff9e6e', 'pitch decks'],
  [1446.2, 741.5, -21.83, 97.4, '#4f6bff', 'apps'],
  [1313.3, 653.8, 17.34, 131.0, '#ff5fa8', 'content'],
  [1400.9, 639.0, 37.52, 184.6, '#3ddbd0', 'brand books'],
  [930.7, 714.8, 32.07, 184.3, '#ff5fa8', 'social media'],
  [1249.5, 584.9, -57.68, 240.4, '#9b6bff', 'product strategy'],
  [1546.1, 683.9, 33.96, 183.6, '#ff9e6e', 'e-commerce'],
  [1177.5, 610.9, -56.25, 147.2, '#ff5fa8', 'analytics'],
  [1040.6, 736.8, -86.72, 94.2, '#ff9e6e', 'CRM'],
  [995.4, 665.0, 1.55, 149.8, '#4f6bff', 'AI agents'],
  [1395.2, 575.8, 37.38, 191.3, '#4f6bff', 'AI workflows'],
  [1090.2, 582.8, -25.70, 190.3, '#3ddbd0', 'automations'],
  [913.4, 617.0, 1.08, 168.5, '#9b6bff', 'influencers'],
  [993.2, 530.5, 78.53, 125.6, '#ff9e6e', 'naming'],
  [1077.2, 537.0, -25.63, 111.1, '#4f6bff', 'UX / UI'],
  [900.6, 569.6, 0.95, 147.2, '#ff5fa8', 'chatbots'],
  [1597.1, 660.1, 35.17, 201.9, '#3ddbd0', 'visual identity'],
  [905.5, 462.7, -88.78, 166.7, '#ff9e6e', 'paid media'],
  [1506.1, 574.4, -52.56, 89.4, '#ff5fa8', 'CRO'],
  [1630.6, 625.5, 35.12, 168.3, '#9b6bff', 'positioning'],
  [1206.6, 479.5, -21.27, 171.1, '#ff5fa8', 'logo design'],
  [1398.9, 518.1, 38.09, 192.0, '#ff9e6e', 'go-to-market'],
  [1158.8, 447.1, -21.23, 170.9, '#3ddbd0', 'vibe coding'],
  [999.8, 428.3, 49.14, 215.1, '#9b6bff', 'product design'],
  [1271.2, 395.1, 38.67, 161.3, '#4f6bff', 'packaging'],
  [1432.9, 484.6, 38.12, 178.1, '#3ddbd0', 'prototyping'],
  [1645.2, 524.3, 0.70, 216.2, '#ff9e6e', 'brand strategy'],
  // more of what we do, in the places still free in her heap
  [856, 476, -88, 102.0, '#4f6bff', 'SaaS'],
  [1498, 412, 36, 177.0, '#ff5fa8', 'dashboards'],
  [1576, 408, 36, 189.5, '#3ddbd0', 'newsletters'],
  [1690, 412, -88, 152.0, '#9b6bff', 'AI video'],
  [1738, 368, -88, 127.0, '#ff9e6e', 'motion'],
  [1666, 592, 36, 77.0, '#ff5fa8', '3D'],
  [1090, 416, -14, 89.5, '#9b6bff', 'CMS'],
  [1467.1, 830.0, -21.69, 369.6, '#111111', 'and all the other buzzwords'],
];
/* and her bowl: the line's middle, from the trough before its left rim (468, 637), over the rim, through the bowl, up the
   right wall and over its top */
const BASKET_LINE = '468,637 484,634 499,628 512,620 525,610 538,597 548,584 558,570 568,555 577,540 586,522 596,507 605,492 616,478 627,466 639,456 653,448 667,442 684,440 703,439 721,441 736,445 753,455 763,465 772,478 778,490 784,507 788,525 790,540 792,558 792,575 792,592 793,609 793,626 795,644 798,661 801,677 807,695 814,712 822,729 831,745 842,760 852,775 862,788 874,802 887,816 900,828 914,840 928,852 943,862 959,872 974,881 990,889 1007,897 1022,904 1040,910 1056,916 1073,921 1091,926 1109,930 1126,934 1144,937 1162,940 1178,942 1198,944 1215,945 1234,946 1251,947 1268,947 1287,947 1306,946 1323,945 1341,944 1360,942 1376,939 1394,936 1412,933 1430,929 1448,925 1465,920 1482,914 1499,908 1515,900 1531,892 1546,884 1562,875 1576,865 1590,855 1603,844 1617,832 1629,819 1641,806 1653,792 1663,779 1674,763 1684,748 1694,733 1703,718 1712,701 1720,686 1728,670 1735,652 1742,637 1749,621 1756,603 1762,586 1768,570 1775,552 1781,535 1787,518 1793,501 1800,482 1806,467 1814,450 1821,434 1829,418 1838,402 1847,386 1856,371 1866,356 1877,342 1888,327 1899,314 1910,302 1924,290 1937,281 1950,274 1967,269 1982,266 1996,266 2017,267 2038,273 2055,281 2072,292 2087,302 2102,314 2116,325 2130,337'.split(' ').map((q) => q.split(',').map(Number));
/* the last one: the line levels out and runs right (the words ride here), turns back in one wide round turn, runs
   back left under itself, and turns straight down — out of the screen, towards the clients */
function buzzShape(p, g, beta, narrow) {
  p.turn(1.2 * g, -beta);
  const a = p.pts.length - 1; p.line(2.4 * g); const b = p.pts.length - 1;
  // narrow screens (the clients' title sits above its box there): one round turn straight down at the right, so the
  // line runs on beside the title, not through it
  if (narrow) { p.turn(1.9 * g, Math.PI / 2); return { from: a, to: b }; }
  p.turn(2.3 * g, Math.PI);
  p.line(1.1 * g);
  p.turn(1.7 * g, -Math.PI / 2);
  return { from: a, to: b };
}
/**
 * Captions all sit in ONE place — top left — and cross-fade: each is shown from the moment the pen passes its x
 * (in u from where the line starts) until the next one takes over. The line is laid out to stay below that place.
 * STOPS: where each scroll gesture comes to rest (pen position in u), so every scene is complete when it stops;
 * every loop and the end are stops too.
 */
const STOPS = [3.35, 5.1, 7.2], STOPS_M = [2.85, 4.75, 7.1]; // (phones see less behind the pen: they stop on each flourish) // + one stop per sentence on the line, computed: as soon as it is fully written

/**
 * The story's line, as the points it passes through (x in u from where it starts, y 0–1 with 0.5 the middle), scene
 * by scene — each scene its own gesture, after her references: a tall loop, a curl below the line, a long fall and a
 * steep S that turns into an oval, then the three loops (up, down, wide and leaning back). One smooth curve passes
 * through all of them (see throughK). 'loop' marks a loop (it scrolls a little quicker), 'hot' one of the three
 * loops whose word rides out after it. b = the height the line starts at (just after "create").
 */
const STORY = (b) => {
  // a loop as a hand writes it: round (an ellipse rx × ry, turned by lean, drifting forward k per radian so it
  // crosses itself), entered from below-left and left going right. up = above the line (dir -1), else below it
  const ell = (cx, cy, rx, ry, k, lean, dir = -1) => {
    const out = [], c = Math.cos(lean), sn = Math.sin(lean);
    for (let f = 70; f >= -265; f -= 24) {
      const t = (f * Math.PI) / 180, x = rx * Math.cos(t), y = (dir < 0 ? 1 : -1) * ry * Math.sin(t), d = k * ((70 - f) * Math.PI) / 180;
      out.push([cx + x * c - y * sn * (dir < 0 ? 1 : -1) + d, cy + x * sn * (dir < 0 ? 1 : -1) + y * c]);
    }
    return out;
  };
  // a handwritten loop, like an ℓ (the shape of the logos loop): in rising gently, up and over, down steeply across
  // its own entry (a clear crossing, never two strokes running side by side), and out level on the base line.
  // base = the line's height there, wd × h its size; below = hangs under the line
  const LOOP_S = [[-0.6, 0.0], [0.1, 0.18], [0.5, 0.7], [0.3, 1.1], [-0.15, 1.05], [-0.33, 0.62], [-0.18, 0.2], [0.12, 0.02], [0.55, -0.015], [0.95, 0.0]];
  // a wide, lying "e" (her 'Drink well' poster): in level, a long swing forward and up, round back over the top, down
  // across its own entry and out level — one easy gesture
  const LOOP_E = [[-0.75, 0.0], [-0.35, 0.04], [0.05, 0.22], [0.38, 0.48], [0.44, 0.72], [0.15, 0.87], [-0.25, 0.8], [-0.45, 0.52], [-0.38, 0.2], [-0.1, 0.02], [0.45, -0.03], [1.05, 0.0]];
  const eLoop = (cx, base, wd, h, below = false) => LOOP_E.map(([x, y]) => [cx + x * wd, base + (below ? 1 : -1) * y * h]);
  const ell2 = (cx, base, wd, h, below = false) => LOOP_S.map(([x, y]) => [cx + x * wd, base + (below ? 1 : -1) * y * h]);
  return [
    [null, [[0.3, b], [0.65, b + 0.008], [1.0, b + 0.025], [1.35, 0.57], [1.7, 0.66], [2.0, 0.72]]], // it starts with a move · a long dip
    ['loop', ell2(2.5, 0.73, 0.36, 0.33)],                                                        // a new product to launch: one tall loop
    [null, [[3.1, 0.72], [3.35, 0.68], [3.6, 0.63], [3.82, 0.65], [4.0, 0.735], [4.12, 0.785]]],
    ['loop', [[4.22, 0.77], [4.28, 0.68], [4.3, 0.59], [4.33, 0.5], [4.42, 0.43], [4.56, 0.43], [4.7, 0.54], [4.84, 0.675], [4.95, 0.712], [5.08, 0.715]]], // sales that need a push: a steep S, a round top, a soft V
    [null, [[5.32, 0.705], [5.58, 0.67], [5.8, 0.6], [5.97, 0.49], [6.1, 0.4], [6.22, 0.365], [6.34, 0.43], [6.45, 0.58], [6.56, 0.7]]], // a brand: a tall rise and fall …
    ['loop', ell2(6.85, 0.73, 0.3, 0.3)],                                         // … sweeping into a small round loop
  ];
};
/**
 * "We make it all flow.": the three loops as ONE ribbon on one screen, after her FUN reference: in low from the left,
 * up into a round leaning loop, a long diagonal over a high arch, down into a loop that hangs, level across, and a
 * last smaller loop up and out. In px of a reference screen, then fitted to the real one. e = the height the line
 * comes in at (it goes on from the story's line exactly). 'hot' ends where its word begins, on the line itself;
 * 'next' is where the line turns into the next colour.
 */
const FLOW_X = 7.2; // where this screen's left edge is (x in u)
const FLOW = (e, tall) => (tall ? [ // phones, upright tablets: the same ribbon, winding down the screen (reference 375 x 580, under the caption)
  [null, [[24, e + 2]]],
  ['hot', [[92, 262], [158, 214], [178, 144], [146, 82], [88, 66], [40, 100], [40, 160], [84, 200]]],
  [null, [[146, 196], [206, 146]]],
  ['next', [[262, 84], [314, 76], [344, 124]]],
  ['hot', [[340, 204], [306, 276], [240, 306], [180, 282], [176, 232], [222, 208]]],
  [null, [[288, 226]]],
  ['next', [[322, 288], [286, 350], [204, 388]]],
  ['hot', [[128, 430], [112, 488], [160, 528], [236, 510], [278, 454], [254, 402], [198, 408], [180, 468], [216, 526]]],
  [null, [[286, 548], [364, 536], [440, 512]]],
] : [ // wide screens (reference 1280 x 800)
  [null, [[20, e + 8], [130, 628]]],
  ['hot', [[256, 628], [350, 556], [376, 450], [326, 358], [228, 322], [134, 362], [108, 452], [164, 530]]],
  [null, [[276, 556], [394, 516], [492, 416]]],
  ['next', [[592, 296], [704, 232], [806, 284], [856, 410]]],
  ['hot', [[850, 548], [786, 664], [690, 692], [618, 632], [640, 540], [730, 494]]],
  ['next', [[856, 482], [990, 466]]],
  ['hot', [[1100, 420], [1156, 336], [1126, 250], [1038, 224], [968, 282], [970, 388], [1030, 486]]],
  [null, [[1130, 548], [1240, 566], [1340, 562]]],
]);
const MP = { th: 20, fs: 11, pad: 8 }; // phones: the basket's tags (height, DM Mono size, side padding)
const STORY_END_Y = 0.675; // the height her bowl (BASKET_LINE) begins at
/* the basket's right side (her reference "basket"): the wall climbs on into one tall loop over its top, then a second
   loop below, and the line goes on sideways — in her drawing's units, like BASKET_LINE */
const BASKET_LOOPS = [
  [[1905, 292], [1950, 225], [1992, 150], [2015, 85], [1998, 30], [1940, 5], [1872, 15], [1828, 62], [1825, 140], [1862, 220], [1940, 295]],
  [[2040, 360], [2140, 425], [2200, 510], [2185, 600], [2110, 640], [2040, 610], [2020, 535], [2060, 465], [2145, 420], [2250, 398]],
];
const BASKET_OUT = [[2370, 395], [2490, 405], [2610, 420], [2730, 440]]; // on to the right, off the screen
const BK = { top: 0, bot: 947, l: 560, r: 2270 }; // what the basket's view must hold (her units)

/** Written on the line: from / to in u (the line must run left → right there). */
const ONLINE = [
  { from: 0.05, to: 1.6, text: 'It starts with a move.' },
]

/** The three loops: they fill with their colour on hover / tap, and once drawn their words ride through them. */
const LOOPS = [
  { c: C.blue, text: 'the thinking' },
  { c: C.pink, text: 'the craft' },
  { c: C.violet, text: 'the doing' },
];

/* ------------------------------------------------------------------ story */

function initStory() {
  const section = $('.story');
  const sticky = $('.story__sticky');
  const cv = $('.story__canvas');
  const ctx = cv.getContext('2d');
  const off = document.createElement('canvas');
  const oc = off.getContext('2d');
  const track = $('.story__track');
  const words = $('.story__words');
  const clip = $('.story__clip');
  const screensEl = $('.story__screens'), scrCl = $('.clients', screensEl), scrEnd = $('.end', screensEl);
  // a box's place inside its screen (offsets, so the reveal's own movement doesn't count)
  const relRect = (el, scr) => { let x = 0, y = 0, n = el; while (n && n !== scr) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight }; };
  const NS = 'http://www.w3.org/2000/svg';
  let W, H, dpr, u, w, mob, low, bm, pts = [], colors = [], loops = [], active = -1;
  let ecl = { x: 0, y: 0, r: 0 }, mark = null, heading = { x: 1, y: 0 }, hulls = [], hullsW = [], camX = null, camYs = null, nibA = [], iFull = 2, lineRc = 0, start = { x: 0, y: 0 }, follow = 0, flowX = 0, flow0 = 0, flow1 = 1, flowP = 0, flowL0 = 0, flowL1 = 1, flowC0 = 0, worldW = 0, cost = [], travel = 0, D = 0;

  // the opening logo, in its own layer above the canvas (its letters flip where they cross the circle)
  const logoLayer = document.createElement('div');
  logoLayer.className = 'story__logo';
  logoLayer.innerHTML = `<p class="say say--logo is-in">${LOCKUP}</p>`;
  sticky.append(keep(logoLayer));
  const logoEl = $('.say--logo', logoLayer), lk = $('.lk', logoLayer), crEl = $('.cr', logoLayer);

  // captions live in their own layer: they don't travel with the line, they hold one place on the screen
  const capLayer = document.createElement('div');
  capLayer.className = 'story__captions';
  sticky.append(keep(capLayer));
  const says = SAYS.map((s) => {
    const el = document.createElement('p');
    el.className = 'say' + (s.cls ? ' ' + s.cls : s.center ? ' say--slide say--center' : ' say--slide');
    el.innerHTML = s.html;
    capLayer.append(el);
    return { ...s, el };
  });
  let capTop = 0;

  // after the story: the diagonal (see CAPS). camKeys = where the camera rests for each screen, by line length
  let E = 0, hazeV = 0, camKeys = [], worldH = 0;

  // words ON the line: an SVG textPath on the same curve, revealed only where the line has been drawn
  const svgText = (cls) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('fill', 'none');
    path.id = `p${Math.random().toString(36).slice(2, 8)}`;
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('class', cls);
    text.setAttribute('clip-path', 'url(#story-clip)');
    text.setAttribute('dy', '0.35em'); // centred on the line in every browser (= Chrome's "central" for DM Mono)
    const tp = document.createElementNS(NS, 'textPath');
    tp.setAttribute('href', `#${path.id}`);
    text.append(tp);
    words.append(path, text); keep(path, text);
    return { path, text, tp };
  };
  const online = ONLINE.map((o) => { const t = svgText('ontrack'); t.tp.textContent = o.text; return { ...o, ...t, on: false }; });
  const rides = LOOPS.map((l) => {
    const t = svgText('ride');
    t.tp.textContent = l.text;
    return { ...t, on: false };
  });
  // the capabilities, written along their screen's scribble; and the buzzwords
  // the capabilities' tags: one layer in the track, so they move with the camera
  const basketEl = document.createElement('div');
  basketEl.className = 'basket';
  track.append(keep(basketEl));
  let pills = [], pillT = 0, pillTrig = Infinity, pillShown = -1, pillV = null;
  /* lay the tags into the bowl, bottom row first: each row as wide as the bowl is at that height, tags a little
     tilted (now and then a steep one, as things land), the whole pile scaled down until it fits under the rims */
  function layPills(bk) {
    const P = pts, rnd = (() => { let a = 0x9e3779b9; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    if (!pills.length) {
      pills = BASKET.map(([, , , , col, t], i) => {
        const el = document.createElement('span');
        el.className = i === BASKET.length - 1 ? 'pill pill--buzz' : 'pill'; el.textContent = t; el.style.background = col;
        el.style.color = col === C.peach || col === C.aqua ? C.ink : '#fff';
        el.style.zIndex = i === BASKET.length - 1 ? 999 : i + 1; // her order is the order they lie in
        basketEl.append(el);
        return { el, t, ref: BASKET[i] };
      });
    }
    // her composition (capabilities-brush.svg), at the same place and size as her bowl (BASKET_LINE) in the line
    const k = bk.kb, [h0x, h0y] = BASKET_LINE[0], ox = bk.A0.x - h0x * k, oy = bk.A0.y - h0y * k;
    if (bm && bk.packM) {
      const at = new Map(bk.packM.map((m) => [m.i, m]));
      pills.forEach((q, i) => {
        const m = at.get(i), el = q.el;
        el.style.fontSize = `${MP.fs}px`; el.style.height = `${MP.th}px`; el.style.width = `${m ? m.wd.toFixed(1) : 0}px`; el.style.borderRadius = `${(MP.th * 0.19).toFixed(1)}px`;
        Object.assign(q, m ? { rx: bk.A0.x + m.x, ry: bk.A0.y + m.y, ra: m.a } : { rx: null, ry: null, ra: 0 });
      });
    } else
    pills.forEach((q) => {
      const [x, y, ang, wd] = q.ref, el = q.el, ww = wd * k, hh = 48 * k;
      el.style.width = `${ww.toFixed(1)}px`; el.style.height = `${hh.toFixed(1)}px`; el.style.borderRadius = `${(9 * k).toFixed(1)}px`;
      // her type size, unless the word is wider than its tag in our font: then just small enough to fit
      // (phones: the tags are small, so the word fills more of its tag: up to 35% larger, still fitting it)
      let f = 19 * k * 1.02 * (mob ? 1.35 : 1); el.style.fontSize = `${f.toFixed(2)}px`; el.style.width = 'auto';
      const tw = el.offsetWidth; el.style.width = `${ww.toFixed(1)}px`;
      const room = ww - hh * (mob ? 0.35 : 0.55);
      if (tw > room) { f *= room / tw; el.style.fontSize = `${f.toFixed(2)}px`; }
      Object.assign(q, { rx: ox + x * k, ry: oy + y * k, ra: ang });
    });
    // they fall in from the bottom up; the black one last, on top
    const order = pills.slice(0, -1).sort((m, n) => n.ry - m.ry).concat([pills[pills.length - 1]]);
    order.forEach((q, j) => Object.assign(q, { k: j, x0: q.rx + (rnd() - 0.5) * W * 0.12, a0: q.ra + (rnd() - 0.5) * 120, y0: -H * (0.15 + rnd() * 0.35) }));
    pills.forEach((q) => { q.el.style.left = `${q.rx}px`; q.el.style.top = `${q.ry}px`; });
    pillTrig = bk.wall; pillShown = -1; pillV = bk.v;
  }
  // the tags fall in once the line has drawn the bowl: one after another, bottom row first (by time), each landing
  // with a small bounce; scrolling back lifts them out again
  function dropPills(head, dt) {
    if (!pills.length) return;
    const there = head >= pillTrig && (!pillV || (Math.abs(cam - pillV.x) < W * 0.04 && Math.abs(camY - pillV.y) < H * 0.04)); // you see them fall in
    pillT = reduced ? (head >= pillTrig ? 99 : 0) : clamp(pillT + (there ? dt : head >= pillTrig ? 0 : -dt * 3), 0, 99);
    if (pillT === pillShown && (pillT === 0 || pillT === 99)) return;
    pillShown = pillT;
    const g = H * 3.4, base0 = camY; // falling from above the screen
    pills.forEach((q) => {
      const tau = pillT - 0.1 - q.k * 0.05;
      if (tau <= 0 || q.rx == null) { q.el.style.opacity = '0'; return; }
      const from = base0 + q.y0, dist = q.ry - from, tf = Math.sqrt((2 * Math.max(1, dist)) / g);
      let x, y, a;
      if (tau < tf) { const f = tau / tf; y = from + 0.5 * g * tau * tau; x = q.x0 + (q.rx - q.x0) * f; a = q.a0 + (q.ra - q.a0) * f * f; }
      else { const e = tau - tf, d = Math.exp(-7 * e); y = q.ry - H * 0.022 * d * Math.abs(Math.sin(11 * e)); x = q.rx; a = q.ra + (q.a0 - q.ra) * 0.08 * d * Math.cos(12 * e); }
      q.el.style.opacity = '1';
      q.el.style.transform = `translate(${(x - q.rx).toFixed(1)}px,${(y - q.ry).toFixed(1)}px) rotate(${a.toFixed(1)}deg) translate(-50%,-50%)`;
    });
  }
  const polyD = (a) => 'M' + a.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L');

  // scroll px needed per px of line (as on the line site): loops are cheaper than calm stretches
  const SCROLL = { calm: 0.32, loop: 0.24 };
  const lenAtCost = (c) => {
    let lo = 0, hi = cost.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cost[m] <= c) lo = m; else hi = m - 1; }
    const n = Math.min(lo + 1, cost.length - 1);
    const f = cost[n] > cost[lo] ? (c - cost[lo]) / (cost[n] - cost[lo]) : 0;
    return pts[lo].len + (pts[n].len - pts[lo].len) * clamp(f, 0, 1);
  };
  const mctx = document.createElement('canvas').getContext('2d');

  function build() {
    lastDrawn = ''; // a new layout always draws
    dpr = Math.min(2, devicePixelRatio || 1);
    W = sticky.clientWidth; H = sticky.clientHeight;
    if (W < 50 || H < 50) return false; // not laid out yet (e.g. a frame still opening) — the size observer rebuilds
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    off.width = cv.width; off.height = cv.height;
    mob = W < 760;
    low = W > H && H < 500; bm = mob || low; // (a phone on its side; bm: the basket as on phones, with tags of a readable size)
    u = Math.min(H, W * 1.25); // on portrait phones the world follows the width, so shapes stay round
    const Y0 = (y) => H / 2 + (y - 0.5) * u;
    // the caption place: top left, a little below the nav; its depth is the tallest caption
    const gut = mob ? 20 : Math.max(24, W * 0.045);
    capTop = Math.round(low ? 62 : mob ? Math.max(84, H * 0.14) : Math.max(104, H * 0.19));
    let capH = 0;
    says.forEach((s) => { if (s.cue || s.center) return; s.el.style.left = `${gut}px`; s.el.style.top = `${capTop}px`; capH = Math.max(capH, s.el.offsetHeight); });
    const lineLimit = capTop + capH + Math.max(26, u * 0.04);   // nothing of the line may rise above this
    let shift = 0;
    const Y = (y) => Y0(y) + shift;
    w = clamp(Math.min(W, H) * 0.03, 15, 27); // thin, like her white ribbon (still wide enough to write in)

    // the opening logo: side by side (stacked on phones), a little left of centre
    track.style.transform = 'none'; logoLayer.style.transform = 'none'; screensEl.style.transform = 'none';
    lk.classList.toggle('lk--stack', mob);
    evenStack(lk, mob);
    lk.style.fontSize = '100px';
    // the logo is the two words only (no icon): fit them to the screen
    const fs = Math.min(mob ? 200 : 130, 100 * (W * (mob ? 0.5 : 0.56)) / lk.getBoundingClientRect().width); // (phones: stacked, half the screen wide)
    lk.style.fontSize = `${fs.toFixed(1)}px`;
    logoEl.style.left = '0px'; logoEl.style.top = '0px';
    const lw = logoEl.offsetWidth, lh = logoEl.offsetHeight;
    logoEl.style.left = `${Math.round((W - lw) / 2)}px`;
    logoEl.style.top = `${Math.round((H - lh) / 2)}px`;

    // the circle behind "create" — same geometry as the logo board (1.75 × cap height, .38em past the word)
    const sr = sticky.getBoundingClientRect(), cr = crEl.getBoundingClientRect();
    const ccs = getComputedStyle(crEl);
    const crS = crEl.querySelector('svg').getBoundingClientRect(); // (the logo's outlines: baseline, x-height, cap height in em)
    const cap = parseFloat(ccs.fontSize) * 0.6525;
    const base = crS.top + crS.height * LOGO_BASE;
    const xh = parseFloat(ccs.fontSize) * 0.52;
    ecl = { r: cap * 0.875, x: cr.right - sr.left + 0.38 * fs - cap * 0.875, y: base - sr.top - cap * 0.5, ey: base - sr.top - xh / 2 };
    // the logo is just "moveo create" (no icon), centred on the screen
    const cfs = parseFloat(ccs.fontSize), wr = crEl.querySelector('svg').getBoundingClientRect();
    const lr = lk.getBoundingClientRect();
    const dx = Math.round(W / 2 - (lr.left + lr.right) / 2 + sr.left), dy = Math.round(H / 2 - (lr.top + lr.bottom) / 2 + sr.top);
    logoEl.style.left = `${Math.round(parseFloat(logoEl.style.left) + dx)}px`;
    logoEl.style.top = `${Math.round(parseFloat(logoEl.style.top) + dy)}px`;
    ecl.x += dx; ecl.y += dy; ecl.ey += dy;
    // the pen: the same square nib as the scribble, starting about as thick as the letters' stems
    { const s = cfs * 0.15, rc = s * NIB_RC; mark = { s, rc, a: s / 2 - rc }; }
    // where the line starts: just after "create", sitting on its baseline — on the first scroll it sets off
    // straight to the right
    start = { x: wr.right - sr.left + dx + 0.2 * cfs, y: base - sr.top + dy - mark.s / 2 };
    heading = { x: 1, y: 0 };
    const cue = says.find((s) => s.cue);
    cue.el.style.left = `${Math.round((W - cue.el.offsetWidth) / 2)}px`; cue.el.style.top = `${H - 86}px`; // centred, a little up from the bottom
    const X = (x) => start.x + x * u;

    // the line, drawn by the pen: sideways through the story, then (after the last loop) down the diagonal through
    // one screen per group of capabilities, then the buzzwords, and straight down out of the story
    const mn = Math.min(W, H), navB = low ? 56 : mob ? 70 : 88, mg = mob ? 16 : Math.max(28, W * 0.045);
    const beta = clamp(Math.atan2(H, W), 0.42, 0.95), Lc = Math.hypot(W, H) * 0.6;
    const aw = W - mg * 2, ah = H - navB - mg;
    // the two screens after the basket: one screen each (the contact may be taller on a small phone); their boxes'
    // places decide where the line writes its flourishes
    const narrow = W < 1000;
    [scrCl, scrEnd].forEach((el) => { el.style.width = `${W}px`; el.style.minHeight = `${H}px`; });
    fitTitles?.(); // (the titles' size for this width, before their places are read)
    const layout = {
      cS: relRect($('.scene__side', scrCl), scrCl), cB: relRect($('.clients__box', scrCl), scrCl),
      eS: relRect($('.scene__side', scrEnd), scrEnd), eB: relRect($('.end__box', scrEnd), scrEnd),
      pad: Math.min(...['.clients__box', '.end__box'].map((q) => parseFloat(getComputedStyle($(q, screensEl)).paddingTop) || 24)),
      hC: Math.max(H, scrCl.offsetHeight), hE: Math.max(H, scrEnd.offsetHeight),
    };
    // the basket's size: her drawing (2000 × 1015) scaled so the bowl and its rims fill the screen
    // (phones: the whole bowl on screen, both walls in from the edges: rim to rim is ~1120 of her units)
    const kb = bm ? (W - 24 - w) / 1120 : Math.min((H - navB - 24 - w * 1.2 - H * 0.08) / (BK.bot - BK.top), (W * 0.95) / (BK.r - BK.l));
    // phones: the bowl as deep as the tags need (kx = kb across, ky down), the tags packed bottom row first
    const mobPack = (kx, ky) => {
      const [h0x, h0y] = BASKET_LINE[0], apex = BASKET_LINE.findIndex(([x]) => x >= 703), cut = BASKET_LINE.findIndex(([x]) => x >= 1866);
      const B = BASKET_LINE.slice(apex, cut + 1).map(([x, y]) => [(x - h0x) * kx, (y - h0y) * ky]);
      const walls = (y) => { const xs = []; for (let i = 1; i < B.length; i++) { const [ax, ay] = B[i - 1], [bx, by] = B[i]; if ((ay - y) * (by - y) <= 0 && ay !== by) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax)); } return xs.length > 1 ? [Math.min(...xs), Math.max(...xs)] : null; };
      const inset = w / 2 + 4, bottom = (947 - h0y) * ky - inset, topLim = (439 - h0y) * ky + MP.th * 0.6;
      mctx.font = `400 ${MP.fs}px "DM Mono", ui-monospace, monospace`;
      const rnd = (() => { let a = 0x2545f491; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
      // each tag lands a little tilted (now and then a steep one); its room in the row is its tilted width
      const left = BASKET.map(([, , , , col, t], i) => {
        const wd = mctx.measureText(t.toLowerCase()).width + t.length * MP.fs * 0.04 + MP.pad * 2;
        // (the tilt is kept small enough that a tag only just reaches into the rows beside it: no word is ever covered)
        const am = Math.min(15, (Math.asin(Math.min(1, (MP.th * 0.42) / wd)) * 180) / Math.PI), a = (rnd() < 0.5 ? -1 : 1) * am * (0.35 + rnd() * 0.65), ar = Math.abs(a) * Math.PI / 180;
        return { i, col, t, wd, a, eff: wd * Math.cos(ar) + MP.th * Math.sin(ar) };
      });
      const last = left.pop(); last.a = -4; last.eff = last.wd; // the black one lies on top
      const out = []; let y = bottom - MP.th / 2, row = 0;
      const queue = left.concat([last]);
      while (queue.length) {
        const a = walls(y - MP.th / 2), b = walls(y + MP.th / 2);
        if (!a || !b || y - MP.th / 2 < topLim) return null;
        const L = Math.max(a[0], b[0]) + inset, R = Math.min(a[1], b[1]) - inset, room = R - L;
        const pick = []; let used = 0;
        for (let j = 0; j < queue.length; j++) { const q = queue[j], g = pick.length ? 4 : 0; if (used + g + q.eff <= room) { pick.push(q); used += g + q.eff; queue.splice(j, 1); j--; } }
        if (!pick.length) return null;
        let x = L + (room - used) * (0.25 + rnd() * 0.5);
        pick.forEach((q) => { out.push({ i: q.i, x: x + q.eff / 2, y: y + (rnd() - 0.5) * MP.th * 0.1, a: q.a, wd: q.wd }); x += q.eff + 4; });
        y -= MP.th * 1.06; row++;
      }
      return out;
    };
    let kyM = kb, packM = null;
    if (low) { kyM = (H - navB - 30) / (947 - 356); packM = mobPack(kb, kyM) || []; }
    else if (mob) { const kyMax = Math.max(kb, (H - navB - 40) / (947 - 300)); for (let ky = kb; ky <= kyMax + 1e-6; ky += 0.02) { packM = mobPack(kb, ky); kyM = ky; if (packM) break; } if (!packM) { kyM = kyMax; packM = mobPack(kb, kyMax) || []; } }
    const lineFor = () => {
      // every place the line passes through, in order (then ONE smooth curve through them all)
      const D = [[start.x, start.y]], marks = [], s0 = Math.min(W, H);
      const put = (q, kind) => { const a = D.length; q.forEach((p) => D.push(p)); if (kind) marks.push({ a, b: D.length - 1, kind }); };
      const b0 = (start.y - Y(0.5)) / u + 0.5;
      STORY(b0).forEach(([kind, q]) => put(q.map(([x, y]) => [X(x), Y(y)]), kind));
      // the three loops, all on one screen: its left edge at flowX
      const iF = D.length, tall = W < H, fy0 = tall ? lineLimit : 0, fsx = W / (tall ? 375 : 1280), fsy = tall ? (H - lineLimit - 24) / 580 : H / 800;
      flowX = X(FLOW_X);
      FLOW((Y(0.726) - fy0) / fsy, tall).forEach(([kind, q]) => put(q.map(([x, y]) => [flowX + x * fsx, fy0 + y * fsy]), kind));
      // the basket: her bowl (every 6th point of BASKET_LINE, enough to follow it exactly), its tall loop and the
      // second loop, at the size her tags are laid out at (see layPills)
      const iA0 = D.length, A0 = { x: D[D.length - 1][0] + u * 0.2, y: Y(STORY_END_Y) }, [h0x, h0y] = BASKET_LINE[0];
      const toW = ([x, y]) => [A0.x + (x - h0x) * kb, A0.y + (y - h0y) * (bm ? kyM : kb)];
      const cut = BASKET_LINE.findIndex(([x]) => x >= 1866);
      // (phones: after the deeper bowl the two loops keep their own round shape, at a size that reads on the screen)
      const kl = bm ? Math.min(0.62, (H - navB) * 0.7 / 640, W * 0.8 / 430) : kb, cW = toW(BASKET_LINE[cut]);
      const toL = bm ? ([x, y]) => [cW[0] + (x - BASKET_LINE[cut][0]) * kl, cW[1] + (y - BASKET_LINE[cut][1]) * kl] : toW;
      for (let i = 0; i < cut; i += 6) D.push(toW(BASKET_LINE[i]));
      D.push(toW(BASKET_LINE[cut]));
      const iCut = D.length - 1;
      put(BASKET_LOOPS[0].map(toL), 'loop');
      put(BASKET_LOOPS[1].map(toL), 'loop');
      const iDone = D.length - 1;
      BASKET_OUT.forEach((q) => D.push(toL(q)));
      // (phones: where the camera rests while the pen writes the two loops)
      let lv = null;
      if (bm) { const Q = D.slice(iCut, iDone + 1), xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]); lv = { x: (Math.min(...xs) + Math.max(...xs)) / 2 - W / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 - (navB + (H - navB) / 2) }; }
      const Ex = D[D.length - 1], Ep = D[D.length - 2];
      const bvX = A0.x + ((bm ? 1262 : (BK.l + BK.r) / 2) - h0x) * kb - W / 2; // the whole basket in view (phones: the bowl centred)
      const kyv = bm ? kyM : kb;
      let bvY;
      if (bm) bvY = A0.y + ((356 + 947) / 2 - h0y) * kyv - (navB + (H - navB) / 2); // (phones: the bowl, right rim to bottom, centred below the nav)
      else {
        const tY = A0.y + (BK.top - h0y) * kb - w * 0.7, bY = A0.y + (BK.bot - h0y) * kb + w * 0.7;
        bvY = Math.max(tY - navB - Math.max(0, H - navB - (bY - tY)) * 0.4, bY - H + H * 0.08); // (never near the bottom edge)
      }
      // the logos' screen: down and to the right of the basket's, so the camera (and the line) go on the diagonal
      const lay = layout;
      const off = (r, o) => ({ l: r.l + o.x, t: r.t + o.y, r: r.r + o.x, b: r.b + o.y });
      // where the line comes down beside the logos (desktop: the gap between title and box; narrow: the box's right edge)
      const gx1r = narrow ? lay.cB.r - lay.pad * 0.2 : (lay.cS.r + lay.cB.l) / 2;
      const lh = s0 * (narrow ? 0.2 : 0.15), lwd = s0 * (narrow ? 0.24 : 0.19);
      const c1y = bvY + H, entry = c1y + Math.max(lay.cB.t - lh * 2.2, navB * 0.6);
      const c1 = { x: Ex[0] + (entry - Ex[1]) * (narrow ? 0.55 : 0.8) - gx1r, y: c1y };
      const c2 = { x: c1.x, y: c1.y + layout.hC }; // the contact: straight below the logos
      const cB = off(lay.cB, c1), gx1 = c1.x + gx1r;
      // a small flourish on the box's corner (desktop: top-left, bulging right; narrow: top-right, bulging left): a loop
      // written going down, placed so the middle of its stroke just reaches over the corner, onto the box's margin
      const fitLoop = (cx, dir, depth, want, y0, ang) => {
        let lo = y0 - H, hi = y0 + H * 0.3;
        for (let k = 0; k < 28; k++) {
          const mid = (lo + hi) / 2, S = bspline(throughK(loopK(cx, mid, ang, lh, lwd, dir)), 4);
          let d = -Infinity; S.forEach((q) => { d = Math.max(d, depth(q)); });
          if (d > want) hi = mid; else lo = mid;
        }
        return lo;
      };
      const d1 = narrow ? (q) => Math.min(cB.r - q.x, q.y - cB.t) : (q) => Math.min(q.x - cB.l, q.y - cB.t);
      const dir1 = narrow ? 1 : -1, an1 = Math.PI / 2 - 0.12, ca = Math.cos(an1), sa = Math.sin(an1);
      const L1 = loopK(gx1, fitLoop(gx1, dir1, d1, lay.pad * 0.7, cB.t, an1), an1, lh, lwd, dir1);
      const cub = (p0, p1, p2, p3, step) => {
        const ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
        const n = Math.max(2, Math.round(ln / step));
        for (let k = 1; k <= n; k++) { const t = k / n, m = 1 - t; D.push([0, 1].map((j) => m * m * m * p0[j] + 3 * m * m * t * p1[j] + 3 * m * t * t * p2[j] + t * t * t * p3[j])); }
      };
      // from the basket (going right) ONE long soft curve that turns down into the loop
      const ap = [L1[0][0] - ca * lwd * 0.8, L1[0][1] - sa * lwd * 0.8], ex = Ex[0] - Ep[0], ey = Ex[1] - Ep[1], el = Math.hypot(ex, ey) || 1;
      const dl = Math.hypot(ap[0] - Ex[0], ap[1] - Ex[1]);
      cub(Ex, [Ex[0] + (ex / el) * dl * 0.4, Ex[1] + (ey / el) * dl * 0.4], [ap[0] - ca * dl * 0.4, ap[1] - sa * dl * 0.4], ap, u * 0.12);
      L1.forEach((q) => D.push(q));
      const le = L1[L1.length - 1], lq = L1[L1.length - 2], lx = le[0] - lq[0], ly = le[1] - lq[1], ll = Math.hypot(lx, ly) || 1;
      let iLog;
      if (!narrow) {
        // on down the gap in one calm curve, turning right under the box, then a zigzag (round turns, no letter) on down to
        // the right into the contact's top, ending off the right side of the screen above its title — never on the text
        const B1 = [gx1 + s0 * 0.035, cB.b + s0 * 0.07], bl = Math.hypot(B1[0] - le[0], B1[1] - le[1]);
        cub(le, [le[0] + (lx / ll) * bl * 0.3, le[1] + (ly / ll) * bl * 0.3], [B1[0] - s0 * 0.03, B1[1] - bl * 0.3], B1, u * 0.12);
        iLog = D.length - 1;
        // (it drops quickly into the contact's top, then runs right in the band above its form and title, in view)
        const A = s0 * 0.05, n = 5, top = Math.min(lay.eS.t, lay.eB.t);
        const y0 = clamp(navB + w * 0.9, 0, top - w * 1.2), y1 = clamp(lay.eS.t - w * 1.1 - A, y0, H * 0.5);
        const Z0 = [B1[0] + s0 * 0.07, c2.y + y0], Z1 = [c2.x + W + w * 4, c2.y + y1];
        const zx = Z1[0] - Z0[0], zz = Z1[1] - Z0[1], zl = Math.hypot(zx, zz), ux = zx / zl, uy = zz / zl;
        for (let k = 0; k <= n; k++) {
          const f = k / n, sg = k === 0 || k === n ? 0 : k % 2 ? 1 : -1;
          const am = A * Math.min(1, f * 3); // (calm where it passes over the form)
          D.push([Z0[0] + zx * f - uy * am * sg, Z0[1] + zz * f + ux * am * sg]);
        }
      } else {
        // narrow screens: no gap beside the box — after its loop the line sweeps out to the right, off the screen
        // (and on, out of sight, to the contact)
        const p1 = [le[0] + w * 1.2, le[1] + lwd * 0.6], p2 = [c1.x + W + w * 3, le[1] + lwd * 1.6];
        cub(le, [le[0] + (lx / ll) * w, le[1] + (ly / ll) * w], [p1[0] - w * 0.6, p1[1] - w * 0.3], p1, u * 0.12);
        iLog = D.length - 1;
        cub(p1, [p1[0], p1[1] + w * 2], [p2[0] - W * 0.3, p2[1]], p2, u * 0.12);
        cub(p2, [p2[0] + w * 2, p2[1]], [p2[0] + w * 2, p2[1] + H * 0.2], [p2[0] + w * 2, c2.y + H * 0.2], u * 0.2);
      }
      // ONE smooth stroke through all of it, a point every 3px; idx(i) = the point where it passes D[i]
      const P = smoothPath(D, w, 3, Math.max(12, Math.min(W, H) * 0.016));
      const idx = (i) => { let lo = 0, hi = P.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (P[m].u < i - 1e-6) lo = m + 1; else hi = m; } return lo; };
      const lp = [], hot = [], next = [];
      marks.forEach((m) => { const r = { from: idx(m.a), to: idx(m.b) }; lp.push(r); if (m.kind === 'hot') hot.push(r); if (m.kind === 'next') next.push(r.from); });
      const hEnd = idx(iA0);
      let bI = hEnd; for (let i = hEnd; i <= idx(iCut); i++) if (P[i].y > P[bI].y) bI = i; // the lowest point of the bowl
      // the basket is done when the line, after its two loops, has run off the right of the screen
      let done = idx(iDone); while (done < P.length - 1 && P[done].x < bvX + W + w * 1.5) done++;
      if (bm) done = Math.min(P.length - 1, idx(iCut) + 8); // (phones: the basket's stop is the full bowl; the loops are written on the way on, in view)
      let cDone = idx(iLog); while (cDone < P.length - 1 && P[cDone].y < c2.y + w) cDone++;
      const wall = idx(iCut);
      const bv = { x: bvX, y: bvY };
      return { pts: P, lp, hot, next, hEnd, fl: idx(iF), basket: { l: hEnd, b: bI, r: done, done, wall, A0, kb, kyM, packM, v: bv, vc: bv.x + W / 2 }, c1, c2, cDone, lv, lDone: idx(iDone) };
    };
    let built = lineFor();
    // keep the story's line below the caption place: if any part rises into it, lower the story (start stays put)
    {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < built.fl; i++) { const p = built.pts[i]; if (p.x > start.x + u * 0.3) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); } }
      shift = clamp(lineLimit + w / 2 - lo, 0, Math.max(0, H - 14 - w / 2 - hi));
      if (shift > 0.5) built = lineFor();
    }
    pts = built.pts;
    scrCl.style.left = `${built.c1.x}px`; scrCl.style.top = `${built.c1.y}px`;
    scrEnd.style.left = `${built.c2.x}px`; scrEnd.style.top = `${built.c2.y}px`;
    { let mxx = -Infinity, ln = 0, myy = -Infinity; pts.forEach((p, i) => { if (i) ln += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); p.len = ln; mxx = Math.max(mxx, p.x); p.mx = mxx; myy = Math.max(myy, p.y); }); worldH = myy + H; }
    // the pen: a marker with a square tip — it starts about as thick as the letters' stems and grows gently to the
    // line's size over the first stretch, then stays even (only the held tip makes it a touch wider one way)
    nibA = pts.map(() => (w / 2) * 1.04); // one marker from the very first stroke: no thicker opening
    // one even marker, held steady (her lime reference): only a very slight, slow fullness on the way down, read over
    // several widths so it never swells or trembles (the words at the start keep their full width)
    // the square-tip marker, held at one angle (like a chisel/brush pen): broad where the stroke runs across the tip,
    // narrow where it runs along it — so the line swells and thins as it turns, smoothly, like her references.
    // (Going right it is the line's normal width, so the words inside fit.)
    { const PHI = (-38 * Math.PI) / 180, LO = 0.42, n = pts.length - 1, fh = LO + (1 - LO) * Math.abs(Math.sin(PHI)), f = new Float32Array(n + 1), r = 3;
      for (let k = 0; k <= n; k++) { const p = pts[Math.max(0, k - r)], q = pts[Math.min(n, k + r)]; f[k] = (LO + (1 - LO) * Math.abs(Math.sin(Math.atan2(q.y - p.y, q.x - p.x) - PHI))) / fh; }
      const R = Math.max(3, Math.round(Math.min(W, H) * 0.1 / 3)), g = new Float32Array(n + 1), wt = []; for (let j = -R; j <= R; j++) wt.push(Math.exp(-((j / R) ** 2) * 4.5));
      for (let k = 0; k <= n; k++) { let sm = 0, c = 0; for (let j = -R; j <= R; j++) { const i = Math.min(n, Math.max(0, k + j)); sm += f[i] * wt[j + R]; c += wt[j + R]; } g[k] = sm / c; }
      nibA = nibA.map((a, i) => a * Math.max(g[i], 0.97 * (1 - smoother(clamp((pts[i].len - u * 1.1) / (u * 0.5), 0, 1))))); } // (the opening words always fit)
    { const g = gauss(nibA, Math.max(2, Math.min(W, H) * 0.03 / 3)); nibA = Array.from(g); }
    hulls = quadsOf(pts, nibA); hullsW = quadsOf(pts, nibA.map((a) => a + 2.5)); // (hullsW: a little wider, to paint the colour with)
    iFull = Math.max(2, pts.findIndex((p) => p.len >= u * 0.36)); // from here on the marker is one even width
    // colour: by place along the story, then one colour per screen (changing only off screen), and ink for the end
    const bk = built.basket;
    worldW = Math.max(...pts.map((p) => p.x)) + W;
    track.style.width = `${worldW}px`;
    words.setAttribute('width', worldW); words.setAttribute('height', worldH); words.style.height = `${worldH}px`;
    words.setAttribute('viewBox', `0 0 ${worldW} ${worldH}`);

    // scroll: the line costs as on the line site (loops cheaper than calm stretches); the diagonal reads quicker
    D = 2;
    const inLoop = new Uint8Array(pts.length);
    built.lp.forEach((r) => { for (let i = r.from; i <= r.to; i++) inLoop[i] = 1; });
    cost = [0];
    const slow = (x, i) => (i > built.hEnd ? 0.45 : i >= built.fl ? 1.2 : x > X(5.9) ? 1.3 : 1);
    // (the pace eases from one stretch into the next: the pen never suddenly speeds up or slows down)
    const pace = gauss(pts.map((p, i) => (inLoop[i] ? SCROLL.loop : SCROLL.calm) * slow(p.mx, i)), (u * 0.16) / 3);
    for (let i = 1; i < pts.length; i++) cost.push(cost[i - 1] + (pts[i].len - pts[i - 1].len) * pace[i]);
    travel = cost[cost.length - 1];
    E = 0;
    // (+ the height of a phone's address bar: with the bar tucked away the last screen can still be reached)
    section.style.height = `${D + travel + E + H}px`;
    if (window.CSS?.supports?.('height', '1lvh')) section.style.height = `calc(${D + travel + E + H}px + 100lvh - 100svh)`;
    follow = Math.max(W * 0.72, start.x + 2);

    // words on the line
    const fsLine = Math.max(9.5, w * 0.56).toFixed(1);
    online.forEach((o) => {
      const a = pts.findIndex((p) => p.x >= X(o.from));
      let b = a; while (b < pts.length - 1 && pts[b + 1].x <= X(o.to) && pts[b + 1].x > pts[b].x - 1) b++;
      o.path.setAttribute('d', polyD(pts.slice(a, b + 1)));
      o.text.setAttribute('font-size', fsLine);
      o.tp.setAttribute('startOffset', (w * 0.9).toFixed(1));
      o.text.style.fill = '#fff';
      o.at = a + 8;
      o.len = o.text.getComputedTextLength();
    });
    // the three loops: the words that ride out of them
    loops = LOOPS.map((l, i) => {
      const r = built.hot[i];
      const a = Math.min(pts.length - 1, r.to + 2), b = Math.min(pts.length - 1, r.to + 140);
      rides[i].path.setAttribute('d', polyD(pts.slice(a, b + 1)));
      rides[i].text.setAttribute('font-size', fsLine);
      rides[i].text.style.fill = '#fff';
      rides[i].tp.setAttribute('startOffset', (w * 0.6).toFixed(1));
      const len = rides[i].text.getComputedTextLength();
      const stopAt = Math.min(pts.length - 1, a + Math.ceil((w * 0.6 + len + w * 1.2) / 3));
      return { ...l, from: r.from, end: r.to, stopAt };
    });

    // where the camera comes to rest for them: the pen runs on to the right side of the screen, all three in view
    let iE = loops[2].stopAt; while (iE < pts.length - 1 && pts[iE].x < flowX + W * 0.93) iE++; // (the line has run on to the right edge)
    flow0 = X(STOPS[STOPS.length - 1]); flow1 = pts[iE].mx; flowP = flow1 - flowX;
    { const i0 = pts.findIndex((p) => p.mx >= flow0); flowL0 = pts[i0].len; flowL1 = lerp(flowL0, pts[loops[2].from].len, 0.92); flowC0 = flow0 - follow; } // the camera's ride to them
    // the line's colours: black through the story, then one brand colour per loop, its word included
    { const at = (i) => pts[clamp(i, 0, pts.length - 1)].len, h = u * 0.16, f0 = at(built.fl);
      const n1 = at(built.next[0]), n2 = at(built.next[1]);
      const col = ramp([[0, C.ink], [f0, C.ink], [f0 + h * 2.6, C.blue], [n1, C.blue], [n1 + h, C.pink], [n2, C.pink], [n2 + h, C.violet], [at(iE), C.violet], [at(iE) + h * 1.6, C.blue]]);
      colors = pts.map((p) => (p.len < at(iE) + h * 1.6 ? col(p.len) : C.blue)); }

    // the capabilities: coloured tags that fall into the basket (see layPills)
    layPills(bk);

    says.forEach((s) => { if (!s.cue) s.ax = X(s.x); });

    // stops: one per caption, loop and screen — each scroll gesture glides to the next one (see initScroll)
    const top = section.getBoundingClientRect().top + scrollY;
    const at = (mx) => { const i = pts.findIndex((p) => p.mx >= mx); return top + D + cost[i < 0 ? cost.length - 1 : i]; };
    const list = [top, top + D + travel, ...(mob ? STOPS_M : STOPS).map((x) => at(X(x))), ...online.map((o) => at(X(o.from) + w * 0.9 + o.len + w * 2.2))];
    list.push(top + D + cost[iE]); // the three loops, one gesture: drawn and their words written
    list.push(top + D + cost[bk.done]);                      // the basket is drawn (and its tags fall in)
    list.push(top + D + cost[built.cDone]);                  // the logos (the line has passed their screen)
    list.sort((a, b) => a - b);
    stops = list.filter((v, i) => !i || v - list[i - 1] > 4);
    marks = { lastLoop: -1e9, flow: top + D + cost[iE], end: top + D + travel, basket: top + D + cost[bk.done] };
    // the camera: sideways with the pen through the story; from the last loop on it rests on each screen in turn
    camKeys = [{ L: pts[iE].len, v: null }, { L: pts[bk.done].len, v: bk.v }, ...(built.lv ? [{ L: pts[built.lDone].len, v: built.lv, follow: true }] : []), { L: pts[built.cDone].len, v: built.c1 },
      { L: pts[pts.length - 1].len, v: { x: built.c2.x, y: built.c2.y + layout.hE - H } }];

    // the camera's whole ride as one smooth track along the line (it used to follow the pen's furthest point, which
    // stands still in every loop and then runs on). It is exact where the screens rest.
    camX = null;
    { const raw = pts.map((p) => camAt(p.len)), hold = camKeys.filter((c) => !c.follow).map((c) => c.L), sm = u * 0.2;
      const sg = pts.map((p) => Math.min(sm, ...hold.map((L) => Math.abs(p.len - L) / 2.5)) / 3);
      const gx = gauss(raw.map((c) => c.x), sg), gy = gauss(raw.map((c) => c.y), sg); camYs = gy; camX = gx; }

    // captions slide with the line, like a horizontally sticky title: each one comes in from the right as the
    // camera moves, rests in the caption place for all the stops of its scene, then slides out to the left
    const pens = [...(mob ? STOPS_M : STOPS).map((x) => X(x)), ...online.map((o) => X(o.from) + w * 0.9 + o.len + w * 2.2), pts[iE].mx].sort((a, b) => a - b);
    const camOf = (mx) => { const i = pts.findIndex((p) => p.mx >= mx); return camX[i < 0 ? pts.length - 1 : i]; };
    const caps = says.filter((c) => !c.cue);
    caps.forEach((c, i) => {
      const next = caps[i + 1] ? caps[i + 1].ax : Infinity;
      const mine = pens.filter((m) => m >= c.ax && m < next);
      const m1 = mine.length ? mine[0] : c.ax + W * 0.6;
      c.c1 = camOf(m1); c.c2 = camOf(mine.length ? mine[mine.length - 1] : m1);
    });
    // the phone was turned (or the window resized) while resting on a stop: stay on that stop
    if (restW && restW !== innerWidth && rest >= 0) { driven = null; scrollTo(0, stops[Math.min(rest, stops.length - 1)]); }
    restW = innerWidth;
    onScroll(true);
  }
  let stops = [], marks = {};

  let lastDrawn = ''; // what the canvas shows now: when nothing has moved, the frame skips the redraw (saves phone battery)
  let T = 0, curL = 0, det = 0, pT = 0, pS = 0, pP = 0, driven = null, held = false, rest = -1, restW = 0, pC = { x: 0, y: 0 }, cam = 0, camY = 0, last = performance.now(), visible = true, raf = 0, intro = reduced ? 9 : 0;
  // at the start the pen may run further right before the camera moves, so the logo stays in view at the
  // first stop; over the first screen the follow point eases back to the line site's 72%
  const followAt = (mx) => (mx > flow0 ? lerp(follow, flowP, smoother(clamp((mx - flow0) / (flow1 - flow0), 0, 1))) : lerp(Math.max(W * 0.9, follow), follow, smoother(clamp((mx - start.x) / (u * 1.4), 0, 1))));
  // (into the three loops it rides by the length drawn, not by how far right the pen is: one even move, no stops in the loops)
  const camFor = (head) => { const i = Math.floor(head), mx = pts[i].mx; if (mx >= flow0) { const L = lerp(pts[i].len, pts[Math.min(i + 1, pts.length - 1)].len, head - i); return lerp(flowC0, flowX, smoother(clamp((L - flowL0) / (flowL1 - flowL0), 0, 1))); } return clamp(mx - followAt(mx), 0, Math.max(0, worldW - W)); };

  function onScroll(instant) {
    if (!pts.length) return;
    const y = scrollY, exact = driven != null && Math.abs(y - driven) < 1.6 ? driven - y : 0; if (!exact) driven = null;
    // (while the form is being typed in, the browser may scroll to show the field: the contact screen holds still)
    pT = held ? D + travel + E : clamp(exact - section.getBoundingClientRect().top, 0, D + travel + E);
    // the stop it rests on, so that turning the phone stays on the same screen (see build)
    if (innerWidth === restW) rest = held ? stops.length - 1 : stops.findIndex((v) => Math.abs(v - y) < 2);
    if (instant === true) { pS = pT; pP = pT; place(); const c = camAt(curL); cam = c.x; camY = c.y; pC = c; }
  }
  // one smoothed scroll position drives both stages, so the circle hands over to the line without a pause
  function place() {
    det = clamp(pS / D, 0, 1);
    curL = lenAtCost(clamp(pS - D, 0, travel));
  }

  /* drawing: 1) the SHAPE of the line on an offscreen canvas — the Moveo square, standing straight, dragged along
   * the path (as on the scribble site): straight moves are as wide as its side, diagonals as wide as its diagonal;
   * 2) its COLOUR painted only inside that shape, run by run, so later parts sit over earlier ones. Flat. */
  function render(head) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // the logo's scribble (no icon in the logo now: nothing to draw)
    const drawn = reduced ? 1 : smoother(clamp((intro - 0.35) / 1.9, 0, 1));
    ctx.fillStyle = C.ink; ctx.strokeStyle = C.ink;
    if (drawn > 0 && mark.pts) drawMark(ctx, mark, drawn, cam);
    if (head < 0.5) { clip.setAttribute('width', 0); return; }

    const end = Math.floor(head);

    // 1) the line's shape (both ends cut sharp), 2) its colour painted only inside the shape, run by run
    oc.setTransform(1, 0, 0, 1, 0, 0);
    oc.clearRect(0, 0, off.width, off.height);
    oc.setTransform(dpr, 0, 0, dpr, 0, -camY * dpr);
    oc.globalCompositeOperation = 'source-over';
    oc.fillStyle = '#000'; oc.strokeStyle = '#000';
    const x0 = cam - w * 2, x1 = cam + W + w * 2;
    oc.beginPath(); quadsTo(oc, pts, hulls, 0, head, cam, x0, x1); oc.fill();

    // the colour, a little wider than the stroke and only inside it: every stretch of one colour in one go, each
    // running a touch into the next, which covers it (so there is never a seam)
    oc.globalCompositeOperation = 'source-atop';
    for (let k = 0; k <= end;) {
      let e = k + 1; while (e <= end && colors[e] === colors[k]) e++;
      oc.fillStyle = colors[k]; oc.beginPath();
      quadsTo(oc, pts, hullsW, k, Math.min(pts.length - 1, e + 1), cam, x0, x1);
      oc.fill(); k = e;
    }
    oc.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(off, 0, 0);
    clip.setAttribute('width', Math.max(0, pts[end].mx));
  }

  // where the camera is for an amount of line drawn: sideways with the pen through the story; from the last loop on
  // it moves on the diagonal to each screen and rests there (it gets there a little before the screen is finished)
  const camAt = (L) => {
    if (camX) { const h = indexAt(pts, L), n = pts.length - 1, i = Math.min(n, Math.floor(h)), f = h - i;
      // (a cubic B-spline over the track: its speed changes continuously too, also between two points)
      const b0 = (1 - f) ** 3 / 6, b1 = (3 * f * f * f - 6 * f * f + 4) / 6, b3 = (f * f * f) / 6, b2 = 1 - b0 - b1 - b3, v = (T) => b0 * T[Math.max(0, i - 1)] + b1 * T[i] + b2 * T[Math.min(n, i + 1)] + b3 * T[Math.min(n, i + 2)];
      return { x: v(camX), y: v(camYs) }; }
    const k0 = camKeys[0];
    if (!k0 || L <= k0.L) return { x: camFor(indexAt(pts, L)), y: 0 };
    let k = 1; while (k < camKeys.length - 1 && L > camKeys[k].L) k++;
    const A = camKeys[k - 1], B = camKeys[k], f = smoother(clamp((L - A.L) / ((B.L - A.L) * 0.62), 0, 1));
    if (A.follow) {
      // (phones, after the loops: the camera keeps the pen in the middle of the screen, then settles on the logos)
      const p = pts[Math.floor(indexAt(pts, L))], g = smoother(clamp((L - A.L) / (B.L - A.L), 0, 1)) ** 2;
      return { x: lerp(p.x - W / 2, B.v.x, g), y: lerp(p.y - H / 2, B.v.y, g) };
    }
    const a = A.v || { x: camFor(indexAt(pts, A.L)), y: 0 };
    return { x: lerp(a.x, B.v.x, f), y: lerp(a.y, B.v.y, f) };
  };

  function frame(now) {
    if (!pts.length) { last = now; raf = RAF(frame); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (intro < 9) intro += dt * (det > 0 ? 5 : 1); // scrolling early? the hand finishes the scribble quickly first
    if (!reduced) T += dt;
    onScroll(); // read the scroll position every frame too, so the story follows even where scroll events don't reach us
    // the line follows the page a moment later, softly — worked out exactly for the time that passed, so an uneven
    // frame never shows as a jolt. The camera is read straight from its track: line and camera always move as one.
    if (reduced || dt <= 0) { if (reduced) pS = pT; } else { const q = 7.7, sl = (pT - pP) / dt; pS = pT - sl / q + (pS - pP + sl / q) * Math.exp(-q * dt); }
    pP = pT;
    if (Math.abs(pT - pS) < 0.004) pS = pT;
    place();
    const head = indexAt(pts, curL);
    const ct = camAt(curL);
    if (reduced) { cam = ct.x; camY = ct.y; } else if (dt > 0) {
      // (the same exact softness for the camera, so a move to the next screen starts and lands gently)
      const q = 7.7, e = Math.exp(-q * dt), sx = (ct.x - pC.x) / dt / q, sy = (ct.y - pC.y) / dt / q;
      cam = ct.x - sx + (cam - pC.x + sx) * e; camY = ct.y - sy + (camY - pC.y + sy) * e;
    }
    pC = ct;
    if (Math.abs(ct.x - cam) < 0.01) cam = ct.x;
    if (Math.abs(ct.y - camY) < 0.01) camY = ct.y;
    // from the last loop on, the wall's colour stains come in
    const dg = camKeys.length > 1 ? clamp((curL - camKeys[0].L) / ((camKeys[1].L - camKeys[0].L) * 0.6), 0, 1) : 0;
    hazeV = smoother(dg);
    track.style.transform = `translate3d(${-cam}px,${-camY}px,0)`;
    screensEl.style.transform = `translate3d(${-cam}px,${-camY}px,0)`;
    logoLayer.style.transform = `translate3d(${-cam}px,${-camY}px,0)`;
    document.body.classList.toggle('at-logo', cam < W * 0.25 && camY < 1); // the nav logo appears once the big one starts to leave

    // captions move exactly with the camera, and rest in the caption place through their own scene
    const capFade = 1 - smoother(clamp(dg * 1.6, 0, 1));
    says.forEach((s) => {
      if (s.cue) return s.el.classList.toggle('is-in', det < 0.04);
      const off = cam < s.c1 ? s.c1 - cam : cam > s.c2 ? s.c2 - cam : 0;
      s.el.style.transform = `translate3d(${off.toFixed(1)}px,${(-camY).toFixed(1)}px,0)`;
      // fully clear when resting, gone well before the screen edge: a sentence is never left half-visible at a stop
      s.el.style.opacity = det < 0.98 ? 0 : ((1 - smoother(clamp(Math.abs(off) / (W * 0.3), 0, 1))) * capFade).toFixed(3);
    });
    online.forEach((o) => { const on = head >= o.at; if (on !== o.on) { o.on = on; o.text.classList.toggle('is-on', on); } });
    loops.forEach((l, i) => { const on = head >= l.stopAt - 2; if (on !== rides[i].on) { rides[i].on = on; rides[i].text.classList.toggle('is-on', on); } });
    dropPills(head, dt);

    const drawn = `${head.toFixed(3)}|${cam.toFixed(2)}|${camY.toFixed(2)}|${intro < 9 ? intro.toFixed(3) : 9}|${W}|${H}`;
    if (drawn !== lastDrawn) { render(head); lastDrawn = drawn; }
    raf = visible ? RAF(frame) : 0;
  }

  watch(new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = RAF(frame); }
  })).observe(sticky);

  const L = life; // (promises can't be cancelled: they check that this mount is still alive)
  build();
  addEventListener('scroll', onScroll, { passive: true });
  let lastW = innerWidth, to;
  addEventListener('resize', () => {
    clearTimeout(to);
    to = later(() => { if (Math.abs(innerWidth - lastW) < 40 && innerWidth > 760 && Math.abs(sticky.clientHeight - H) < 120) return; lastW = innerWidth; build(); }, 150);
  });
  document.fonts?.ready.then(() => { if (!L.dead) build(); });
  // rebuild whenever the visible area settles on a new size (also covers a frame that opens at zero height)
  let built = { w: W, h: H };
  watch(new ResizeObserver(() => {
    const nw = sticky.clientWidth, nh = sticky.clientHeight;
    if (Math.abs(nw - built.w) < 2 && Math.abs(nh - built.h) < 2) return;
    clearTimeout(to); to = later(() => { if (build() !== false) built = { w: W, h: H }; }, 120);
  })).observe(sticky);
  raf = RAF(frame);
  // how much line is drawn at a page scroll y (the scroll glides take as long as the line they draw)
  const lineAt = (y) => { const rel = y - (section.getBoundingClientRect().top + scrollY) - D; return lenAtCost(clamp(rel, 0, travel)) + (E ? clamp((rel - travel) / E, 0, 1) * W * 0.6 : 0); };
  return { stops: () => stops, marks: () => marks, lineAt, haze: () => hazeV, drive: (y) => { driven = y; }, at: () => driven ?? scrollY, atEnd: () => pT >= D + travel + E - 2, hold: (v) => { held = v; } };
}

/* ------------------------------------------------------------------ small lockups + favicon
 * The nav and contact logos draw the same mark beside "create" (canvas in .o), sized to the word.
 * The favicon is her "mc" icon (assets/favicon.svg).
 */
function initSmallMarks() {
  document.documentElement.style.setProperty('--mark-over', '0em'); // the logo has no icon now
  const items = $$('.lk .o').map((o) => { const cv = document.createElement('canvas'); o.replaceChildren(cv); return { o, cv }; });
  const paintOne = ({ o, cv }) => {
    const lk = o.parentElement, wm = lk.querySelector('.wordmark');
    const lr = lk.getBoundingClientRect(), r = wm.getBoundingClientRect(), cfs = parseFloat(getComputedStyle(wm).fontSize);
    if (!cfs || !r.width) return;
    const h = cfs * MARK_H, w = h * LOGO_AR, dpr = Math.min(3, devicePixelRatio || 1);
    Object.assign(o.style, { left: `${(r.right - lr.left + MARK_GAP * cfs).toFixed(1)}px`, top: `${(r.top - lr.top + MARK_TOP * cfs).toFixed(1)}px`, width: `${w.toFixed(1)}px`, height: `${h.toFixed(1)}px` });
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d'), k = h / (LOGO.bb.b - LOGO.bb.t);
    const pts = LOGO.pts.filter((_, i) => i % 2 === 0).map(([x, y]) => [(x - LOGO.bb.l) * k, (y - LOGO.bb.t) * k]);
    const s = NIB * k, rc = s * NIB_RC, a = s / 2 - rc;
    const hulls = []; for (let i = 1; i < pts.length; i++) hulls.push(sweep(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], a));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = getComputedStyle(o).color;
    drawMark(c, { pts, hulls, s, rc, a }, 1, 0);
  };
  const all = () => items.forEach(paintOne);
  const L = life;
  all(); document.fonts?.ready.then(() => { if (!L.dead) all(); }); addEventListener('resize', all);
  // favicon: her "mc" icon file (assets/favicon.svg), set in index.html: nothing drawn here
}

/* ------------------------------------------------------------------ end */

/* ------------------------------------------------------------------ haze
 * From the burst on, the page is our grey wall with soft colour stains on it (the contact's haze, now everywhere
 * below the story). They drift a little on their own (CSS), slide as the page scrolls, and lean after the pointer.
 */
function initHaze(story) {
  const hz = $('.haze'); if (!hz) return;
  const bl = $$('.haze i'), n = bl.length;
  // each stain wanders slowly on its own, gets a new place near its own with every step down (or up) the page, and
  // when the pointer passes over it, it slides softly out of the way (and drifts back when the pointer leaves)
  const ph = bl.map((_, i) => [i * 1.7 + 0.3, i * 2.9 + 1.1, i * 0.7 + 2.2, i * 1.3 + 0.6]);
  const sp = bl.map((_, i) => [0.11 + (i % 3) * 0.03, 0.07 + (i % 2) * 0.04]);
  const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const place = (i, q) => { const k = Math.floor(q), f = smoother(q - k); const a = [hash(i, k) - 0.5, hash(i + 9, k) - 0.5], b = [hash(i, k + 1) - 0.5, hash(i + 9, k + 1) - 0.5]; return [lerp(a[0], b[0], f) * 18, lerp(a[1], b[1], f) * 14]; };
  const push = bl.map(() => ({ x: 0, y: 0 }));
  let px = -1e4, py = -1e4, cs = scrollY, op = -1, T = 0, last = performance.now();
  on(window, 'pointermove', (e) => { if (e.pointerType === 'touch') return; px = e.clientX; py = e.clientY; }, { passive: true });
  on(document, 'pointerleave', () => { px = py = -1e4; }, { passive: true });
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!reduced) T += dt;
    cs += (scrollY - cs) * (reduced ? 1 : 0.035);
    const endY = story.marks().end, past = scrollY > endY + 4 ? 1 : 0, v = Math.max(past, story.haze());
    if (Math.abs(v - op) > 0.001) { op = v; hz.style.opacity = v.toFixed(3); }
    if (v > 0.001) {
      const q = Math.max(0, cs - endY) / Math.max(400, innerHeight), vm = Math.max(innerWidth, innerHeight) / 100;
      for (let i = 0; i < n; i++) {
        const el = bl[i], [sx, sy] = place(i, q);
        const x = sx + Math.sin(T * sp[i][0] + ph[i][0]) * 5 + Math.sin(T * sp[i][1] * 1.7 + ph[i][1]) * 2.5;
        const y = sy + Math.cos(T * sp[i][1] + ph[i][2]) * 4.5 + Math.sin(T * sp[i][0] * 1.3 + ph[i][3]) * 2;
        // where it is on screen now, and how far the pointer is inside it
        const r = el.offsetWidth / 2, ccx = el.offsetLeft + r + (x + push[i].x) * vm, ccy = el.offsetTop + r + (y + push[i].y) * vm;
        const dx = ccx - px, dy = ccy - py, d = Math.hypot(dx, dy) || 1, reach = r * 0.85;
        const f = d < reach ? Math.pow(1 - d / reach, 1.5) * 16 : 0; // up to 16vmax out of the way
        const k = reduced ? 1 : f > Math.hypot(push[i].x, push[i].y) ? 0.06 : 0.02; // quick to move away, slow to drift back
        push[i].x += ((dx / d) * f - push[i].x) * k; push[i].y += ((dy / d) * f - push[i].y) * k;
        el.style.translate = `${(x + push[i].x).toFixed(2)}vmax ${(y + push[i].y).toFixed(2)}vmax`;
      }
    }
    RAF(tick);
  };
  RAF(tick);
}

/* ------------------------------------------------------------------ reveal
 * The logos and the contact open in time, not with the scroll position: once a section is on screen its parts come
 * in one after another on a clock (title first, then each logo / field in turn), and they go out the same way,
 * a little faster, when you scroll back. --r (0 -> 1, eased) drives each part in CSS; --l draws the field lines.
 */
/* the two titles ("They created with us." and "Let's create together.") are one size: as big as the page allows, and
   never wider than their column (each word on its own line) */
let fitTitles = null;
function initSceneLayout() {
  const root = document.documentElement;
  const fit = () => {
    const sides = $$('.scene__side'); if (!sides.length) return;
    root.style.setProperty('--h2', '100px');
    let k = Infinity;
    sides.forEach((sd) => {
      const cw = sd.clientWidth;
      $$('.scene__title .ln > span', sd).forEach((sp) => { const wd = sp.getBoundingClientRect().width; if (wd > 0) k = Math.min(k, (100 * cw) / (wd * 1.04)); });
    });
    const cap = clamp(Math.min(innerWidth * (innerWidth < 760 ? 0.13 : 0.06), innerHeight * (innerWidth < 760 ? 0.072 : 0.1)), 36, 104); // (phones: short screens get a slightly smaller title, so the contact fits)
    root.style.setProperty('--h2', `${Math.floor(Math.min(cap, k)).toFixed(0)}px`);
  };
  fitTitles = fit;
  fit();
  on(window, 'resize', () => RAF(fit));
  on(window, 'load', fit);
  document.fonts?.ready.then(fit);
}
/* The logos and the contact open in time, not with the scroll position: once a section is on screen its parts come
   in one after another on a clock (the title line by line, the box, then each logo / field in turn), and they go out
   the same way, a little faster, when you scroll back. --r (0 -> 1, eased) drives each part in CSS; --l draws the
   field lines. */
function initReveal() {
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const groups = [];
  const cl = $('.clients');
  if (cl) {
    const items = [], lis = $$('.clients__grid li:not(.is-clone)', cl), grid = $('.clients__grid', cl);
    // (phones: the logos drift in two rows; the list twice over, so the loop has no seam)
    if (!$('.is-clone', grid)) lis.forEach((el) => { const c = el.cloneNode(true); c.classList.add('is-clone'); c.setAttribute('aria-hidden', 'true'); grid.append(keep(c)); });
    const clones = $$('.is-clone', grid);
    $$('.scene__title .ln > span', cl).forEach((el, i) => items.push({ el, v: '--r', d: 0.1 + i * 0.12, dur: 0.85 }));
    $$('.box', cl).forEach((el) => items.push({ el, v: '--r', d: 0, dur: 0.9 }));
    lis.forEach((el, i) => { items.push({ el, v: '--r', d: 0.45 + i * 0.05, dur: 0.7 }); if (clones[i]) items.push({ el: clones[i], v: '--r', d: 0.45 + i * 0.05, dur: 0.7 }); });
    groups.push({ sec: cl, items, T: 0.45 + lis.length * 0.05 + 0.7, t: 0, shown: -1 });
  }
  const end = $('.end');
  if (end) {
    const items = [];
    $$('.scene__title .ln > span', end).forEach((el, i) => items.push({ el, v: '--r', d: i * 0.12, dur: 0.85 }));
    $$('.box', end).forEach((el) => items.push({ el, v: '--r', d: 0.1, dur: 0.9 }));
    $$('.contact > *', end).forEach((el, i) => {
      items.push({ el, v: '--r', d: 0.45 + i * 0.08, dur: 0.7 });
      if (el.classList.contains('field')) items.push({ el, v: '--l', d: 0.6 + i * 0.08, dur: 0.9 });
    });
    groups.push({ sec: end, items, T: 1.9, t: 0, shown: -1 });
  }
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    groups.forEach((g) => {
      const r = g.sec.getBoundingClientRect(), H = innerHeight, Wv = innerWidth;
      const inView = r.top < H * 0.6 && r.bottom > H * 0.35 && r.left < Wv * 0.5 && r.right > Wv * 0.5;
      g.t = reduced ? (inView ? g.T : 0) : clamp(g.t + (inView ? dt : -dt * 1.7), 0, g.T);
      if (g.t === g.shown) return;
      g.shown = g.t;
      g.items.forEach((it) => it.el.style.setProperty(it.v, ease(clamp((g.t - it.d) / it.dur, 0, 1)).toFixed(3)));
    });
    RAF(tick);
  };
  RAF(tick);
}

function initEnd() {
  const end = $('.end'), fog = $$('.fog i');
  // each colour leans after the pointer by its own amount (some follow, some drift the other way), eased
  const F = [[30, 22], [-24, 28], [34, -20], [-28, -26]];
  // the contact rises softly over the end of the story; its content comes in gently, one after another
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const tick = () => {
    cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
    fog.forEach((el, i) => { el.style.translate = `${(cx * F[i][0]).toFixed(2)}% ${(cy * F[i][1]).toFixed(2)}%`; });
    raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.0005) ? RAF(tick) : 0;
  };
  const aim = (x, y) => { tx = x; ty = y; if (!raf) raf = RAF(tick); };
  on(end, 'pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = end.getBoundingClientRect();
    aim((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  }, { passive: true });
  on(end, 'pointerleave', () => aim(0, 0), { passive: true });

  const form = $('.contact');
  const rules = {
    name: (v) => v.trim().length > 1,
    company: (v) => v.trim().length > 1,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    phone: (v) => /^[+\d][\d\s()-]{6,}$/.test(v.trim()),
    request: (v) => v.trim().length > 1,
  };
  on(form, 'input', (e) => { const f = e.target.closest('.field'); if (f && rules[e.target.name]?.(e.target.value)) f.classList.remove('is-error'); });
  on(form, 'submit', async (e) => {
    e.preventDefault();
    let first = null;
    for (const [name, ok] of Object.entries(rules)) {
      const input = form.elements[name];
      const bad = !ok(input.value);
      input.closest('.field').classList.toggle('is-error', bad);
      if (bad && !first) first = input;
    }
    if (first) return first.focus({ preventScroll: true });
    // TODO(dev): set data-endpoint on the form to POST to the CRM
    if (form.dataset.endpoint) {
      try { await fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) }); } catch {}
    }
    form.classList.add('is-sent');
  });
}

/* ------------------------------------------------------------------ scroll
 * Each scroll gesture (a wheel turn, a trackpad swipe, an arrow / page key) glides the page to the next caption
 * and stops there — one gesture, one step, never a long grind. From the last caption it glides on into the
 * contact section. Inside the contact section scrolling is normal. "let's create" glides all the way down.
 */
function initScroll(story) {
  const maxY = () => Math.min(document.documentElement.scrollHeight - innerHeight, story.marks().end ?? 1e9);
  // below the story the page scrolls down as usual: the first gesture after the burst glides to the clients,
  // and from there on it is normal scrolling (clients, then contact)
  const clientsY = () => { const c = $('.clients'); return c ? Math.min(maxY(), c.getBoundingClientRect().top + scrollY) : maxY(); };
  const storyEnd = () => story.marks().end;
  // below the story: the clients, then (if a section is taller than the screen) steps through it, then the contact
  // the logos and the contact are screens in the story's world now: every stop is the story's
  const stops = () => [...new Set([...story.stops(), maxY()].map((v) => Math.round(Math.min(v, maxY()))))].sort((p, q) => p - q);
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t); // gentle in, gentle out
  let anim = null, lastWheel = 0, auto = 0;
  const cancelAuto = () => { clearTimeout(auto); auto = 0; };
  // after the last loop the story finishes by itself: the line runs out to the edge and bursts open
  function chain(to) {
    const m = story.marks();
    if (Math.abs(to - m.lastLoop) < 2) auto = later(() => go(m.end), 2600); // time to read the last loop's word
  }

  function go(to) {
    to = clamp(to, 0, maxY());
    if (Math.abs(to - scrollY) < 2) return;
    // (re)start the frame loop unless one is ticking right now — a glide paused by the browser can't block the next
    const run = !anim || performance.now() - (anim.tick || 0) > 120;
    // one gesture = the next caption; in the story the glide takes as long as the line it draws (a stretch full of
    // scribbles flows by at an easy pace, never rushed, never dragging)
    const inStory = Math.max(to, scrollY) <= storyEnd() + 4;
    const bkt = Math.abs(to - (story.marks().basket ?? -1e9)) < 3; // (the basket's scribble draws at an easy pace)
    // after the basket (to the logos, then to the contact) the line scribbles across a whole screen: slow enough to
    // watch it being drawn, the same pace both times
    const late = Math.min(to, scrollY) >= (story.marks().basket ?? 1e9) - 3;
    const flw = Math.abs(to - (story.marks().flow ?? -1e9)) < 3 && to > scrollY; // the three loops: written in one calm go
    const dur = late ? 2900 : flw ? clamp(900 + Math.abs(story.lineAt(to) - story.lineAt(scrollY)) * 0.62, 2600, 4600) : inStory ? clamp(500 + Math.abs(story.lineAt(to) - story.lineAt(scrollY)) * (bkt ? 0.75 : 0.42), 1000, bkt ? 6500 : 3200) : clamp(1300 + Math.abs(to - scrollY) * 0.6, 1700, 2600);
    anim = { from: story.at(), to, t0: performance.now(), tick: performance.now(), dur };
    if (run) RAF(step);
  }
  function step(now) {
    if (!anim) return;
    anim.tick = performance.now();
    const t = Math.min(1, (now - anim.t0) / anim.dur);
    const y = anim.from + (anim.to - anim.from) * ease(t);
    scrollTo(0, y); story.drive(y);
    if (t < 1) RAF(step);
    else { const to = anim.to, down = anim.to > anim.from; anim = null; if (down) chain(to); }
  }
  // typing in the form: the contact screen is held in place (see onScroll), and let go when the field is left
  const fieldOn = () => { const a = document.activeElement; return a?.matches?.('.contact input, .contact textarea') ? a : null; };
  let holding = false;
  const release = () => { if (!holding) return; holding = false; scrollTo(0, maxY()); story.drive(maxY()); story.hold(false); };
  const leaveForm = () => { fieldOn()?.blur(); release(); };
  const formEl = $('.contact');
  if (formEl && !reduced) {
    on(formEl, 'focusin', () => { if (fieldOn() && story.atEnd()) { holding = true; story.hold(true); } });
    on(formEl, 'focusout', () => later(() => { if (!fieldOn()) release(); }, 60));
  }
  // the on-screen keyboard is up: a finger moves the form about behind it, as on any page
  const keyboardUp = () => { const v = window.visualViewport; return !!v && !!fieldOn() && v.height * v.scale < innerHeight - 80; };
  function stepTo(down) {
    cancelAuto(); leaveForm();
    const y = anim ? anim.to : scrollY, st = stops();
    const target = down ? st.find((v) => v > y + 3) : [...st].reverse().find((v) => v < y - 3);
    if (target == null) { if (!down) go(0); return; }
    go(target);
  }
  // in the story the gestures are ours; so are the first one down out of it (to the clients) and the one back
  // up from the top of the clients into it. Everywhere else the page scrolls normally.
  const ours = () => true; // the whole page glides: the story, the logos and the contact
  const touchOurs = (down) => { const y = anim ? anim.to : scrollY; return y < storyEnd() + 4 || (y <= clientsY() + 4 && !down); };

  if (!reduced) {
    // A trackpad swipe arrives as many small wheel events (the first ones tiny, then a long momentum tail);
    // a mouse wheel as a few big ones. Either way: add them up, step once the gesture is clearly a scroll,
    // and ignore the rest of that gesture. A pause of 220 ms starts a new gesture.
    let acc = 0, stepped = false;
    addEventListener('wheel', (e) => {
      if (e.ctrlKey) return; // pinch-zoom
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1;
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit; // a sideways swipe works too
      const down = d > 0;
      if (!anim && !ours(down)) { acc = 0; return; }
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 220) { acc = 0; stepped = false; }
      lastWheel = now;
      acc += d;
      if (!stepped && Math.abs(acc) > 24 && ours(acc > 0)) { stepped = true; stepTo(acc > 0); }
    }, { passive: false });
    // touch: inside the story a swipe is one step, like a wheel gesture
    let ty = null, moved = false;
    addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; moved = false; }, { passive: true });
    void touchOurs;
    addEventListener('touchmove', (e) => {
      if (ty == null) return;
      const dy = ty - e.touches[0].clientY, down = dy > 0;
      if (keyboardUp() || (fieldOn() && e.target === fieldOn())) { ty = null; return; } // typing in the form: the finger is the form's
      e.preventDefault();
      if (!moved && Math.abs(dy) > 24) { moved = true; stepTo(down); }
    }, { passive: false });
    addEventListener('touchend', () => { ty = null; }, { passive: true });
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const down = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey;
      const up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
      if (!(down || up) || !ours(down)) return;
      e.preventDefault();
      stepTo(down);
    });
  }
  // "scroll →" at the start is a button too: it takes the first step
  const cueEl = $('.say--cue');
  if (cueEl) {
    cueEl.setAttribute('role', 'button'); cueEl.tabIndex = 0;
    on(cueEl, 'click', () => stepTo(true));
    on(cueEl, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stepTo(true); } });
  }
  // "let's create" glides to the very bottom; the logo in the nav glides back to the top
  // "let's create": no ride down the whole path — the screen fades to the wall, jumps to contact, fades back in
  const veil = document.createElement('div'); veil.className = 'veil'; veil.setAttribute('aria-hidden', 'true');
  document.body.appendChild(keep(veil));
  let veiling = false;
  const veilTo = (toEnd) => {
    cancelAuto(); leaveForm();
    const y = () => (toEnd ? maxY() : 0);
    if (reduced) { anim = null; scrollTo(0, y()); return; }
    if (veiling) return; veiling = true;
    const end = $('.end'); if (toEnd) end.classList.remove('is-in');
    veil.classList.add('is-on');
    later(() => {
      anim = null; scrollTo(0, y());
      RAF(() => RAF(() => {
        veil.classList.remove('is-on');
        if (toEnd) later(() => end.classList.add('is-in'), 120); // the title and form rise in as the veil lifts
        later(() => { veiling = false; }, 500);
      }));
    }, 400);
  };
  on($('.nav__cta'), 'click', (e) => { e.preventDefault(); veilTo(true); });
  // the logo goes back to the start the same way: a fade, not a ride back up the whole path
  on($('.nav__brand'), 'click', (e) => { e.preventDefault(); veilTo(false); });
  // the logo in the contact section takes you back to the start too
  const endLogo = $('.lk--end');
  if (endLogo) { endLogo.style.cursor = 'pointer'; on(endLogo, 'click', () => veilTo(false)); }
}

/* ------------------------------------------------------------------ boot */

function mount(root = document) {
  if (life) return life.unmount; // already running
  ROOT = root;
  const ac = new AbortController();
  const L = (life = { dead: false, signal: ac.signal, undo: [] });
  document.body.classList.add('is-intro', 'at-logo');
  $$('.nav__brand .lk, .lk--end').forEach((el) => { el.innerHTML = LOCKUP_IN; }); // her final logo, as outlines
  initSceneLayout(); // (the titles' size first: the story measures the screens it lays out)
  const story = initStory();
  initScroll(story);
  initEnd();
  initReveal();
  initHaze(story);
  initSmallMarks();
  later(() => document.body.classList.remove('is-intro'), reduced ? 0 : 900);
  L.unmount = () => {
    if (L.dead) return;
    L.dead = true;
    ac.abort();
    L.undo.reverse().forEach((f) => { try { f(); } catch {} });
    if (life === L) life = null;
  };
  return L.unmount;
}

window.MoveoCreate = { mount };
if (!window.MOVEO_MANUAL_MOUNT) mount();
})();
