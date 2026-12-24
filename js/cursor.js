/* Moveo Create - the pointer: a small scribbled loop of our marker (straight ends, like every ink mark on the site).
   Over a link or a button it lets go of the pointer and draws one loop around it, the same scribble as "For now.".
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
  // the same hand as the site's "circle" ink: one and a bit turns, a little uneven, drifting as it closes
  const loop = (cx, cy, rx, ry, turns, h) => {
    const N = Math.round(40 + turns * 60); let d = '';
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = Math.PI * 1.15 + u * turns * Math.PI * 2, g = 1 + 0.07 * Math.sin(u * 7.1 + 1) - 0.05 * u;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rx * g + u * h * 0.08).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * g - u * h * 0.05).toFixed(1);
    }
    return d;
  };
  const SMALL = loop(0, 0, 15, 13, 1.25, 16); // (drawn round 0,0 and moved with a transform)
  dot.setAttribute('d', SMALL);

  let mx = -100, my = -100, x = -100, y = -100, tilt = 0, seen = false, hot = null, hotLen = 0, t0 = 0, down = 0, raf = 0;
  const colourAt = (el) => { let e = el; while (e && e !== document.body) { const c = getComputedStyle(e).color; if (c) return c; e = e.parentElement; } return '#111111'; };

  const setHot = (el) => {
    if (el === hot) return;
    hot = el;
    if (!el) { ring.classList.remove('on'); return; }
    const r = el.getBoundingClientRect(), h = Math.max(14, Math.min(r.height, 80));
    // around the whole thing, low and wide like "For now." (sized to it, never to the page)
    ring.setAttribute('d', loop(r.left + r.width / 2 - h * 0.14, r.top + r.height / 2 + h * 0.07, r.width / 2 + h * 0.3, r.height / 2 + h * 0.13, 1.15, h));
    ring.style.strokeWidth = Math.max(3, Math.min(6, h * 0.12)) + 'px';
    ring.style.stroke = colourAt(el.parentElement || el);
    hotLen = Math.ceil(ring.getTotalLength()) + 2;
    ring.style.strokeDasharray = `${hotLen} ${hotLen}`;
    ring.style.strokeDashoffset = still ? 0 : hotLen;
    ring.dataset.top = r.top; ring.dataset.left = r.left;
    ring.classList.add('on'); t0 = performance.now();
  };

  const tick = (now) => {
    raf = 0;
    x = lerp(x, mx, 0.32); y = lerp(y, my, 0.32);
    tilt = lerp(tilt, Math.max(-25, Math.min(25, (mx - x) * 1.2)), 0.2);
    down = Math.max(0, down - 0.08);
    const s = (hot ? 0.0001 : 1) * (1 - down * 0.25);
    dot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${s})`;
    if (hot) {
      const r = hot.getBoundingClientRect(); // (if the page moves under it, the loop moves with the button)
      ring.style.transform = `translate(${(r.left - +ring.dataset.left).toFixed(1)}px, ${(r.top - +ring.dataset.top).toFixed(1)}px)`;
      if (!still) { const k = Math.min(1, (now - t0) / 420), e = 1 - Math.pow(1 - k, 3); ring.style.strokeDashoffset = (hotLen * (1 - e)).toFixed(1); }
      if (!hot.isConnected || r.width === 0) setHot(null);
    }
    if (Math.abs(mx - x) > 0.2 || Math.abs(my - y) > 0.2 || hot || down > 0) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; x = mx; y = my; svg.classList.add('on'); }
    const t = e.target instanceof Element ? e.target : null;
    const inText = t && t.closest(TEXT);
    svg.classList.toggle('off', !!inText);
    if (!inText) dot.style.stroke = colourAt(t);
    setHot(!inText && t ? t.closest(HOT) : null);
    go();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { down = 1; go(); } }, { passive: true });
  document.addEventListener('mouseleave', () => { svg.classList.remove('on'); seen = false; setHot(null); });
  addEventListener('scroll', () => { // (the page moves under a still mouse: what is under it now)
    if (!seen) return; const t = document.elementFromPoint(mx, my); if (!t) return;
    const inText = t.closest(TEXT); svg.classList.toggle('off', !!inText);
    if (!inText) dot.style.stroke = colourAt(t); setHot(!inText ? t.closest(HOT) : null); go();
  }, { passive: true });
  addEventListener('blur', () => setHot(null));
})();
