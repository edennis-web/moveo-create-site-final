/**
 * doodles.js — moveo create's little drawings, in our marker: one even-width stroke, ends cut straight, round
 * corners. Each sits on its own soft "sticker" (the same drawing, much thicker, in a pale colour), so it can stand
 * on any background. 100×100 boxes. Used by the graphics board and by the site.
 */
(() => {
  const C = { ink: '#111111', paper: '#eeede8', blue: '#4f6bff', violet: '#9b6bff', pink: '#ff5fa8', peach: '#ff9e6e', aqua: '#3ddbd0',
    grey: '#e2e2e2' };
  // a 4-point spark centred at (x,y), size r
  const spark = (x, y, r) => `M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`;
  const spiral = (cx, cy, r0, r1, turns) => { let d = ''; const N = 90; for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * r).toFixed(1) + ' ' + (cy + Math.sin(a) * r).toFixed(1); } return d; };
  // each: name, paths (Z = closed: the sticker fills it), dots [x, y, r] (filled with the line colour)
  const D = {
    cursor: { name: 'click', p: ['M30 26L30 78L42 67L52 88L61 84L51 63L67 62Z', spark(72, 24, 11)], o: [[20, 40, 3.2], [80, 50, 3.2]] },
    thumbs: { name: 'thumbs up', p: ['M40 50C47 46 51 38 51 28C51 19 61 18 63 27C65 35 61 43 59 50L77 50C85 50 86 59 80 61C86 63 86 71 79 72C85 74 84 82 77 83C82 85 80 92 72 92L48 92C42 92 40 88 40 84Z', 'M25 50L40 50L40 92L25 92Z', 'M60 61L79 61M60 72L78 72M62 83L76 83', spark(80, 22, 8)] },
    phone: { name: 'scroll', p: ['M36 12L62 12C67 12 70 15 70 20L70 80C70 85 67 88 62 88L36 88C31 88 28 85 28 80L28 20C28 15 31 12 36 12Z', 'M44 20L54 20', 'M37 34L61 34M37 45L55 45M37 56L59 56M37 67L50 67', 'M84 30L84 68M77 61L84 69L91 61'] },
    smile: { name: 'smile', p: ['M50 14C70 14 86 30 86 50C86 70 70 86 50 86C30 86 14 70 14 50C14 30 30 14 50 14Z', 'M41 36L41 47M59 36L59 47', 'M31 57C38 72 62 72 69 57'] },
    bulb: { name: 'idea', p: ['M39 67C31 61 26 53 26 43C26 29 37 18 50 18C63 18 74 29 74 43C74 53 69 61 61 67L61 73L39 73Z', 'M40 81L60 81M43 89L57 89', 'M36 44C36 35 41 29 48 28', 'M84 30L95 27M79 14L87 6M64 4L66 -6'] }, // (a classic bulb: the glass with its shine, the base, and three short rays of light at its upper right)
    rocket: { name: 'launch', p: ['M50 8C60 17 64.5 33 62.6 50C70 55 74 63 73 73L60.5 68L39.5 68L27 73C26 63 30 55 37.4 50C35.5 33 40 17 50 8Z', 'M50 27C54.4 27 58 30.6 58 35C58 39.4 54.4 43 50 43C45.6 43 42 39.4 42 35C42 30.6 45.6 27 50 27Z', 'M44.5 76C45.5 83 47.5 88 50 92C52.5 88 54.5 83 55.5 76Q50 79 44.5 76Z'] },
    planeL: { name: 'say hi', p: ['M44 40L92 16L76 64L64 50Z', 'M64 50L92 16', 'M64 50L62 64L70 58', 'M48 54C30 62 14 58 14 46C14 36 28 34 30 44C32 54 18 70 6 76'] }, // (a paper plane taking off from a loop of our line)
    plane: { name: 'send', p: ['M10 47L90 14L66 86L49 59Z', 'M49 59L90 14', 'M49 59L46 80L58 70'] },
    megaphone: { name: 'a push', p: ['M18 42L18 60L34 60L68 80L68 22L34 42Z', 'M34 42L34 60', 'M40 63.5L45 82L54 80L50.5 69.7', 'M78 36C84 44 84 58 78 66M86 26C97 42 97 60 86 76'] },
    heart: { name: 'love', p: ['M50 84C22 66 12 48 20 33C28 19 44 21 50 33C56 21 72 19 80 33C88 48 78 66 50 84Z', spark(82, 18, 7), 'M30 40C30 34 34 31 38 31'] },
    bolt: { name: 'shift', p: ['M57 6L26 54L47 54L39 94L75 40L53 40L62 6Z'] },
    eye: { name: 'look', p: ['M8 52C25 26 75 26 92 52C75 78 25 78 8 52Z', 'M50 38C58 38 64 44 64 52C64 60 58 66 50 66C42 66 36 60 36 52C36 44 42 38 50 38Z', 'M50 12L50 21M29 17L33 25M71 17L67 25'], o: [[50, 52, 5]] },
    pencil: { name: 'craft', p: ['M22 84L28 64L70 22C73 19 77 19 80 22L84 26C87 29 87 33 84 36L42 78Z', 'M28 64L42 78M64 28L78 42', 'M22 84L35 80'] },
    chat: { name: 'say hi', p: ['M20 20L80 20C86 20 90 24 90 30L90 58C90 64 86 68 80 68L46 68L28 86L31 68L20 68C14 68 10 64 10 58L10 30C10 24 14 20 20 20Z'], o: [[32, 44, 4.5], [50, 44, 4.5], [68, 44, 4.5]] },
    cup: { name: 'coffee', p: ['M22 42L70 42L66 84C66 88 62 91 58 91L34 91C30 91 27 88 26 84Z', 'M70 52C84 51 85 73 68 73', 'M36 32C31 25 41 19 36 11M52 32C47 25 57 19 52 11'] },
    target: { name: 'goal', p: ['M46 14C66 14 82 30 82 50C82 70 66 86 46 86C26 86 10 70 10 50C10 30 26 14 46 14Z', 'M46 30C57 30 66 39 66 50C66 61 57 70 46 70C35 70 26 61 26 50C26 39 35 30 46 30Z', 'M46 50L86 12', 'M76 10L88 10L88 22'], o: [[46, 50, 5]] },
    crown: { name: 'win', p: ['M16 72L12 32L33 50L50 20L67 50L88 32L84 72Z', 'M18 86L82 86'], o: [[50, 60, 4]] },
    clock: { name: 'for now', p: ['M50 14C70 14 86 30 86 50C86 70 70 86 50 86C30 86 14 70 14 50C14 30 30 14 50 14Z', 'M50 50L50 28M50 50L66 59', 'M50 6L50 1M88 18L92 14'] },
    magnet: { name: 'pull', p: ['M24 16L24 52C24 80 76 80 76 52L76 16L60 16L60 52C60 64 40 64 40 52L40 16Z', 'M24 30L40 30M60 30L76 30', 'M10 10L16 16M90 10L84 16M50 2L50 10'] },
    fire: { name: 'hot', p: ['M50 92C25 88 20 63 33 46C35 56 41 59 44 57C39 40 46 22 61 11C59 30 79 40 77 63C77 79 67 89 50 92Z', 'M50 84C41 82 39 72 45 64C48 70 52 69 54 66C60 70 60 82 50 84Z'] },
    spiral: { name: 'scribble', p: [spiral(50, 50, 2, 38, 3.2)] },
    star: { name: 'spark', p: [spark(46, 50, 34), spark(82, 20, 10), spark(80, 80, 6)] },
    wave: { name: 'good vibes', p: ['M12 76C12 48 30 28 50 28C70 28 88 48 88 76', 'M27 76C27 56 37 43 50 43C63 43 73 56 73 76', 'M42 76C42 66 45 58 50 58C55 58 58 66 58 76'] },
    globe: { name: 'world', p: ['M50 12C71 12 88 29 88 50C88 71 71 88 50 88C29 88 12 71 12 50C12 29 29 12 50 12Z', 'M50 12C36 26 36 74 50 88C64 74 64 26 50 12Z', 'M14 40L86 40M14 60L86 60'] },
    music: { name: 'vibe', p: ['M36 74L36 22L80 12L80 64', 'M36 34L80 24'], o: [] , extra: ['M36 74C36 82 18 84 18 76C18 68 36 66 36 74Z', 'M80 64C80 72 62 74 62 66C62 58 80 56 80 64Z'] },
    gem: { name: 'value', p: ['M28 22L72 22L90 44L50 90L10 44Z', 'M10 44L90 44M38 22L32 44L50 90L68 44L62 22'] },
  };
  Object.values(D).forEach((v) => { if (v.extra) v.p = [...v.p, ...v.extra]; });
  // colour pairs: [line, sticker], only our colours
  const PAIRS = [[C.ink, C.aqua], [C.ink, C.peach], [C.paper, C.blue], [C.ink, C.pink], [C.paper, C.violet], [C.blue, C.paper], [C.ink, C.violet], [C.ink, C.paper], [C.paper, C.pink], [C.blue, C.aqua], [C.paper, C.ink], [C.violet, C.paper], [C.peach, C.paper], [C.pink, C.paper]];
  let n = 0;
  /* the ink is drawn as a filled marker outline, not a stroke: every line is one unbroken piece that goes a little
     thinner at its ends and breathes a little along the way, like a real pen (never perfectly even); corners are
     rounded by the pen itself. */
  const NS = 'http://www.w3.org/2000/svg', cache = {};
  let probe = null;
  const pathEl = () => {
    if (!probe) {
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
      probe = document.createElementNS(NS, 'path'); s.appendChild(probe); (document.body || document.documentElement).appendChild(s);
    }
    return probe;
  };
  function marker(d, w, seed, ext) {
    const key = d + '|' + w + '|' + seed + '|' + ext; if (cache[key]) return cache[key];
    const pe = pathEl(); pe.setAttribute('d', d);
    const len = pe.getTotalLength(), closed = /z\s*$/i.test(d), N = Math.max(10, Math.ceil(len / 0.9));
    const pts = []; for (let i = 0; i <= N; i++) { const q = pe.getPointAtLength(len * i / N); pts.push([q.x, q.y]); }
    if (closed) pts.pop();
    if (!closed && ext) { const st = len / N, add = (i0, i1, front) => { const a = pts[i0], b = pts[i1], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, ux = (a[0] - b[0]) / l, uy = (a[1] - b[1]) / l, n = Math.ceil(w * 0.5 / st), out = []; for (let k = n; k >= 1; k--) out.push([a[0] + ux * st * k, a[1] + uy * st * k]); return front ? out : out.reverse(); };
      if (ext & 1) pts.unshift(...add(0, 2, true)); if (ext & 2) { const L2 = pts.length; pts.push(...add(L2 - 1, L2 - 3, false)); } }
    const M = pts.length, span = Math.max(2, Math.round(3.2 / (len / N)));
    const at = (i) => closed ? pts[((i % M) + M) % M] : pts[Math.max(0, Math.min(M - 1, i))];
    const A = [], B = [];
    for (let i = 0; i < M; i++) {
      const u = at(i - span), v = at(i + span); let tx = v[0] - u[0], ty = v[1] - u[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const t = i / Math.max(1, M - 1), s = len * t;
      let k = 1 + 0.08 * Math.sin(s / 16 + seed) + 0.035 * Math.sin(s / 7 + seed * 2.3); // (a marker: never quite even, never wobbly)
      void t;
      const h = (w * k) / 2, [x, y] = pts[i];
      A.push([x - ty * h, y + tx * h]); B.push([x + ty * h, y - tx * h]);
    }
    const f = (q) => q[0].toFixed(2) + ' ' + q[1].toFixed(2);
    if (closed) { B.reverse(); return (cache[key] = `M${A.map(f).join('L')}ZM${B.map(f).join('L')}Z`); }
    // (open ends: a round marker end, so a line that meets another melts into it and a free end never shows a corner)
    const cap = (i, sgn) => { const P0 = pts[i], Q0 = sgn > 0 ? A[i] : B[i], h = Math.hypot(Q0[0] - P0[0], Q0[1] - P0[1]), a0 = Math.atan2(Q0[1] - P0[1], Q0[0] - P0[0]), out = [];
      const u = at(i - sgn * span), v = at(i), dir = Math.atan2(v[1] - u[1], v[0] - u[0]); let d = dir - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const s2 = d >= 0 ? 1 : -1;
      for (let k = 1; k < 12; k++) { const a = a0 + s2 * Math.PI * k / 12; out.push([P0[0] + Math.cos(a) * h, P0[1] + Math.sin(a) * h]); } return out; };
    void cap; const R = [...A, ...B.slice().reverse()]; // (ends cut straight, like our marker)
    return (cache[key] = `M${R.map(f).join('L')}Z`);
  }
  function svg(id, o = {}) {
    const g = D[id]; if (!g) return '';
    const [line, halo] = o.pair || PAIRS[0], w = o.w || 5.4, hw = o.halo ?? 27;
    const P = g.p.map((d) => ({ d, z: /Z\s*$/i.test(d) || /Z/.test(d) }));
    const dots = g.o || [];
    let s = `<svg viewBox="-18 -18 136 136" class="dd" aria-hidden="true" focusable="false" xmlns="${NS}">`;
    if (hw > 0) {
      s += `<g fill="none" stroke="${halo}" stroke-width="${hw}" stroke-linecap="round" stroke-linejoin="round">${P.map((q) => `<path d="${q.d}"${q.z ? ` fill="${halo}"` : ''}/>`).join('')}${dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${halo}"/>`).join('')}</g>`;
    }
    const subs = []; P.forEach((q) => q.d.split(/(?=M)/).forEach((d) => d.trim() && subs.push(d.trim())));
    // which open ends run into another line: those are carried into it (no cut, no notch at a join)
    const exts = subs.map(() => 0); try {
    const pe = pathEl(), samp = subs.map((d) => { pe.setAttribute('d', d); const L = pe.getTotalLength(), N = Math.max(8, Math.ceil(L / 1.2)), out = [];
      for (let i = 0; i <= N; i++) { const q = pe.getPointAtLength(L * i / N); out.push([q.x, q.y]); } return out; });
    subs.forEach((d, i) => { if (/z\s*$/i.test(d)) return; const pts = samp[i];
      [pts[0], pts[pts.length - 1]].forEach((e, side) => { let best = Infinity; samp.forEach((o, j) => { if (j === i) return; o.forEach((q) => { best = Math.min(best, Math.hypot(q[0] - e[0], q[1] - e[1])); }); });
        if (best < w * 0.9) exts[i] |= side ? 2 : 1; }); });
    } catch (err) { /* (never let a drawing stop the page) */ }
    // one drawing: the line itself is one even stroke with sharp corners and straight ends (a line that meets another stops
    // on its centre, so nothing pokes out of it); over it, the marker's own breathing, never narrower than the stroke under it
    void exts;
    s += `<g class="dd__ink" fill="${line}"><g fill="none" stroke="${line}" stroke-width="${(w * 0.9).toFixed(2)}" stroke-linejoin="miter" stroke-miterlimit="4" stroke-linecap="butt">${subs.map((d) => `<path d="${d}"/>`).join('')}</g>${subs.map((d, i) => `<path d="${marker(d, w, i * 1.7 + id.length, 0)}"/>`).join('')}`;
    s += dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
    return s + '</g></svg>';
  }
  window.MoveoDoodles = { C, D, PAIRS, svg, ids: Object.keys(D) };
})();
