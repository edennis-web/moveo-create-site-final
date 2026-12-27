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
  const TRAIL = false; // (the trail behind the mouse: off for now, she didn't like it; the loop round buttons stays)
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  cv.className = 'cursor'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  let dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); };
  size(); addEventListener('resize', size);

  const HOT = 'a, button, [role="button"], summary, label[for]', TEXT = 'input, textarea, select, [contenteditable="true"]';
  const INK = 'rgba(255, 255, 255, 0.5)', SHADOW = 'rgba(17, 17, 17, 0.18)';
  const W = 8, LIFE = 320, MAXLEN = 210; // (the nib, px; how long a bit of the trail lives, ms; the longest it gets, px)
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

  let mx = 0, my = 0, seen = false, raf = 0, pts = [], hot = null, ring = null, t0 = 0, seed = 1, tb = 0, hide = false;

  const buildRing = () => {
    // round the words (its text), not the whole box: a little air between the loop and the letters, never over them, never off the screen
    const r = hot.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(hot);
    let t = g.getBoundingClientRect(); if (!t.width || !t.height) t = r;
    const small = t.height < 30, h = small ? 18 : Math.min(t.height, 60), w = small ? 5 : Math.min(6, h * 0.3); // (small words, e.g. the logo and the nav button, all get the very same loop; only its length follows the words)
    const rx = t.width / 2 + h * 0.95 + w, ry = (small ? 9 : t.height / 2) + h * 0.5 + w;
    const cx = Math.min(Math.max(t.left + t.width / 2, rx * 1.02 + w / 2 + 2), innerWidth - rx * 1.06 - w / 2 - 2), cy = Math.min(Math.max(t.top + t.height / 2, ry * 1.02 + w / 2 + 2), innerHeight - ry * 1.06 - w / 2 - 2); // (centred on the words; only nudged in if it would leave the screen)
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
    // the trail: the very points the mouse went through, joined by one smooth curve (Catmull-Rom), so it is as fluid as the hand
    if (!still && TRAIL) {
      const cut = now - LIFE; // (the tail end slides back smoothly, between points, never jumping a whole bit at a time)
      while (pts.length > 1 && pts[1].t <= cut) pts.shift();
      if (pts.length > 1 && pts[0].t < cut) { const a = pts[0], b = pts[1], f = (cut - a.t) / Math.max(1, b.t - a.t); pts[0] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: cut }; }
      else if (pts.length === 1 && pts[0].t < cut) pts.length = 0;
      let len = 0; for (let i = pts.length - 1; i > 0; i--) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); if (len > MAXLEN) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, f = (len - MAXLEN) / d; pts = pts.slice(i - 1); pts[0] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, t: a.t + (b.t - a.t) * f }; break; } }
      if (!hide && pts.length > 1) {
        const D = pts, n = D.length, P = (k) => D[Math.max(0, Math.min(n - 1, k))];
        const gr = c.createLinearGradient(D[0].x, D[0].y, D[n - 1].x, D[n - 1].y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.32)'); gr.addColorStop(1, INK); // (see-through, fading to nothing at its tail)
        c.strokeStyle = gr; c.lineWidth = W; c.lineCap = 'butt'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(D[0].x, D[0].y);
        for (let k = 0; k < n - 1; k++) { const p0 = P(k - 1), p1 = P(k), p2 = P(k + 1), p3 = P(k + 2); c.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y); }
        c.stroke();
      }
    }
    if (pts.length > 0 || ring) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

  const look = (t) => { const inText = t && t.closest(TEXT); hide = !!inText; setHot(!inText && t ? t.closest(HOT) : null); };
  const RAW = 'onpointerrawupdate' in window; // (where the browser offers it, the mouse's every move, sooner)
  const take = (e) => { // (each point with its own time, so the line grows and shortens evenly)
    if (still || !TRAIL) return;
    const E = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const q of (E.length ? E : [e])) { const l = pts[pts.length - 1]; if (!l || Math.hypot(q.clientX - l.x, q.clientY - l.y) > 1.5) pts.push({ x: q.clientX, y: q.clientY, t: Math.min(performance.now(), q.timeStamp || performance.now()) }); }
  };
  if (RAW) addEventListener('pointerrawupdate', (e) => { if (e.pointerType === 'mouse' && seen) { take(e); go(); } }, { passive: true });
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; pts = []; }
    if (!RAW) take(e);
    look(e.target instanceof Element ? e.target : null);
    go();
  }, { passive: true });
  const off = () => { seen = false; setHot(null); go(); };
  document.addEventListener('mouseleave', off);
  document.addEventListener('visibilitychange', () => { if (document.hidden) off(); });
  addEventListener('blur', off);
  addEventListener('scroll', () => { if (seen) { look(document.elementFromPoint(mx, my)); go(); } }, { passive: true }); // (the page moves under a still mouse)
})();
