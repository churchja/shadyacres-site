// Santa's flight plan and the real space station's orbit. No page code here, so tests/ can run it on its own.
// Santa reaches each stop around midnight there. The station is never moved: Santa's route bends to meet it.
import { twoline2satrec } from './vendor/satellite/io.js';
import { propagate } from './vendor/satellite/propagation.js';
import { eciToEcf } from './vendor/satellite/transforms.js';
import { gstime } from './vendor/satellite/propagation.js';

const MIN = 60e3, HOUR = 3600e3, R = 6371, D = Math.PI / 180;
export const POLE = { name: 'the North Pole', lat: 90, lon: 0 };

// Orbit data that ships with the page, for when the live lookup fails. Read from wheretheiss.at on 2026-12-21.
export const SPARE_ORBIT = [
  '1 25544U 98067A   26354.54458139  .00003552  00000+0  70354-4 0  9996',
  '2 25544  51.6320  97.7367 0006902 149.1063 211.0333 15.49931960600645'];

// name, latitude, longitude. In flying order (west from the date line).
const STOPS = [
  ['Kiritimati Island', 1.9, -157.4], ['Fiji', -17.8, 178], ['Auckland', -36.8, 174.8], ['Solomon Islands', -9.4, 160], ['Sydney', -33.9, 151.2],
  ['Tokyo', 35.7, 139.7], ['Seoul', 37.6, 127], ['Manila', 14.6, 121], ['Beijing', 39.9, 116.4], ['Bali', -8.4, 115.2], ['Bangkok', 13.8, 100.5],
  ['Mongolia', 47.9, 95], ['Kolkata', 22.6, 88.4], ['Mount Everest', 28, 86.9], ['Sri Lanka', 7.9, 80.8], ['Delhi', 28.6, 77.2], ['the Maldives', 3.2, 73.2],
  ['Kazakhstan', 48, 67], ['Dubai', 25.2, 55.3], ['Madagascar', -18.9, 47.5], ['Nairobi', -1.3, 36.8], ['Cairo', 30, 31.2], ['Cape Town', -33.9, 18.4],
  ['Finland', 66.5, 25.7], ['Greece', 38, 23.7], ['Rome', 41.9, 12.5], ['Berlin', 52.5, 13.4], ['Paris', 48.9, 2.4], ['London', 51.5, -0.1], ['Ghana', 5.6, -0.2],
  ['Ireland', 53.3, -6.3], ['the Canary Islands', 28.1, -15.4], ['Iceland', 64.1, -21.9], ['Cape Verde', 15, -23.6], ['Greenland', 64.2, -51.7],
  ['Brazil', -22.9, -43.2], ['Argentina', -34.6, -58.4], ['Newfoundland', 47.6, -52.7], ['Puerto Rico', 18.5, -66.1], ['New York', 40.7, -74],
  ['Florida', 28.5, -81.4], ['Peru', -12, -77], ['Chicago', 41.9, -87.6], ['Texas', 29.8, -95.4], ['Mexico City', 19.4, -99.1], ['Colorado', 39.7, -105],
  ['the Grand Canyon', 36.1, -112.1], ['Los Angeles', 34, -118.2], ['Seattle', 47.6, -122.3], ['Alaska', 61.2, -149.9], ['Hawaii', 21.3, -157.9]];

export const vec = p => { const c = Math.cos(p.lat * D); return [c * Math.cos(p.lon * D), c * Math.sin(p.lon * D), Math.sin(p.lat * D)]; };
export const geo = v => ({ lat: Math.asin(Math.max(-1, Math.min(1, v[2]))) / D, lon: Math.atan2(v[1], v[0]) / D });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const groundKm = (a, b) => R * Math.acos(Math.max(-1, Math.min(1, dot(vec(a), vec(b)))));
export function between(a, b, f) {                                   // along the great circle
  const p = vec(a), q = vec(b), w = Math.acos(Math.max(-1, Math.min(1, dot(p, q)))); if (w < 1e-6) return { lat: a.lat, lon: a.lon };
  const s = Math.sin(w), x = Math.sin((1 - f) * w) / s, y = Math.sin(f * w) / s; return geo([0, 1, 2].map(i => x * p[i] + y * q[i]));
}

export const orbit = lines => twoline2satrec(lines[0], lines[1]);
export function station(sat, ms) {                            // real position: degrees, km, plus metres for the globe
  const t = new Date(ms), r = propagate(sat, t); if (!r || !r.position) return null;
  const e = eciToEcf(r.position, gstime(t)), h = Math.hypot(e.x, e.y), A = 6378.137, E2 = 0.00669437999;
  let la = Math.atan2(e.z, h * (1 - E2)), N;
  for (let i = 0; i < 5; i++) { N = A / Math.sqrt(1 - E2 * Math.sin(la) ** 2); la = Math.atan2(e.z + E2 * N * Math.sin(la), h); }
  const v = r.velocity;
  return { lat: la / D, lon: Math.atan2(e.y, e.x) / D, km: h / Math.cos(la) - N, kms: Math.hypot(v.x, v.y, v.z), x: e.x * 1e3, y: e.y * 1e3, z: e.z * 1e3 };
}

export function flightPlan(year, sat) {
  const midnight0 = Date.UTC(year, 11, 24, 12), start = Date.UTC(year, 11, 24, 9);        // midnight at 180 degrees is 12:00 UTC
  let last = start; const legs = [{ t: start, ...POLE, kind: 'pole' }];
  STOPS.forEach(([name, lat, lon], i) => {
    let t = i ? midnight0 + (180 - lon) / 15 * HOUR : Date.UTC(year, 11, 24, 10, 30); if (t < last + 12 * MIN) t = last + 12 * MIN;
    legs.push({ t, name, lat, lon, kind: 'stop' }); last = t;
  });
  const end = last + 80 * MIN; legs.push({ t: end, ...POLE, kind: 'pole' });
  // Where does the real station come near the plain route? Best meetings first, at least 70 minutes apart.
  const near = [], dist = t => { const s = station(sat, t); return s ? groundKm(along(legs, t), s) : 1e9; };
  let a = 1e9, b = 1e9;
  for (let t = start + 80 * MIN; t < end - 70 * MIN; t += MIN) { const c = dist(t); if (b < a && b <= c && b < 3000) near.push({ t: t - MIN, km: b }); a = b; b = c; }
  const hellos = [];
  for (const n of near.sort((p, q) => p.km - q.km)) if (hellos.every(h => Math.abs(h.t - n.t) > 70 * MIN)) hellos.push(n);
  hellos.sort((p, q) => p.t - q.t);
  for (const h of hellos) { const s = station(sat, h.t); Object.assign(h, { lat: s.lat + (s.lat > 0 ? -2.5 : 2.5), lon: s.lon, name: 'the Space Station', kind: 'hello' }); }
  const kept = legs.filter(l => l.kind !== 'stop' || hellos.every(h => Math.abs(h.t - l.t) > 11 * MIN));
  return { start, end, legs: [...kept, ...hellos].sort((p, q) => p.t - q.t), hellos, stops: kept.filter(l => l.kind === 'stop') };
}
function along(legs, t) {
  if (t <= legs[0].t) return { ...legs[0], i: 0 }; const n = legs.length - 1; if (t >= legs[n].t) return { ...legs[n], i: n };
  let i = 0; while (legs[i + 1].t <= t) i++;
  const p = legs[i], q = legs[i + 1], f = (t - p.t) / (q.t - p.t); return { ...between(p, q, f), i };
}
export function santa(plan, t) {
  const p = along(plan.legs, t), next = plan.legs[Math.min(p.i + 1, plan.legs.length - 1)], prev = plan.legs[p.i];
  return { lat: p.lat, lon: p.lon, next, prev, phase: t < plan.start ? 'before' : t >= plan.end ? 'after' : 'flying', done: plan.stops.filter(s => s.t <= t).length };
}

// "Flying near ...": the closest of these, good enough for a storybook line under the picture.
const PLACES = [['the North Pacific Ocean', 35, -170], ['the North Pacific Ocean', 30, -145], ['the North Pacific Ocean', 40, 165], ['the Pacific Ocean', 5, -170], ['the Pacific Ocean', 5, -130], ['the Pacific Ocean', 8, -105], ['the Pacific Ocean', 10, 160],
  ['the South Pacific Ocean', -30, -170], ['the South Pacific Ocean', -30, -140], ['the South Pacific Ocean', -30, -110], ['the South Pacific Ocean', -30, -88], ['the South Pacific Ocean', -50, -150], ['the South Pacific Ocean', -50, -110],
  ['the Atlantic Ocean', 40, -40], ['the Atlantic Ocean', 25, -45], ['the Atlantic Ocean', 48, -28], ['the Atlantic Ocean', 5, -28], ['the South Atlantic Ocean', -20, -20], ['the South Atlantic Ocean', -40, -30], ['the South Atlantic Ocean', -40, 0], ['the South Atlantic Ocean', -10, -10],
  ['the Indian Ocean', -10, 70], ['the Indian Ocean', -25, 80], ['the Indian Ocean', -40, 60], ['the Indian Ocean', -40, 95], ['the Indian Ocean', 5, 62], ['the Indian Ocean', -20, 100], ['the Southern Ocean', -52, 130], ['the Southern Ocean', -52, 30],
  ['Canada', 52, -75], ['Canada', 53, -105], ['Canada', 55, -122], ['the United States', 42, -100], ['the United States', 35, -90], ['the United States', 40, -80], ['the United States', 38, -115], ['Mexico', 23, -102], ['the Caribbean Sea', 15, -73], ['Colombia', 4, -73],
  ['Brazil', -8, -52], ['Brazil', -18, -46], ['Peru', -10, -76], ['Chile', -33, -71], ['Argentina', -40, -67], ['Spain', 40, -4], ['France', 47, 2], ['Great Britain', 53, -2], ['Norway', 62, 9], ['Germany', 51, 10], ['Italy', 42, 13], ['Ukraine', 49, 32], ['Turkey', 39, 35],
  ['the Sahara Desert', 23, 5], ['the Sahara Desert', 21, -8], ['the Sahara Desert', 22, 20], ['Egypt', 27, 30], ['West Africa', 9, -3], ['Ethiopia', 9, 39], ['Central Africa', 0, 22], ['Zambia', -14, 27], ['South Africa', -30, 24], ['Madagascar', -19, 47],
  ['Saudi Arabia', 24, 45], ['Iran', 33, 54], ['Russia', 56, 45], ['Russia', 57, 75], ['Russia', 56, 105], ['Russia', 55, 135], ['Kazakhstan', 48, 67], ['India', 22, 78], ['China', 32, 105], ['China', 42, 88], ['Mongolia', 47, 104], ['Japan', 36, 138], ['Thailand', 15, 101],
  ['the Philippines', 13, 122], ['Indonesia', -2, 113], ['Papua New Guinea', -6, 144], ['Australia', -25, 122], ['Australia', -25, 136], ['Australia', -28, 148], ['New Zealand', -42, 173], ['Greenland', 68, -42], ['Iceland', 65, -18]];
export const placeName = p => PLACES.reduce((m, q) => { const d = groundKm(p, { lat: q[1], lon: q[2] }); return d < m.d ? { d, n: q[0] } : m; }, { d: 1e9 }).n;
