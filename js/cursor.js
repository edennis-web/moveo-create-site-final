/* Moveo Create - the pointer. The system cursor stays as it is; only when the mouse moves, a short stroke of our marker
   follows it (the site's own marker from line.js: same nib, straight-cut ends), white and see-through, one smooth
   unbroken line that shortens and is gone as soon as the mouse stops. Over a link or a button, one loop of the same
   marker is drawn around the whole of it (the "For now." scribble), redrawn a few times a second so it moves a little,
   like a live sketch.
   Only for a real mouse (hover + fine pointer); phones and touch keep the system behaviour. Text fields: no trail.
   Reduced motion: no trail and no redrawing, just the loop. Needs js/line.js first. */
(() => {
  const ML = window.MoveoLine;
  if (!ML || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.className = 'cursor'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  let dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); };
  size(); addEventListener('resize', size);

  const HOT = 'a, button, [role="button"], summary, label[for]', TEXT = 'input, textarea, select, [contenteditable="true"]';
  const INK = 'rgba(255, 255, 255, 0.55)', FH = ML.LO + (1 - ML.LO) * Math.abs(Math.sin(ML.PHI));
  const W = 12, LIFE = 380, MAXLEN = 210; // (the nib, px; how long a bit of the trail lives, ms; the longest it gets, px)
  const rnd = (k) => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // the site's "circle" ink: one and a bit turns, a little uneven, drifting as it closes; a little different each drawing
  const loop = (cx, cy, rx, ry, seed) => {
    const N = 96, turns = 1.14, p1 = rnd(seed) * 6.28, p2 = rnd(seed + 9) * 6.28, P = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = Math.PI * 1.15 + u * turns * Math.PI * 2, g = 1 + 0.035 * Math.sin(u * 7.1 + p1) + 0.015 * Math.sin(u * 15 + p2) + 0.05 * (u - 0.5);
      P.push([cx + Math.cos(a) * rx * g, cy + Math.sin(a) * ry * g]);
    }
    return P;
  };
  const colourAt = (el) => { let e = el; while (e && e !== document.body) { const s = getComputedStyle(e).color; if (s) return s; e = e.parentElement; } return '#111111'; };

  let gx = 0, gy = 0, hx = 0, hy = 0, vx = 0, vy = 0, lastT = 0; // (the pen's head: it follows the mouse on a soft spring, so its path is one smooth curve whatever the mouse sends)
  let mx = 0, my = 0, seen = false, raf = 0, pts = [], hot = null, ring = null, t0 = 0, seed = 1, tb = 0, hide = false;

  const buildRing = () => {
    // round the words (its text), not the whole box: a little air between the loop and the letters, never over them, never off the screen
    const r = hot.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(hot);
    let t = g.getBoundingClientRect(); if (!t.width || !t.height) t = r;
    const V = [...hot.querySelectorAll('svg, img')].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 2 && q.height > 2); // (a drawn logo: round what is seen, not its hidden screen-reader words)
    if (V.length) { const L = Math.min(...V.map((q) => q.left)), R = Math.max(...V.map((q) => q.right)), T = Math.min(...V.map((q) => q.top)), B = Math.max(...V.map((q) => q.bottom)); t = { left: L, top: T, width: R - L, height: B - T }; }
    const small = t.height < 30, h = small ? 18 : Math.min(t.height, 60), w = small ? 5 : Math.min(6, h * 0.3); // (small words, e.g. the logo and the nav button, all get the very same loop; only its length follows the words)
    let rx = t.width / 2 + h * (hot.tagName === 'BUTTON' ? 2.2 : hot.classList.contains('nav__cta') ? 1.7 : 0.95) + w, ry = (small ? 9 : t.height / 2) + h * (hot.tagName === 'BUTTON' ? 0.75 : 0.5) + w; // (a form's button: a wider loop, round the whole of it)
    const cx = t.left + t.width / 2, cy = t.top + t.height / 2; // (always centred on the words; near the screen's edge the loop gets a little narrower instead of moving)
    rx = Math.max(t.width / 2 + w, Math.min(rx, (Math.min(cx, innerWidth - cx) - w / 2 - 2) / 1.03)); ry = Math.max(t.height / 2 + w, Math.min(ry, (Math.min(cy, innerHeight - cy) - w / 2 - 2) / 1.03));
    return { S: ML.stroke(loop(cx, cy, rx, ry, seed), w), r, col: colourAt(hot.parentElement || hot) };
  };
  const setHot = (el) => { if (el === hot) return; hot = el; ring = el ? buildRing() : null; t0 = performance.now(); };

  const tick = (now) => {
    raf = 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!seen) { pts = []; return; }
    if (!still && now - tb > 130) { tb = now; seed = (seed % 5) + 1; if (ring && now - t0 > 420) { const o = ring.r; ring = buildRing(); ring.r = o; } } // (a few drawings, in turn)

    // the loop round a button (moves with the button if the page moves)
    if (ring) {
      const r = hot.getBoundingClientRect();
      if (!hot.isConnected || r.width === 0) setHot(null);
      else {
        const k = still ? 1 : Math.min(1, (now - t0) / 420), e = 1 - Math.pow(1 - k, 3);
        c.save(); c.translate(r.left - ring.r.left, r.top - ring.r.top); c.fillStyle = ring.col; ML.fill(c, ring.S, e * ring.S.Q.length); c.restore();
      }
    }
    // the trail: a stroke of our marker (the chisel nib of line.js: it swells and thins as it turns, straight-cut ends),
    // drawn through the pen head's own path, sampled every few ms, so it is smooth and every point stays put once drawn
    if (!still) {
      const dt = Math.min(64, now - (lastT || now)); lastT = now;
      const OM = 42, TAU = 0.014; // (how tightly the pen follows: a critically damped spring)
      for (let tt = 0; tt < dt; tt += 4) {
        const h = Math.min(4, dt - tt) / 1000, e = 1 - Math.exp(-h / TAU); gx += (mx - gx) * e; gy += (my - gy) * e; // (the mouse, eased a touch first, so even the pen's turns are round)
        const ax = OM * OM * (gx - hx) - 2 * OM * vx, ay = OM * OM * (gy - hy) - 2 * OM * vy;
        vx += ax * h; vy += ay * h; hx += vx * h; hy += vy * h;
        const l = pts[pts.length - 1];
        if (!l || Math.hypot(hx - l.x, hy - l.y) > 2) pts.push({ x: hx, y: hy, t: now - dt + tt });
      }
      const cut = now - LIFE; // (the tail end slides back smoothly, between points)
      while (pts.length > 1 && pts[1].t <= cut) pts.shift();
      if (pts.length > 1 && pts[0].t < cut) { const a = pts[0], b = pts[1], f = (cut - a.t) / Math.max(1, b.t - a.t); pts[0] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: cut }; }
      else if (pts.length === 1 && pts[0].t < cut) pts.length = 0;
      let len = 0; for (let i = pts.length - 1; i > 0; i--) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); if (len > MAXLEN) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, f = (len - MAXLEN) / d; pts = pts.slice(i - 1); pts[0] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: a.t + (b.t - a.t) * f }; break; } }
      if (!hide && !hot && pts.length > 2 && len > 4) {
        const n = pts.length, F = [], A = [];
        for (let k = 0; k < n; k++) { const p = pts[Math.max(0, k - 3)], q = pts[Math.min(n - 1, k + 3)]; F.push((ML.LO + (1 - ML.LO) * Math.abs(Math.sin(Math.atan2(q.y - p.y, q.x - p.x) - ML.PHI))) / FH); }
        for (let k = 0; k < n; k++) { let sm = 0, c2 = 0; for (let j = -5; j <= 5; j++) { const wv = Math.exp(-((j / 5) ** 2) * 2.5); sm += F[Math.min(n - 1, Math.max(0, k + j))] * wv; c2 += wv; } A.push((W / 2) * sm / c2); } // (the nib's width at each point, from the way it runs there: the site's own thick-thin)
        const gr = c.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, INK); // (see-through, fading to nothing at its tail)
        c.fillStyle = gr; // (one clean outline, both edges, filled at once: smooth, anti-aliased sides, no seams between bits)
        const L = [], R = [];
        for (let k = 0; k < n; k++) { const p = pts[Math.max(0, k - 5)], q = pts[Math.min(n - 1, k + 5)]; let tx = q.x - p.x, ty = q.y - p.y; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d; L.push([pts[k].x - ty * A[k], pts[k].y + tx * A[k]]); R.push([pts[k].x + ty * A[k], pts[k].y - tx * A[k]]); }
        const side = (E, rev) => { const P = rev ? E.slice().reverse() : E; for (let k = 1; k < P.length - 1; k++) c.quadraticCurveTo(P[k][0], P[k][1], (P[k][0] + P[k + 1][0]) / 2, (P[k][1] + P[k + 1][1]) / 2); c.lineTo(P[P.length - 1][0], P[P.length - 1][1]); }; // (each side one smooth curve, not a chain of tiny straight bits)
        c.shadowColor = 'rgba(255, 255, 255, 0.35)'; c.shadowBlur = 1.5; // (a hair of soft edge, like ink on paper: no hard pixel steps)
        c.beginPath(); c.moveTo(L[0][0], L[0][1]); side(L, false); c.lineTo(R[n - 1][0], R[n - 1][1]); side(R, true); c.closePath(); c.fill('nonzero'); c.shadowBlur = 0;
      }
    }
    if (pts.length > 0 || ring || Math.hypot(mx - hx, my - hy) > 0.5 || Math.hypot(vx, vy) > 5) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

  const look = (t) => { const inText = t && t.closest(TEXT); hide = !!inText; setHot(!inText && t ? t.closest(HOT) : null); };
  const RAW = 'onpointerrawupdate' in window; // (where the browser offers it, the mouse's position, sooner)
  if (RAW) addEventListener('pointerrawupdate', (e) => { if (e.pointerType === 'mouse' && seen) { mx = e.clientX; my = e.clientY; go(); } }, { passive: true });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; pts = []; hx = gx = mx; hy = gy = my; vx = vy = 0; lastT = 0; }
    look(e.target instanceof Element ? e.target : null);
    go();
  }, { passive: true });
  const off = () => { seen = false; setHot(null); go(); };
  document.addEventListener('mouseleave', off);
  document.addEventListener('visibilitychange', () => { if (document.hidden) off(); });
  addEventListener('blur', off);
  addEventListener('scroll', () => { if (seen) { look(document.elementFromPoint(mx, my)); go(); } }, { passive: true }); // (the page moves under a still mouse)
})();
