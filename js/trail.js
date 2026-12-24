/**
 * trail.js — a very quiet pointer trail: the mouse writes a short white stroke with the SAME marker as the site's line:
 * a chisel tip held at one angle (broad across it, narrow along it, so it swells and thins as it turns), one even
 * width, smoothed into one flowing stroke, both ends cut straight. It doesn't taper: it is eaten from its tail.
 * Half-transparent. Mouse / trackpad only (no touch), and off for reduced motion. No dependencies.
 *
 * Lifecycle (for React): MoveoTrail.mount() starts it and returns a function that removes it completely
 * (listeners, canvas, animation). Set window.MOVEO_MANUAL_MOUNT = true before this script to stop the automatic mount.
 */
(() => {
  const LIFE = 230;      // ms a point lives (the stroke is eaten from its tail)
  const ALPHA = 0.32;    // quiet: well see-through
  const PHI = (-38 * Math.PI) / 180, LO = 0.42; // the line's nib: angle, and how thin it is along the tip
  const FH = LO + (1 - LO) * Math.abs(Math.sin(PHI)); // (going right = the full width, as on the line)
  const STEP = 3;        // px between points of the smoothed stroke
  const EASE = 0.55;     // how much the pen lags the hand (smooths the jitter of the mouse)

  function mount() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
    const ac = new AbortController(), signal = ac.signal;
    let dead = false;
    const cv = document.createElement('canvas');
    Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '25' });
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, half = 6, pts = [], raf = 0, pen = null, hand = null;

    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      // a little thinner than the line itself (its width: min(W,H) * 3%, 15–27px)
      half = Math.min(27, Math.max(15, Math.min(W, H) * 0.03)) * 0.62 / 2;
    };

    // the pen follows the hand with a soft lag and lays a point every STEP px: one smooth stroke, no jitter
    const advance = (now) => {
      if (!hand) return;
      if (!pen) { pen = { x: hand.x, y: hand.y }; pts.push({ x: pen.x, y: pen.y, t: now }); return; }
      const tx = pen.x + (hand.x - pen.x) * EASE, ty = pen.y + (hand.y - pen.y) * EASE;
      const last = pts[pts.length - 1];
      let d = last ? Math.hypot(tx - last.x, ty - last.y) : STEP;
      pen.x = tx; pen.y = ty;
      if (!last) { pts.push({ x: tx, y: ty, t: now }); return; }
      let ax = last.x, ay = last.y;
      while (d >= STEP) { const k = STEP / d; ax += (tx - ax) * k; ay += (ty - ay) * k; pts.push({ x: ax, y: ay, t: now }); d = Math.hypot(tx - ax, ty - ay); }
    };

    function frame(now) {
      if (dead) return;
      advance(now);
      pts = pts.filter((p) => now - p.t < LIFE);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
      const n = pts.length - 1;
      if (n >= 2) {
        // the chisel: width by the direction of travel (read over a few points), then eased along the stroke
        const f = new Float32Array(n + 1), g = new Float32Array(n + 1), r = 3, R = 5;
        for (let k = 0; k <= n; k++) { const p = pts[Math.max(0, k - r)], q = pts[Math.min(n, k + r)]; f[k] = (LO + (1 - LO) * Math.abs(Math.sin(Math.atan2(q.y - p.y, q.x - p.x) - PHI))) / FH; }
        for (let k = 0; k <= n; k++) { let s = 0, c = 0; for (let j = -R; j <= R; j++) { const wt = Math.exp(-((j / R) ** 2) * 2.5); s += f[Math.min(n, Math.max(0, k + j))] * wt; c += wt; } g[k] = s / c; }
        // the ribbon's two edges (normals from neighbours), closed with straight cuts at both ends
        const L = [], Rr = [];
        for (let k = 0; k <= n; k++) {
          const p = pts[Math.max(0, k - 1)], q = pts[Math.min(n, k + 1)];
          let dx = q.x - p.x, dy = q.y - p.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
          const h = half * g[k];
          L.push([pts[k].x - dy * h, pts[k].y + dx * h]); Rr.push([pts[k].x + dy * h, pts[k].y - dx * h]);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = ALPHA; ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(L[0][0], L[0][1]); for (let k = 1; k <= n; k++) ctx.lineTo(L[k][0], L[k][1]);
        for (let k = n; k >= 0; k--) ctx.lineTo(Rr[k][0], Rr[k][1]);
        ctx.closePath(); ctx.fill('nonzero');
        ctx.globalAlpha = 1;
      }
      const still = pen && hand && Math.hypot(hand.x - pen.x, hand.y - pen.y) > 0.5;
      raf = pts.length || still ? requestAnimationFrame(frame) : 0;
      if (!pts.length && !still) pen = null;
    }
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      hand = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(frame);
    }, { passive: true, signal });
    addEventListener('resize', size, { signal });
    size();
    document.body.append(cv);
    return () => { if (dead) return; dead = true; ac.abort(); cancelAnimationFrame(raf); cv.remove(); };
  }

  window.MoveoTrail = { mount };
  if (!window.MOVEO_MANUAL_MOUNT) mount();
})();
