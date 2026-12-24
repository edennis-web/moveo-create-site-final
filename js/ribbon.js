/**
 * ribbon.js — the Create line, drawn on <canvas>.
 * Thick, round-capped, with colour flowing ALONG the line (SVG can't do that natively).
 * Later parts of the line are painted over earlier parts, so crossings read as over/under.
 * No DOM except the canvas context you pass in. Exposed as window.Ribbon.
 */
(function () {
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function catmull(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
  }

  /** Smooth curve through waypoints, resampled every `step` px. */
  function spline(pts, step) {
    const dense = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
      const n = Math.max(8, Math.ceil(dist(p1, p2) / 3));
      for (let k = 0; k < n; k++) dense.push(catmull(p0, p1, p2, p3, k / n));
    }
    dense.push(pts[pts.length - 1]);
    const out = [dense[0]];
    let carry = 0;
    for (let i = 1; i < dense.length; i++) {
      let prev = dense[i - 1];
      const cur = dense[i];
      let d = dist(prev, cur);
      while (carry + d >= step) {
        const t = (step - carry) / d;
        const p = { x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t };
        out.push(p);
        prev = p;
        d = dist(prev, cur);
        carry = 0;
      }
      carry += d;
    }
    out.push(dense[dense.length - 1]);
    // p.len = arc length so far; p.mx = furthest x reached so far (camera follows this)
    let mx = -Infinity, len = 0;
    out.forEach((p, i) => { if (i) len += dist(out[i - 1], p); p.len = len; mx = Math.max(mx, p.x); p.mx = mx; });
    return out;
  }

  const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  /** Colour ramp: stops = [[position, '#hex'], ...] → fn(position) → 'rgb()' */
  function ramp(stops) {
    const s = stops.map(([p, c]) => [p, hex(c)]);
    return (v) => {
      if (v <= s[0][0]) return `rgb(${s[0][1]})`;
      for (let i = 1; i < s.length; i++) {
        if (v <= s[i][0]) {
          const [p0, a] = s[i - 1], [p1, b] = s[i];
          const t = (v - p0) / (p1 - p0 || 1);
          return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * t)).join(',')})`;
        }
      }
      return `rgb(${s[s.length - 1][1]})`;
    };
  }

  /**
   * Draw a sampled line.
   * o.width     stroke width (px)
   * o.color     fn(point, index) → css colour
   * o.to        last index to draw (for write-on animation)
   * o.tx        fn(point) → screen point (pan/scale), default identity
   * o.cull      {x0, x1}: skip segments outside this screen range
   */
  function draw(ctx, pts, o) {
    // `to` may be fractional: the last segment is drawn partially, so the pen moves smoothly
    const toF = Math.min(o.to ?? pts.length - 1, pts.length - 1);
    const end = Math.ceil(toF);
    const frac = toF - Math.floor(toF);
    const tx = o.tx || ((p) => p);
    const w = o.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = w;
    // Stroke in short runs (one colour each) rather than single segments: fewer anti-aliased seams,
    // so the edge of the line stays clean. Runs overlap by one point so there is never a gap.
    const RUN = 6;
    let prev = tx(pts[0]);
    for (let i = 1; i <= end; i += RUN) {
      const last = Math.min(end, i + RUN - 1);
      const run = [prev];
      let visible = false;
      for (let k = i; k <= last; k++) {
        let p = tx(pts[k]);
        if (k === end && frac > 0) { const q = run[run.length - 1]; p = { x: q.x + (p.x - q.x) * frac, y: q.y + (p.y - q.y) * frac }; }
        run.push(p);
        if (!o.cull || (p.x > o.cull.x0 - w && p.x < o.cull.x1 + w)) visible = true;
      }
      prev = run[run.length - 1];
      if (!visible) continue;
      ctx.strokeStyle = o.color(pts[Math.min(end, i + (RUN >> 1))], i);
      ctx.beginPath();
      ctx.moveTo(run[0].x, run[0].y);
      for (let k = 1; k < run.length; k++) ctx.lineTo(run[k].x, run[k].y);
      ctx.stroke();
    }
  }

  /**
   * drawSmooth — same look as draw(), but with perfectly clean edges.
   * 1) the line's SHAPE is stroked once, as a single continuous path (one anti-aliased edge),
   * 2) the colour is then painted only inside that shape ('source-atop'), segment by segment.
   * Later parts still paint over earlier parts, so crossings keep their over/under colour.
   */
  const offs = new WeakMap();
  function drawSmooth(ctx, pts, o) {
    const cv = ctx.canvas;
    let off = offs.get(cv);
    if (!off) { off = document.createElement('canvas'); offs.set(cv, off); }
    if (off.width !== cv.width || off.height !== cv.height) { off.width = cv.width; off.height = cv.height; }
    const oc = off.getContext('2d');
    oc.setTransform(1, 0, 0, 1, 0, 0);
    oc.clearRect(0, 0, off.width, off.height);
    oc.setTransform(ctx.getTransform());

    const toF = Math.min(o.to ?? pts.length - 1, pts.length - 1);
    const end = Math.floor(toF), frac = toF - end;
    if (toF <= 0) return;
    const tx = o.tx || ((p) => p);
    const head = (() => { const a = tx(pts[end]), b = tx(pts[Math.min(end + 1, pts.length - 1)]); return { x: a.x + (b.x - a.x) * frac, y: a.y + (b.y - a.y) * frac }; })();

    // 1) shape
    oc.globalCompositeOperation = 'source-over';
    oc.lineCap = 'round';
    oc.lineJoin = 'round';
    oc.lineWidth = o.width;
    oc.strokeStyle = '#000';
    oc.beginPath();
    let p0 = tx(pts[0]);
    oc.moveTo(p0.x, p0.y);
    for (let i = 1; i <= end; i++) { const p = tx(pts[i]); oc.lineTo(p.x, p.y); }
    oc.lineTo(head.x, head.y);
    oc.stroke();

    // 2) colour, only where the shape is
    oc.globalCompositeOperation = 'source-atop'; // paint only on top of the shape, keep the rest
    oc.lineWidth = o.width + 4;
    const RUN = 8;
    let prev = tx(pts[0]);
    for (let i = 1; i <= end + 1; i += RUN) {
      const last = Math.min(end, i + RUN - 1);
      oc.beginPath();
      oc.moveTo(prev.x, prev.y);
      let visible = false;
      for (let k = i; k <= last; k++) {
        const p = tx(pts[k]);
        oc.lineTo(p.x, p.y);
        prev = p;
        if (!o.cull || (p.x > o.cull.x0 - o.width && p.x < o.cull.x1 + o.width)) visible = true;
      }
      if (last === end) { oc.lineTo(head.x, head.y); visible = true; }
      if (!visible) continue;
      oc.strokeStyle = o.color(pts[Math.min(end, i + (RUN >> 1))], Math.min(end, i + (RUN >> 1)));
      oc.stroke();
      if (last === end) break;
    }
    oc.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(off, 0, 0);
    ctx.restore();
  }

  /** Closed region a line makes around `c` (for hover-fill loops). */
  function loopAround(pts, c, r) {
    const idx = [];
    pts.forEach((p, i) => { if (dist(p, c) < r) idx.push(i); });
    if (!idx.length) return null;
    const from = idx[0], to = idx[idx.length - 1];
    let best = Infinity, bi = -1, bj = -1;
    for (let i = from; i <= to; i++) {
      for (let j = i + 15; j <= to; j++) {
        const d = dist(pts[i], pts[j]);
        if (d < best) { best = d; bi = i; bj = j; }
      }
    }
    return bi < 0 ? null : pts.slice(bi, bj + 1);
  }

  function inside(poly, p) {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  }

  /** Fractional index at arc length L (binary search). */
  function indexAt(pts, L) {
    let lo = 0, hi = pts.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pts[m].len <= L) lo = m; else hi = m - 1; }
    const a = pts[lo], b = pts[Math.min(lo + 1, pts.length - 1)];
    return lo + (b === a ? 0 : clampN((L - a.len) / (b.len - a.len || 1)));
  }
  const clampN = (v) => Math.min(1, Math.max(0, v));

  /** Resample a polyline every `step` px and annotate len / mx. */
  function resample(src, step) {
    const out = [{ x: src[0].x, y: src[0].y }];
    let carry = 0;
    for (let i = 1; i < src.length; i++) {
      let prev = src[i - 1];
      const cur = src[i];
      let d = dist(prev, cur);
      while (carry + d >= step) {
        const t = (step - carry) / d;
        const p = { x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t };
        out.push(p);
        prev = p;
        d = dist(prev, cur);
        carry = 0;
      }
      carry += d;
    }
    const last = { x: src[src.length - 1].x, y: src[src.length - 1].y };
    if (dist(out[out.length - 1], last) < step * 0.5) out[out.length - 1] = last; // no tiny stub at the end
    else out.push(last);
    return annotate(out);
  }

  /** len = arc length so far, mx = furthest x so far. */
  function annotate(out) {
    let mx = -Infinity, len = 0;
    out.forEach((p, i) => { if (i) len += dist(out[i - 1], p); p.len = len; mx = Math.max(mx, p.x); p.mx = mx; });
    return out;
  }

  /**
   * Gentle smoothing (Laplacian, ends fixed): evens out the curvature where a calm stretch meets a loop,
   * so joins are not just tangent-continuous but read as one continuous gesture.
   */
  function smoothPts(pts, iterations = 8) {
    let a = pts.map((p) => ({ x: p.x, y: p.y }));
    for (let it = 0; it < iterations; it++) {
      const b = a.map((p) => ({ x: p.x, y: p.y }));
      for (let i = 1; i < a.length - 1; i++) {
        b[i].x = (a[i - 1].x + 2 * a[i].x + a[i + 1].x) / 4;
        b[i].y = (a[i - 1].y + 2 * a[i].y + a[i + 1].y) / 4;
      }
      a = b;
    }
    return annotate(a);
  }

  /**
   * compose — the line as calm curves + real loops.
   * nodes: [{x, y}] waypoints, or {x, y, loop: {b, a, ky, tilt, side}} = a loop centred on that point.
   * Each loop is a cycloid (smooth by definition): it enters and leaves along `tilt`,
   * rises 2·b·ky to one side (side 1 = up, -1 = down), and crosses itself once.
   *   b  loop size   a  forward stretch (b/a big → round loop, small → open, wide)   ky height factor
   * Returns { pts, loops: [{from, to}] } — index ranges of each loop in pts.
   */
  function compose(nodes, step = 3) {
    // 1. turn nodes into knots. A loop contributes an entry knot and an exit knot with a fixed direction.
    const items = nodes.map((n) => {
      if (!n.loop) return { p: { x: n.x, y: n.y } };
      const L = n.loop;
      const th = ((L.tilt || 0) * Math.PI) / 180;
      const T = { x: Math.cos(th), y: Math.sin(th) };
      const U = { x: T.y * (L.side ?? 1), y: -T.x * (L.side ?? 1) }; // "up" relative to travel
      const ky = L.ky ?? 1;
      const at = (t) => {
        const along = L.a * t - L.b * Math.sin(t);
        const up = ky * (L.b + L.b * Math.cos(t));
        return { x: n.x + T.x * along + U.x * up, y: n.y + T.y * along + U.y * up };
      };
      const pts = [];
      for (let k = 0; k <= 240; k++) pts.push(at(-Math.PI + (2 * Math.PI * k) / 240));
      return { loop: true, E: pts[0], X: pts[pts.length - 1], T, pts, room: L.a * Math.PI * 1.6 };
    });
    // 2. waypoints crowding a loop's way in or out would bend the line too hard — leave them out
    //    and any waypoint already PAST a loop's entry (or still BEFORE its exit) would make the line step back.
    const drop = new Set();
    items.forEach((it, i) => {
      if (!it.loop) return;
      const ahead = (p, o) => (p.x - o.x) * it.T.x + (p.y - o.y) * it.T.y; // signed distance along the loop's direction
      for (let j = i - 1; j >= 0 && !items[j].loop; j--) {
        const p = items[j].p;
        if (dist(p, it.E) < it.room * 0.6 || ahead(p, it.E) > -it.room * 0.25) drop.add(j); else break;
      }
      for (let j = i + 1; j < items.length && !items[j].loop; j++) {
        const p = items[j].p;
        if (dist(p, it.X) < it.room * 0.6 || ahead(p, it.X) < it.room * 0.25) drop.add(j); else break;
      }
    });
    const kept = items.filter((_, i) => !drop.has(i));
    const knots = []; // {p, t?} or {loopPts}
    kept.forEach((it) => {
      if (!it.loop) knots.push({ p: it.p });
      else { knots.push({ p: it.E, t: it.T }); knots.push({ loopPts: it.pts }); knots.push({ p: it.X, t: it.T }); }
    });
    // 3. free knots get a direction from their neighbours (Catmull-Rom style)
    const unit = (v) => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
    knots.forEach((k, i) => {
      if (!k.p || k.t) return;
      const prev = knots[i - 1]?.p ? knots[i - 1].p : null;
      const next = knots[i + 1]?.p ? knots[i + 1].p : null;
      k.t = unit({ x: (next || k.p).x - (prev || k.p).x, y: (next || k.p).y - (prev || k.p).y });
    });
    // 4. join neighbouring knots with cubic Hermite curves (tangent-continuous → no wobble)
    const raw = [];
    const marks = [];
    const push = (p) => { if (!raw.length || dist(raw[raw.length - 1], p) > 0.05) raw.push(p); };
    for (let i = 0; i < knots.length; i++) {
      const k = knots[i];
      if (k.loopPts) {
        const from = raw.length;
        k.loopPts.forEach(push);
        marks.push([from, raw.length - 1]);
        continue;
      }
      const nx = knots[i + 1];
      if (!nx || !nx.p) { if (!nx) push(k.p); continue; }
      const d = dist(k.p, nx.p) * 0.36;
      const c1 = { x: k.p.x + k.t.x * d, y: k.p.y + k.t.y * d };
      const c2 = { x: nx.p.x - nx.t.x * d, y: nx.p.y - nx.t.y * d };
      const n = Math.max(8, Math.ceil(dist(k.p, nx.p)));
      for (let s = 0; s < n; s++) {
        const t = s / n, u = 1 - t;
        push({
          x: u * u * u * k.p.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * nx.p.x,
          y: u * u * u * k.p.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * nx.p.y,
        });
      }
    }
    // lengths in the raw polyline → indices after resampling
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1], raw[i]));
    const pts = smoothPts(resample(raw, step), 8);
    const loops = marks.map(([f, t]) => ({ from: Math.round(cum[f] / step), to: Math.min(pts.length - 1, Math.round(cum[t] / step)) }));
    return { pts, loops };
  }

  /** Closed region inside pts[from..to] (the loop's own crossing → polygon). */
  function closedIn(pts, from, to) {
    let best = Infinity, bi = -1, bj = -1;
    for (let i = from; i <= to; i++) {
      for (let j = i + 15; j <= to; j++) {
        const d = dist(pts[i], pts[j]);
        if (d < best) { best = d; bi = i; bj = j; }
      }
    }
    return bi < 0 ? [] : pts.slice(bi, bj + 1);
  }

  window.Ribbon = { spline, ramp, draw, drawSmooth, loopAround, inside, indexAt, dist, compose, closedIn, resample, smoothPts };
})();
