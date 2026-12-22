// The 3D team, house, Space Station and spacewalkers (models: tools/build_sleigh.py). They always look the same size on screen, like the stickers they replace.
// The globe is seen from straight above, so a level sleigh would only show the top of Santa's hat. Instead each model stands on an imaginary
// floor that tips away from you: flying down the screen comes toward you, flying up goes away, left and right are side-on.
const C = window.Cesium, V = C.Cartesian3, TAU = 2 * Math.PI, NEAR = .6;                 // NEAR: drawn this far along the line of sight, clear of the globe, at the matching size
const TOON = { lightingModel: C.LightingModel.UNLIT, fragmentShaderText: `void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
  vec3 n = normalize(fsInput.attributes.normalEC); float l = dot(n, normalize(vec3(-.45, .75, .5)));
  vec3 shade = mix(vec3(.6, .64, .78), vec3(1.), .55 * smoothstep(-.3, -.18, l) + .45 * smoothstep(.22, .34, l));
  material.diffuse = fsInput.attributes.color_0.rgb * shade; }` };
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f;
const rotX = (a, m = new C.Matrix3()) => C.Matrix3.fromRotationX(a, m), rotY = a => C.Matrix3.fromRotationY(a), rotZ = a => C.Matrix3.fromRotationZ(a);

async function load(sc, url, id) {
  const m = await C.Model.fromGltfAsync({ url, id, customShader: new C.CustomShader(TOON), cull: false, show: false, silhouetteColor: C.Color.fromCssColorString('#f7f5f4'), silhouetteSize: 2 });
  sc.primitives.add(m); await new Promise((ok, no) => { m.readyEvent.addEventListener(ok); m.errorEvent.addEventListener(no); setTimeout(() => no(new Error('slow model')), 20e3); });
  m.show = true; await new Promise(ok => { let n = 0; const off = sc.postRender.addEventListener(() => { if (++n > 3) { off(); ok(); } }); }); m.show = false; return m;   // drawn once inside the Earth, where nobody sees it, so its first real frame doesn't stutter
}
// A moving part: keeps the place the model gave it, then turns and shifts from there. In a part's own axes x = left, y = up, z = forward. A hidden part shrinks to nothing.
const GONE = new V(1e-6, 1e-6, 1e-6);
function joint(m, name) {
  const n = m.getNode(name), home = C.Matrix4.clone(n.originalMatrix), move = new C.Matrix4(), out = new C.Matrix4(), at = new V(), by = new V(); let on = true;
  const put = () => { n.matrix = C.Matrix4.multiply(home, move, out); };
  return { get on() { return on; }, show(yes) { if (yes === on) return; on = yes; if (on) C.Matrix4.clone(C.Matrix4.IDENTITY, move); else C.Matrix4.fromScale(GONE, move); put(); }, set(rot, x = 0, y = 0, z = 0, k = 1) { if (!on) return; at.x = x; at.y = y; at.z = z; C.Matrix4.fromRotationTranslation(rot, at, move); if (k !== 1) { if (typeof k === 'number') by.x = by.y = by.z = k; C.Matrix4.multiplyByScale(move, typeof k === 'number' ? by : k, move); } put(); } };
}

function stage(sc) {                                                                     // the tipped floor at a place on the globe, as you see it
  const cam = sc.camera, v = new V(), r = new V(), u = new V(), a = new V(), up = new V(), f = new V(), l = new V(), p = new V(), t = new V(), m3 = new C.Matrix3();
  return {
    r, u, at(pos, tilt) {
      V.normalize(V.subtract(cam.positionWC, pos, v), v); V.normalize(V.cross(cam.upWC, v, r), r); V.cross(v, r, u); const s = Math.sin(tilt), c = Math.cos(tilt); this.s = s; this.c = c;
      V.subtract(V.multiplyByScalar(u, s, a), V.multiplyByScalar(v, c, t), a); V.add(V.multiplyByScalar(v, s, up), V.multiplyByScalar(u, c, t), up);
      const depth = V.dot(V.subtract(pos, cam.positionWC, t), cam.directionWC); this.px = 2 * depth * Math.tan(cam.frustum.fovy / 2) / sc.canvas.clientHeight; this.dist = V.distance(cam.positionWC, pos);
    },
    heading(from, to, now, tip = this.s) { V.subtract(to, from, t); const x = V.dot(t, r), y = V.dot(t, u); return Math.hypot(x, y) < this.px * .02 ? now : Math.atan2(y / tip, x); },
    put(model, pos, head, unit, dx, dy, pitch = 0, roll = 0, near = NEAR, high = 0) {              // unit = pixels per model unit; dx, dy = pixels on screen; high = units above the floor
      V.add(V.multiplyByScalar(r, Math.cos(head), f), V.multiplyByScalar(a, Math.sin(head), t), f); V.cross(up, f, l);
      C.Matrix3.setColumn(m3, 0, f, m3); C.Matrix3.setColumn(m3, 1, l, m3); C.Matrix3.setColumn(m3, 2, up, m3);
      const rot = C.Matrix3.multiply(C.Matrix3.multiply(m3, rotY(-pitch), new C.Matrix3()), rotX(roll), new C.Matrix3());
      V.add(pos, V.multiplyByScalar(r, dx * this.px, t), p); V.add(p, V.multiplyByScalar(u, dy * this.px, t), p); V.add(p, V.multiplyByScalar(up, high * unit * this.px, t), p); V.lerp(cam.positionWC, p, near, p);
      const m = C.Matrix4.fromRotationTranslation(rot, p, model.modelMatrix); model.modelMatrix = C.Matrix4.multiplyByUniformScale(m, unit * this.px * near, m); this.f = f; this.l = l; this.up = up;
    }
  };
}
const size = d => mix(1, .62, clamp((d - 6e6) / 2.6e7, 0, 1)), seen = (sc, pos) => new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, sc.camera.positionWC).isPointVisible(pos);

// The rooftop show, in seconds from touchdown. Everything is a function of the time, so it is smooth at any frame rate.
export const ROOF = { sink: 5.3, out: 7.75, go: 13.8 };
const soft = x => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); }, part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), ring = (t, a, speed = 17, fade = 5) => t < a ? 0 : Math.exp(-fade * (t - a)) * Math.sin(speed * (t - a));
const backOut = x => { x = clamp(x, 0, 1) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
// one cartoon jump: crouch, spring up stretched, land squashed. m = how far along, y = height 0..1, q = stretch
function hop(p) {
  if (p < .24) return { m: 0, y: 0, q: 1 - .24 * Math.sin(p / .24 * Math.PI / 2) };
  if (p < .82) { const x = (p - .24) / .58; return { m: x, y: 4 * x * (1 - x), q: x < .12 ? mix(.76, 1.2, x / .12) : 1 + .2 * Math.abs(1 - 2 * (x - .12) / .88) ** 1.5 }; }
  const x = (p - .82) / .18; return { m: 1, y: 0, q: 1 + .2 * (1 - Math.min(1, x * 4)) - .26 * Math.sin(Math.PI * x) };
}
const LAND = [{ t: .02, f: -.9, s: 0, u: 0, w: 1.5, n: 12 }, { t: 1.6, f: -.85, s: .95, u: 0, w: .35, n: 6 }, { t: 5.32, f: -3, s: 0, u: 1, w: .5, n: 8 }, { t: 7.55, f: -3, s: 0, u: 1, w: .75, n: 12 }, { t: 11.02, f: -2.12, s: .62, u: 0, w: .3, n: 6 }, { t: ROOF.go, f: -1.2, s: 0, u: 0, w: 1.3, n: 12 }];
function santaOnFoot(T, v) {                                                             // v: which side of the sleigh faces us. f, s, u = forward, left, up from the middle of the roof
  const seat = [-.75, 0, .22], side = [-.85, .97 * v, 0], foot = [-2.12, .64 * v, 0], rim = [-3, .42 * v, .98], hole = [-3, 0, -1.7], toUs = v * Math.PI / 2, o = { on: T > .9 && T < 12.75, q: 1, step: 0, wave: 0, up: 0, k: 1, full: T < 6.4, lean: 0, yaw: toUs, away: 0 };
  const go = (a, b, m) => { o.f = mix(a[0], b[0], m); o.s = mix(a[1], b[1], m); o.u = mix(a[2], b[2], m); }, jump = (a, b, p, high) => { const h = hop(p); go(a, b, h.m); o.u += high * h.y; o.q = h.q; o.up = h.y; }, dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (T < 1.8) { jump(seat, side, part(T, .9, 1.8), 1.0); o.yaw = toUs; }
  else if (T < 3.2) { const p = part(T, 1.8, 3.2); go(side, foot, p < .1 ? 5 * p * p : p > .9 ? 1 - 5 * (1 - p) ** 2 : (p - .05) / .9); o.walk = p * 5; o.step = Math.min(1, p * 8, (1 - p) * 8); o.lean = .2; o.yaw = dir(side, foot); }
  else if (T < 4.0) { jump(foot, rim, part(T, 3.2, 4.0), .55); o.yaw = dir(foot, rim); }
  else if (T < 4.75) { go(rim, rim, 0); o.wave = soft(part(T, 4.0, 4.2)); }
  else if (T < 5.6) { const p = part(T, 4.75, 5.6), h = hop(p * .82); go(rim, [-3, 0, .98], Math.min(1, h.m * 2)); o.q = h.q; o.u = .98 + (h.m < .4 ? .6 * Math.sin(h.m / .4 * Math.PI / 2) : .6 - 3.25 * ((h.m - .4) / .6) ** 2); o.k = mix(1, .84, soft(h.m * 2.4)); o.up = o.away = soft(h.m * 2.4); }   // feet first, bag last
  else if (T < 7.45) { go(hole, hole, 0); o.on = false; }
  else if (T < 8.35) { const p = part(T, 7.45, 8.35); go([-3, 0, 0], rim, soft(p * 1.6 - .5)); o.u = p < .5 ? mix(-1.7, 1.8, 1 - (1 - p / .5) ** 2) : p < .84 ? 1.8 - .82 * ((p - .5) / .34) ** 2 : .98; o.k = mix(.84, 1, soft(p * 3)); o.q = p < .84 ? 1 + .22 * Math.abs(1 - p / .5) : 1 - .26 * Math.sin(Math.PI * (p - .84) / .16); o.up = p < .84 ? 1 : 1 - part(p, .84, 1); }
  else if (T < 10.4) { go(rim, rim, 0); o.wave = soft(part(T, 8.35, 8.6)) * soft(part(10.4, T, T + .3)); o.q = 1 + .035 * Math.sin((T - 8.35) * 14) * part(10.2, T, T + .3); }
  else if (T < 11.1) { jump(rim, foot, part(T, 10.4, 11.1), .4); }
  else if (T < 11.9) { const p = part(T, 11.1, 11.9), x = p * 2 % 1; go(foot, side, soft(p) * .5 + p * .5); o.u = .3 * 4 * x * (1 - x); o.q = 1 + .12 * Math.cos(2 * Math.PI * x + Math.PI) * -1 * Math.min(1, p * 6); o.walk = p * 2; o.step = .8; o.yaw = dir(foot, side); }   // skipping: the bag is empty
  else { jump(side, seat, part(T, 11.9, 12.75), 1.05); o.yaw = v > 0 ? -.4 : .4; }
  return o;
}

export async function sleigh3d(sc, calm) {
  const home = async (name, high, base) => { const model = await load(sc, `img/${name}.glb`, 'house'), h = n => joint(model, `${name}_${n}`), all = { model, high, base, root: joint(model, name), lit: h('lit'), chim: h('chimney'), under: h('shade'), foot: h('foot'), puffs: Array.from({ length: 12 }, (_, i) => h(`puff${i}`)) }; all.puffs.forEach(p => p.show(false)); return all; };
  const [m, plain] = await Promise.all([load(sc, 'img/sleigh.glb', 'santa'), home('house', 3.9, -70)]), st = stage(sc), TILT = .56, j = n => joint(m, n); let H = plain, wanted = plain; const M = (a, b) => C.Matrix3.multiply(a, b, new C.Matrix3()), I = C.Matrix3.IDENTITY;
  const herd = [0, 1, 2, 3].map(i => ({ body: j(`deer${i}`), head: j(`deer${i}_head`), legs: [0, 1, 2, 3].map(k => [j(`deer${i}_leg${k}`), j(`deer${i}_shin${k}`)]) }));
  const santa = j('santa'), head = j('santa_head'), hat = j('hat'), pom = j('pompom'), wave = j('wave'), rein = j('rein_arm'), sl = j('sleigh'), sack = j('sack'), loot = j('loot');
  const w = Object.fromEntries(['walker', 'walker_body', 'walker_head', 'walker_hat', 'walker_wave', 'walker_arm', 'walker_leg0', 'walker_leg1', 'bag_full', 'bag_empty'].map(n => [n.replace('walker_', ''), j(n)]));
  const show = (part, on) => part.show(on); show(w.walker, false);
  let face = -2.2, go = 0, hi = 0, roll = 0, last = 0, stride = 0, side = null, wy = 0, swing = 0, swingV = 0, tail = 0, tailV = 0, load3 = 1, air = null, faceV = 0, near = 0;
  function pose(t, dt, T, v, spent) {                                                           // go: 0 standing, 1 galloping, and everything between. T: seconds on the roof, or null
    if (calm) t = 0; stride += dt * mix(.4, 1.75, go) * TAU; const watch = T == null || calm ? 0 : soft(part(T, 1.1, 1.7)) * (1 - soft(part(T, 12.4, 13))), thud = T == null || calm ? 0 : ring(T, 0, 15, 5), ready = T == null || calm ? 0 : Math.sin(Math.PI * part(T, ROOF.go - .75, ROOF.go));
    herd.forEach((d, i) => {
      const ph = stride - (i > 1 ? 1.5 : 0) - (i % 2) * .55, s = Math.sin(ph), look = (1 - go) * (Math.sin(t * .7 + i * 1.9) * .35 * (1 - watch * .6) + watch * v * (i > 1 ? .95 : .7)), paw = (1 - go) * Math.max(0, Math.sin(t * 1.1 + i * 2.3) - .6) * 1.6, dip = .16 * Math.abs(thud) + .1 * ready;
      d.body.set(rotX(go * -.13 * s + .1 * ready), 0, go * (.03 + .09 * Math.cos(ph)) - dip + (1 - go) * .012 * Math.sin(t * 2.2 + i), 0);
      d.head.set(M(rotY(look), rotX(go * .12 * Math.sin(ph + .9) + (1 - go) * .05 * Math.sin(t * 1.6 + i) + .35 * thud)));
      d.legs.forEach(([hip, knee], k) => { const front = k < 2, q = ph + (front ? 0 : Math.PI * .85) + (k % 2) * .5, a = Math.sin(q), up = k === i % 2 ? paw : 0, fold = Math.min(1.2, dip * 4.4); hip.set(rotX(go * (front ? -.25 - .85 * a : .2 - .8 * a) - up * .7 - fold * .55)); knee.set(rotX(go * (front ? .75 + .65 * Math.cos(q) : .55 + .55 * Math.cos(q)) + up + fold * 1.1)); });
    });
    const b = Math.sin(stride - 1.1), rock = T == null || calm ? 0 : ring(T, 1.1, 13, 4) * .09 + ring(T, 12.6, 13, 4) * .1, out = T != null && T > .9 && T < 12.75;
    sl.set(M(rotY(calm ? 0 : clamp(tail, -.3, .3)), M(rotX(go * .035 * b + .05 * thud - .06 * ready), rotZ(rock * v))), 0, go * .035 * Math.cos(stride - 1.1) + .05 * Math.abs(rock), 0);
    show(santa, !out); show(sack, !out); const empty = spent || T != null && T >= 12.75; load3 = empty ? 0 : Math.min(1, load3 + dt / .6); show(loot, !empty); sack.set(rotX(.05 * go * Math.sin(stride - 2)), 0, 0, 0, new V(mix(.8, 1, load3), mix(.42, 1, load3), mix(.8, 1, load3)));   // empty until he is on his way again
    if (!out) { santa.set(rotX(go * .03 * b - .12 * ready), 0, go * .02 * b - .1 * Math.abs(thud), 0); head.set(M(rotY(.28 * Math.sin(t * .9)), rotZ(.07 * Math.sin(t * 1.7)))); wave.set(rotZ(-.1 - .16 * hi + (.38 + .24 * hi) * Math.sin(t * 5.2))); rein.set(rotX(go * .1 * b - .5 * ready)); hat.set(M(rotX(-.1 * go + .09 * go * Math.sin(stride - 1.9)), rotZ(clamp(swing, -.5, .5)))); pom.set(I, 0, .035 * Math.sin(stride - .6), .02 * Math.cos(stride)); }
    show(w.walker, out); if (!out) return;
    const o = santaOnFoot(calm ? (T < 4 ? 4.4 : T < 5.6 ? 4.4 : T < 7.45 ? 6 : 9) : T, v); show(w.walker, o.on); if (!o.on) return;
    const turnBy = turn(o.yaw - wy); wy = calm ? o.yaw : turn(wy + turnBy * (1 - Math.exp(-dt * 11))); const wide = 1 / Math.sqrt(o.q), step = Math.sin((o.walk || 0) * TAU), st0 = o.step, heavy = o.full ? 1 : .4, bob = st0 * .07 * Math.abs(step) * (o.full ? 1 : 0);
    w.walker.set(M(rotY(wy), rotZ(st0 * .1 * heavy * step)), o.s, o.u + bob, o.f, new V(o.k * wide, o.k * o.q, o.k * wide));
    w.body.set(rotX(o.lean + st0 * .04 * Math.abs(step))); [0, 1].forEach(k => w[`leg${k}`].set(rotX((k ? 1 : -1) * st0 * .75 * step - o.up * (k ? .5 : -.25)), 0, 0, 0));
    w.head.set(M(rotX(-o.lean * .8 + .05 * Math.sin(t * 3)), rotZ(.1 * o.wave * Math.sin(t * 5.2 + .6)))); w.hat.set(M(rotX(clamp(-.9 * swingV * .05 - .35 * (o.q - 1) * 2, -.5, .5)), rotZ(.12 * step * st0 + .14 * o.wave * Math.sin(t * 5.2 - .7))));
    w.wave.set(rotZ(o.up > .02 ? .25 * o.up : o.wave > 0 ? -.3 * o.wave + .42 * o.wave * Math.sin(t * 9) : -.35)); w.arm.set(rotX(o.away ? -1.5 * o.away : (o.full ? -.9 : .15) * (1 - o.wave * .4) + .15 * st0 * step));
    show(w.bag_full, o.full); show(w.bag_empty, !o.full); const sway = .14 * st0 * Math.sin((o.walk || 0) * TAU - 1) + .1 * o.wave * Math.sin(t * 5.2 - 1.2);
    if (o.full) w.bag_full.set(M(rotZ(sway), rotX(.12 * o.up)), 0, 1.35 * o.away + .16 * o.up * (1 - o.away), .42 * o.away, new V(1 - .26 * o.away, 1 + .14 * o.away, 1 - .26 * o.away)); else w.bag_empty.set(M(rotZ(sway * 2.2), rotX(.5 * o.up)), 0, .2 * o.up, 0);
  }
  function roof(o, T, v, k) {                                                            // the house: grows up out of the city, bounces, glows while he is inside
    const { root: hr, lit, chim, under, foot, puffs, high: HIGH } = H, g = calm ? +(o.grow > 0) : backOut(o.grow), bump = T == null || calm ? 0 : ring(T, 0, 15, 5) * .05 + ring(T, 7.5, 18, 5) * .035 + (T > 5.8 && T < 7.3 ? .012 * Math.abs(Math.sin((T - 5.8) * 9)) : 0);
    hr.set(I, 0, 0, 0, new V(Math.max(.001, g * (1 + bump * .5)), Math.max(.001, g * (1 - bump)), Math.max(.001, g * (1 + bump * .25)))); show(lit, !!o.leaving || T != null && T > 5.75);
    const squeeze = T == null || calm ? 0 : .2 * Math.sin(Math.PI * part(T, 5.18, 5.5)) + .22 * Math.sin(Math.PI * part(T, 7.42, 7.6)) + ring(T, 5.5, 22, 7) * .08 + ring(T, 7.6, 22, 6) * .12; chim.set(I, 0, 0, 0, new V(1 + squeeze, 1 - squeeze * .5, 1 + squeeze));
    show(under, T != null); const him = T == null || calm ? null : santaOnFoot(T, v), above = him && him.on && him.f > -2.45 && Math.abs(him.s) > .5; show(foot, !!above); if (above) foot.set(I, him.s, 0, him.f, Math.max(.35, 1 - .5 * him.u));
    const e = T == null || calm ? null : LAND.find(e => T >= e.t && T < e.t + .85); puffs.forEach((p, i) => { const x = e ? (T - e.t) / .85 : 1, on = !!e && i < e.n; show(p, on); if (!on) return; const a = i * 2.4, far = e.w * (.55 + .45 * ((i * 7) % 5) / 4) * (1 - (1 - x) ** 3); p.set(I, e.s * v + far * Math.sin(a) * .8, HIGH + e.u + (.25 + .35 * ((i * 3) % 4) / 3) * Math.sin(Math.PI * Math.min(1, x * 1.1)) * (e.w * .6 + .5), e.f + far * Math.cos(a), Math.max(.01, Math.sin(Math.PI * Math.sqrt(x)) * (.7 + .5 * ((i * 5) % 3) / 2))); });
    return g * (1 - bump);
  }
  return {
    model: m, get heading() { return face; },
    // pos, ahead: now and a moment later; o: { fly, side (px down), climb (-1..1), hi: the astronauts are out, so wave harder; beside: next to the station, half turned to us, rise (0..1: climbs over the roof before he sinks onto it),
    //   path: on a trip, where the way ahead is already smooth, roof: { at, side (0 facing right, π left), grow (0..1), down (0..1 onto the roof), t: seconds since touchdown } }
    frame(pos, ahead, o) {
      const now = performance.now() / 1e3, dt = clamp(now - last, 0, .1); last = now; const R = o.roof, T = R ? R.t : null, k0 = sc.canvas; let g = 0;
      if (!R) { side = null; H.model.show = false; } else if (side == null && R.grow > 0) { H = wanted; side = R.side; } const house = H.model, HIGH = H.high, BASE = H.base;
      const v = side === 0 ? -1 : 1, big = k0.clientWidth > 700 && k0.clientHeight > 620 ? 1.5 : Math.min(1.12, k0.clientWidth / 340), zoom = R ? mix(1, big, soft(R.grow)) : 1;
      if (R && side != null) { st.at(R.at, TILT); house.show = R.grow > .01 && seen(sc, R.at); if (house.show) { g = roof(R, T, v, zoom); st.put(house, R.at, side, 33 * size(st.dist) * zoom, 0, BASE * zoom); } }
      st.at(pos, TILT); const fresh = !m.show; m.show = seen(sc, pos); if (!m.show) return;
      const rest = R && side != null ? side : Math.cos(face) > 0 ? -.85 : -2.29, way = o.fly && !(R && R.down > .45) ? st.heading(pos, ahead, face, o.path ? .75 : st.s) : rest;   // .75: on a circle he then turns at an even rate, not in fits and starts
      near += ((o.beside ? 1 : 0) - near) * (1 - Math.exp(-dt * 1.8)); const want = way + turn((Math.cos(way) > 0 ? -.5 : -2.64) - way) * soft(near); if (fresh) { face = want; faceV = 0; } const before = face;
      if (calm) face = want; else { const q = T != null ? 14 : o.path && o.fly ? 9 : 2.4, f = dt / 6; for (let n = 0; n < 6; n++) { faceV += (q * q * turn(want - face) - 2 * q * faceV) * f; face += faceV * f; } face = turn(face); }   // a soft spring: eases into a turn and out of it, never past it
      const spin = turn(face - before) / Math.max(dt, .004), run = o.fly && T == null || T != null && T > ROOF.go - .45;
      go += ((run && !calm ? 1 : 0) - go) * (calm ? 1 : 1 - Math.exp(-dt * (T != null && !run ? 11 : 5))); hi += ((o.hi ? 1 : 0) - hi) * Math.min(1, dt * 3); roll += (clamp(-spin * .24, -.46, .46) * go - roll) * (1 - Math.exp(-dt * 5));
      for (let n = 0; n < 4; n++) { const h = dt / 4; tailV += (-clamp(spin, -4, 4) * 5 - 60 * tail - 9 * tailV) * h; tail += tailV * h; swingV += (clamp(spin, -4, 4) * 9 - 70 * swing - 6 * swingV) * h; swing += swingV * h; }   // the sleigh and the hat follow late, on springs
      pose(now, dt, T, v, R && R.leaving); const flying = +!!(o.fly || R); air = air == null || calm ? flying : air + (flying - air) * (1 - Math.exp(-dt * 2.5)); const k = size(st.dist), unit = 33 * k * zoom * mix(.72, 1, air), d = R ? R.down : 0, on = soft(d), float = calm ? 0 : (1 - on) * go * 2.2 * Math.sin(now * 2.1); const him = T == null ? null : santaOnFoot(T, v), out = him && T > 3.3 && T < 11; this.mouth = R && side != null ? { x: out ? 3 * unit * v : 1 * unit * v * on, y: ((HIGH + (out ? 3.1 : 2.4)) * .85 * unit + BASE * zoom) * on + 50 * (1 - on) } : null;   // where his words go
      const nose = calm ? 0 : .16 * o.climb * go * (1 - on) + (R && T == null ? .2 * Math.sin(Math.PI * d) * (R.leaving ? 1 : -.8) : 0);
      st.put(m, pos, face, unit, 0, mix(mix(-56, -26, air) * k - o.side + float + 100 * (o.rise || 0), BASE * zoom, on), nose, calm ? 0 : roll * (1 - on), NEAR, HIGH * (R && T != null ? g || 1 : 1) * on + .08 * on + (calm ? 0 : (R && R.leaving ? 2.7 : 1.5) * Math.sin(Math.PI * d) ** 1.15));
    }
  };
}

export async function iss3d(sc, calm) {                                                  // flies along its real path, long truss across it, panels slowly turning
  const m = await load(sc, 'img/iss.glb', 'iss'), st = stage(sc), wings = [0, 1, 2, 3].map(i => joint(m, `iss_wing${i}`)); let face = null;
  return { model: m, frame(pos, ahead, up) {
    st.at(pos, .95); m.show = seen(sc, pos); if (!m.show) return; const want = st.heading(pos, ahead, face ?? 0), t = calm ? 0 : performance.now() / 1e3; face = face == null || calm ? want : turn(face + turn(want - face) * .12);
    st.put(m, pos, face, 43 * size(st.dist), 0, up, .1 * Math.sin(t * .6), .14 * Math.sin(t * .43), NEAR + .08); wings.forEach((w, i) => w.set(rotZ(.45 * Math.sin(t * .35 + (i > 1 ? .4 : 0)))));
  } };
}

// The spacewalk: two LUNARA astronauts pop out of the station, float out on their safety lines, wave to Santa, and pull themselves back in.
export async function spacewalk3d(sc, calm) {
  const m = await load(sc, 'img/astronauts.glb', 'iss'), st = stage(sc), lines = sc.primitives.add(new C.PolylineCollection()), DOWN = -Math.PI / 2, j = n => joint(m, n);
  const crew = [{ x: -72, y: -14, yaw: .42, late: 0, spin: 1 }, { x: 72, y: -20, yaw: -.42, late: .22, spin: -1 }].map((a, i) => ({ ...a, body: j(`astro${i}`), helm: j(`astro${i}_helm`), wave: j(`astro${i}_wave`), rest: j(`astro${i}_rest`), legs: [0, 1].map(k => j(`astro${i}_leg${k}`)),
    line: lines.add({ width: 4, id: 'iss', material: C.Material.fromType('PolylineOutline', { color: C.Color.fromCssColorString(i ? '#f7f5f4' : '#e9cf86'), outlineColor: C.Color.fromCssColorString('#0d1829'), outlineWidth: 2 }) }) }));
  let out = 0, last = 0; const ease = x => x * x * (3 - 2 * x), M = (a, b) => C.Matrix3.multiply(a, b, new C.Matrix3());
  return { model: m, get out() { return out; }, frame(pos, up, wanted) {               // up: pixels the station is lifted while Santa visits
    const t = performance.now() / 1e3, dt = Math.min(.1, t - last); last = t; out = calm ? +wanted : clamp(out + (wanted ? dt / 3 : -dt / 2.4), 0, 1);
    m.show = lines.show = out > 0 && seen(sc, pos); if (!m.show) return;
    st.at(pos, .3); const k = size(st.dist), unit = 21 * k, near = NEAR + .04; st.put(m, pos, DOWN, unit, 0, up, 0, 0, near);
    const px = st.px * near, spot = (x, y, z = 0) => V.add(V.multiplyByScalar(st.r, x * k, new V()), V.add(V.multiplyByScalar(st.u, y * k, new V()), V.multiplyByScalar(V.cross(st.r, st.u, new V()), z * k, new V()), new V()), new V());
    const origin = C.Matrix4.getTranslation(m.modelMatrix, new V());
    crew.forEach((a, i) => {
      const go = clamp((out - a.late) / .72, 0, 1), f = ease(go), on = go > 0; a.body.show(on); a.line.show = on && f > .12; if (!on) return;
      const q = calm ? 0 : t + i * 1.7, x = a.x * f + 2.6 * f * Math.sin(q * .9), y = -6 + (a.y + 6) * f + 9 * Math.sin(Math.PI * f) + 2.8 * f * Math.sin(q * 1.25), off = spot(x, y, 6);
      const flip = calm ? 0 : a.spin * 2 * Math.PI * ease(clamp((go - .15) / .8, 0, 1)), there = calm ? 1 : ease(clamp((go - .7) / .3, 0, 1));             // one slow somersault on the way out, and again going home
      a.body.set(M(rotY(a.yaw + .12 * Math.sin(q * .8)), rotZ(flip + .13 * Math.sin(q * .7) * f)), V.dot(off, st.l) / unit, V.dot(off, st.up) / unit, V.dot(off, st.f) / unit, .25 + .75 * ease(clamp(go / .35, 0, 1)));
      a.helm.set(M(rotX(.12 + .06 * Math.sin(q * 1.4)), rotZ(.1 * Math.sin(q * 1.9)))); a.wave.set(rotZ(-1.1 * (1 - there) + there * (.02 + .5 * Math.sin(q * 6.4)))); a.rest.set(rotZ(-.25 - .15 * Math.sin(q * 1.1)));
      a.legs.forEach((l, n) => l.set(M(rotX(.25 + .28 * Math.sin(q * 1.5 + n * 2.4)), rotZ((n ? -1 : 1) * .12))));
      if (a.line.show) { const pts = []; for (let n = 0; n <= 16; n++) { const u = n / 16, sag = Math.sin(Math.PI * u); pts.push(V.add(origin, V.multiplyByScalar(spot(x * u + 3 * sag * Math.sin(u * 7 + q * 1.3), -3 + (y + 3) * u - (13 - 5 * f) * sag, 0), px, new V()), new V())); } a.line.positions = pts; }
    });
  } };
}
