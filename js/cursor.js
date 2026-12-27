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
  const INK = 'rgba(255, 255, 255, 0.5)', SHADOW = 'rgba(17, 17, 17, 0.18)';
  const W = 8, LIFE = 380, MAXLEN = 210; // (the nib, px; how long a bit of the trail lives, ms; the longest it gets, px)
  const rnd = (k) => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // the site's "circle" ink: one and a bit turns, a little uneven, drifting as it closes; a little different each drawing
  const loop = (cx, cy, rx, ry, seed) => {
    const N = 96, turns = 1.14, p1 = rnd(seed) * 6.28, p2 = rnd(seed + 9) * 6.28, P = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = Math.PI * 1.15 + u * turns * Math.PI * 2, g = 1 + 0.035 * Math.sin(u * 7.1 + p1) + 0.015 * Math.sin(u * 15 + p2) + 0.05 * u;
      P.push([cx + Math.cos(a) * rx * g, cy + Math.sin(a) * ry * g]);
    }
    return P;
  };
  const colourAt = (el) => { let e = el; while (e && e !== document.body) { const s = getComputedStyle(e).color; if (s) return s; e = e.parentElement; } return '#111111'; };

  let mx = 0, my = 0, fx = 0, fy = 0, seen = false, raf = 0, pts = [], hot = null, ring = null, t0 = 0, seed = 1, tb = 0, hide = false, last = 0;

  const buildRing = () => {
    // round the words (its text), not the whole box: a little air between the loop and the letters, never over them, never off the screen
    const r = hot.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(hot);
    let t = g.getBoundingClientRect(); if (!t.width || !t.height) t = r;
    const h = Math.max(10, Math.min(t.height, 60)), w = Math.max(4, Math.min(6, h * 0.3));
    const rx = t.width / 2 + h * 0.95 + w, ry = t.height / 2 + h * 0.5 + w;
    const cx = Math.min(Math.max(t.left + t.width / 2, rx * 1.1 + w), innerWidth - rx * 1.1 - w), cy = Math.min(Math.max(t.top + t.height / 2, ry * 1.1 + w), innerHeight - ry * 1.1 - w);
    return { S: ML.stroke(loop(cx, cy, rx, ry, seed), w), r, col: colourAt(hot.parentElement || hot) };
  };
  const setHot = (el) => { if (el === hot) return; hot = el; ring = el ? buildRing() : null; t0 = performance.now(); };

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(50, now - (last || now)); last = now;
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
    // the trail: a point every frame from a soft follower, so the line is one smooth curve however the events come
    if (!still) {
      const k = 1 - Math.pow(1 - 0.35, dt / 16.7); fx += (mx - fx) * k; fy += (my - fy) * k;
      const p = pts[pts.length - 1];
      if (!p || Math.hypot(fx - p.x, fy - p.y) > 2.5) pts.push({ x: fx, y: fy, t: now });
      while (pts.length && now - pts[0].t > LIFE) pts.shift();
      let len = 0; for (let i = pts.length - 1; i > 0; i--) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); if (len > MAXLEN) { pts = pts.slice(i); break; } }
      if (!hide && pts.length > 2 && len > 6) {
        // one even marker stroke with straight-cut ends, drawn through fixed points (midpoint curves), so it never shifts or shakes as it grows and shortens
        const D = pts.map((q) => [q.x, q.y]); D.push([fx, fy]);
        c.strokeStyle = INK; c.lineWidth = W; c.lineCap = 'butt'; c.lineJoin = 'round'; c.shadowColor = SHADOW; c.shadowBlur = 1;
        c.beginPath(); c.moveTo(D[0][0], D[0][1]);
        for (let i = 1; i < D.length - 1; i++) c.quadraticCurveTo(D[i][0], D[i][1], (D[i][0] + D[i + 1][0]) / 2, (D[i][1] + D[i + 1][1]) / 2);
        c.lineTo(D[D.length - 1][0], D[D.length - 1][1]); c.stroke();
        c.shadowBlur = 0;
      }
    }
    if (pts.length > 1 || ring || Math.hypot(mx - fx, my - fy) > 0.3) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };

  const look = (t) => { const inText = t && t.closest(TEXT); hide = !!inText; setHot(!inText && t ? t.closest(HOT) : null); };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; fx = mx; fy = my; pts = []; }
    look(e.target instanceof Element ? e.target : null);
    go();
  }, { passive: true });
  const off = () => { seen = false; setHot(null); go(); };
  document.addEventListener('mouseleave', off);
  document.addEventListener('visibilitychange', () => { if (document.hidden) off(); });
  addEventListener('blur', off);
  addEventListener('scroll', () => { if (seen) { look(document.elementFromPoint(mx, my)); go(); } }, { passive: true }); // (the page moves under a still mouse)
})();
