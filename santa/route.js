// A smooth way to fly: no corners anywhere. Santa circles each stop, and straight stretches just touch the circles, so he is always banking in or out of a wide turn.
// No page code here, so tests/ can run it on its own. Points are [x, y, z] on a ball of radius 1; angles are in radians along the ground.
import { vec, geo, between, groundKm } from './flight.js';
const R = 6371, TAU = 2 * Math.PI, HZ = 60;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, x = 1, y = 1) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const go = (p, dir, a) => add(p, dir, Math.cos(a), Math.sin(a));                      // from p, a radians along the ground toward dir
const spin = (p, c, a) => add(add(p, cross(c, p), Math.cos(a), Math.sin(a)), c, 1, dot(c, p) * (1 - Math.cos(a)));   // p turned about c, left for a > 0
const soft = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const toward = (a, b) => { const p = vec(a), q = vec(b); return norm(add(q, p, 1, -dot(p, q))); };   // the way to b, seen from a
export const east = a => { const [x, y] = vec(a); return norm([-y, x, 0]); };
// The two ways the parked team can face: toward you and to one side. `lon` = where you look from.
export const facing = (at, lon) => { const p = vec(at), d = vec({ lat: 0, lon }), side = [-d[1], d[0], 0]; return [1, -1].map(k => { const v = add(d, side, .4, .66 * k); return norm(add(v, p, 1, -dot(v, p))); }); };

// from: { at, dirs: ways he may leave, run: straight run first (km), v: speed as a share of the circling speed }, stops: places to circle, to: the same as from, for arriving; above: come in from the north, so on screen he sinks onto the roof and never passes behind the house.
// r = how wide the turns are (km), lap = seconds for one full circle. Tries left and right at every circle and keeps the shortest nice one.
export function route(from, stops, to, r, lap) {
  const rho = r / R, S = Math.sin(rho), v0 = TAU * S / lap; let best = null;
  const ends = (e, k) => e.dirs.flatMap(dir => [1, -1].map(s => { const p = vec(e.at), a = k * (e.run || 0) / R, q = go(p, dir, a), d = go(dir, p, a).map((x, i) => dir[i] * Math.cos(a) - p[i] * Math.sin(a)); return { s, p, q, d, dir, a, c: norm(add(q, cross(q, d), Math.cos(rho), s * S)) }; })).filter(x => !e.above || x.c[2] > x.q[2]);
  const link = (a, b) => { const k = dot(a.c, b.c), x = (a.s - b.s * k) * S / (1 - k * k), y = (b.s - a.s * k) * S / (1 - k * k), m = add(a.c, b.c, x, y), h = 1 - dot(m, m); return k > .9999999 || h < 0 ? null : add(m, norm(cross(a.c, b.c)), 1, Math.sqrt(h)); };   // the big circle that touches both
  const touch = (c, n) => norm(add(c, n, 1, -dot(c, n))), sweep = (c, s, p, q) => { const a = Math.atan2(dot(cross(p, q), c), dot(p, q) - dot(p, c) * dot(q, c)) * s; return a < -1e-6 ? a + TAU : Math.max(0, a); };
  const tryOut = (rings, legs, cost, i) => {
    if (best && cost >= best.cost) return;
    const last = i > stops.length, choices = last ? ends(to, -1) : [1, -1].map(s => ({ s, c: vec(stops[i - 1]), stop: stops[i - 1] })), a = rings.at(-1);
    for (const b of choices) {
      const n = link(a, b); if (!n) continue; const p = touch(a.c, n), q = touch(b.c, n), w = sweep(n, 1, p, q); if (w > 3.6) continue;
      let turn = sweep(a.c, a.s, a.in, p); if (a.stop && turn < .62 * TAU) turn += TAU; const A = { ...a, turn }, k = cost + turn / TAU * (a.stop ? 1 : 1.5) + (!a.stop && turn > .8 * TAU ? 2 : 0) + w * .25;
      if (last) { const t2 = sweep(b.c, b.s, q, b.q), all = k + t2 / TAU * 1.5 + (t2 > .8 * TAU ? 2 : 0); if (!best || all < best.cost) best = { cost: all, rings: [...rings.slice(0, -1), A, { ...b, in: q, turn: t2 }], legs: [...legs, { n, p, w }] }; }
      else tryOut([...rings.slice(0, -1), A, { ...b, in: q }], [...legs, { n, p, w }], k, i + 1);
    }
  };
  for (const a of ends(from, 1)) tryOut([{ ...a, in: a.q }], [], 0, 1);
  if (!best) return to.above ? route(from, stops, { ...to, above: false }, r, lap) : r > 150 ? route(from, stops, to, r / 2, lap) : null;
  // the pieces, each: seconds, and where he is `t` seconds in
  const parts = [], first = best.rings[0], end = best.rings.at(-1), marks = []; let T = 0; const push = (sec, f) => { if (sec > 1e-4) { parts.push({ t0: T, sec, f }); T += sec; } };
  push(first.a / v0, t => go(first.p, first.dir, t * v0));
  best.rings.forEach((c, i) => {
    const t0 = T; push(c.turn / TAU * lap, t => spin(c.in, c.c, c.s * TAU * t / lap)); if (c.stop) marks.push({ stop: c.stop, in: t0, out: T });
    const l = best.legs[i]; if (!l) return; let sec = 2.5 + 3.4 * Math.min(1, l.w * R / 11000), top = 2 * l.w / sec - v0; if (top < v0) { sec = l.w / v0; top = v0; }   // speeds up on the straight, back to circling speed at the end
    push(sec, t => spin(l.p, l.n, v0 * t + (top - v0) * (t / 2 - sec / (2 * TAU) * Math.sin(TAU * t / sec))));
  });
  push(-end.a / v0, t => go(end.q, end.d, t * v0));
  // the same pieces with a gentle start and stop, as evenly timed points
  const A = 1.9, B = 3, va = from.v || 0, vb = to.v || 0, pts = [], when = []; let t = 0, k = 0;
  while (t < T) { pts.push(norm(parts[k].f(t - parts[k].t0))); when.push(t); t += Math.max(.02, Math.min(va + (1 - va) * soft((pts.length / HZ + .1) / A), Math.sqrt(vb * vb + Math.max(0, T - t) * 2 / B))) / HZ; while (k < parts.length - 1 && t >= parts[k].t0 + parts[k].sec) k++; }
  pts.push(vec(to.at)); when.push(T); const clock = x => when.findIndex(w => w >= x) / HZ;
  return { pts, marks: marks.map(m => ({ stop: m.stop, in: clock(m.in), out: clock(m.out) })), dir: end.dir, r };
}
export const straight = (a, b, sec) => Array.from({ length: Math.round(sec * HZ) + 1 }, (_, i, all) => vec(between(a, b, soft(i / Math.round(sec * HZ)))));   // for devices that ask for less motion
export const hold = (at, sec) => Array(Math.round(sec * HZ)).fill(vec(at));

// Turns a list of points into something to follow: he takes the path itself, the camera a calmer one that floats in the middle of each circle.
export function track(raw, lap) {
  const n = raw.length, T = (n - 1) / HZ;
  const blur = (p, sec) => { const sum = [[0, 0, 0]], h = Math.round(sec * HZ / 2); for (let i = 0; i < n; i++) sum.push(add(sum[i], p[i])); return p.map((_, i) => { const w = Math.min(h, i, n - 1 - i); return norm(add(sum[i + w + 1], sum[i - w], 1, -1)); }); };
  const path = blur(blur(raw, .55), .4), cam = blur(blur(path, lap), 1.2), far = [0]; for (let i = 1; i < n; i++) far.push(far[i - 1] + Math.hypot(...add(path[i], path[i - 1], 1, -1)) * R);
  const pick = (p, t) => { const x = Math.max(0, Math.min(n - 1, t * HZ)), i = Math.min(n - 2, Math.floor(x)); return geo(norm(add(p[i], p[i + 1], 1 - x + i, x - i))); };
  const place = km => { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (far[m] <= km) a = m; else b = m; } return (a + (far[b] > far[a] ? Math.min(1, (km - far[a]) / (far[b] - far[a])) : 0)) / HZ; };
  const gone = t => { const x = Math.max(0, Math.min(n - 1, t * HZ)), i = Math.min(n - 2, Math.floor(x)); return far[i] + (far[i + 1] - far[i]) * (x - i); };
  return { T, km: far[n - 1], at: t => pick(path, t), look: t => pick(cam, t), gone, back: (t, km) => { const g = gone(t) - km; return g > 0 ? pick(path, place(g)) : null; },
    ahead: t => { const g = gone(t) + 60; if (g <= far[n - 1]) return pick(path, place(g)); const j = Math.max(1, place(far[n - 1] - 60) * HZ | 0), a = path[j], b = path[n - 1]; return geo(norm(add(b, add(b, a, 1, -1)))); } };   // where he is pointing, even while standing still
}
