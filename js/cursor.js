/* Moveo Create - the pointer: the tip of our marker. Moving, it leaves a short stroke of our line behind it (the site's
   own marker from line.js: same nib, straight-cut ends), white and see-through, which shortens and is gone; standing
   still, only the tip is left. Over a link or a button it lets go and draws one loop of the same marker around it (the
   "For now." scribble), redrawn a few times a second so it moves a little, like a live sketch.
   Only for a real mouse (hover + fine pointer); phones and touch keep the system behaviour. Text fields keep the
   normal text cursor. Reduced motion: no trail and no redrawing, just the tip and the loop. Needs js/line.js first. */
(() => {
  const ML = window.MoveoLine;
  if (!ML || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement, cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.className = 'cursor'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); root.classList.add('has-cursor');
  let dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); };
  size(); addEventListener('resize', size);

  const HOT = 'a, button, [role="button"], summary, label[for]', TEXT = 'input, textarea, select, [contenteditable="true"]';
  const INK = 'rgba(255, 255, 255, 0.72)', SHADOW = 'rgba(17, 17, 17, 0.38)';
  const W = 8.5, LIFE = 420, MAXLEN = 180; // (the nib; how long a bit of the trail lives, ms; the longest the trail gets, px)
  const rnd = (k) => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // the site's "circle" ink: one and a bit turns, low and wide, drifting as it closes; a little different each drawing
  const loop = (cx, cy, rx, ry, h, seed) => {
    const N = 90, turns = 1.15, p1 = rnd(seed) * 6.28, p2 = rnd(seed + 9) * 6.28, P = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = Math.PI * 1.15 + u * turns * Math.PI * 2, g = 1 + 0.06 * Math.sin(u * 7.1 + 1 + p1 * 0.25) + 0.025 * Math.sin(u * 15 + p2) - 0.05 * u;
      P.push([cx + Math.cos(a) * rx * g + u * h * 0.08, cy + Math.sin(a) * ry * g - u * h * 0.05]);
    }
    return P;
  };
  const colourAt = (el) => { let e = el; while (e && e !== document.body) { const s = getComputedStyle(e).color; if (s) return s; e = e.parentElement; } return '#111111'; };

  let mx = -100, my = -100, seen = false, raf = 0, trail = [], dir = [1, -0.35], hot = null, ring = null, t0 = 0, seed = 1, tb = 0, down = 0, hide = false;

  const buildRing = () => {
    const r = hot.getBoundingClientRect(), h = Math.max(14, Math.min(r.height, 80)), w = Math.max(4.5, Math.min(7, h * 0.14));
    const S = ML.stroke(loop(r.left + r.width / 2 - h * 0.14, r.top + r.height / 2 + h * 0.07, r.width / 2 + h * 0.3, r.height / 2 + h * 0.13, h, seed), w);
    return { S, r, col: colourAt(hot.parentElement || hot) };
  };
  const setHot = (el) => { if (el === hot) return; hot = el; ring = el ? buildRing() : null; t0 = performance.now(); };

  const tick = (now) => {
    raf = 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!seen) return;
    down = Math.max(0, down - 0.07);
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
    // the trail: our marker behind the pointer, only the newest bits
    trail = trail.filter((p) => now - p.t < LIFE);
    let len = 0; for (let i = trail.length - 1; i > 0; i--) { len += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y); if (len > MAXLEN) { trail = trail.slice(i - 1); break; } }
    if (!hot && !hide) {
      const sz = 1 - down * 0.35, nib = 30 * sz, pp = [-dir[1], dir[0]]; // (standing still: just the tip, a short dab of the marker along the way it last went)
      const D = trail.length > 1 ? trail.map((p) => [p.x, p.y]) : [];
      D.push([mx, my]);
      if (D.length < 3 || Math.hypot(mx - D[0][0], my - D[0][1]) < nib) D.splice(0, D.length, [mx - dir[0] * nib + pp[0] * nib * 0.3, my - dir[1] * nib + pp[1] * nib * 0.3], [mx - dir[0] * nib * 0.5 + pp[0] * nib * 0.06, my - dir[1] * nib * 0.5 + pp[1] * nib * 0.06], [mx, my]); // (a short curved flick of the marker)
      c.fillStyle = INK; c.shadowColor = SHADOW; c.shadowBlur = 1.2;
      ML.fill(c, ML.stroke(D, W * sz, { step: 2 }));
      c.shadowBlur = 0;
    }
    if (trail.length > 1 || ring || down > 0) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

  const look = (t) => { const inText = t && t.closest(TEXT); hide = !!inText; setHot(!inText && t ? t.closest(HOT) : null); };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const nx = e.clientX, ny = e.clientY, dx = nx - mx, dy = ny - my, d = Math.hypot(dx, dy);
    if (seen && d > 0.5) dir = [dx / d, dy / d];
    mx = nx; my = ny; seen = true;
    if (!still) { const last = trail[trail.length - 1]; if (!last || Math.hypot(nx - last.x, ny - last.y) > 2) trail.push({ x: nx, y: ny, t: performance.now() }); }
    look(e.target instanceof Element ? e.target : null);
    go();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { down = 1; go(); } }, { passive: true });
  document.addEventListener('mouseleave', () => { seen = false; trail = []; setHot(null); go(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { seen = false; trail = []; setHot(null); go(); } });
  addEventListener('scroll', () => { if (seen) { look(document.elementFromPoint(mx, my)); go(); } }, { passive: true }); // (the page moves under a still mouse)
  addEventListener('blur', () => { setHot(null); go(); });
})();
