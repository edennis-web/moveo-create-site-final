/* Moveo Create - the pointer: a small scribble of our marker (a coil of our line, straight ends, like every ink mark on
   the site), redrawn a few times a second like a live sketch. Over a link or a button it lets go of the pointer and
   draws one loop around it, the same scribble as "For now.", which keeps moving a little.
   Only for a real mouse (hover + fine pointer); phones and touch keep the system behaviour. Text fields keep the
   normal text cursor. Reduced motion: the loop still follows, without the drawing animation. */
(() => {
  const mq = matchMedia('(hover: hover) and (pointer: fine)');
  if (!mq.matches) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg', root = document.documentElement;
  const svg = document.createElementNS(NS, 'svg'), dot = document.createElementNS(NS, 'path'), ring = document.createElementNS(NS, 'path');
  svg.setAttribute('class', 'cursor'); svg.setAttribute('aria-hidden', 'true');
  dot.setAttribute('class', 'cursor__loop'); ring.setAttribute('class', 'cursor__ring');
  svg.append(dot, ring); document.body.appendChild(svg); root.classList.add('has-cursor');

  const HOT = 'a, button, [role="button"], summary, label[for]', TEXT = 'input, textarea, select, [contenteditable="true"]';
  const lerp = (a, b, t) => a + (b - a) * t;
  // the hand: every few frames the mark is drawn again, a little different, like a live marker sketch (as card 03)
  const rnd = (k) => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // the pointer: a small coil of our line, three "e" loops in one stroke (the site's coil scribble, small)
  const coil = (seed) => {
    const W = 6.5, R = 8.5, N = 120; let d = ''; // (loops piled on each other: a tangle, not a row of letters)
    for (let i = 0; i <= N; i++) {
      const u = i / N, th = Math.PI * 0.9 + u * Math.PI * 2 * 3.3, k = Math.floor(u * 4);
      const rr = R * (0.72 + 0.4 * rnd(seed * 3 + k)), jx = (rnd(seed * 7 + i * 0.13) - 0.5) * 0.9, jy = (rnd(seed * 5 + i * 0.17) - 0.5) * 0.9;
      const px = -W + 2 * W * u + Math.cos(th) * rr * 1.05 + jx, py = Math.sin(th) * rr * 0.85 + Math.sin(u * 5 + seed) * 1.6 + jy;
      d += (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1);
    }
    return d;
  };
  // around a button: the site's "circle" ink (one and a bit turns, low and wide, drifting as it closes), redrawn by hand
  const loop = (cx, cy, rx, ry, turns, h, seed) => {
    const N = Math.round(40 + turns * 60), p1 = rnd(seed) * 6.28, p2 = rnd(seed + 9) * 6.28; let d = '';
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = Math.PI * 1.15 + u * turns * Math.PI * 2, g = 1 + 0.06 * Math.sin(u * 7.1 + 1 + p1 * 0.25) + 0.025 * Math.sin(u * 15 + p2) - 0.05 * u;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rx * g + u * h * 0.08).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * g - u * h * 0.05).toFixed(1);
    }
    return d;
  };

  let mx = -100, my = -100, x = -100, y = -100, tilt = 0, seen = false, hot = null, hotLen = 0, t0 = 0, down = 0, raf = 0, seed = 1, tb = 0, box = null, drawn = false;
  const colourAt = (el) => { let e = el; while (e && e !== document.body) { const c = getComputedStyle(e).color; if (c) return c; e = e.parentElement; } return '#111111'; };
  dot.setAttribute('d', coil(seed));
  const ringD = () => { const r = box, h = Math.max(14, Math.min(r.height, 80)); return loop(r.left + r.width / 2 - h * 0.14, r.top + r.height / 2 + h * 0.07, r.width / 2 + h * 0.3, r.height / 2 + h * 0.13, 1.15, h, seed); };

  const setHot = (el) => {
    if (el === hot) return;
    hot = el;
    if (!el) { ring.classList.remove('on'); return; }
    box = el.getBoundingClientRect(); const h = Math.max(14, Math.min(box.height, 80));
    ring.setAttribute('d', ringD());
    ring.style.strokeWidth = Math.max(4, Math.min(6, h * 0.13)).toFixed(1) + 'px';
    ring.style.stroke = colourAt(el.parentElement || el);
    hotLen = Math.ceil(ring.getTotalLength()) + 2; drawn = still;
    ring.style.strokeDasharray = still ? 'none' : `${hotLen} ${hotLen}`;
    ring.style.strokeDashoffset = still ? 0 : hotLen;
    ring.style.transform = '';
    ring.classList.add('on'); t0 = performance.now();
  };

  const tick = (now) => {
    raf = 0;
    x = lerp(x, mx, 0.32); y = lerp(y, my, 0.32);
    tilt = lerp(tilt, Math.max(-25, Math.min(25, (mx - x) * 1.2)), 0.2);
    down = Math.max(0, down - 0.08);
    if (!still && now - tb > 130) { tb = now; seed = (seed % 5) + 1; dot.setAttribute('d', coil(seed)); if (hot && drawn) ring.setAttribute('d', ringD()); } // (a few drawings, in turn)
    const s = (hot ? 0.0001 : 1) * (1 - down * 0.25);
    dot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${s})`;
    if (hot) {
      const r = hot.getBoundingClientRect(); // (if the page moves under it, the loop moves with the button)
      ring.style.transform = `translate(${(r.left - box.left).toFixed(1)}px, ${(r.top - box.top).toFixed(1)}px)`;
      if (!drawn) { const k = Math.min(1, (now - t0) / 420), e = 1 - Math.pow(1 - k, 3); ring.style.strokeDashoffset = (hotLen * (1 - e)).toFixed(1); if (k >= 1) { drawn = true; ring.style.strokeDasharray = 'none'; } }
      if (!hot.isConnected || r.width === 0) setHot(null);
    }
    if (seen) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; x = mx; y = my; svg.classList.add('on'); }
    const t = e.target instanceof Element ? e.target : null;
    const inText = t && t.closest(TEXT);
    svg.classList.toggle('off', !!inText);
    
    setHot(!inText && t ? t.closest(HOT) : null);
    go();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { down = 1; go(); } }, { passive: true });
  document.addEventListener('mouseleave', () => { svg.classList.remove('on'); seen = false; setHot(null); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { seen = false; svg.classList.remove('on'); } });
  addEventListener('scroll', () => { // (the page moves under a still mouse: what is under it now)
    if (!seen) return; const t = document.elementFromPoint(mx, my); if (!t) return;
    const inText = t.closest(TEXT); svg.classList.toggle('off', !!inText);
     setHot(!inText ? t.closest(HOT) : null); go();
  }, { passive: true });
  addEventListener('blur', () => setHot(null));
})();
