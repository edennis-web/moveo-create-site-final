/**
 * shift.js — moveo create, concept "shift" (website-copy-2), round 4.
 * One pinned screen. Everything moves with the scroll (no timed jumps), and the scroll itself is smoothed, so it
 * flows both ways. The scenes come in and go out on the scroll (data-c / data-h), the camera drifts (data-cam).
 * Merged with the first version: each scene has its own colour, laid by the scribble; the camera tilts as it drifts;
 * our small scribbles mark the key words. The page starts on blue with our line (js/line.js: the chisel marker at -38°, ends cut
 * straight, long calm curves, one gesture at a time). Colour comes with "We make it shift.": one huge stroke of
 * the same marker sweeps the screen blue. Before the clients, a second sweep brings the grey back.
 */
(() => {
const ML = window.MoveoLine;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const out3 = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const back = (t) => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const COL = { ink: '#111111', paper: '#eeede8', grey: '#e2e2e2', aqua: '#3ddbd0', blue: '#4f6bff', violet: '#9b6bff', pink: '#ff5fa8', peach: '#ff9e6e' };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still\b/.test(location.search);
const root = document.documentElement;

const stage = $('.stage'), pin = $('.stage__pin'), sw = $('.sweep'), sctx = sw.getContext('2d'), tint = $('.tint');
/* Between the scenes our marker scribbles over the whole screen, at m (screens of scroll).
   band: an ink scribble covers the screen, the scene changes under it, and the scribble is taken back from where it began.
   fill: the scribble lays a new background colour that stays.  way: which way it scribbles (r, l, d = in columns). */
/* (as in the first version: every scene has its own colour, and the scribble lays it, a thin line of another colour ahead of it) */
const BG0 = COL.ink;
const WIPES = [
  { m: 3.7, kind: 'fill', c: COL.paper, noIn: true }, // (the sentence's line itself swells until it is the page)
  { m: 5.6, kind: 'fill', c: COL.pink, lead: COL.ink, ang: -34, from: 'launch' }, { m: 7.1, kind: 'fill', c: COL.aqua, lead: COL.ink, ang: 20, from: 'smear' },
  { m: 9.4, kind: 'fill', c: COL.ink, lead: COL.paper, ang: -26, from: 'now' }, { m: 11.5, kind: 'fill', c: COL.blue, lead: COL.paper, ang: 30, from: 'shift' }, // (each cut grows out of the scene's own line: the line runs on to the edge and the marker scribbles back and forth from there)
  { m: 16.62, kind: 'fill', c: COL.grey, noIn: true }, // (no cut into what we do: the beats' strokes carry on into it; then one move only: we dive into the black ribbon, and inside it is our grey: the clients' page)
];
const IN = 0.6, OUT = 0.5; // how much scroll a scribble takes to cover / to be taken back (screens)
const STAGE_LEN = 16.64;

const scenes = $$('.scene', stage).map((el, n) => {
  const s = { el, n, s: +el.dataset.s, e: +el.dataset.e, fg: COL[el.dataset.fg], k: JSON.parse(el.dataset.cam || '{}'), cam: $('.cam', el), pen: $('.pen', el), anchor: $('[data-anchor]', el), line: el.dataset.line, lc: COL[el.dataset.lc || 'ink'], wc: COL[el.dataset.wc || 'paper'], bg: COL[el.dataset.bg || 'grey'], write: el.dataset.write, caps: el.hasAttribute('data-caps'), beats: el.hasAttribute('data-beats'), shift: $('.shift', el) };
  s.parts = $$('[data-a]', el).map((p) => ({ el: p, a: p.dataset.a, i: +(p.dataset.i || 0) }));
  s.pctx = s.pen ? s.pen.getContext('2d') : null;
  el.style.setProperty('--fg', s.fg);
  return s;
});
let VW = innerWidth, VH = innerHeight, dpr = 1, stageTop = 0, mob = false;
/* a word's box, the same on every browser: only the pieces that hold letters. (A word that starts on a new line also has an
   empty piece at the end of the line before: Chrome leaves it out of the box, Safari counts it, and the box grows wide) */
const boxOf = (el) => { const rs = [...el.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5); if (!rs.length) return el.getBoundingClientRect();
  const l = Math.min(...rs.map((q) => q.left)), t = Math.min(...rs.map((q) => q.top)), r = Math.max(...rs.map((q) => q.right)), b = Math.max(...rs.map((q) => q.bottom)); return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }; };
const rectOf = (el) => { const b = boxOf(el); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; };
const lineW = () => clamp(Math.min(VW, VH) * 0.03, 15, 27);

/* ------------------------------------------------ the cut between scenes (as in the first version): one huge marker
   stroke going back and forth across the whole screen on a slant, so thick that its passes close up; a thin line
   of the same pen runs just ahead of it. */
function sweep(ang, seed, thin) {
  const a = (ang * Math.PI) / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
  const C = [[0, 0], [VW, 0], [0, VH], [VW, VH]];
  const pd = C.map((p) => p[0] * d[0] + p[1] * d[1]), pn = C.map((p) => p[0] * n[0] + p[1] * n[1]);
  const dmin = Math.min(...pd), dmax = Math.max(...pd), nmin = Math.min(...pn), nmax = Math.max(...pn);
  const span = nmax - nmin, k = Math.max(4, Math.round(span / (Math.max(VW, VH) * 0.15))), s = span / k;
  const lw = thin ? s * 0.42 : s * 1.6, pad = s * 1.2, pts = [];
  for (let jj = 0; jj <= k; jj++) {
    const fw = jj % 2 === 0;
    for (let q = 0; q <= 36; q++) {
      const u = q / 36, along = fw ? lerp(dmin - pad, dmax + pad, u) : lerp(dmax + pad, dmin - pad, u);
      const off = nmin + jj * s + s * (0.11 * Math.sin(u * 4.7 + seed + jj * 1.9) + 0.05 * Math.sin(u * 12.3 + seed * 2.3 + jj));
      pts.push([d[0] * along + n[0] * off, d[1] * along + n[1] * off]);
    }
  }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, L: cum[cum.length - 1], lw };
}
function at(P, L) { // the point at length L along the sweep, and the index after it
  const { pts, cum } = P; let i = 1; while (i < pts.length - 1 && cum[i] < L) i++;
  const r = clamp((L - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1)); return [[lerp(pts[i - 1][0], pts[i][0], r), lerp(pts[i - 1][1], pts[i][1], r)], i];
}
function drawPart(c, P, f0, f1, color) { // the sweep from f0 to f1 (0–1 of its length)
  if (f1 <= f0) return;
  const [p0, i0] = at(P, f0 * P.L), [p1, i1] = at(P, f1 * P.L);
  c.beginPath(); c.moveTo(p0[0], p0[1]);
  for (let i = i0; i < i1; i++) c.lineTo(P.pts[i][0], P.pts[i][1]);
  c.lineTo(p1[0], p1[1]);
  if (P.ramp) { // (it leaves the line at the line's own width, and widens as it goes round)
    c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round';
    let L = f0 * P.L, prev = p0, i = i0;
    while (i <= i1) {
      const q = i < i1 ? P.pts[i] : p1, Lq = i < i1 ? P.cum[i] : f1 * P.L;
      c.beginPath(); c.moveTo(prev[0], prev[1]); c.lineTo(q[0], q[1]); c.lineWidth = lerp(P.w0, P.lw, smooth(clamp(Lq / P.ramp))); c.stroke();
      prev = q; L = Lq; i++;
    }
    return;
  }
  c.strokeStyle = color; c.lineWidth = P.lw; c.lineCap = 'butt'; c.lineJoin = 'round'; c.stroke();
}
/* ------------------------------------------------ "it starts with a move.": the words written inside a thick stroke of
   our line (DM Mono, white), letter by letter. The camera is close and follows the pen; at the end it pulls back
   and the line writes one big loop and runs off. */
function writeLine(s) {
  let w = mob ? clamp(VW * 0.1, 30, 44) : clamp(Math.min(VW, VH) * 0.1, 52, 96), fs = w * 0.54;
  if (mob) { fs = Math.min(fs * 1.4, (VW * 0.9 - 24) / (s.write.length * 0.64)); w = fs / 0.54; }
  const c = s.pctx; c.font = `400 ${fs}px "DM Mono", ui-monospace, monospace`;
  const text = s.write, adv = [...text].map((ch) => c.measureText(ch).width + fs * 0.04), tw = adv.reduce((a, b) => a + b, 0);
  const x0 = mob ? 20 : Math.max(VW * 0.1, 48), y = VH * (mob ? 0.56 : 0.74), x1 = x0 + tw + w * 0.9;
  let D;
  if (mob) { // a phone: the loop hangs below, after the words
    const wd = VW * 0.3, cx = VW * 0.68;
    D = []; for (let k = 0; k <= 48; k++) { const t = k / 48; D.push([lerp(-w * 3, VW + w * 3, t), y + VH * (0.018 - 0.05 * t * t) + VH * 0.006 * Math.sin(Math.PI * t)]); } // (a phone: one smooth, even sweep, rising gently to the right; no corners)
  } else {
    const wd = Math.min(VH * 0.36, (VW - x1) * 0.62), cx = x1 + wd * 0.62;
    D = [[-w * 3, y + VH * 0.035], [x0 - w * 0.6, y + VH * 0.01], [(x0 + x1) / 2, y - VH * 0.006], [x1, y - VH * 0.012], ...ML.ell2(cx, y - VH * 0.012, wd, wd * 1.12), [VW + w * 3, y - VH * 0.07]];
  }
  const S = ML.stroke(D, w);
  const i0 = S.pts.findIndex((p) => p.x >= x0), L0 = S.pts[Math.max(0, i0)].len;
  let at = L0; S.chars = [...text].map((ch, k) => { const mid = at + adv[k] / 2; at += adv[k]; return { ch, L: mid }; });
  S.fs = fs; S.w = w; S.zoom = mob ? 1.12 : 1.35; S.cx = (x0 + x1) / 2; S.cy = y; S.f0 = Math.max(0.02, (S.chars[0].L - fs * 0.4) / S.len); S.ink = S.pts[ML.indexAt(S, Math.max(w * 2, S.chars[0].L - fs * 1.1))]; S.p0 = S.pts[ML.indexAt(S, S.f0 * S.len)];
  S.dive = mob ? S.pts.reduce((b, q) => (Math.abs(q.x - Math.min(x1 + w * 0.8, VW - w)) < Math.abs(b.x - Math.min(x1 + w * 0.8, VW - w)) ? q : b)) : S.pts[ML.indexAt(S, S.len * 0.8)]; // (where the camera dives back into the line)
  return S;
}
function drawWords(c, S, drawn, col) {
  c.font = `400 ${S.fs}px "DM Mono", ui-monospace, monospace`; c.fillStyle = col || '#ffffff'; c.textAlign = 'center'; c.textBaseline = mob ? 'alphabetic' : 'middle';
  const P = S.pts, n = P.length - 1, dy = mob ? (S.xh || (S.xh = c.measureText('x').actualBoundingBoxAscent || S.fs * 0.5)) / 2 : S.fs * 0.04; // (a phone: the small letters sit exactly on the middle of the line, measured, the same on every browser)
  for (const q of S.chars) {
    if (q.L + S.fs * 0.3 > drawn) break;
    const i = ML.indexAt(S, q.L), a = P[Math.max(0, i - 2)], b = P[Math.min(n, i + 2)];
    c.save(); c.translate(P[i].x, P[i].y); c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    if (mob) { const sp = sprite(S, q.ch, c.fillStyle); if (sp) c.drawImage(sp.cv, -sp.w / 2, dy - sp.base, sp.w, sp.h); } else c.fillText(q.ch, 0, dy);
    c.restore();
  }
}

/* (a phone: each letter is drawn once, sharp, as a small picture, and the picture is scaled with the camera. Phone browsers
   draw zoomed text in whole-pixel sizes, so text drawn live grows in little jumps; a picture grows smoothly) */
function sprite(S, ch, col) {
  if (ch === ' ') return null;
  S.spr = S.spr || {}; const k = ch + col; if (S.spr[k]) return S.spr[k];
  const R = Math.min(devicePixelRatio || 1, 3) * 1.6, fs = S.fs, cv = document.createElement('canvas'), x = cv.getContext('2d');
  x.font = `400 ${fs}px "DM Mono", ui-monospace, monospace`; const w = x.measureText(ch).width + fs * 0.4, h = fs * 1.6, base = fs * 1.15;
  cv.width = Math.ceil(w * R); cv.height = Math.ceil(h * R); x.scale(R, R);
  x.font = `400 ${fs}px "DM Mono", ui-monospace, monospace`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(ch, w / 2, base);
  return (S.spr[k] = { cv, w, h, base });
}
/* ------------------------------------------------ the other scenes' lines, laid out around their words */
function lineFor(s) {
  if (s.line === 'write') return writeLine(s);
  if (s.beats) return beatLines(s);
  if (!s.line || !s.anchor) return null;
  const r = rectOf(s.anchor), w = lineW();
  const launchPath = (P0, C1, C2, P3, a0f, a1f, Rmax, rk = 2.6, peak = true, ed = 0.3) => { // the launch line: one smooth curve to the rocket, with two loops of our line along it and a low sharp up-and-down before the climb
    const B = []; for (let k = 0; k <= 240; k++) { const u = k / 240, m = 1 - u; B.push([m * m * m * P0[0] + 3 * m * m * u * C1[0] + 3 * m * u * u * C2[0] + u * u * u * P3[0], m * m * m * P0[1] + 3 * m * m * u * C1[1] + 3 * m * u * u * C2[1] + u * u * u * P3[1]]); }
    const Ls = [0]; for (let k = 1; k < B.length; k++) Ls.push(Ls[k - 1] + Math.hypot(B[k][0] - B[k - 1][0], B[k][1] - B[k - 1][1]));
    const LT = Ls[Ls.length - 1], a0 = LT * a0f, a1 = LT * a1f, R0 = Math.min(Rmax, (a1 - a0) * 0.64 / (2 * 2 * Math.PI) * rk); // (three loops of our line along the way, swelling and settling, before the climb)
    const D = [];
    for (let k = 0; k < B.length; k += 2) {
      const sL = Ls[k], q = B[k], p = B[Math.max(0, k - 2)], nx = B[Math.min(B.length - 1, k + 2)]; let tx = nx[0] - p[0], ty = nx[1] - p[1]; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
      if (sL <= a0 || sL >= a1) { D.push(q); continue; }
      const f = (sL - a0) / (a1 - a0), FL = 0.64; // (two full loops of our line, then one open rise-and-fall into the climb: no tiny loop)
      if (f < FL) { const g = f / FL, th = g * 2 * Math.PI * 2, e2 = Math.min(1, g / ed, (1 - g) / ed), r = R0 * e2 * e2 * (3 - 2 * e2) * (0.92 + 0.16 * g);
        D.push([q[0] + tx * r * Math.sin(th) + ty * r * (1 - Math.cos(th)), q[1] + ty * r * Math.sin(th) - tx * r * (1 - Math.cos(th))]); }
      else if (!peak) D.push(q); // (a phone: no room for the peak; straight on into the climb)
      else { // (a computer: after the loops the pen carries straight on, in one motion: a straight flick up to a flat-cut top, a short drop, and from the bottom of that drop one long rising sweep to the rocket)
        const E = D[D.length - 1], h = R0 * 0.85, A = [E[0] + h * 1.05, E[1] - h], V = [A[0] + h * 0.85, E[1] + h * 0.15];
        for (let t = 1; t <= 24; t++) { const u = t / 24; D.push([lerp(E[0], V[0], u), lerp(E[1], V[1], u) - (E[1] - A[1] + (V[1] - E[1]) * 0.5) * Math.pow(Math.sin(Math.PI * u), 1.3)]); } // (one smooth round hump, densely drawn: no flat top) // (a hand's quick up-and-down in our line: smooth strokes, a tight top)
        const L = Math.hypot(P3[0] - V[0], P3[1] - V[1]), dl = Math.hypot(P3[0] - C2[0], P3[1] - C2[1]) || 1, dv = [(P3[0] - C2[0]) / dl, (P3[1] - C2[1]) / dl], dd = [(V[0] - A[0]) / Math.hypot(V[0] - A[0], V[1] - A[1]), (V[1] - A[1]) / Math.hypot(V[0] - A[0], V[1] - A[1])];
        const K1 = [V[0] + (dd[0] * 0.25 + 0.75) * L * 0.32, V[1] + dd[1] * 0.25 * L * 0.32], K2 = [P3[0] - dv[0] * L * 0.42, P3[1] - dv[1] * L * 0.42];
        for (let t = 1; t <= 48; t++) { const u = t / 48, m = 1 - u; D.push([m * m * m * V[0] + 3 * m * m * u * K1[0] + 3 * m * u * u * K2[0] + u * u * u * P3[0], m * m * m * V[1] + 3 * m * m * u * K1[1] + 3 * m * u * u * K2[1] + u * u * u * P3[1]]); }
        break; }
    }
    return D;
  };
  if (s.line === 'launch' && mob) { // a phone: in from the lower left, one calm round loop of our line, then straight up to the rocket
    const zR = clamp(VW * 0.3, 96, 132), y0 = VH * 0.895, lw2 = VW * 0.19, lh2 = Math.min(VW * 0.27, VH * 0.16), lx2 = VW * 0.38;
    const T = [VW - zR * 1.05, Math.max(r.b + zR * 1.05, y0 - lh2 - zR * 0.55)], dir = [Math.cos(-62 * Math.PI / 180), Math.sin(-62 * Math.PI / 180)];
    const cl = Math.min(VH * 0.22, (VH - T[1]) * 0.5), D = launchPath([-w * 3, VH * 0.85], [VW * 0.6, VH * 0.93], [T[0] - dir[0] * cl, T[1] - dir[1] * cl], T, 0.12, 0.86, Math.min(VW * 0.12, VH * 0.075), 3.6 * 0.64 / 0.64, false); D.push(T); // (the computer's line, made for a phone: two loops, the low sharp peak, then up to the rocket)
    const S = ML.stroke(D, w * 1.1); S.end = [r.l, r.b + w * 1.4]; S.noDx = true; S.rz = zR;
    const ix = S.pts.findIndex((q) => q.x > VW * 0.5 && q.y < VH * 0.86); S.fR = ix > 0 ? S.pts[ix].len / S.len : 0.7; // (the rocket comes in after the loop)
    S.dirA = Math.atan2(dir[1], dir[0]); return S;
  }
  if (s.line === 'launch') { // the trail "to launch." rides up on: from under the screen, one loop, up to under the words
    const lw = Math.min(VH * 0.17, VW * 0.22), s0 = r.l + r.w * 0.55, dx = Math.max(0, Math.min(r.w * 0.6 + w * 0.2, VW - w - lw * 0.6 - s0)); // (the first scribble, moved right so it ends under "launch")
    const sx = clamp(s0 + dx, 60, VW - 80), E = [r.l - w * 0.2 + dx, r.b + w * 1.4];
    // then on under the word and up, beside it: the line is the rocket's trail, and the rocket rides its tip
    const z0 = mob ? clamp(VW * 0.26, 84, 116) : clamp(Math.min(VW, VH * 1.6) * 0.13, 110, 210) * 1.35, l1 = rectOf($('.copy--launch .ln > span', s.el));
    const zR = mob ? clamp(VW * 0.3, 96, 132) : Math.max(56, Math.min(z0, VW - r.r - w * 0.4 - 6)), ang = -52 * Math.PI / 180, dir = [Math.cos(ang), Math.sin(ang)];
    const Cx = mob ? VW - zR * 0.78 : l1.r + zR * 0.62 < VW - zR * 0.55 ? Math.min(VW - zR * 0.55, Math.max(r.r + w * 0.6 + zR / 2, l1.r + zR * 0.62) + zR * 0.45) : r.r + w * 0.4 + zR / 2, side = l1.r + zR * 0.62 < VW - zR * 0.55, Cy = mob ? r.b + zR * 1.08 : side ? r.t + r.h * 0.04 : r.b + zR * 0.2; // (on a phone: under the words, at the right, with room for its marks) // (no room beside the first line: beside "launch.", a little low)
    const T = [Cx - dir[0] * zR * 0.5, Cy - dir[1] * zR * 0.5]; // (a phone: the line ends short of the rocket)
    // in from the lower left, a soft wave under the words, one tall curl of its own (a drop, not our round loop), then up to the rocket
    const y0 = Math.max(r.b + VH * 0.2, VH * (mob ? 0.86 : 0.84)), lh = mob ? Math.min(VH * 0.2, y0 - T[1] - w * 3) : Math.min(VH * 0.24, y0 - r.b - w * 2), lx = mob ? VW * 0.34 : clamp(lerp(r.r, T[0], 0.2), VW * 0.3, VW - lh * 1.6), lb = lh * 0.42;
    const curl = []; if (mob) { for (let k = 0; k <= 36; k++) { const th = (k / 36) * Math.PI * 2, sx2 = lx + lb * 0.55 * (th / Math.PI - 1) + lb * Math.sin(th) * 0.95, sy2 = y0 - lh * (1 - Math.cos(th)) / 2 * (1 + 0.18 * Math.sin(th)); curl.push([sx2, sy2]); } } else curl.push(lx, ...ML.ell2(lx, y0, lb * 1.05, lh * 0.72), lx); // (a computer: our own round loop, the site's calm circle of the line, in place of the tall curl)
    const D = [[-w * 3, VH + w * 2], [VW * 0.1, VH * 0.97 - (VH - y0) * 0.3], [lerp(VW * 0.1, lx, 0.45), y0 - VH * 0.035], [lx - lb * 1.25, y0 + VH * 0.01], ...curl.slice(1, -1),
      [lx + lb * (mob ? 1.35 : 1.9), y0 - VH * 0.015], ...(mob ? [[lerp(lx, T[0], 0.72), y0 - VH * 0.03], [T[0] - zR * 0.05, lerp(y0, T[1], 0.5)]] : [[lerp(lx, T[0], 0.65), lerp(y0, T[1], 0.45)]]), [T[0] - dir[0] * w * 1.6, T[1] - dir[1] * w * 1.6], T];
    if (!mob) { // a computer: no loop at all; one clean launch arc (a single smooth curve), in low from the left, sweeping up into the rocket's flight
      const P0 = [-w * 3 + VW * 0.04, VH * 0.93], C1 = [VW * 0.46, VH * 0.96], C2 = [T[0] - dir[0] * Math.min(VH * 0.55, (VH - T[1]) * 0.9), T[1] - dir[1] * Math.min(VH * 0.55, (VH - T[1]) * 0.9)], P3 = T;
      const LP = launchPath(P0, C1, C2, P3, 0.14, 0.86, VH * 0.1, 2.2, false, 0.12); D.length = 0; D.push(...LP); D.apex = LP.apex; // (two loops of our line, then the climb: nothing in between)
      D.push(T);
    }
    let S; if (true) { S = ML.stroke(D, w * 1.15); if (false) { // (no flat cut on the peak: it flows like the rest of the line) const Pa = D[D.apex + 1], yc = Pa[1] - w * 0.15, R2 = (w * 3) ** 2; // (the top of the peak cut off flat, like the straight end of our marker: every corner of the stroke near the peak kept at or under one level line)
      for (const q of S.Q) for (const v of q) if ((v[0] - Pa[0]) ** 2 + (v[1] - Pa[1]) ** 2 < R2 && v[1] < yc) v[1] = yc; } } else { // (a computer: smooth all the way, as ever, except one point: the top of the peak, where the pen turns on its straight end)
      const sm = (P) => ML.smoothPath(P, w * 1.15, 2, Math.max(10, w * 0.37)).map((q) => [q.x, q.y]), h1 = sm(D.slice(0, D.apex + 1)), h2 = sm(D.slice(D.apex + 1));
      S = ML.stroke(h1.concat(h2), w * 1.15, { corner: w * 1.3, step: 1.5 }); } S.end = [r.l, r.b + w * 1.4]; S.noDx = true; S.rz = zR; return S; // (a computer: the dense curve is kept as drawn, so the peak stays a point)
  }
  if (s.line === 'smear') { // the mark "a push." leaves as it is shoved in
    let y = r.t + r.h * 0.56; try { // (on the middle of the small letters, measured: the mark points straight at "a push.")
      const cs = getComputedStyle(s.anchor), cx2 = s.pctx; cx2.save(); cx2.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const m = cx2.measureText('a'); cx2.restore();
      const sp = document.createElement('span'); sp.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline'; s.anchor.appendChild(sp); const bl = sp.getBoundingClientRect().bottom; sp.remove(); // (the real baseline, as the browser lays it)
      void m; if (bl > r.t - 2 && bl <= r.b + 4) y = bl - parseFloat(cs.fontSize) * (mob ? 0.36 : 0.3); } catch (e) { /* (keep the estimate) */ } // (the middle of the small letters: half their height above the real baseline, from the font size alone, the same on every phone)
    const h = r.h * 0.34, S = ML.stroke(mob ? [[-h * 6, y], [r.l * 0.4, y], [r.l - h * 0.55, y]] : [[-h * 6, y + h * 0.3], [r.l * 0.4, y + h * 0.1], [r.l - h * 0.55, y]], h); // (a phone: dead level, straight at the middle of the a)
    S.to = r.l - h * 0.55; S.from = -h * 6; S.yy = y; return S;
  }
  return null;
}
/* the thinking / the craft / the execution: each word gets its own coloured stroke under it, with one loop after it */
function beatLines(s) {
  const w = lineW() * 0.95, br = $$('.bt [data-anchor]', s.el).map(rectOf); s.bstep = br.length > 2 ? (br[2].t + br[2].b - br[0].t - br[0].b) / 4 : 0; // (from one word to the next)
  const baseOf = (el) => { const sp = document.createElement('span'); sp.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline'; el.appendChild(sp); const v = sp.getBoundingClientRect().bottom; sp.remove(); return v; }; // (the real baseline: every browser draws the word's box a little differently)
  return $$('.bt', s.el).map((bt, i) => {
    const an = $('[data-anchor]', bt), r = rectOf(an), bl = baseOf(an), y = bl + w * (mob ? (i ? 0.34 : 0.12) : 0.5); // (right under its own word; a phone: hugging its baseline, well clear of the next line)
    let D;
    if (i === 0) { // the thinking: a line under the end of the word that lifts off into one loop, like a thought, and away
      if (mob) { // a phone: under the end of the word, then one round loop of our line rising beside it, and away off the edge
        const b = bl + w * (mob ? 0.12 : 0.4), wd = Math.min(r.h * 2, (VW - 6 - r.r - w * 1.15) / 0.83), h = Math.max(r.h * 1.5, wd * 0.95), cx = r.r + w * 0.62 + wd * 0.33;
        D = [[r.l + r.w * 0.42, b + w * 0.08], [r.r - r.w * 0.2, b], ...ML.ell2(cx, b, wd, h).slice(1, -1), [cx + wd * 1.2, b - h * 0.08], [cx + wd * 2.2, b - h * 0.3]];
        const S = ML.stroke(D, w); S.c = COL[bt.dataset.lc]; S.D = D; S.w = w; return S;
      }
      const nar = VW - r.r < r.h * 3.4, lx = nar ? Math.min(r.h * 1.7, (VW - r.r) * 0.95) : Math.min(r.h * 1.75, (VW - r.r) * 0.55), ly = nar ? Math.max(lx, r.h * 2.8) : lx, b = bl + w * 0.9, x = r.r + lx * (nar ? -0.02 : 0.12); // (much bigger than the letters, so it reads as a flourish, never as one more letter; a phone: tall and narrow in the room beside the word)
      const Q = (u, v) => [x + lx * u, b - ly * v];
      D = [[r.l + r.w * 0.5, b + w * 0.1], [r.r - r.w * 0.1, b], Q(0.36, 0.12), Q(0.76, 0.5), Q(0.74, 0.96), Q(0.44, 1.1), Q(0.16, 0.88), Q(0.22, 0.46), Q(0.64, 0.28), Q(1.05, 0.44), Q(1.36, 0.8)];
    } else if (i === 1) { // the craft: a soft, careful wave under the word
      const a = w * 0.55; D = mob ? Array.from({ length: 19 }, (_, k) => { const t = k / 18; return [lerp(r.l - w * 0.3, r.r + w * 0.5, t), y + w * 0.3 * Math.sin(t * Math.PI * 2.4 + 0.3) - w * 0.35 * t]; }) // (a phone: one smooth, even wave, rising a little to the right)
        : [[r.l, y], [r.l + r.w * 0.25, y + a], [r.l + r.w * 0.5, y - a * 0.4], [r.l + r.w * 0.75, y + a * 0.7], [r.r + w * 0.4, y - a * 0.6]];
    } else { // the execution: one straight, decided stroke under all of it
      D = [[r.l - w * 0.2, y + w * 0.35], [r.r + w * 0.6, y - w * 0.45]];
    }
    const S = ML.stroke(D, w); S.c = COL[bt.dataset.lc]; S.D = D; S.w = w; return S;
  });
}

/* ------------------------------------------------ what we do: the beats' three strokes carry on. The camera comes closer, so
   they grow into ribbons and run on across the blue; more ribbons of our line join them, in our colours, with big loops,
   until the screen is evenly full. In each, what we do runs along in DM Mono, a spark between the words. One more scroll
   and a black ribbon is drawn over them all, the buzzwords running along it again and again. One more, and we go into
   the black one; the cut brings the clients. */
const capS = $('[data-caps]');
const TAGS = capS ? capS.dataset.tags.split('|') : [];
const BUZZ = 'and all the other buzzwords';
const CAP = { t0: 13.6, zoom: [13.65, 14.55], blk: [15.15, 0.6], dive: [15.95, 16.62] };
function mixHex(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
function fillRange(c, S, a, b) { // the stroke from quad a to quad b
  const n = Math.min(S.Q.length, Math.floor(b)); c.beginPath();
  for (let k = Math.max(0, Math.floor(a)); k < n; k++) { const q = S.Q[k]; c.moveTo(q[0][0], q[0][1]); c.lineTo(q[1][0], q[1][1]); c.lineTo(q[2][0], q[2][1]); c.lineTo(q[3][0], q[3][1]); c.closePath(); }
  c.fill('nonzero');
}
function capsBuild(s) {
  const bs = scenes.find((q) => q.beats); if (!bs || !bs.S) return null;
  const up = mob || VH > VW * 1.1;
  const hr = rectOf($('.beats', bs.el)), K = up ? 1.75 : 1.85;
  const Fw = { x: hr.l + hr.w * 0.52, y: hr.t + hr.h * 0.5 + (up ? 0 : VH * 0.045 / K) }, C = { x: VW / 2, y: VH / 2 };
  const W = (x, y) => [(x - C.x) / K + Fw.x, (y - C.y) / K + Fw.y]; // (a point of the final screen, in the world)
  const w = bs.S[0].w, fs = w * 0.46, out = [];
  const m = Math.min(VW, VH), ls = up ? 1.35 : 1;
  // (a pen moving like a hand: each bit of the plan is [how far, in screens; how much it turns, in degrees]; a loop is a turn of ~360 over a short way)
  const pen = (x, y, hd, plan) => { const P = [[x, y]]; let h = hd * Math.PI / 180;
    let ph = 0.7; for (const [L, T] of plan) { const d = L * m * ls, n = Math.max(3, Math.ceil(Math.abs(T) / 10 + d / 26));
      // (a hand never turns evenly: tighter here, looser there, so a loop comes out an egg, a tear, never a circle)
      const wob = Math.abs(T) > 200 ? 0.75 : 0.35, wt = Array.from({ length: n }, (_, k) => Math.max(0.15, 1 + wob * Math.sin(ph + (k / n) * Math.PI * 2) + wob * 0.4 * Math.sin(ph * 2.3 + (k / n) * Math.PI * 4))), sw = wt.reduce((a, b) => a + b, 0);
      ph += 1.9;
      for (let k = 0; k < n; k++) { h += (T * Math.PI / 180) * wt[k] / sw; x += Math.cos(h) * d / n; y += Math.sin(h) * d / n; P.push([x, y]); } }
    return P; };
  // the three beats' strokes, carried on: off to the right, each its own way
  const run = [[-0.06, -0.2], [0.1, 0.24], [-0.07, -0.17]]; // (each its own way out: up, down, up)
  bs.S.forEach((L, i) => {
    const D = L.D, e = D[D.length - 1], ex = (e[0] - Fw.x) * K + C.x, ey = (e[1] - Fw.y) * K + C.y, dy = run[i];
    const pv = D[D.length - 2] || D[0], hd = Math.atan2(e[1] - pv[1], e[0] - pv[0]) * 180 / Math.PI;
    const TP = [ // (each ribbon its own hand: the thinking wanders up in a big loose loop; the craft does two loops, a big and a small; the execution swings low, one wide loop, and off)
      [[0.22, -30], [0.35, 40], [0.5, -150], [0.6, -195], [0.4, 60], [1.4, -10]],
      [[0.1, 0], [0.5, -70], [0.6, 90], [1.4, -10]],
      [[0.3, -35], [0.35, 50], [0.3, 15], [0.8, -345], [0.3, 30], [1.4, -10]],
    ][i];
    // (and where each comes in from the left, its own loop too: drawn backwards from where its words begin)
    const d0 = D[0], d1 = D[1] || D[0], sx0 = (d0[0] - Fw.x) * K + C.x, sy0 = (d0[1] - Fw.y) * K + C.y, hb = Math.atan2(d0[1] - d1[1], d0[0] - d1[0]) * 180 / Math.PI;
    const HP = [[[up ? 0.12 : 0.3, up ? 0 : -12], [0.55, 200], [0.45, 130], [0.4, -45], [1.4, -25]], [[0.1, 0], [0.5, 60], [0.5, -80], [1.4, 20]], [[0.16, 10], [0.5, 70], [0.5, -90], [1.4, -10]]][i];
    const tail = pen(ex, ey, hd, TP).slice(1).map(([x, y]) => W(x, y));
    const head = HP ? pen(sx0, sy0, hb, HP).slice(1).reverse().map(([x, y]) => W(x, y)) : [W(-VW * 0.2, VH * 0.47)];
    // as the camera comes closer, the craft and the execution curl: a loop grows out of each (so the ribbons are not all alike)
    const lift = mob ? [0.07, 0.06, 0][i] * VH / K : 0, g = i || lift ? 1 : null; // (lift: on a phone the thinking and the craft rise a little as the camera comes in) // (as the camera comes closer, the craft and the execution start to squiggle, like a marker that won't keep straight)
    const mk = (zz) => {
      let DD = D;
      if (i && zz > 0.001) {
        const sxw = (x) => (x - Fw.x) * K + C.x, Wd = [0, [-0.1, 1.1, 0.1, 0.62], [-0.1, 1.1, 0.085, 0.8]][i], DN = [];
        for (let k = 1; k < D.length; k++) { const a = D[k - 1], b = D[k], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (VW * 0.012 / K))); for (let t = 0; t < n; t++) DN.push([lerp(a[0], b[0], t / n), lerp(a[1], b[1], t / n)]); }
        DN.push(D[D.length - 1]);
        DD = DN.map(([x, y]) => { const u = (sxw(x) / VW - Wd[0]) / (Wd[1] - Wd[0]); if (u <= 0 || u >= 1) return [x, y]; const win = Math.min(1, Math.sin(Math.PI * u) * 2.2), ph = (sxw(x) / VW) / Wd[3] * Math.PI * 2;
          return [x, y + (VH * Wd[2] / K) * zz * win * (Math.sin(ph + i * 2.2) + 0.25 * Math.sin(ph * 1.7 + 1))]; });
      }
      const ly = lift * zz, S = ML.stroke(ly ? [...head, ...DD, ...tail].map(([x, y]) => [x, y - ly]) : [...head, ...DD, ...tail], w);
      const d0 = D[0], i0 = S.pts.reduce((b, q, k) => (Math.hypot(q.x - d0[0], q.y - d0[1]) < Math.hypot(S.pts[b].x - d0[0], S.pts[b].y - d0[1]) ? k : b), 0);
      const d1 = D[D.length - 1], i1 = S.pts.reduce((b, q, k) => (k > i0 && Math.hypot(q.x - d1[0], q.y - d1[1]) < Math.hypot(S.pts[b].x - d1[0], S.pts[b].y - d1[1]) ? k : b), i0);
      S.c = L.c; S.tc = COL.ink; S.a = i0; S.b = i1; S.d = [13.75 + i * 0.12, 0.85]; S.zb = zz; if (g) S.mk = mk; return S;
    };
    out.push(mk(0));
  });
  // more ribbons of our line, in our colours, with big loops, filling the screen evenly (in final-screen fractions)
  const f = (pts) => pts.map(([x, y]) => W(x * VW, y * VH));
  const loop = (cx, cy, r, ax = 1, ay = 1.1) => ML.ell2(cx * VW, cy * VH, r * m * ax, r * m * ay).map(([x, y]) => W(x, y));
  const kl = (cx, cy, deg, h, wd, dir = -1) => ML.loopK(cx * VW, cy * VH, deg * Math.PI / 180, h * m, wd * m, dir).map(([x, y]) => W(x, y)); // (a loop along a line going that way, like a ribbon thrown down)
  const loopDn = (cx, cy, r, ax = 1, ay = 1.1) => ML.ell2(cx * VW, cy * VH, r * m * ax, r * m * ay, true).map(([x, y]) => W(x, y)); // (hangs down from the line)
  const lead = (D) => { const [a, b] = [D[0], D[4] || D[1]], dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1, L = VH * 0.3 / K; return [[a[0] + dx / d * L, a[1] + dy / d * L], ...D]; }; // (the same ribbon, with a straight run-in from off the screen added before it)
  const pw = (fx, fy, hd, plan) => pen(fx * VW, fy * VH, hd, plan).map(([x, y]) => W(x, y));
  const more = up ? [
    { c: COL.violet, tc: '#fff', D: pw(1.2, 0.97, 200, [[0.35, 5], [0.45, 130], [0.55, 220], [0.35, -40], [1.6, 10]]) },
  ] : [
    { c: COL.violet, tc: '#fff', D: lead(pw(0.49, 0.07, 75, [[0.3, -15], [0.3, -40], [0.5, -120], [0.65, -225], [0.4, 70], [0.35, -45], [1.6, 5]])) }, // (in from above the top, so its first words never fade at an end on screen; a loose loop turning the other way, then a long swing off)
  ];
  more.forEach((q, j) => { const S = ML.stroke(q.D, w); S.c = q.c; S.tc = q.tc; S.a = 0; S.b = 0; S.d = [13.95 + j * 0.14, 0.9]; out.push(S); });
  // the black one, over them all, with the buzzwords; later the camera goes into it
  const B = ML.stroke(up ? pw(-0.22, 1.04, -55, [[0.26, 45], [0.3, -100], [0.3, 105], [0.3, -100], [0.3, 95], [0.28, -45], [1.6, 0]])
    : pw(-0.12, 0.35, 12, [[0.6, 10], [0.4, -25], [0.4, 30], [0.6, 205], [0.5, 135], [0.4, -45], [0.5, 20], [1.4, 0]]), up ? w * 1.4 : w); // (a phone: one long diagonal, as wide as the others look) (long and calm, one big loop hanging under it)
  // (quiet, thin, no words: coils of "e" loops, like her reference, in our line; one bold, one see-through)
  const coil = (x0, y0, x1, y1, n, amp, tall) => { const P0 = [x0 * VW, y0 * VH], ux = (x1 - x0) * VW, uy = (y1 - y0) * VH, L = Math.hypot(ux, uy), u = [ux / L, uy / L], nr = [u[1], -u[0]], out = [];
    for (let k = 0; k <= n * 24; k++) { const th = (k / 24) * Math.PI * 2, t = k / (n * 24), a2 = L * t + amp * m * Math.sin(th) * 1.15, b2 = tall * m * (1 - Math.cos(th)) / 2 * (0.85 + 0.3 * Math.sin(k * 0.13)); out.push(W(P0[0] + u[0] * a2 + nr[0] * b2, P0[1] + u[1] * a2 + nr[1] * b2)); }
    return out; };
  // (behind, like her ribbons reference: the same band, loose and calm, wide easy curves and one big lazy loop each, crossing
  // the others at other angles; no words, only see-through ink, so the coloured ribbons stay in front)
  const thin = up ? [
    { c: COL.ink, a: 0.08, D: pw(0.1, 1.08, -75, [[0.4, 25], [0.6, 150], [0.6, 195], [0.4, -40], [0.5, 60], [1.4, -10]]) },
    { c: COL.ink, a: 0.06, D: pw(-0.1, 0.62, 10, [[0.4, -40], [0.5, 70], [0.6, -50], [1.4, 0]]) },
  ] : [
    { c: COL.ink, a: 0.08, D: pw(0.03, 1.1, -72, [[0.3, 20], [0.55, 150], [0.6, 195], [0.4, -50], [0.5, 50], [1.4, -10]]) },
    { c: COL.ink, a: 0.07, D: pw(1.05, -0.08, 125, [[0.3, 20], [0.5, -70], [0.55, 95], [0.5, -60], [1.4, 0]]) },
    { c: COL.ink, a: 0.06, D: pw(0.4, -0.1, 95, [[0.35, -30], [0.55, -150], [0.6, -190], [0.4, 60], [1.4, 10]]) },
    { c: COL.ink, a: 0.06, D: pw(-0.1, 0.9, -8, [[0.5, -30], [0.6, 55], [0.5, -40], [1.6, 10]]) },
  ];
  const G = thin.map((q, j) => { const S = ML.stroke(q.D, w); S.c = q.c; S.al = q.a; S.a = 0; S.b = 0; S.d = [13.85 + j * 0.1, 0.9]; return S; });
  B.c = COL.ink; B.blk = true; B.a = 0; B.b = 0; B.d = CAP.blk;
  const tgt = up ? [0.5 * VW, 0.55 * VH] : [0.86 * VW, 0.7 * VH];
  B.dv = B.pts.reduce((b, q) => (Math.hypot((q.x - Fw.x) * K + C.x - tgt[0], (q.y - Fw.y) * K + C.y - tgt[1]) < Math.hypot((b.x - Fw.x) * K + C.x - tgt[0], (b.y - Fw.y) * K + C.y - tgt[1]) ? q : b));
  // where a ribbon turns too tightly to read, no words; elsewhere they follow it, any way up (as a ribbon does)
  [...out, B].forEach((S) => tightOf(S, w));
  const R0 = finish(out, B, K, Fw, C, w, fs); R0.G = G; return R0;
}
function tightOf(S, w) {
  {
    const P2 = S.pts, N = P2.length; S.tight = new Array(N).fill(false);
    for (let i = 3; i < N - 3; i++) {
      const a1 = Math.atan2(P2[i].y - P2[i - 3].y, P2[i].x - P2[i - 3].x), a2 = Math.atan2(P2[i + 3].y - P2[i].y, P2[i + 3].x - P2[i].x);
      let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2 * Math.PI - da;
      const ds = (P2[i + 3].len - P2[i - 3].len) / 2 || 1; if (ds / Math.max(da, 1e-4) < w * 1.1) S.tight[i] = true;
    }
    const X = []; // (where it crosses itself)
    for (let i = 0; i < N; i += 2) for (let j = i + 2; j < N; j += 2) {
      if (P2[j].len - P2[i].len < w * 2.6) continue;
      if (Math.abs(P2[i].x - P2[j].x) < w * 1.2 && Math.abs(P2[i].y - P2[j].y) < w * 1.2 && Math.hypot(P2[i].x - P2[j].x, P2[i].y - P2[j].y) < w * 1.2) {
        X.push(P2[i].len, P2[j].len);
      }
    }
    S.xu = []; for (let k = 0; k < X.length; k += 2) if (!S.xu.some((l) => Math.abs(l - X[k]) < w * 1.5)) S.xu.push(X[k]); // (where it passes under its own later strand)
    S.cuts = []; for (let k = 0; k < X.length; k += 2) { const m = (X[k] + X[k + 1]) / 2; if (!S.cuts.some((l) => Math.abs(l - m) < w * 2)) S.cuts.push(m); }
    S.cuts.sort((p, q) => p - q);
    S.dT = new Float32Array(N); let lt = -1e9; for (let i = 0; i < N; i++) { if (S.tight[i]) lt = P2[i].len; S.dT[i] = P2[i].len - lt; }
    lt = 1e9; for (let i = N - 1; i >= 0; i--) { if (S.tight[i]) lt = P2[i].len; S.dT[i] = Math.min(S.dT[i], lt - P2[i].len); }
  }
}
function finish(out, B, K, Fw, C, w, fs) {
  // what we do, all mixed, shared out between the ribbons, a spark between the words
  const all = TAGS.filter((t) => t !== BUZZ);
  out.forEach((S, k) => {
    const mine = all.filter((_, i) => i % out.length === k);
    S.text = (mine.join(' ✦ ') + ' ✦ ').repeat(12);
    let n = 0; S.wid = [...S.text].map((ch) => (ch === '✦' ? (n++, -1) : n));
    S.dir = k % 2 ? -1 : 1; S.sp = 0.55 + ((k * 0.37) % 0.45);
  });
  return { S: out, B, K, Fw, C, w, fs, BS: (scenes.find((q) => q.beats) || {}).S };
}
function spark(c, x, y, r) { // our spark: four soft points
  c.beginPath(); c.moveTo(x, y - r);
  c.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y); c.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
  c.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y); c.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r); c.fill();
}
function along(c, S, L, fs) { // where a letter at length L sits on a ribbon, and which way
  const P2 = S.pts, n = P2.length - 1, i = Math.max(1, Math.min(n, ML.indexAt(S, L))), A = P2[Math.max(0, i - 3)], B = P2[Math.min(n, i + 3)], q0 = P2[i - 1], q1 = P2[i], r = clamp((L - q0.len) / ((q1.len - q0.len) || 1));
  c.translate(lerp(q0.x, q1.x, r), lerp(q0.y, q1.y, r)); c.rotate(Math.atan2(B.y - A.y, B.x - A.x));
}
function capsDraw(s, y) {
  const P = s.cap; if (!P) return;
  { const zi = y < CAP.t0 + 0.42 ? '2' : ''; if (s.el.style.zIndex !== zi) s.el.style.zIndex = zi; } // (while the beats' words are still going, they stay over their strokes: the strokes carry on under them, no jump of layers, either way)
  const c = s.scrib.getContext('2d'), pr = s.spr, ox = VW * 0.25, oy = VH * 0.25, now = performance.now();
  const key = y.toFixed(4); if (key === s.lastF && (y < 13.9 || y > 16.75)) return; s.lastF = key; // (while the words show, they keep running)
  const z = smooth(clamp((y - CAP.zoom[0]) / (CAP.zoom[1] - CAP.zoom[0]))), d = clamp((y - CAP.dive[0]) / (CAP.dive[1] - CAP.dive[0]));
  // the camera: closer, so the strokes grow into ribbons; at the end, into the black one, leaning in a little
  const dv = smooth(clamp(d * 1.6)), k = lerp(1, P.K, z) * Math.exp(Math.log(80) * Math.pow(d, 1.7));
  const F = { x: lerp(lerp(P.C.x, P.Fw.x, z), P.B.dv.x, dv), y: lerp(lerp(P.C.y, P.Fw.y, z), P.B.dv.y, dv) };
  s.scrib.style.transform = d > 0 ? `rotateX(${(smooth(clamp(d * 1.3)) * 12).toFixed(2)}deg)` : '';
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s.scrib.width, s.scrib.height);
  const zb = smooth(clamp((y - 13.72) / 0.6)); // (the blue clears to our grey as the ribbons come)
  if (zb > 0) { c.fillStyle = mixHex(COL.blue, COL.grey, zb); c.fillRect(0, 0, s.scrib.width, s.scrib.height); }
  c.setTransform(pr * k, 0, 0, pr * k, pr * (ox + P.C.x - F.x * k), pr * (oy + P.C.y - F.y * k));
  const ta = smooth(clamp((y - 14.15) / 0.35)) * (1 - smooth(clamp(d / 0.3)));
  const zl = smooth(clamp((y - 13.75) / 0.9)); // (the loops curl out as the camera comes in)
  P.S.forEach((S, k) => { if (S.mk && Math.abs(S.zb - zl) > 0.003) { const N = S.mk(zl); N.text = S.text; N.wid = S.wid; N.dir = S.dir; N.sp = S.sp; tightOf(N, P.w); P.S[k] = N; } });
  if (P.G) for (const S of P.G) { const e = smooth(clamp((y - S.d[0]) / S.d[1])), b = lerp(0, S.Q.length, e); if (b < 1) continue; c.globalAlpha = S.al * (1 - smooth(clamp(d / 0.4))); c.fillStyle = S.c; fillRange(c, S, 0, b); }
  c.globalAlpha = 1;
  // (the hand-over: the beats' own strokes melt into the ribbons they become while the camera starts to move, the two blended
  //  as one shape of one colour, so no edge, end or thickness jumps, either way)
  const hx = smooth(clamp((y - CAP.t0) / 0.34)), HO = hx < 1 && P.BS ? P.S.slice(0, P.BS.length) : [];
  if (HO.length) {
    const xf = s.xf || (s.xf = document.createElement('canvas')); if (xf.width !== s.scrib.width || xf.height !== s.scrib.height) { xf.width = s.scrib.width; xf.height = s.scrib.height; }
    const xc = xf.getContext('2d'), M = c.getTransform();
    HO.forEach((S, i) => {
      const e = smooth(clamp((y - S.d[0]) / S.d[1])), a = lerp(S.a, 0, e), b = lerp(S.b, S.Q.length, e);
      xc.setTransform(1, 0, 0, 1, 0, 0); xc.clearRect(0, 0, xf.width, xf.height); xc.setTransform(M); xc.globalCompositeOperation = 'lighter'; xc.fillStyle = S.c;
      if (hx > 0 && b - a >= 1) { xc.globalAlpha = hx; fillRange(xc, S, a, b); }
      xc.globalAlpha = 1 - hx; ML.fill(xc, P.BS[i]);
      xc.globalCompositeOperation = 'source-over'; xc.globalAlpha = 1;
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(xf, 0, 0); c.restore();
    });
  }
  for (const S of [...P.S, P.B]) {
    if (HO.includes(S)) continue;
    const e = smooth(clamp((y - S.d[0]) / S.d[1])), a = lerp(S.a, 0, e), b = lerp(S.b, S.Q.length, e);
    if (b - a < 1) continue;
    const fc = S.blk && d > 0.78 ? mixHex(COL.ink, COL.grey, smooth(clamp((d - 0.78) / 0.2))) : S.c; // (inside the black one is the next page)
    const tA = S.blk ? smooth(clamp((y - S.d[0] - 0.2) / 0.4)) * (1 - smooth(clamp(d / 0.3))) : ta;
    if (tA <= 0 || (!S.blk && (!S.cuts || !S.cuts.length))) { c.fillStyle = fc; fillRange(c, S, a, b); }
    if (tA <= 0) continue;
    const P2 = S.pts, n = P2.length - 1, L0 = P2[Math.floor(a)].len, L1 = P2[Math.min(n, Math.floor(b))].len, lo = L0 + P.w * 0.55, hi = L1 - P.w * 0.55;
    const FD = P.fs * 2.2, xu = (S.xu || []).filter((l) => l > L0 - FD * 3 && l < L1 + FD * 3), soft = (L) => smooth(clamp(Math.min(L - lo, hi - L) / (P.fs * 0.8))); void FD; void xu; // (the words run all along, solid, through every turn: the strand that comes back over simply covers them) // (and where it passes under its own strand, its words fade away and come back, never cut) // (how much a letter shows: fades out near a tight turn or the ribbon's end)
    c.globalAlpha = tA; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (S.blk) { // the buzzwords, bold, in our other font, again and again, running
      c.font = `700 ${P.fs * 0.9}px Unbounded, sans-serif`; c.fillStyle = '#fff';
      if (!S.cw || S.cfs !== P.fs) { S.cfs = P.fs; S.cw = []; let x = 0; for (const ch of BUZZ) { const wc = c.measureText(ch).width * (ch === ' ' ? 1.3 : 1) + P.fs * 0.04; S.cw.push([x + wc / 2, ch]); x += wc; } S.cw.push([x + P.fs * 0.9, '✦']); S.U = x + P.fs * 1.8; }
      const off = ((y - CAP.blk[0]) * VW * 0.2 + now * 0.05) / P.K;
      // (like the others: where it crosses itself it is laid in pieces, the strand that comes back over, with its own words; a phrase never runs under a crossing)
      const cs = (S.cuts || []).filter((l) => l > L0 && l < L1), ends = [...cs, Infinity], gap = P.fs * 0.9, phr = [];
      for (let u = Math.floor((L0 - off) / S.U) - 1; off + u * S.U < L1; u++) {
        const base = off + u * S.U; let al = 1;
        al = Math.max(...S.cw.map(([x]) => soft(base + x))); void gap; // (whole phrases, fading softly near a crossing or a tight turn: never popping)
        if (al > 0.01) phr.push([base, al]);
      }
      let from = a;
      ends.forEach((E, kk) => {
        const to = E === Infinity ? b : Math.max(from, Math.min(b, ML.indexAt(S, E))); c.globalAlpha = 1; c.fillStyle = fc; fillRange(c, S, Math.max(0, from - 1), to); from = to;
        c.globalAlpha = tA; c.fillStyle = '#fff'; const lo2 = kk ? ends[kk - 1] : -Infinity;
        for (const [base] of phr) for (const [x, ch] of S.cw) { // (letter by letter, each on the piece it is on, like the other ribbons: nothing jumps or goes missing)
          const L = base + x; if (ch === ' ' || L < lo2 || L >= E) continue; const al = soft(L); if (al <= 0.01) continue; c.globalAlpha = tA * al;
          c.save(); along(c, S, L, P.fs); if (ch === '✦') spark(c, 0, 0, P.fs * 0.34); else c.fillText(ch, 0, P.fs * 0.05); c.restore(); }
      });
      c.globalAlpha = 1; continue;
    }
    // what we do, running along it, in DM Mono: whole words only
    c.font = `400 ${P.fs}px "DM Mono", ui-monospace, monospace`; const adv = c.measureText('m').width * 1.06; c.fillStyle = S.tc;
    const off = ((y - CAP.t0) * VW * 0.2 + now * 0.04) * S.sp * S.dir / P.K, tl = S.text.length, wa = new Map(), list = [];
    for (let ci = Math.ceil((L0 - adv * 26 - off) / adv), cEnd = (L1 + adv * 26 - off) / adv; ci < cEnd; ci++) { // (each letter has its own place, moving along: none doubled, none lost)
      const L = off + ci * adv, kk = ((ci % tl) + tl) % tl, ch = S.text[kk];
      if (ch === ' ') continue;
      const wid = S.wid[kk] < 0 ? -1 : Math.floor((ci - kk) / tl) * 1000 + S.wid[kk];
      const al = soft(L); if (wid >= 0) wa.set(wid, Math.min(wa.has(wid) ? wa.get(wid) : 1, al));
      list.push([L, ch, wid, al]);
    }
    // where it crosses itself, the ribbon is laid in pieces, each with its words: the strand that comes back passes over (never a word on a word)
    const cs = S.cuts && S.cuts.length ? S.cuts.filter((l) => l > L0 && l < L1) : null, ends = cs ? [...cs, Infinity] : [Infinity];
    let from = a;
    ends.forEach((E, k) => {
      if (cs) { const to = E === Infinity ? b : Math.max(from, Math.min(b, ML.indexAt(S, E))); c.globalAlpha = 1; c.fillStyle = fc; fillRange(c, S, Math.max(0, from - 1), to); from = to; c.globalAlpha = tA; c.fillStyle = S.tc; }
      const lo2 = k ? ends[k - 1] - adv * 0.7 : -Infinity, hi2 = E - adv * 0.7;
      for (const [L, ch, wid, al0] of list) {
        const al = wid >= 0 ? wa.get(wid) : al0;
        if (L < lo2 || L >= hi2 || al <= 0.01) continue;
        c.globalAlpha = tA * al; c.save(); along(c, S, L, P.fs); if (ch === '✦') spark(c, 0, 0, P.fs * 0.34); else c.fillText(ch, 0, P.fs * 0.04); c.restore();
      }
    });
    c.globalAlpha = 1;
  }
}

/* ------------------------------------------------ how each part comes in (e 0→1) */
function partAt(p, e) {
  const E = out3(e), st = p.el.style;
  switch (p.a) {
    case 'rise': st.transform = `translateY(${((1 - E) * 105).toFixed(2)}%) rotate(${((1 - E) * 5).toFixed(2)}deg)`; break;
    case 'from-l': case 'from-r': { const d = p.a === 'from-l' ? -1 : 1; st.transform = `translateX(${((1 - E) * 70 * d).toFixed(2)}vw) skewX(${((1 - E) * 14 * d).toFixed(2)}deg)`; st.opacity = clamp(e * 3).toFixed(3); break; }
    case 'push': { // shoved in fast from the left, hits, squashes and settles
      const a = clamp(e / 0.62), r = clamp((e - 0.62) / 0.38);
      const x = (1 - a * a) * -110, sq = r > 0 ? 1 - 0.22 * Math.sin(r * Math.PI) * (1 - r) : 1 + (a * a) * 0.12;
      st.transform = `translateX(${x.toFixed(2)}vw) skewX(${(r > 0 ? Math.sin(r * Math.PI * 2) * -6 * (1 - r) : -16 * a).toFixed(2)}deg) scaleX(${sq.toFixed(3)})`;
      p.x = x; break;
    }
    case 'bump': { // knocked aside by the push
      const r = clamp((e - 0.62) / 0.38);
      st.transform = `translateX(${(Math.sin(r * Math.PI) * (1 - r) * 0.9).toFixed(3)}em) rotate(${(Math.sin(r * Math.PI) * (1 - r) * 2.5).toFixed(2)}deg)`; break;
    }
    case 'reel': { // "scrolls past." scrolls past, like a feed, and stops on the last one
      const r = clamp((curU - 0.14) / 1.08), q = r < 0.5 ? 2 * r * r : 1 - Math.pow(-2 * r + 2, 3) / 2; p.el.style.setProperty('--r', q.toFixed(4)); st.opacity = clamp(e * 5).toFixed(3); break;
    }
    case 'pop': st.transform = `scale(${Math.max(0, back(e)).toFixed(4)}) rotate(${((1 - E) * -10).toFixed(2)}deg)`; st.opacity = Math.min(1, e * 3).toFixed(3); break;
    case 'tilt': st.transform = `translate(${((1 - E) * -0.25).toFixed(3)}em,${((1 - E) * 0.55).toFixed(3)}em) rotate(${((1 - E) * -8).toFixed(2)}deg)`; st.opacity = clamp(e * 2.5).toFixed(3); break; // (on a slant, straightening)
    case 'ride': case 'beat': break; // (placed in sceneAt)
    default: st.transform = `translateY(${((1 - E) * 0.25).toFixed(3)}em)`; st.opacity = E.toFixed(3);
  }
}
let curU = 0, prevY = 0;
const BACKC = 0.5; // (going back: the share of the cut's scroll the new scribble takes to cover the screen)
function sceneAt(s, y) {
  const on = y >= (s.line === 'write' ? 0 : s.s) && y < s.e; // (our line grows out of the logo, from the first screen)
  if (s.on !== on) { s.el.style.visibility = on ? 'visible' : 'hidden'; s.on = on; }
  if (!on) return;
  const u0 = y - s.s, t = clamp(u0 / (s.e - s.s));
  const u = s.rev ? Math.min(u0, (s.rest - s.s) * smooth(clamp((s.e - IN * BACKC - y) / (s.e - IN * BACKC - s.rest)))) : u0; curU = u; // (back: as the scribble is taken back, the scene builds itself again, as it did on the way in)
  for (const p of s.parts) partAt(p, s.n === 0 ? 1 : clamp((u - 0.12) / 0.5 - p.i * 0.28));
  if (s.doods) for (const q of s.doods) { const e = clamp((u - q.d) / 0.32), g = q.fly ? 1 - smooth(clamp((u - q.d) / q.fl)) : 0, key = e + '|' + g; if (key !== q.last) { q.last = key; const fx = q.fly ? q.fly[0] * q.sz * g : 0, fy = q.fly ? q.fly[1] * q.sz * g : 0; q.o.style.transform = `translate(${fx.toFixed(1)}px,${fy.toFixed(1)}px) scale(${Math.max(0, back(e)).toFixed(4)}) rotate(${(q.rot + q.r * (0.4 + 0.9 * (1 - e))).toFixed(2)}deg)`; q.o.style.opacity = clamp(e * 4).toFixed(3); } }
  if (s.inks) for (const q of s.inks) { const e = smooth(clamp((u - q.d) / q.t)); if (e !== q.last) { q.last = e; q.p.style.strokeDashoffset = (q.len * (1 - e)).toFixed(1); } }
  const k = s.k, v = (key, def) => (k[key] ? lerp(k[key][0], k[key][1], t) : def);
  const push = (s.e === pushOut.m ? 1 + 0.1 * pushOut.p * pushOut.p : 1) * (s.s === pushIn.m ? 1 + 0.1 * (1 - pushIn.p) * (1 - pushIn.p) : 1); // (the camera keeps moving through a cut)
  if (s.n === 0) { // the logo stays; once scrolling starts, the line's scene draws it (same place) and a line grows out of it
    const go = y > 0.02;
    if (go && introEnd) introEnd(); // (scrolling during the entrance: the letters land at once, never mid-slide)
    if (!s.ink) s.ink = inkOf(s);
    s.cam.style.visibility = go ? 'hidden' : ''; s.dive.style.display = 'none';
  }
  else if (s.cam && s.line !== 'write') {
    // through a cut, one move: the scene is carried off the way the scribble goes, and the next one comes in still on that move
    const nn = (a) => { const r = (a * Math.PI) / 180; return [-Math.sin(r), Math.cos(r)]; }, K = Math.max(VW, VH) * 0.07;
    let cx = 0, cy = 0;
    if (s.e === pushOut.m && pushOut.a !== undefined) { const n = nn(pushOut.a), q = pushOut.p * pushOut.p * K; cx += n[0] * q; cy += n[1] * q; }
    if (s.s === pushIn.m && pushIn.a !== undefined) { const n = nn(pushIn.a), q = -Math.pow(1 - pushIn.p, 2) * K; cx += n[0] * q; cy += n[1] * q; }
    s.cam.style.transform = `translate(calc(${v('x', 0)}vw + ${cx.toFixed(1)}px),calc(${v('y', 0)}vh + ${cy.toFixed(1)}px)) rotate(${v('r', 0)}deg) scale(${(v('s', 1) * push).toFixed(4)})`;
  }
  if (s.shift) { // SHIFT.: comes in cut apart, stands whole for a while so it reads, then the lower half slips
    const now = performance.now(); // (it lands whole, holds a beat, then breaks by itself; the next scroll goes on)
    const tu = clamp(u / (s.e - s.s)); if (tu < 0.33) s.bt0 = 0; else if (!s.bt0) s.bt0 = now;
    const tb = s.bt0 ? smooth(clamp((now - s.bt0 - 280) / 620)) : 0; if (s.bt0 && tb < 1) ask();
    const o = Math.max(tb, smooth(clamp((tu - 0.42) / 0.24))) * 0.17;
    s.el.style.setProperty('--o', o.toFixed(4));
  }
  if (s.caps) { capsDraw(s, y); return; }
  const S = s.S; if (!S) return;
  const c = s.pctx;
  if (s.line === 'write') {
    // in from the logo: the camera comes out of the marker itself, close, and pulls back while the words are written;
    // at the end it dives into the line again, until the screen is the line (and the next scene opens from it)
    const H = scenes[0]; if (!H.ink) H.ink = inkOf(H); const I = H.ink;
    const h = I.box.height, lw = h * 0.17, sc0 = lw / S.w, E = { x: I.box.right - lw * 1.1, y: I.box.bottom - h * 0.0216 - lw / 2 }; // (the foot of the last e)
    const Ls = Math.max(S.w * 2, S.chars[0].L - S.fs * 1.8), Ps = S.pts[ML.indexAt(S, Ls)], fs0 = Ls / S.len;
    const W = smooth(clamp((y - 0.02) / (mob ? 0.5 : 0.56))), RX = y > 0.62 ? 1e6 : lerp(-20, E.x + h * 1.6 + 160, W); // (far enough past the last e that every letter, the e too, has folded all the way before the sweep ends: no letter is left to vanish at once) // (it passes the last letter too, so each one folds away in turn) // (the line sweeps in from the left, through the logo)
    const f = fs0 + (1 - fs0) * (mob ? 1 - Math.pow(1 - clamp((y - 0.3) / 2.0), 1.25) : 1 - Math.pow(1 - clamp((y - 0.5) / 1.4), 1.7)), L = f * S.len; // (then the pen carries on, out of the e) (a phone: all of it one even move, no stages)
    let sc, tx, ty, lg = 0;
    const Z = mob ? clamp((y - 0.22) / 2.58) : 1 - Math.pow(1 - clamp((y - 0.5) / 2.47), 2.2), zs = sc0 * Math.pow(1 / sc0, Z); // (a phone: the camera pulls back at one even rate all the way: the step's own easing softens its start and end) // (one way only: the camera pulls back, slowly, all the way from the pen to the whole sentence; never in again)
    if (u < 0.95) {
      const q = mob ? smooth(clamp((y - 0.22) / 1.26)) : smooth(clamp((y - 0.5) / 1.0)), tip = S.pts[ML.indexAt(S, L)];
      const hold = 1 - smooth(clamp((q - 0.55) / 0.45)); // (the camera rides the pen, then settles on the sentence)
      const sx = lerp(E.x, VW * 0.62, smooth(clamp(q / 0.5))), sy = lerp(E.y, VH * 0.5, smooth(clamp(q / 0.5)));
      sc = zs;
      const Fx = lerp(S.cx, tip.x, hold), Fy = lerp(S.cy, tip.y, hold), Gx = lerp(S.cx, sx, hold), Gy = lerp(S.cy, sy, hold);
      tx = Gx - sc * Fx; ty = Gy - sc * Fy;
      lg = y > 0.02 ? 1 : 0;
    } else {
      let cx, cy, k = 0;
      sc = zs; cx = S.cx; cy = S.cy; // (the camera settles on the whole line; the scribble takes it away)
      tx = lerp(cx * (1 - sc), VW / 2 - sc * cx, k); ty = lerp(cy * (1 - sc), VH / 2 - sc * cy, k);
    }
    // (the camera is drawn into the canvas itself — the line stays sharp however close we go)
    s.cam.style.transform = 'none';
    s.el.style.opacity = y > 0.02 ? 1 : 0;
    const sw = clamp((y - 3.04) / (mob ? 0.56 : 0.46)); // (at the end the line swells, wider and wider, until it is the next page)
    const key = sw.toFixed(4) + '|' + f + '|' + sc.toFixed(4) + '|' + tx.toFixed(1) + '|' + ty.toFixed(1) + '|' + RX.toFixed(1) + '|' + lg;
    if (key !== s.lastF) {
      s.lastF = key; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      const r = sc / sc0, T0x = E.x - sc0 * Ps.x, T0y = E.y - sc0 * Ps.y;
      // our line, coming in from the left: a straight run up to where the logo ends (it reaches far off screen, so it never shows a cut end)
      const a0 = S.pts[Math.max(0, ML.indexAt(S, Ls) - 6)], al = Math.hypot(Ps.x - a0.x, Ps.y - a0.y) || 1, ux = !mob || a0 === Ps ? 1 : (Ps.x - a0.x) / al, uy = !mob || a0 === Ps ? 0 : (Ps.y - a0.y) / al, // (desktop: the level run, as it was) // (the run carries on the line's own direction: no step where they meet)
        X = (I.box.width / sc0) * 1.2 + VW * 4 / sc0, hw = S.w / 2;
      c.save();
      if (RX < 1e5) { c.setTransform(s.pr, 0, 0, s.pr, 0, 0); c.beginPath(); c.rect(-50, -1e4, RX + 50, 2e4); c.clip(); }
      c.setTransform(s.pr * sc, 0, 0, s.pr * sc, s.pr * tx, s.pr * ty); c.fillStyle = s.lc; c.beginPath();
      if (!mob) { c.moveTo(Ps.x + ux * 2 - uy * hw, Ps.y + uy * 2 + ux * hw); c.lineTo(Ps.x + ux * 2 + uy * hw, Ps.y + uy * 2 - ux * hw); c.lineTo(Ps.x - ux * X + uy * hw, Ps.y - uy * X - ux * hw); c.lineTo(Ps.x - ux * X - uy * hw, Ps.y - uy * X + ux * hw); c.fill(); }
      else { const kq = Math.min(S.Q.length - 1, ML.indexAt(S, Ls) + 2), pe = S.pts[kq], A0 = S.A ? null : null; void A0; const { L: EL, R: ER } = (() => { const q = S.Q[kq]; const a = q[0], b = q[3], d0 = (a[0] - pe.x) * -uy + (a[1] - pe.y) * ux; return d0 < 0 ? { L: a, R: b } : { L: b, R: a }; })();
        // (the run takes the line's own edges where they meet, so it is exactly as thick as the marker there: no step)
        c.moveTo(EL[0], EL[1]); c.lineTo(ER[0], ER[1]); c.lineTo(ER[0] - ux * X, ER[1] - uy * X); c.lineTo(EL[0] - ux * X, EL[1] - uy * X); c.closePath(); c.fill(); }
      c.restore();
      if (lg > 0) { // the logo, on the same camera: each letter folds down into the line as it passes
        c.fillStyle = I.col;
        for (const P of I.paths) {
          const t = smooth(clamp((RX - P.l) / ((P.r - P.l) * 1.5 + 60))), op = 1 - smooth(clamp((t - 0.75) / 0.25));
          if (op <= 0) continue;
          const sy = lerp(1, lw / Math.max(1, P.b - P.t), t);
          c.setTransform(s.pr * r, 0, 0, s.pr * r, s.pr * (tx - r * T0x), s.pr * (ty - r * T0y)); c.globalAlpha = op;
          c.translate(0, E.y); c.scale(1, sy); c.translate(0, -E.y);
          c.transform(P.m.a, P.m.b, P.m.c, P.m.d, P.m.e, P.m.f); c.fill(P.p);
        }
        c.globalAlpha = 1;
      }
      c.setTransform(s.pr * sc, 0, 0, s.pr * sc, s.pr * tx, s.pr * ty);
      c.save(); c.beginPath(); c.rect(Ps.x, -1e5, 2e5, 2e5); c.clip(); // (from the e on, the pen writes)
      c.fillStyle = s.lc; ML.fill(c, S, f * S.Q.length);
      if (sw > 0 && mob) { // (a phone: the line widens, up and down evenly, keeping its own wave, until it is the page: one clean move)
        c.restore(); c.save(); c.setTransform(s.pr, 0, 0, s.pr, 0, 0); c.fillStyle = s.lc;
        const NC = 48, lo = new Array(NC + 1).fill(Infinity), hi = new Array(NC + 1).fill(-Infinity);
        for (const q of S.pts) { const X = q.x * sc + tx, Y = q.y * sc + ty, k = Math.round(clamp(X / VW) * NC); if (Y < lo[k]) lo[k] = Y; if (Y > hi[k]) hi[k] = Y; }
        for (let k = 0; k <= NC; k++) if (lo[k] === Infinity) { let a = k - 1; while (a >= 0 && lo[a] === Infinity) a--; let b = k + 1; while (b <= NC && lo[b] === Infinity) b++; const A = a >= 0 ? a : b, B = b <= NC ? b : a; if (A < 0 || A > NC) continue; const t = A === B ? 0 : (k - A) / (B - A); lo[k] = lerp(lo[A], lo[B], t); hi[k] = lerp(hi[A], hi[B], t); }
        const e = sw * 0.35 + smooth(sw) * 0.65, d = lerp(S.w * sc * 0.5, VH * 1.1, e);
        c.beginPath(); for (let k = 0; k <= NC; k++) { const X = k / NC * VW + (k === 0 ? -20 : k === NC ? 20 : 0); k ? c.lineTo(X, lo[k] - d) : c.moveTo(X, lo[k] - d); }
        for (let k = NC; k >= 0; k--) { const X = k / NC * VW + (k === 0 ? -20 : k === NC ? 20 : 0); c.lineTo(X, hi[k] + d); } c.closePath(); c.fill();
        c.restore(); c.save(); c.setTransform(s.pr * sc, 0, 0, s.pr * sc, s.pr * tx, s.pr * ty);
      } else if (sw > 0) { c.restore(); c.save(); c.strokeStyle = s.lc; c.lineCap = 'round'; c.lineJoin = 'round';
        if (!S.dist) { const G = [], lp = S.pts.filter((q, k) => k % 3 === 0); for (let gx = 0; gx <= 32; gx++) for (let gy = 0; gy <= 20; gy++) { const X = VW * gx / 32, Y = VH * gy / 20; G.push(Math.min(...lp.map((q) => Math.hypot((q.x * sc + tx) - X, (q.y * sc + ty) - Y)))); } S.dist = G.sort((a, b) => a - b); S.p0 = S.dist.findIndex((d) => d > S.w * sc / 2) / S.dist.length; }
        const D = S.dist, pp = lerp(Math.max(0, S.p0), 1, sw * 0.7 + smooth(sw) * 0.3), dd = D[Math.min(D.length - 1, Math.floor(pp * (D.length - 1)))] * (pp >= 1 ? 1.15 : 1);
        const lwS = Math.max(S.w, (2 * dd + 6) / sc); // (as wide as it takes to cover an even share more of the screen at each bit of scroll: the page fills evenly, never in a jump)
        c.lineWidth = lwS; c.beginPath(); if (!S.lite) S.lite = S.pts.filter((q, k) => k % 6 === 0 || k === S.pts.length - 1); S.lite.forEach((q, k) => (k ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); }
      c.globalAlpha = 1 - smooth(clamp(sw * 2.2)); drawWords(c, S, L, s.wc); c.globalAlpha = 1; c.restore();
    }
    return;
  }
  if (s.beats) { // one word at a time, in the middle of the screen; each one's stroke drawn under it
    const W = [[0.35, 0.9], [1.02, 1.5], [1.62, 9]], ops = [];
    s.parts.filter((p) => p.a === 'beat').forEach((p, i) => {
      const a = out3(clamp((u - W[i][0] + 0.12) / 0.22)), z = 0; // (each word is in before its stroke starts, and going back the stroke is gone before its word fades: the word always lies over its stroke) // (each stays once it has come)
      p.el.style.transform = `translateY(${((1 - a) * 0.45 - z * 0.35).toFixed(3)}em)`;
      p.el.style.opacity = ops[i] = (a * (1 - z)).toFixed(3);
    });
    const gone = smooth(clamp((y - CAP.t0 - 0.02) / 0.35)); // (the words go; their strokes carry on, in what we do)
    s.parts.forEach((p) => { if (p.a === 'beat') p.el.style.opacity = (+p.el.style.opacity * (1 - gone)).toFixed(3); else p.el.style.opacity = (1 - gone).toFixed(3); });
    // what has come is always in the middle: the block moves up as each word joins (the words, their strokes and drawings together)
    const sh = (s.bstep || 0) * ((1 - (+ops[1] || 0)) + (1 - (+ops[2] || 0))) / 2;
    if (s.cam) s.cam.style.transform += ` translateY(${sh.toFixed(1)}px)`;
    const key = ops.join() + u.toFixed(3) + '|' + sh.toFixed(1);
    if (key === s.lastF) return; s.lastF = key;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, VW, VH);
    if (y >= CAP.t0) return; // (the pen sits in the camera: it moves with it)
    S.forEach((L, i) => { const g = clamp((u - W[i][0] - 0.1) / 0.28); if (g <= 0 || +ops[i] <= 0) return; c.globalAlpha = +ops[i]; c.fillStyle = L.c; ML.fill(c, L, g * L.Q.length); });
    c.globalAlpha = 1;
    return;
  }
  if (s.line === 'launch') { // "to launch." rides the tip of its line
    const f = smooth(clamp((u - 0.3) / 0.95)), i = ML.indexAt(S, f * S.len), tip = S.pts[i];
    if (!S.up) { let m = Infinity, mx = S.pts[0].x; S.up = S.pts.map((q) => { m = Math.min(m, q.y); mx = lerp(mx, q.x, 0.08); return { y: m, x: mx }; }); } // (the tip's height, only ever rising; its x, softened: the loop does not shake the words)
    const ride = s.parts.find((p) => p.a === 'ride');
    if (ride) { // (its own lift: up from a little below, a soft overshoot, settles; no longer tied to the line)
      const e = clamp((u - 0.4) / 0.6), b = e >= 1 ? 1 : 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2), up2 = (1 - b) * VH * 0.09;
      ride.el.style.transform = `translate(0px,${up2.toFixed(1)}px) rotate(${(-3 * (1 - e) * (1 - e)).toFixed(2)}deg)`;
      ride.el.style.opacity = clamp(e * 3).toFixed(3);
    }
    let fresh = false; if (f !== s.lastF) { s.lastF = f; fresh = true; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, VW, VH); c.fillStyle = s.lc; ML.fill(c, S, f * S.Q.length); }
    if (s.rocket) { // the rocket on the tip of its trail, flying the way the line goes (round the loop too)
      const R0 = s.rocket, n = S.pts.length - 1, j = Math.max(1, Math.min(n, Math.round(f * n))), A = S.pts[Math.max(0, j - 7)], B = S.pts[Math.min(n, j + 1)];
      const a0 = Math.atan2(B.y - A.y, B.x - A.x), q = S.pts[j], z = R0.z, e = S.fR ? smooth(clamp((f - S.fR) / 0.1)) : smooth(clamp((f - 0.01) / 0.08));
      const a = S.fR ? S.dirA : a0, gp = mob ? 0.5 : 0.5, cx = q.x + Math.cos(a) * z * gp, cy = q.y + Math.sin(a) * z * gp; // (a phone: the line stops a little short and the rocket flies clear of it, a small even gap) // (a phone: it flies one steady way, no spin)
      const bz = smooth(clamp((f - 0.9) / 0.1)); // (it arrives: three quick marks at its nose, drawn on the rocket itself)
      if (R0.nose && bz !== R0.bz) { R0.bz = bz; R0.nose.forEach((p) => p.setAttribute('d', p.mk(bz))); }
      void fresh;
      const key = j + '|' + e; if (key !== R0.last) { R0.last = key; R0.o.style.transform = `translate(${(cx - z / 2).toFixed(1)}px,${(cy - z / 2).toFixed(1)}px) rotate(${(a * 180 / Math.PI + 90).toFixed(2)}deg) scale(${e.toFixed(3)})`; R0.o.style.opacity = e.toFixed(3); }
    }
    return;
  }
  if (s.line === 'smear') { // the mark follows "a push." in, up to where it stops
    const push = s.parts.find((p) => p.a === 'push'), x = S.to + ((push && push.x) || 0) * VW / 100;
    const f = clamp((x - S.from) / (S.to - S.from));
    if (f !== s.lastF) { s.lastF = f; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, VW, VH); c.fillStyle = s.lc; ML.fill(c, S, f * S.Q.length); }
  }
}

/* ------------------------------------------------ our scribbles around the key words (as in the first version). On the
   stage they draw with the scroll (data-ink-d: where in the scene it starts, data-ink-t: how long, in screens of scroll);
   after the stage, when the section comes in. */
const inkPaths = {
  under(r) { // one stroke of our line under it: even, straight-ended, almost straight, a soft curve rising to the right
    const lw = lineW() * 0.95, y = r.bl !== undefined ? r.bl + lw * (mob ? 0.34 : 0.22) - r.h * 0.03 : r.b + r.h * 0.07, x0 = r.l - r.w * 0.02, x1 = r.r + r.w * 0.04, h = r.h, w = x1 - x0; // (placed like the beats' lines: from the real baseline)
    return `M${x0} ${y + h * 0.035}C${x0 + w * 0.32} ${y + h * 0.06} ${x0 + w * 0.7} ${y + h * 0.035} ${x1} ${y - h * 0.02}`; // (almost straight: a slight, uneven rise at the end)
  },
  circle(r) { // a scribbled loop around it
    const cx = (r.l + r.r) / 2 - r.h * 0.14, cy = (r.t + r.b) / 2 + r.h * 0.07, rx = r.w / 2 + r.h * 0.4, ry = r.h / 2 + r.h * 0.2, N = 140; // (low and wide: it hardly touches the line above)
    let d = '';
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = Math.PI * 1.15 + u * 1.7 * Math.PI * 2, g = 1 + 0.07 * Math.sin(u * 7.1 + 1) - 0.05 * u;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rx * g + u * r.h * 0.08).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * g - u * r.h * 0.05).toFixed(1);
    }
    return d;
  },
  zig(r) { // the marker going back and forth behind the word
    const n = 6, x0 = r.l - r.h * 0.1, x1 = r.r + r.h * 0.05, t = r.t + r.h * 0.42, b = r.b + r.h * 0.04;
    let d = `M${x0} ${b}`;
    for (let i = 1; i <= n * 2; i++) { const x = lerp(x0, x1, i / (n * 2)) + (i % 2 ? r.h * 0.12 : -r.h * 0.05); d += `L${x.toFixed(1)} ${(i % 2 ? t : b).toFixed(1)}`; }
    return d;
  },
};
function buildInk() {
  $$('.ink').forEach((s) => s.remove());
  scenes.forEach((s) => { s.inks = []; });
  root.classList.add('measuring');
  const jobs = $$('[data-ink]').map((el) => {
    const host = el.closest('.cam') || el.closest('.sec');
    const hr = host.getBoundingClientRect(), br = boxOf(el);
    const r = { l: br.left - hr.left, r: br.right - hr.left, t: br.top - hr.top, b: br.bottom - hr.top }; r.w = r.r - r.l; r.h = r.b - r.t;
    if (el.dataset.ink === 'under') { const sp = document.createElement('span'); sp.style.cssText = 'display:inline-block;width:1px;height:0;vertical-align:baseline'; el.appendChild(sp); r.bl = sp.getBoundingClientRect().bottom - hr.top; sp.remove(); }
    return { el, host, r };
  });
  root.classList.remove('measuring');
  jobs.forEach(({ el, host, r }) => {
    const kind = el.dataset.ink, sw = kind === 'zig' ? r.h * 0.2 : kind === 'under' ? lineW() * 0.95 : clamp(r.h * 0.085, 3, 13); // (under: the same marker as the craft and the execution)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const hw = Math.ceil(host.offsetWidth || VW), hh = Math.ceil(host.offsetHeight || VH); // (as big as its host: never relies on drawing outside its own box, which some phones clip)
    svg.setAttribute('class', kind === 'zig' || kind === 'under' ? 'ink ink--under' : 'ink'); svg.setAttribute('width', hw); svg.setAttribute('height', hh); svg.setAttribute('viewBox', `0 0 ${hw} ${hh}`); svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', inkPaths[kind](r)); p.setAttribute('stroke', COL[el.dataset.inkC || 'ink']); p.setAttribute('stroke-width', sw);
    svg.appendChild(p); host.appendChild(svg);
    const len = Math.ceil(p.getTotalLength()) + 2;
    p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = len;
    const sc = scenes.find((s) => s.cam === host);
    if (sc) sc.inks.push({ p, len, d: +(el.dataset.inkD || 0.4), t: +(el.dataset.inkT || 0.4), last: -1 });
    else { p.style.setProperty('--len', len); p.style.setProperty('--d', (el.dataset.inkD || 0.6) + 's'); p.style.setProperty('--dur', (el.dataset.inkT || 0.8) + 's'); }
  });
}

/* ------------------------------------------------ our little drawings (js/doodles.js): each one stuck to a word, on its
   sticker, like a note in the margin. On the stage they pop in with the scroll (d: where in the scene); after it,
   when the section comes in. They all lean a little after the mouse (k: how much). at: where, as a share of the word's box. */
const DD = window.MoveoDoodles, DP = DD ? DD.PAIRS : [];
const DOODS = [ // (each one says something about its words; rot: its own tilt; fly: where it comes from, in its own sizes, as the scene scrolls)
  { sel: '.launch', id: 'rocket', p: 9, at: [1, 1], atM: [1, 1], tip: true, k: 1.2 }, // (heading for the scribble, closer with every bit of scroll)
  { sel: '.push', id: 'megaphone', p: 5, at: [1.19, 0.2], atM: [0.5, 2.75], midM: true, s: 1.25, sM: 1.55, d: 0.75, k: 1, r: -8 },
  { sel: '.copy--brand .ln > span', id: 'phone', p: 2, at: [0.92, 2.0], atM: [0.8, 0.31], d: 0.55, k: 1.3, r: 10, rot: 8 }, // (beside the words that roll past, like a feed)
  { sel: '.copy--brand .ln > span', selM: '.now .mk', id: 'star', p: 3, at: [0.83, 2.42], s: 0.88, w: 6.6, atM: [0.21, 1.57], d: 0.7, k: 0.8, r: -14 }, // (a phone: under "For now.", just touching the bottom left of its loop) // (with the phone: at its lower left, under "everyone")
  { sel: '.bt:nth-child(1) > span', id: 'bulb', p: 13, at: [-0.05, -0.38], atM: [0.1, -1.6], d: 0.5, k: 1.1, r: -12 },
  { sel: '.bt:nth-child(3) > span', id: 'thumbs', p: 11, at: [1.04, -0.54], atM: [0.86, 2.95], d: 1.9, k: 1, r: 8 },
  { sel: '#clients-title .ln + .ln > span', id: 'smile', p: 2, at: [1.1, -0.35], atM: false, d: 0.9, k: 1.2, r: 6, rot: 12 },
  { sel: '#contact-title b', id: 'planeL', p: 4, at: [1.72, 1.0], atM: [1.75, 0.8], s: 1.15, d: 0.9, k: 1.5, r: 8, rot: -4 },
];
function buildDood() {
  $$('.dood').forEach((e) => e.remove());
  scenes.forEach((s) => { s.doods = []; });
  if (!DD) return;
  root.classList.add('measuring');
  const sz = mob ? clamp(VW * 0.26, 84, 116) : clamp(Math.min(VW, VH * 1.6) * 0.13, 110, 210);
  const jobs = DOODS.map((q) => {
    const el = $((mob && q.selM) || q.sel); if (!el || (mob && q.atM === false)) return null;
    const host = el.closest('.cam') || el.closest('.sec'); if (!host) return null;
    const hr = host.getBoundingClientRect(), br = boxOf(el);
    if (q.mid) { // (between the heading and the form: beside the words, a little low)
      const z = sz * (q.s || 1), tR = Math.max(...$$('.ln > span', el).map((e) => e.getBoundingClientRect().right)), tB = br.bottom, fr = $('.contact').getBoundingClientRect();
      const side = fr.left > tR + z * 0.7, cx = side ? (tR + fr.left) / 2 : Math.min(hr.right - z * 0.62, tR + z * 0.75), cy = side ? fr.top + fr.height * 0.6 : tB - z * 0.42;
      return { q, host, x: cx - hr.left - z / 2, y: cy - hr.top - z / 2, z };
    }
    const z = sz * ((mob && q.sM) || q.s || 1), at = (mob && q.atM) || q.at, x = mob && q.midM ? (hr.width - z) / 2 : clamp(br.left - hr.left + br.width * at[0] - z / 2, 6, hr.width - z - 6), // (midM: in the middle of a phone screen)
      y = br.top - hr.top + br.height * at[1] - z / 2;
    if (q.id === 'planeL' && !mob) { const f = $('.contact'); if (f) { const fl = f.getBoundingClientRect().left - hr.left, tr = br.right - hr.left; if (fl - tr < z * 1.2) return { q, host, x: br.left - hr.left + br.width * 0.6 - z / 2, y: br.bottom - hr.top + z * 0.02, z }; return { q, host, x: Math.max(tr + z * 0.08, Math.min(x, fl - z * 1.1)), y, z }; } } // (on any width it stays beside "shy.", never over the form; with no room beside it, just under it)
    return { q, host, x, y, z };
  }).filter(Boolean);
  root.classList.remove('measuring');
  scenes.forEach((s) => { s.rocket = null; });
  jobs.forEach(({ q, host, x, y, z }) => {
    if (q.tip) { // (the rocket: on the tip of the launch line)
      const sc = scenes.find((s) => s.line === 'launch'); if (!sc || !sc.S) return;
      const zz = sc.S.rz, o = document.createElement('div'); o.className = 'dood dood--tip'; o.setAttribute('aria-hidden', 'true');
      o.style.cssText = `left:0;top:0;width:${zz.toFixed(1)}px;height:${zz.toFixed(1)}px;--r:0deg;--d:0s;opacity:0;transform-origin:50% 50%`;
      o.innerHTML = `<div class="dood__m">${DD.svg(q.id, { pair: DP[q.p % DP.length] })}</div>`;
      { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), ink = DP[q.p % DP.length][0], nose = []; g.setAttribute('class', 'dd__nose'); // (three short strokes in a small even fan just over the nose: x 50, y 8 in its box)
        [[-40, 7.2, 5.2, 0.6], [0, 6, 7.4, -0.4], [40, 7.6, 5.6, 0.5]].forEach(([da, w0, w1, bend]) => { // (each its own marker stroke: thicker at one end, a slight bend; ends cut straight)
          const r = da * Math.PI / 180, R1 = 20, R2 = da ? 34 : 38, ux = Math.sin(r), uy = -Math.cos(r), nx = -uy, ny = ux, p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          p.mk = (e) => { if (e <= 0.02) return ''; const A = [], B = []; for (let k = 0; k <= 8; k++) { const t = k / 8 * e, rr = R1 + (R2 - R1) * t, o = Math.sin(Math.PI * t) * bend * 2, hw = (w0 + (w1 - w0) * t) * (1 + 0.06 * Math.sin(t * 7 + da)) / 2, cx = 50 + ux * rr + nx * o, cy = 4 + uy * rr + ny * o; A.push(`${(cx + nx * hw).toFixed(2)} ${(cy + ny * hw).toFixed(2)}`); B.unshift(`${(cx - nx * hw).toFixed(2)} ${(cy - ny * hw).toFixed(2)}`); } return `M${A.join('L')}L${B.join('L')}Z`; };
          p.setAttribute('fill', COL.ink); p.setAttribute('d', ''); g.appendChild(p); nose.push(p); });
        const dd = o.querySelector('.dd'); if (dd) dd.appendChild(g);
        sc.el.appendChild(o); o.firstChild.dataset.k = q.k; sc.rocket = { o, z: zz, last: -1, ink, nose: dd ? nose : null, bz: -1 }; sc.lastF = -1; return; }
    }
    const o = document.createElement('div'); o.className = 'dood'; o.setAttribute('aria-hidden', 'true');
    o.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${z.toFixed(1)}px;height:${z.toFixed(1)}px;--r:${q.r}deg;--d:${(q.d * 0.4).toFixed(2)}s`;
    o.innerHTML = `<div class="dood__m">${DD.svg(q.id, { pair: DP[q.p % DP.length], w: q.w })}</div>`;
    host.appendChild(o);
    o.firstChild.dataset.k = q.k;
    const sc = scenes.find((s) => s.cam === host);
    if (sc) { sc.doods.push({ o, d: q.d, r: q.r, rot: q.rot || 0, fly: q.fly, fl: q.fl || 0.6, sz: z, last: -1 }); o.classList.add('dood--stage'); }
  });
}
/* the mouse: every drawing leans after it a little, softened */
{ let mx = 0, my = 0, cx = 0, cy = 0, on = false;
  const tick = () => {
    cx += (mx - cx) * 0.07; cy += (my - cy) * 0.07;
    for (const m of $$('.dood__m')) { const k = +m.dataset.k || 1; m.style.transform = `translate(${(cx * 18 * k).toFixed(2)}px,${(cy * 18 * k).toFixed(2)}px) rotate(${(cx * 7 * k).toFixed(2)}deg)`; }
    if (Math.abs(mx - cx) + Math.abs(my - cy) > 0.0005) requestAnimationFrame(tick); else on = false;
  };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (!on) { on = true; requestAnimationFrame(tick); } }, { passive: true });
}

/* ------------------------------------------------ layout */
/* a point deep inside the black of the logo (where the camera goes in), found on its letters */
function inkOf(s) {
  const cam = s.cam, t = cam.style.transform; cam.style.transform = 'none';
  const cr = cam.getBoundingClientRect(); let best = { r: -1 };
  $$('.hero__logo svg path').forEach((p) => {
    if (!p.isPointInFill) return;
    const b = p.getBBox(), n = 14, svg = p.ownerSVGElement, pt = svg.createSVGPoint(), inside = (x, y) => { pt.x = x; pt.y = y; return p.isPointInFill(pt); };
    for (let ix = 1; ix < n; ix++) for (let iy = 1; iy < n; iy++) {
      const x = b.x + (b.width * ix) / n, y = b.y + (b.height * iy) / n;
      if (!inside(x, y)) continue;
      let r = b.height / 40;
      while (r < b.height && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => inside(x + Math.cos(k * Math.PI / 4) * r, y + Math.sin(k * Math.PI / 4) * r))) r *= 1.25;
      if (r > best.r) { const m = p.getScreenCTM(); best = { r, x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; }
    }
  });
  const paths = $$('.hero__logo svg path').map((p) => { const m = p.getScreenCTM(), q = p.getBoundingClientRect(); return { p: new Path2D(p.getAttribute('d')), m, l: q.left, r: q.right, t: q.top, b: q.bottom }; });
  const col = getComputedStyle($('.hero__logo')).color;
  cam.style.transform = t;
  if (best.r < 0) best = { x: VW / 2, y: VH / 2 };
  return { x: best.x, y: best.y, ox: best.x - cr.left, oy: best.y - cr.top, paths, col, box: $$('.hero__logo svg').pop().getBoundingClientRect() };
}
/* each part after the story fills the screen we can see, exactly: the next part's colour never peeks in below */
function fitSecs() { const h = Math.max(VH, innerHeight) + 2; $$('.clients, .end').forEach((el) => { el.style.minHeight = h + 'px'; }); const cl = $('.clients'); if (cl) { cl.style.height = mob ? h + 'px' : ''; cl.style.overflow = mob ? 'hidden' : ''; } } // (a phone: the clients are exactly one screen, never a strip of the next)
function build() {
  VW = innerWidth; VH = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); mob = VW < 760;
  stage.style.height = reduced ? '' : `${STAGE_LEN * VH + VH}px`;
  pin.style.height = reduced ? '' : `${VH}px`; // (the stage is exactly the screen we can see, on every phone and browser: centred means centred, nothing hides under the browser's bars)
  stageTop = stage.offsetTop;
  const k = dpr; sw.width = Math.round(VW * k); sw.height = Math.round(VH * k); sw.style.width = VW + 'px'; sw.style.height = VH + 'px';
  WIPES.forEach((W, i) => { W.lead$ = sweep(W.ang + 6, i * 2.1 + 1, true); W.fill$ = sweep(W.ang, i * 3.7 + 2, false); W.back$l = sweep(180 - W.ang + 6, i * 1.3 + 4, true); W.back$f = sweep(180 - W.ang, i * 2.9 + 5, false); });
  // measure the words where they rest (every part and camera in place), then lay the lines around them
  { const h = scenes[0]; if (!h.dive) { h.dive = document.createElement('canvas'); h.dive.className = 'dive'; h.dive.setAttribute('aria-hidden', 'true'); h.el.appendChild(h.dive); }
    h.dive.width = Math.round(VW * dpr); h.dive.height = Math.round(VH * dpr); h.dive.style.width = VW + 'px'; h.dive.style.height = VH + 'px'; }
  pin.classList.add('is-fixed'); // (measured with the stage held at the top of the screen, wherever the page happens to be)
  scenes.forEach((s) => { s.ink = null; s.el.style.visibility = 'visible'; s.on = null; s.lastF = -1; if (s.cam) s.cam.style.transform = ''; s.parts.forEach((p) => { p.el.style.transform = ''; p.el.style.opacity = ''; }); });
  scenes.forEach((s) => {
    if (s.pen) {
      s.pr = dpr; // (the close-up needs a sharper canvas)
      s.pen.width = Math.round(VW * s.pr); s.pen.height = Math.round(VH * s.pr); s.pen.style.width = VW + 'px'; s.pen.style.height = VH + 'px';
      if (s.line === 'write') s.cam.style.transformOrigin = '0 0';
    }
    s.S = lineFor(s);
  });
  scenes.filter((s) => s.caps).forEach((s) => {
    s.scrib = s.scrib || $('.scrib', s.el); s.spr = Math.min(dpr, 1.5);
    s.scrib.width = Math.round(VW * 1.5 * s.spr); s.scrib.height = Math.round(VH * 1.5 * s.spr); s.scrib.style.transform = ''; s.scrib.style.width = VW * 1.5 + 'px'; s.scrib.style.left = -VW * 0.25 + 'px';
    s.cap = capsBuild(s);
  });
  scenes.forEach((s) => { const f = REST.filter((v) => v > s.s && v < s.e); s.full = f.length ? f[f.length - 1] : (s.s + s.e) / 2; });
  scenes.forEach((s) => { const r = REST.filter((v) => v > s.s && v < s.e && WIPES.some((W) => !W.noIn && Math.abs(W.m - s.e) < 0.01)); s.rest = r.length ? r[r.length - 1] : undefined; s.rev = false; });
  fitSecs(); buildInk(); buildDood();
  pin.classList.toggle('is-fixed', pinFx);
}

/* ------------------------------------------------ every frame the scroll moves */
let pinFx = false, lastBg = '', lastWipe = false, pushOut = { m: -1, p: 0 }, pushIn = { m: -1, p: 0 };
function frame() {
  raf = 0;
  const y = (scrollY - stageTop) / VH;
  let bg = BG0, wipe = null;
  for (const W of WIPES) {
    if (W.kind === 'fill' && y >= W.m) bg = W.c;
    if (y > W.m - IN && y < W.m + (W.kind === 'band' ? OUT : 0)) wipe = W;
  }
  pushOut = { m: -1, p: 0 }; pushIn = { m: -1, p: 0 };
  if (wipe && y < wipe.m && !wipe.noIn) pushOut = { m: wipe.m, p: clamp((y - (wipe.m - IN)) / IN), a: wipe.ang };
  for (const W of WIPES) if (!W.noIn && y >= W.m && y < W.m + 0.7) pushIn = { m: W.m, p: clamp((y - W.m) / 0.7), a: W.ang }; // (the next scene comes in still moving the way the scribble went)
  // going back through a cut: a fresh scribble in the earlier scene's colour sweeps over the later scene (the other way),
  // as a cut does going on; once it covers the screen, the earlier scene builds itself again on it
  for (const s of scenes) if (s.rest !== undefined) { if (prevY >= s.e && y < s.e) s.rev = true; if (y <= s.rest + 0.002 || y >= s.e) s.rev = false; }
  let back = null;
  if (wipe && !wipe.noIn && y < wipe.m) { const A = scenes.find((q) => Math.abs(q.e - wipe.m) < 0.01 && q.rest !== undefined), B = scenes.find((q) => Math.abs(q.s - wipe.m) < 0.01);
    if (A && B && A.rev) { const i = WIPES.indexOf(wipe); let pc = BG0; for (let j = 0; j < i; j++) if (WIPES[j].kind === 'fill') pc = WIPES[j].c; back = { A, B, c: pc, p: clamp((wipe.m - y) / (IN * BACKC)) }; } }
  if (back && back.p < 1) bg = wipe.c; // (the later scene stays, whole, until the scribble has covered it)
  { const fx = mob && !reduced && scrollY < stageTop + stage.offsetHeight - pin.offsetHeight - 1; if (fx !== pinFx) { pin.classList.toggle('is-fixed', fx); pinFx = fx; } } // (a phone: the stage is held by the screen while the story runs, then lets go exactly where it would stop anyway)
  if (bg !== lastBg) { pin.style.background = bg; tint.style.opacity = 0; lastBg = bg; }
  if (back) {
    const k = dpr; sctx.setTransform(k, 0, 0, k, 0, 0); sctx.clearRect(0, 0, VW, VH);
    if (back.p < 1) { const lead = back.c === COL.ink ? COL.paper : COL.ink;
      drawPart(sctx, wipe.back$l, 0, smooth(clamp(back.p / 0.78)), lead); drawPart(sctx, wipe.back$f, 0, smooth(clamp((back.p - 0.16) / 0.84)), back.c); }
    lastWipe = true;
  } else if (wipe || lastWipe) {
    const k = dpr; sctx.setTransform(k, 0, 0, k, 0, 0); sctx.clearRect(0, 0, VW, VH);
    if (wipe) { // covering: the thin line leads, the thick cut follows; uncovering (band): the cut is taken back the same way
      const col = wipe.kind === 'band' ? COL.ink : wipe.c, lead = wipe.lead || col;
      if (y < wipe.m && wipe.noIn) { // (the scene itself covers the screen: only make sure it is whole at the end)
        const t = clamp((y - (wipe.m - IN)) / IN), a = clamp((t - 0.8) / 0.2);
        if (a > 0) { sctx.globalAlpha = a; sctx.fillStyle = col; sctx.fillRect(0, 0, VW, VH); sctx.globalAlpha = 1; }
      } else if (y < wipe.m) {
        const t = clamp((y - (wipe.m - IN)) / IN);
        drawPart(sctx, wipe.lead$, 0, smooth(clamp(t / 0.78)), lead);
        drawPart(sctx, wipe.fill$, 0, smooth(clamp((t - 0.16) / 0.84)), col);
      } else drawPart(sctx, wipe.fill$, smooth(clamp((y - wipe.m) / OUT)), 1, col);
    }
    lastWipe = !!wipe;
  }
  for (const s of scenes) {
    if (back && back.p < 1 && s === back.A) { if (s.on !== false) { s.el.style.visibility = 'hidden'; s.on = false; } continue; }
    if (back && back.p < 1 && s === back.B) { const pk = pushOut; pushOut = { m: s.e, p: back.p, a: wipe.ang + 180 }; sceneAt(s, s.full); pushOut = pk; continue; } // (whole, as it stood, and pushed on a little by the scribble)
    sceneAt(s, y);
  }
  prevY = y;
  if (y > 13.9 && y < 16.75) ask(); // (what we do keeps running along the ribbons)
}
let raf = 0;
const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };

/* ------------------------------------------------ smooth scrolling: the wheel glides (touch keeps its own) */
let target = scrollY, cur = scrollY, gliding = false;
const maxY = () => document.documentElement.scrollHeight - innerHeight;
let lastT = 0;
function glide(now) {
  if (!gliding) { lastT = 0; return; }
  const dt = lastT ? Math.min(50, now - lastT) : 16.7; lastT = now;
  cur += (target - cur) * (1 - Math.pow(1 - 0.1, dt / 16.7));
  if (Math.abs(target - cur) < 0.4) { cur = target; gliding = false; lastT = 0; }
  window.scrollTo(0, cur);
  if (gliding) requestAnimationFrame(glide);
}
/* when the scroll stops halfway through a scribble, it finishes the move (forwards or back) instead of leaving it there */
let settleT = 0, touching = false;
function settleSoon() { clearTimeout(settleT); settleT = setTimeout(settle, 220); }
function settle() {
  return; // (no snapping: the page stays exactly where you leave it)
  if (touching || reduced || tween) return;
  const y = (((gliding ? target : scrollY) - stageTop) / VH);
  for (const W of WIPES) {
    const a = W.m - IN, b = W.m + (W.kind === 'band' ? OUT : 0);
    if (y > a + 0.02 && y < b - 0.02) { glideTo(stageTop + ((y - a) / (b - a) < 0.5 ? a : b + 0.02) * VH); return; }
  }
}
function glideTo(y) { target = clamp(y, 0, maxY()); if (!gliding) { cur = scrollY; gliding = true; requestAnimationFrame(glide); } }
/* one scroll = one step. Through the story, every wheel move, swipe or key takes you, in one smooth move, from where one
   scene stands complete to the next one; from the clients on, the page scrolls freely as usual */
const REST = [0, 3.0, 4.95, 6.45, 8.45, 10.2, 12.3, 12.95, 13.55, 15.05, 15.8]; // (in screens of scroll, where each scene stands complete)
const stops = () => {
  const A = [...REST.filter((r) => r !== 12.3 && r !== 12.95).map((r) => stageTop + r * VH), // (a phone: the three come one after another in one scroll)
    ...$$('.sec').map((s) => s.offsetTop), maxY()].map((v) => Math.min(Math.round(v), maxY())).sort((x, y) => x - y), out = [];
  A.forEach((v, i) => { if (i && v - A[i - 1] < 8) return; const p = out[out.length - 1]; if (p !== undefined && p >= stageTop + STAGE_LEN * VH - 4 && v - p > VH * 1.15) { const n = Math.ceil((v - p) / (VH * 0.85)); for (let k = 1; k < n; k++) out.push(Math.round(p + ((v - p) * k) / n)); } out.push(v); }); // (a tall part after the story: in screen-sized steps; but from the last scene into the clients, one move: the dive, the grey and the clients rising, never a stop on an empty screen)
  return out;
};
const freeFrom = () => ($('.sec') ? $('.sec').offsetTop : maxY()); // (the clients' top: below it, free scrolling)
const stepping = () => true; // (all the way down: one scroll, one step, the same feel both ways)
function step(dir) {
  const goingOn = tween && Math.sign(tween.to - scrollY) === dir, from = goingOn ? tween.to : scrollY, S = stops(); // (the other way, mid-move: back from where we are)
  if (goingOn && tween.t0 && performance.now() - tween.t0 < tween.dur * 0.8) return; // (another push while a move is still well under way: it doesn't chain on past the next page, e.g. the dive into the clients)
  if (tween && !goingOn) tween.v = 0;
  const to = dir > 0 ? S.find((v) => v > from + 4) : [...S].reverse().find((v) => v < from - 4);
  if (to !== undefined) tweenTo(to);
}
if (!reduced) {
  let quietT = 0, lastD = 0, locked = false, peak = 0, dip = Infinity, tS = 0, lastDir = 0;
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('textarea')) return;
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 36 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY, dir = Math.sign(d);
    const from = tween ? tween.to : gliding ? target : scrollY;
    if (dir && stepping(dir, from)) {
      // one gesture = one step: a trackpad sends a long tail of small moves, so wait for it to go quiet
      // (or for a clearly new, stronger push) before the next step
      // a trackpad's tail fades out; a new swipe comes after it has faded (a dip, then a clear rise), or the other way: that is a new step, even mid-move
      const ad = Math.abs(d), now = performance.now();
      if (locked) { peak = Math.max(peak, ad); if (ad < peak) dip = Math.min(dip, ad); }
      const again = locked && now - tS > 320 && ad > 30 && dip < peak * 0.3 && ad > dip * 3;
      const back = locked && dir !== lastDir && ad > 6 && now - tS > 120;
      const fresh = !locked || again || back;
      lastD = d; clearTimeout(quietT); quietT = setTimeout(() => { locked = false; lastD = 0; }, 180);
      if (fresh && ad >= 3) { locked = true; gliding = false; peak = ad; dip = Infinity; tS = now; lastDir = dir; step(dir); }
      return;
    }
    if (tween || locked) { clearTimeout(quietT); quietT = setTimeout(() => { locked = false; lastD = 0; }, 220); return; } // (the tail of the gesture that brought us here: it must not cut the move short or carry on past)
    tween = null; glideTo(from + d);
  }, { passive: false });
  addEventListener('scroll', () => {
    if (gliding && Math.abs(scrollY - cur) > 4) gliding = false; // (something else moved the page: let it)
    if (!gliding) cur = target = scrollY;
    ask();
  }, { passive: true });
  // touch: a swipe through the story is one step too (the page doesn't drag in between)
  let ty0 = null, tStep = false;
  addEventListener('touchstart', (e) => { ty0 = e.touches[0].clientY; tStep = false; gliding = false; }, { passive: true });
  addEventListener('touchmove', (e) => {
    const ae = document.activeElement; if (ty0 === null || (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && e.target.closest && e.target.closest('input, textarea'))) return; // (a swipe that starts on a form field is a step like any other; only while typing in it does the page leave it alone)
    const dy = ty0 - e.touches[0].clientY, dir = Math.sign(dy) || 1;
    if (stepping(dir, tween ? tween.to : scrollY)) {
      if (e.cancelable) e.preventDefault();
      if (!tStep && Math.abs(dy) > 28) { tStep = true; step(dir); }
    }
  }, { passive: false });
  addEventListener('touchend', () => { ty0 = null; }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea, button')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const dir = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (e.key === 'Home') { e.preventDefault(); tweenTo(0, true); return; }
    if (e.key === 'End') { e.preventDefault(); tweenTo(maxY(), true); return; }
    if (!dir) return;
    e.preventDefault(); step(dir);
  });
}
/* how fast a step travels at each point (screens a second): quick through the cuts, slow where something happens */
const PACE = [0.6, 0.5, 0.42, 0.36, 0.3, 0.5, 0.45, 0.42]; // (per scene, in order)
function paceAt(px) {
  const y = (px - stageTop) / VH;
  if (fastSpin && y < 11.65) return 2.4; // (from SHIFT on: its turn and the cut into blue go quickly, the words keep their time)
  if (y > STAGE_LEN + 0.05) return 1.1; // (the page after the story: a plain, easy scroll)
  if (mob && y < 3.0) return 2.3; // (a phone: the whole first line at one even pace, no change of speed on the way, and not slow)
  if (y < 0.75) return 0.3; // (out of the logo: quick, but not too quick)
  if (y > 3.0 && y < 3.75) return 0.36; // (the line swelling into the page: let it happen)
  for (const W of WIPES) if (y > W.m - IN && y < W.m + (W.kind === 'band' ? OUT : 0.15)) return tweenDir < 0 && !W.noIn ? 0.42 : 0.8; // (back through a cut: slower, the scene builds itself again under it)
  let v = PACE[0]; for (const s of scenes) if (y >= s.s) v = PACE[s.n] ?? 0.8;
  return v;
}
/* a timed, eased move (for the keys and the links): longer moves take a little longer */
let tween = null, tweenDir = 1, fastSpin = false;
function tweenTo(y, quick) {
  gliding = false; tweenDir = y < scrollY ? -1 : 1;
  const from = scrollY, N = 160, T = [0];
  fastSpin = !quick && y > from && (y - stageTop) / VH > 13.5 && (y - stageTop) / VH < 13.6 && (from - stageTop) / VH < 12.3;
  for (let k = 1; k <= N; k++) { // (the time each bit of the way takes, by its pace)
    const p = from + (y - from) * ((k - 0.5) / N);
    T.push(T[k - 1] + Math.abs(y - from) / N / VH / (quick ? 3 : paceAt(p)));
  }
  fastSpin = false;
  const toLaunch = !quick && Math.abs((y - stageTop) / VH - 4.95) < 0.02 && y > from; // (the rocket's rise: same path, just slower)
  const beats3 = !quick && y > from && (y - stageTop) / VH > 13.5 && (y - stageTop) / VH < 13.6 && (from - stageTop) / VH < 12.3; // (a phone: the three words, one after another, in one move)
  const total = T[N], dur = clamp(total * 1000 * (toLaunch ? 1.35 : 1), quick ? 800 : 700, quick ? 1800 : toLaunch ? 4300 : beats3 ? 5200 : 3000) * (beats3 ? 0.6 : 1), t0 = performance.now(); // (from SHIFT on to the three words: a little quicker)
  const going = tween && tween.v > 0.02; // (already moving: carry on, easing only into the stop)
  const ease = going ? (t) => Math.sin(Math.PI * t / 2) : (t) => (1 - Math.cos(Math.PI * t)) / 2;
  const me = tween = { to: y, t0, dur };
  const step = (now) => {
    if (tween !== me) return;
    const t = clamp((now - t0) / dur), want = ease(t) * total; me.v = t < 1 ? Math.abs(ease(Math.min(1, t + 0.02)) - ease(t)) * 50 : 0;
    let k = 1; while (k < N && T[k] < want) k++;
    const f = (k - 1 + clamp((want - T[k - 1]) / Math.max(1e-6, T[k] - T[k - 1]))) / N;
    window.scrollTo(0, from + (y - from) * f);
    if (raf) { cancelAnimationFrame(raf); raf = 0; } frame(); // (drawn right away, in step with the move)
    if (t < 1) requestAnimationFrame(step); else tween = null;
  };
  requestAnimationFrame(step);
}

/* "let's create" and the logo glide there */
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href').slice(1), el = id === 'top' ? null : document.getElementById(id);
  if (id !== 'top' && !el) return; e.preventDefault();
  const y = el ? el.getBoundingClientRect().top + scrollY : 0;
  reduced ? window.scrollTo(0, y) : tweenTo(y, true);
}));

/* ------------------------------------------------ the sections after the stage: come in once in view */
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-seen'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.sec').forEach((s) => io.observe(s));
{ const cl = $('.clients'); if (cl) { io.unobserve(cl); const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { cl.classList.add('is-seen'); io2.disconnect(); } }), { threshold: 0.6 }); io2.observe(cl); } } // (the clients come in as they settle)
/* the clients: two calm rows sliding past (each row's logos twice, so it never ends) */
$$('.mq__track').forEach((tr) => { // (a few logos: repeated until one turn of the row is wider than any screen, then doubled for the endless slide)
  const orig = [...tr.children], dup = () => orig.forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); tr.appendChild(c); });
  for (let k = 0; k < 12 && tr.scrollWidth < Math.max(innerWidth, screen.width, 1920) * 1.05; k++) dup();
  [...tr.children].forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); tr.appendChild(c); });
});

/* ------------------------------------------------ the form (no endpoint yet: data-endpoint) */
const form = $('.contact');
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  let ok = true;
  $$('.field', form).forEach((f) => {
    const inp = $('input, textarea', f), v = inp.value.trim();
    const bad = !v || (inp.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
    f.classList.toggle('is-error', bad); if (bad) ok = false;
  });
  if (!ok) return;
  if (form.dataset.endpoint) { try { await fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) }); } catch {} }
  form.classList.add('is-sent');
});
form?.addEventListener('input', (e) => e.target.closest('.field')?.classList.remove('is-error'));


/* ------------------------------------------------ the entrance: one stroke of our marker crosses the screen, and the
   logo is there behind it; then the nav and the scroll cue come in */
let introEnd = null;
function intro() {
  if (!root.classList.contains('is-intro')) return;
  // split the logo into its letters (each letter = its outline + its counters), then slide them in from the left, one after another
  const letters = [];
  $$('.hero__logo svg').forEach((svg) => {
    const p = svg.querySelector('path'); if (!p) return;
    const parts = p.getAttribute('d').match(/M[^M]*/g).map((d) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'path'); t.setAttribute('d', d); svg.appendChild(t);
      const b = t.getBBox(); t.remove(); return { d, x0: b.x, x1: b.x + b.width };
    }).sort((a, b) => a.x0 - b.x0);
    const groups = [];
    for (const q of parts) {
      const g = groups.find((g) => q.x0 >= g.x0 - 1 && q.x1 <= g.x1 + 1); // (a counter sits inside its letter)
      if (g) g.d += q.d; else groups.push({ ...q });
    }
    groups.forEach((g) => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      t.setAttribute('d', g.d); t.setAttribute('fill', 'currentColor'); t.style.transformBox = 'fill-box'; t.style.transformOrigin = '0 100%';
      svg.appendChild(t); letters.push(t);
    });
    p.remove();
  });
  const N = letters.length, t0 = performance.now() + 150, each = 520, gap = 55;
  const out = (t) => 1 - Math.pow(1 - t, 4);
  const step = (now) => {
    let done = true;
    letters.forEach((l, i) => {
      const t = clamp((now - t0 - i * gap) / each), e = out(t);
      if (t < 1) done = false;
      l.style.opacity = clamp(t * 3).toFixed(3);
      l.style.transform = `translateX(${((1 - e) * -140).toFixed(1)}%) skewX(${((1 - e) * -14).toFixed(2)}deg)`;
    });
    if (introEnd && !done) requestAnimationFrame(step);
    else if (introEnd) introEnd();
  };
  introEnd = () => { introEnd = null; letters.forEach((l) => { l.style.transform = ''; l.style.opacity = ''; }); root.classList.remove('is-intro'); scenes[0].ink = null; };
  letters.forEach((l) => { l.style.opacity = 0; });
  $('.hero__logo').style.clipPath = 'none';
  root.classList.add('is-intro-go');
  requestAnimationFrame(step);
  setTimeout(() => introEnd && introEnd(), N * gap + each + 400);
}

/* ------------------------------------------------ start */
if (reduced) {
  root.classList.add('rm');
  const go = () => {
    build();
    scenes.forEach((s) => {
      s.el.style.background = s.bg;
      const c = s.pctx;
      if (s.S && s.beats) { c.setTransform(dpr, 0, 0, dpr, 0, 0); s.S.forEach((L) => { c.fillStyle = L.c; ML.fill(c, L); }); }
      else if (s.S) { c.setTransform(s.pr || dpr, 0, 0, s.pr || dpr, 0, 0); c.fillStyle = s.lc; ML.fill(c, s.S); if (s.S.chars) drawWords(c, s.S, s.S.len, s.wc); }
    });
    $$('.ink path').forEach((p) => { p.style.strokeDashoffset = 0; }); scenes.filter((s) => s.caps).forEach((s) => { s.lastF = -1; capsDraw(s, 15.05); }); $$('.sec').forEach((s) => s.classList.add('is-seen'));
  };
  document.fonts ? document.fonts.ready.then(go) : go();
} else {
    if (scrollY < 10) root.classList.add('is-intro'); // (the logo waits for its entrance)
    build(); frame();
  const FONTS = ['300 40px Unbounded', '700 40px Unbounded', '400 20px "DM Mono"'];
  (document.fonts ? Promise.all(FONTS.map((f) => document.fonts.load(f).catch(() => null))).then(() => document.fonts.ready) : Promise.resolve()).then(() => { build(); frame(); intro(); });
  if (document.fonts) { let ft = 0; document.fonts.addEventListener('loadingdone', () => { clearTimeout(ft); ft = setTimeout(() => { if (!tween) { build(); frame(); } }, 120); }); } // (a font that arrives late: everything measured again)
  let lastW = VW, rt = 0;
  addEventListener('resize', () => {
    fitSecs();
    clearTimeout(rt);
    rt = setTimeout(() => { // (a phone's bars coming and going change only the height a little: keep the layout)
      if (innerWidth === lastW && Math.abs(innerHeight - VH) < 160) return;
      lastW = innerWidth; build(); frame();
    }, 150);
  });
}
})();
