import { flightPlan, orbit, station, santa, groundKm, between, placeName, vec, POLE, SPARE_ORBIT } from './flight.js';
import { play, unlock, ready } from './sounds.js';
import { parse, find } from './cities.js';
import { detour } from './detour.js';
import { route, track, straight, hold, toward, facing, east } from './route.js';
import { CREW } from './crew.js';
import { sleigh3d, iss3d, spacewalk3d, ROOF } from './sleigh3d.js';
const C = window.Cesium, $ = i => document.getElementById(i), q = new URLSearchParams(location.search), PREVIEW = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, MIN = 60e3, HELLO_KM = 1300, WALK_KM = 1500, LIFT = 88;
$('crew').textContent = CREW;

// ---------- time: the real clock, unless the mock-up controls move it
let shift = 0, speed = 1, wall0 = Date.now(), moved = false, practice = null;
const now = () => moved ? wall0 + shift + (Date.now() - wall0) * speed : Date.now();
function setClock(ms, sp = speed) { moved = true; speed = sp; wall0 = Date.now(); shift = ms - wall0; }
function realClock() { moved = false; speed = 1; }

// ---------- the station's real orbit: live, then last saved, then the one shipped with the page
async function getOrbit() {
  try {
    const r = await fetch('https://api.wheretheiss.at/v1/satellites/25544/tles', { signal: AbortSignal.timeout(4000) }), j = await r.json();
    const s = orbit([j.line1, j.line2]); if (!station(s, Date.now())) throw 0;
    try { localStorage.issOrbit = JSON.stringify([j.line1, j.line2]); } catch {} return { sat: s, live: true };
  } catch { try { const l = JSON.parse(localStorage.issOrbit); return { sat: orbit(l), live: false }; } catch { return { sat: orbit(SPARE_ORBIT), live: false }; } }
}

// ---------- pictures, from Santa's letter
function sleigh(pose, flip) {
  const a = versionA(pose), c = document.createElement('canvas'), k = .62; c.width = 640 * k; c.height = 290 * k; const g = c.getContext('2d');
  if (flip) { g.translate(c.width, 0); g.scale(-1, 1); } g.scale(k, k); g.translate(22, 50); drawOps(g, [...a.ops, ['fill', circle(28, pose === 0 ? 86 : 80, 10), 'R']], 7); return c;
}
const ISS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="230" viewBox="-22 -32 284 206"><g transform="rotate(-14 120 65)" stroke-linejoin="round"><g stroke="#f7f5f4" stroke-width="17" fill="#f7f5f4">${[10, 48, 166, 204].map(x => `<path d="M${x} 8h26v48h-26zM${x} 74h26v48h-26z"/>`).join('')}<path d="M10 65H230"/><rect x="84" y="50" width="72" height="30" rx="13"/><rect x="108" y="22" width="24" height="86" rx="11"/></g><g stroke="#0d1829" stroke-width="5"><path d="M10 65H230" stroke-width="12"/><path d="M10 65H230" stroke="#b9b9bb"/>${[10, 48, 166, 204].map(x => `<rect x="${x}" y="8" width="26" height="48" rx="3" fill="#e9cf86"/><rect x="${x}" y="74" width="26" height="48" rx="3" fill="#e9cf86"/><path d="M${x} 32h26M${x} 98h26" stroke-width="3"/>`).join('')}<rect x="84" y="50" width="72" height="30" rx="13" fill="#f7f5f4"/><rect x="108" y="22" width="24" height="86" rx="11" fill="#f7f5f4"/><circle cx="120" cy="65" r="8" fill="#e5372c"/></g></g></svg>`;
const SLEIGH = [0, 1].map(p => [sleigh(p, false), sleigh(p, true)]);
$('santaArt').append(sleigh(0, false)); $('issArt').innerHTML = ISS_SVG;
function star(fill) { const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'); g.translate(20, 20); g.fillStyle = fill; g.beginPath(); g.moveTo(0, -18); for (const [a, b, x, y] of [[3, -3, 18, 0], [3, 3, 0, 18], [-3, 3, -18, 0], [-3, -3, 0, -18]]) g.quadraticCurveTo(a, b, x, y); g.fill(); return c; }

function art(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineJoin = 'round'; f(g); return c; }
function present(g, x, y, k, box, bow) { g.save(); g.translate(x, y); g.scale(k, k); const shape = () => { g.beginPath(); g.rect(-19, -17, 38, 34); g.moveTo(0, -17); g.ellipse(-8, -23, 8, 6, .5, 0, 7); g.moveTo(8, -17); g.ellipse(8, -23, 8, 6, -.5, 0, 7); }; shape(); g.strokeStyle = '#f7f5f4'; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#0d1829'; g.lineWidth = 6; g.stroke(); g.fillStyle = bow; shape(); g.fill(); g.fillStyle = box; g.fillRect(-19, -17, 38, 34); g.fillStyle = bow; g.fillRect(-4, -17, 8, 34); g.fillRect(-19, -5, 38, 8); g.restore(); }
const COLORS = [['#e5372c', '#f7f5f4'], ['#e9cf86', '#e5372c'], ['#2f6fc4', '#e9cf86']], BOX = art(72, 72, g => present(g, 36, 42, 1.1, ...COLORS[0]));
const GIFTS = COLORS.map(c => art(102, 156, g => {                                // a present under a little parachute
  g.strokeStyle = '#f7f5f4'; g.lineWidth = 3; g.beginPath(); for (const x of [10, 36, 66, 92]) { g.moveTo(x, 46); g.lineTo(51, 96); } g.stroke();
  g.beginPath(); g.moveTo(8, 48); g.arc(51, 48, 43, Math.PI, 0); g.quadraticCurveTo(80, 38, 66, 48); g.quadraticCurveTo(51, 38, 36, 48); g.quadraticCurveTo(22, 38, 8, 48); g.closePath(); g.fillStyle = '#f7f5f4'; g.fill(); g.strokeStyle = '#0d1829'; g.lineWidth = 5; g.stroke(); g.save(); g.clip(); g.fillStyle = '#e5372c'; g.fillRect(36, 0, 30, 60); g.restore(); present(g, 51, 122, 1, ...c); }));

// ---------- words
const mi = km => Math.round(km * .621371).toLocaleString('en-US');
function wait(ms) { const m = Math.max(0, Math.round(ms / MIN)), h = Math.floor(m / 60), d = Math.floor(h / 24), s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; return d ? `${s(d, 'day')} ${s(h % 24, 'hour')}` : h ? `${s(h, 'hour')} ${s(m % 60, 'minute')}` : m ? s(m, 'minute') : 'less than a minute'; }
const text = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };

// ---------- sounds: the lamp's own (sounds.js), only after a tap or a key press
const ring = () => { unlock(); play.bells(); }, laugh = () => { ring(); play.hoho('plain'); };
let say = null; const speak = (who, words, ms = 2600) => { say = { who, words, until: performance.now() + ms }; };

async function start() {
  const { sat, live } = await getOrbit(), d = new Date(), plan = flightPlan(d.getFullYear(), sat);
  C.Ion.defaultAccessToken = ''; // no online map service
  const w = new C.CesiumWidget('globe', { baseLayer: false, creditContainer: 'credits', msaaSamples: 4, shouldAnimate: false, scene3DOnly: true });
  w.targetFrameRate = 60; w.resolutionScale = Math.min(devicePixelRatio || 1, 2) / (devicePixelRatio || 1); w.useBrowserRecommendedResolution = false;
  const sc = w.scene, gl = sc.globe, cam = sc.camera, ctl = sc.screenSpaceCameraController;
  gl.enableLighting = true; gl.baseColor = C.Color.fromCssColorString('#12305c'); gl.showWaterEffect = false; sc.fog.enabled = false; sc.backgroundColor = C.Color.fromCssColorString('#0d1829'); ctl.enableTilt = false; ctl.enableLook = false; ctl.minimumZoomDistance = 2.5e6; ctl.maximumZoomDistance = 4.5e7;
  const [day, night] = await Promise.all(['img/earth-day.jpg', 'img/earth-night.jpg'].map(u => C.SingleTileImageryProvider.fromUrl(u)));
  sc.imageryLayers.add(new C.ImageryLayer(day, { brightness: 1.15 })); sc.imageryLayers.add(new C.ImageryLayer(night, { dayAlpha: 0, nightAlpha: .62, brightness: 2.2 }));

  const bills = sc.primitives.add(new C.BillboardCollection({ scene: sc })), dots = sc.primitives.add(new C.PointPrimitiveCollection()), lines = sc.primitives.add(new C.PolylineCollection());
  const at = (p, km) => C.Cartesian3.fromDegrees(p.lon, p.lat, km * 1e3), far = new C.NearFarScalar(6e6, 1, 3.2e7, .62), gold = C.Color.fromCssColorString('#e9cf86');
  const pins = plan.stops.map(s => ({ s, b: bills.add({ position: at(s, 20), image: star('#e9cf86'), imageId: 'star', width: 15, height: 15, show: false }), d: dots.add({ position: at(s, 20), pixelSize: 5, color: C.Color.WHITE.withAlpha(.75) }) }));
  const crumbs = Array.from({ length: 42 }, (_, i) => dots.add({ pixelSize: 6.5 - i * .1, color: (i % 3 ? gold : C.Color.WHITE).withAlpha(.95 * (1 - i / 42)), show: false }));
  const orbitLine = lines.add({ width: 3.5, material: C.Material.fromType('PolylineDash', { color: gold.withAlpha(.8), dashLength: 15 }) });
  const issB = bills.add({ width: 104, height: 80, scaleByDistance: far, id: 'iss' }), santaB = bills.add({ width: 150, height: 68, scaleByDistance: far, id: 'santa' });
  issB.setImage('iss', await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/svg+xml,' + encodeURIComponent(ISS_SVG); }));

  // The 3D team takes over from the drawings once it has loaded. If it can't, the drawings simply stay.
  let team = null, craft = null, walk = null, walked = false; spacewalk3d(sc, calm).then(m => { walk = m; }).catch(e => console.warn('3D astronauts:', e)); sleigh3d(sc, calm).then(m => { team = m; santaB.show = false; }).catch(e => console.warn('3D sleigh:', e)); iss3d(sc, calm).then(m => { craft = m; issB.show = false; }).catch(e => console.warn('3D station:', e));

  // ---------- camera: glides after whoever is picked; a drag hands it to the child
  let mode = 'free', view = null, glideT = 0; const soft = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, trip = () => drop || practice;
  const wide = () => { const r = sc.canvas.clientWidth / sc.canvas.clientHeight; return r < 1 ? 1.95 / Math.max(r, .42) ** .72 : 1.5; };
  const heights = () => ({ santa: 7.6e6 * wide(), iss: 7.6e6 * wide(), earth: 1.32e7 * wide() });
  function follow(m) { mode = m; for (const [id, k] of [['santaCard', 'santa'], ['issCard', 'iss'], ['earthBtn', 'earth']]) $(id).setAttribute('aria-pressed', String(k === m)); if (m !== 'free') { view = { d: C.Cartesian3.normalize(cam.positionWC, new C.Cartesian3()), u: C.Cartesian3.clone(cam.upWC), h: cam.positionCartographic.height, t0: performance.now() }; } }
  const zoom = () => mode !== 'santa' ? 1 : drop ? drop.state === 'back' ? .85 : .62 : practice ? .74 : 1, below = () => { const { d, u } = view, x = d.x - u.x, y = d.y - u.y, l = Math.hypot(x, y) || 1; return [x / l, y / l]; };   // below: the side of the North Pole you are looking from
  const viewLon = () => { const [x, y] = below(); return Math.atan2(y, x) * 180 / Math.PI; }, kmPerPx = z => 2 * heights().santa * z * Math.tan(cam.frustum.fovy / 2) / sc.canvas.clientHeight / 1e3;
  function glide(s, i) {                                                          // eases in, follows the calm middle of his path, and rolls gently back to "north is up" instead of whipping round near the Pole
    if (mode === 'free') return; const T = trip(), t = mode === 'iss' ? i : s, now = performance.now(), dt = Math.min(.1, (now - glideT) / 1e3), jump = calm || speed > 100, begin = soft((now - view.t0) / 1100), rate = mode === 'santa' && T ? 1.2 + 9 * soft((now - view.t0 - 600) / 2600) : .5 + 2.4 * begin, k = jump ? 1 : 1 - Math.exp(-dt * rate);
    glideT = now; let want; const d = view.d, u = view.u, look = mode === 'santa' && T ? T.look : t, lat = mode === 'earth' ? t.lat * .5 : Math.max(-60, look.lat);
    if (look === t && mode !== 'earth' && lat > 82) { const [x, y] = below(); want = new C.Cartesian3(x * .139, y * .139, .99); } else want = C.Cartesian3.normalize(C.Cartesian3.fromDegrees(look.lon, lat, 0), new C.Cartesian3());
    if (C.Cartesian3.dot(d, want) < -.98) d.z += .3;                              // opposite side: go round, not through
    C.Cartesian3.normalize(C.Cartesian3.lerp(d, want, k, d), d); view.h += (heights()[mode] * zoom() - view.h) * (jump ? 1 : 1 - Math.exp(-dt * 1.7 * begin));
    const V = C.Cartesian3, flat = v => V.normalize(V.subtract(v, V.multiplyByScalar(d, V.dot(v, d), new V()), v), v), wide = Math.hypot(d.x, d.y); flat(u);
    if (wide > .03) { const N = flat(new V(0, 0, 1)), off = Math.atan2(V.dot(V.cross(u, N, new V()), d), V.dot(u, N)), by = jump ? off : Math.max(-.9 * dt, Math.min(.9 * dt, off * (1 - Math.exp(-dt * 1.6)))) * Math.min(1, wide / .3); V.add(V.multiplyByScalar(u, Math.cos(by), new V()), V.multiplyByScalar(V.cross(d, u, new V()), Math.sin(by), new V()), u); }
    const g = C.Cartographic.fromCartesian(V.multiplyByScalar(d, 6.4e6, new V())), destination = V.fromRadians(g.longitude, g.latitude, view.h), direction = V.negate(C.Ellipsoid.WGS84.geodeticSurfaceNormal(destination, new V()), new V()), up = V.normalize(V.subtract(u, V.multiplyByScalar(direction, V.dot(u, direction), new V()), new V()), new V());
    cam.setView({ destination, orientation: { direction, up } });
    const H1 = sc.canvas.clientHeight, over = $('deck').offsetHeight - (sc.canvas.clientWidth < 700 && H1 > 640 ? 130 : 0); cam.lookDown(Math.atan(over / H1 * Math.tan(cam.frustum.fovy / 2)));   // centre him above the cards
  }
  for (const e of ['pointerdown', 'wheel']) sc.canvas.addEventListener(e, () => mode !== 'free' && follow('free'), { passive: true });
  new C.ScreenSpaceEventHandler(sc.canvas).setInputAction(e => { const p = sc.pick(e.position); if (p?.id === 'santa') { follow('santa'); laugh(); speak('santa', 'Ho ho ho!'); tapSanta(); } if (p?.id === 'iss') { follow('iss'); speak('iss', 'Hello, Earth!'); } }, C.ScreenSpaceEventType.LEFT_CLICK);
  $('santaCard').onclick = () => { follow('santa'); tapSanta(); }; $('issCard').onclick = () => follow('iss'); $('earthBtn').onclick = () => follow('earth');
  $('bells').onclick = () => { laugh(); speak('santa', 'Ho ho ho!'); };

  // ---------- the secrets. Type SANTA or tap Santa five times: the crew check-in. Type CITY or tap seven times: a present drop-off.
  // The names are typed by the crew and kept on this device only. They are not in this page and are never sent anywhere.
  const saved = () => { try { return localStorage.crewNames || ''; } catch { return ''; } }, box = $('checkin'); let shown = false, taps = 0, tapT = 0, tapWait = 0, typed = '';
  function greet(names) { shown = true; text('crew', names); follow('santa'); laugh(); speak('santa', `Ho ho ho! Hi, ${names}!`, 6000); }
  function secret() { if (box.open || cityBox.open) return; const n = saved(); if (n && !shown) return greet(n); $('names').value = n; box.showModal(); $('names').focus(); }
  function tapSanta() {
    const t = performance.now(); taps = t - tapT < 1200 ? taps + 1 : 1; tapT = t; clearTimeout(tapWait);
    if (taps === 6) speak('santa', 'One more!', 1500); else if (taps > 1) speak('santa', 'SANTA'.slice(0, taps).split('').join(' '), 1500);
    if (taps === 7) { taps = 0; askCity(); } else if (taps >= 5) tapWait = setTimeout(() => { taps = 0; secret(); }, 1200);
  }
  addEventListener('keydown', e => { if (box.open || cityBox.open || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'santa') { typed = ''; e.preventDefault(); secret(); } if (typed.endsWith('city')) { typed = ''; e.preventDefault(); askCity(); } });
  $('notNow').onclick = () => box.close('no');
  box.addEventListener('close', () => { if (box.returnValue !== 'ok') return; box.returnValue = ''; const n = $('names').value.trim().replace(/\s+/g, ' '); try { n ? localStorage.crewNames = n : localStorage.removeItem('crewNames'); } catch {} if (n) greet(n); else { shown = false; text('crew', CREW); } });

  // ---------- present drop-off: pick a city, and the team flies there, lands on a roof, Santa takes the bag down the chimney, and they go back to work
  const cityBox = $('cityBox'), HOVER = ROOF.go, DOWN = 2.4, LAP = 5.4, km8 = z => 8 * kmPerPx(z); let list = null, hits = [], drop = null, seen = [];   // LAP: seconds for one circle
  async function askCity() {
    if (box.open || cityBox.open) return; unlock(); $('city').value = ''; showCities(); $('cityClear').hidden = !marks.length; cityBox.showModal(); $('city').focus();
    if (!list) try { text('cityHelp', 'Getting the map ready...'); const r = await fetch('cities.txt'); if (!r.ok) throw 0; list = parse(await r.text()); showCities(); } catch { text('cityHelp', "The city list didn't load. Check the Wi-Fi, then try again."); }
  }
  function showCities() {
    const q = $('city').value.trim(); hits = list ? find(list, q) : []; if (list) text('cityHelp', q.length > 1 && !hits.length ? "Santa can't find that one. Check the spelling, or try a bigger city nearby." : '');
    $('cityList').replaceChildren(...hits.map(c => { const l = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'); b.type = 'button'; n.textContent = c.name; b.append(n, `, ${c.where}`); b.onclick = () => deliver(c); l.append(b); return l; }));
  }
  $('city').oninput = showCities; $('cityNo').onclick = () => cityBox.close();
  cityBox.querySelector('form').onsubmit = e => { e.preventDefault(); if (hits[0]) deliver(hits[0]); };
  const gifts = Array.from({ length: 7 }, (_, i) => bills.add({ image: GIFTS[i % 3], imageId: 'gift' + i % 3, width: 34, height: 52, show: false, disableDepthTestDistance: 1.1e7 }));
  const labels = sc.primitives.add(new C.LabelCollection()), marks = [];
  function mark(c) {                                                              // a present and the city's name stay on the globe until the page is closed
    if (marks.some(m => m.c === c)) return; const position = at(c, 30);
    marks.push({ c, b: bills.add({ position, image: 'img/present.png', width: 24, height: 24 }), l: labels.add({ position, text: c.name, font: '800 30px Archivo, Arial, sans-serif', scale: .5, style: C.LabelStyle.FILL_AND_OUTLINE, fillColor: C.Color.WHITE, outlineColor: C.Color.fromCssColorString('#0d1829'), outlineWidth: 8, horizontalOrigin: C.HorizontalOrigin.CENTER, verticalOrigin: C.VerticalOrigin.TOP, pixelOffset: new C.Cartesian2(0, 20) }) });
    if (marks.length > 12) unmark();
  }
  function unmark() { const m = marks.shift(); bills.remove(m.b); labels.remove(m.l); }
  $('cityClear').onclick = () => { if (drop) stopDrop(); while (marks.length) unmark(); cityBox.close(); };
  const wideTurn = z => Math.max(420, Math.min(2100, (sc.canvas.clientWidth < 700 ? 88 : 120) * kmPerPx(z)));   // how wide his circles are, in km: the same size on every screen
  function homeward(from, r) {                                                     // back to the North Pole, stopping the way he parks: turned toward you. Which way that is depends on the side he comes in from, so work it out twice
    let lon = from.at.lon, h; for (let n = 0; n < 3; n++) { h = route(from, [], { at: POLE, dirs: facing(POLE, lon), run: r * .2 }, r, LAP); if (!h) return null; const p = h.pts.findLast(p => p[2] < .97); if (p) lon = C.Math.toDegrees(Math.atan2(p[1], p[0])); } return h;
  }
  function deliver(c) {
    cityBox.close(); if (practice) endPractice(); if (drop) stopDrop(); follow('santa'); const t = now(), s = santa(plan, t), work = s.phase === 'flying', from = work ? { lat: s.lat, lon: s.lon } : POLE, E = east(c), W = E.map(x => -x);
    const oneWay = false, via = calm ? [] : detour({ lat: Math.min(s.lat, 89.9), lon: s.lon }, c, seen), r = wideTurn(.62); seen = [...via.map(v => v.name), ...seen].slice(0, 8);
    const go = calm ? null : route({ at: from, dirs: work ? [toward(from, santa(plan, t + MIN))] : facing(from, viewLon()), run: r * .3 }, via, { at: c, dirs: oneWay ? [W] : [E, W], run: r, above: true }, r, LAP), wait = work || !go ? 0 : .9;   // lands flying left or right, level with the roof
    const out = track(go ? [...hold(from, wait), ...go.pts] : straight(from, c, calm ? 2 : 6), LAP), fly = out.T, last = go ? go.dir : W, marks = (go?.marks || []).map(m => ({ stop: m.stop, in: m.in + wait, out: m.out + wait }));
    const to = work ? santa(plan, t + (fly + HOVER + 8) * 1e3) : POLE, r2 = wideTurn(.85), home = calm ? null : work ? route({ at: c, dirs: [last], run: r2 * .8 }, [], { at: to, dirs: [toward(to, santa(plan, t + 9 * MIN))], run: r2 * .2 }, r2, LAP) : homeward({ at: c, dirs: [last], run: r2 * .8 }, r2), back = track(home ? home.pts : straight(c, to, calm ? 2 : 5), LAP);
    drop = { c, out, back, marks, fly, side: last[0] * E[0] + last[1] * E[1] > 0 ? 0 : Math.PI, t0: performance.now(), east: false, timers: [], phase: s.phase, look: out.look(0), state: 'fly' }; const later = (sec, f) => drop.timers.push(setTimeout(f, sec * 1e3));
    unlock(); speak('santa', via.length ? `Off to ${c.name}, the long way!` : `Off to ${c.name}!`, 2400); tour(marks, fly - 2.5, later);
    later(fly - 1.7, play.hooves);                                                // the hooves are loudest 1.7 s in: just as they land
    later(fly + ROOF.sink + .5, () => { mark(c); speak('santa', `Shhh! ${c.name} is asleep.`, 1500); });
    later(fly + ROOF.out, () => { play.hoho('merry'); speak('santa', 'Ho ho ho! Merry Christmas!', 3600); }); later(fly + HOVER - .5, () => play.bells(3.5, .6));
    later(fly + HOVER + .5, () => { text('bannerTitle', s.phase === 'before' ? `Practice drop-off in ${c.name}!` : `Presents dropped off in ${c.name}!`); text('bannerText', s.phase === 'before' ? 'Santa knows the way now. The real trip is on Christmas Eve.' : s.phase === 'flying' ? 'No peeking until Christmas morning.' : 'Merry Christmas!'); $('banner').hidden = false; $('note').hidden = true; });
    later(fly + HOVER + back.T + .1, stopDrop); wordT = 0; $('banner').hidden = $('note').hidden = true;
  }
  function stopDrop() { if (!drop) return; drop.timers.forEach(clearTimeout); drop = null; if (view) view.t0 = performance.now(); sign(null); gifts.forEach(g => { g.show = false; }); $('banner').hidden = true; $('note').hidden = false; helloOn = null; pathT = crumbT = wordT = 0; }
  function tour(marks, end, later) {                                              // bells on the way, a hello at each stop
    let from = 0; for (const m of [...marks, { in: end }]) { const a = from, b = m.in; later(a, () => play.bells(Math.max(1.5, b - a - .4), .5)); if (m.stop) later(b + .35, () => speak('santa', m.stop.say, 3000)); from = m.out; }
  }
  const starB = bills.add({ image: star('#e9cf86'), imageId: 'star', width: 30, height: 30, show: false }), starL = labels.add({ font: '800 30px Archivo, Arial, sans-serif', style: C.LabelStyle.FILL_AND_OUTLINE, fillColor: C.Color.WHITE, outlineColor: C.Color.fromCssColorString('#0d1829'), outlineWidth: 8, horizontalOrigin: C.HorizontalOrigin.CENTER, verticalOrigin: C.VerticalOrigin.TOP, pixelOffset: new C.Cartesian2(0, 14), show: false });
  function sign(marks, t) {                                                       // a gold star and the place's name pop up in the middle of his circle
    const m = marks?.find(m => t > m.in - .7 && t < m.out + .5), k = m ? soft((t - m.in + .7) / .6) * soft((m.out + .5 - t) / .6) : 0; starB.show = starL.show = k > .02; if (!starB.show) return;
    const n = m.stop.name.replace(/^the /, ''); starB.position = starL.position = at(m.stop, 30); starB.scale = k * (calm ? 1 : 1 + .08 * Math.sin(t * 6)); starL.scale = .58 * k; if (starL.text !== n) starL.text = n;
  }
  const trail = (p, t, step, keep = 1) => crumbs.forEach((c, i) => { const q = i < 42 * keep && p.back(t, (i + 6) * step); c.show = !!q; if (q) c.position = at(q, 330); });   // sparkles an even distance apart, so they never bunch up
  function dropFrame(s) {                                                         // where the sleigh is during a drop-off
    const d = drop, t = (performance.now() - d.t0) / 1e3, home = t >= d.fly + HOVER, p = home ? d.back : d.out, u = home ? t - d.fly - HOVER : Math.min(t, d.fly), spot = home ? null : d.marks.find(m => u < m.out), k = home && s.phase === 'flying' ? soft((u - p.T + 1.6) / 1.6) : 0, land = !home && t >= d.fly, T = t - d.fly, gone = T - HOVER;
    let here = p.at(u); d.next = p.ahead(u); if (k > 0) { const a = between(here, s, k); d.next = { lat: d.next.lat + a.lat - here.lat, lon: d.next.lon + a.lon - here.lon }; here = a; }   // on Christmas Eve he has moved on a little: slip back into place
    d.look = p.look(u); const turn = ((d.next.lon - here.lon + 540) % 360) - 180; if (Math.abs(turn) > .01) d.east = turn > 0;
    d.state = home ? 'back' : land ? 'land' : spot && u > spot.in ? 'stop' : 'fly'; d.to = spot?.stop || d.c; d.after = home ? null : d.marks[d.marks.indexOf(spot) + 1]?.stop || d.c; d.left = home ? 0 : p.gone(spot ? spot.in : p.T) - p.gone(u); d.climb = soft(1 - u / 2.6) - soft(1 - (p.T - u) / 2.6); d.lift = land ? Math.min(1, T / .5, -gone / .4) : 0; d.rise = home ? 0 : soft((T + 4.6) / 2);
    trail(p, u, km8(home ? .85 : .62), 1 - 1.5 * d.rise); sign(home ? null : d.marks, u);
    gifts.forEach((g, i) => { const g0 = t - d.fly - .5 - i * .42, f = Math.min(1, g0 / 1.5); g.show = d.state === 'land' && g0 > 0; if (!g.show) return; if (team) { g.show = false; return; } const x = (i % 2 ? 1 : -1) * (12 + 13 * Math.ceil(i / 2)); g.position = at(d.c, 30); g.pixelOffset = new C.Cartesian2(x * f + (calm ? 0 : 5 * Math.sin(g0 * 5 + i) * (1 - f)), -66 + 52 * f); });
    d.roof = T < -2.6 ? null : { at: at(d.c, 330), side: d.side, grow: gone > 0 ? Math.max(0, Math.min(1, (1.5 - gone) / .7)) : Math.min(1, (T + 2.6) / 1.1), down: calm ? +land : gone > 0 ? Math.max(0, 1 - gone / 3) : Math.min(1, Math.max(0, 1 + T / DOWN)), leaving: gone > 0, t: land ? T : null };
    return here;
  }

  // ---------- practice flight: before Christmas Eve, plays one real meeting from the plan, sped up, then goes back to now
  let turn = 0; const evening = Math.max(0, plan.hellos.findIndex(h => h.t > plan.start + 15 * 60 * MIN));
  function endPractice(home) { practice.timers.forEach(clearTimeout); practice = null; realClock(); pathT = crumbT = wordT = 0; sign(null); $('banner').hidden = true; $('note').hidden = false; helloOn = null; if (home) { if (view) view.t0 = performance.now(); speak('santa', 'Home again! Cocoa time!', 3200); } else follow('iss'); }
  // He leaves the North Pole, makes two surprise stops, swings in beside the real station's Christmas Eve path, flies along with it while the astronauts wave, and goes home.
  $('practice').onclick = () => {
    if (practice) return endPractice(); stopDrop(); follow('santa'); unlock();
    const h = plan.hellos[(evening + turn++) % plan.hellos.length], FAST = 30, STAY = calm ? 12 : 14, beside = ms => { const a = station(sat, ms); return { lat: a.lat - 2.5, lon: a.lon }; }, t1 = h.t - STAY / 2 * FAST * 1e3, t2 = h.t + STAY / 2 * FAST * 1e3, A = beside(t1), B = beside(t2), r = wideTurn(.74);
    const via = calm ? [] : detour({ lat: 89.9, lon: 0 }, A, seen, Math.random, true), v = groundKm(A, beside(t1 + 1e4)) / 10 * FAST / (2 * Math.PI * r / LAP), wait = 1.3; seen = [...via.map(x => x.name), ...seen].slice(0, 8);
    const out = calm ? null : route({ at: POLE, dirs: facing(POLE, viewLon()), run: r * .3 }, via, { at: A, dirs: [toward(A, beside(t1 + 2e4))], run: r * .7, v }, r, LAP), home = calm ? null : homeward({ at: B, dirs: [toward(B, beside(t2 + 2e4))], run: r * .3, v }, r);
    const a = [...hold(POLE, wait), ...(out ? out.pts : straight(POLE, A, 3))], b = Array.from({ length: STAY * 60 }, (_, i) => vec(beside(t1 + i / 60 * FAST * 1e3))), p = track([...a, ...b, ...(home ? home.pts : straight(B, POLE, 3))], LAP), meet = a.length / 60;
    practice = { h, p, meet, leave: meet + STAY, marks: (out?.marks || []).map(m => ({ stop: m.stop, in: m.in + wait, out: m.out + wait })), t0: performance.now(), timers: [], look: p.look(0) }; setClock(t1 - meet * FAST * 1e3, FAST); pathT = crumbT = wordT = 0;
    const later = (sec, f) => practice.timers.push(setTimeout(f, sec * 1e3)); play.hoho('plain'); speak('santa', 'Up, up and away!', 2400); tour(practice.marks, meet - 1, later); later(meet + STAY - .6, () => speak('santa', 'Bye, astronauts!', 2400)); later(meet + STAY, () => play.bells(4, .5));
  };

  // ---------- every frame, and the slower words
  let helloOn = null, pathT = 0, crumbT = 0, wordT = 0; const jd = new C.JulianDate(); text('of', `of ${plan.hellos.length}`);
  function frame() {
    if (practice && (performance.now() - practice.t0) / 1e3 > practice.p.T + .2) endPractice(true);
    const t = now(), s = santa(plan, t), i = station(sat, t); if (!i) return;
    C.JulianDate.fromDate(new Date(t), jd); w.clock.currentTime = C.JulianDate.clone(jd);
    if (practice) { const d = practice, u = (performance.now() - d.t0) / 1e3; Object.assign(s, d.p.at(u)); d.next = d.p.ahead(u); d.look = d.p.look(u); d.with = u > d.meet - .8 && u < d.leave - .2; d.climb = soft(1 - (u - 1.3) / 2.6) * soft(u) - soft(1 - (d.p.T - u) / 2.6); trail(d.p, u, km8(.74)); sign(d.marks, u); }
    const here = drop ? dropFrame(s) : s, sp = at(here, drop || s.phase === 'flying' ? 330 : 60), ip = new C.Cartesian3(i.x, i.y, i.z); santaB.position = sp; issB.position = ip;
    const ahead = practice ? practice.next : santa(plan, t + MIN), east = drop ? drop.east : ((ahead.lon - s.lon + 540) % 360) - 180 > .02, pose = calm || (!drop && s.phase !== 'flying') ? 0 : Math.floor(performance.now() / 260) % 2; santaB.setImage(`sleigh${pose}${+east}`, SLEIGH[pose][+east]);
    if (Math.abs(t - pathT) > 20e3) { pathT = t; const p = []; for (let m = -12; m <= 78; m += 1.5) { const a = station(sat, t + m * MIN); if (a) p.push(new C.Cartesian3(a.x, a.y, a.z)); } orbitLine.positions = p; }
    if (!trip() && Math.abs(t - crumbT) > 4e3) { crumbT = t; crumbs.forEach((c, k) => { const u = t - (k + 1.5) * 1.6 * MIN; c.show = s.phase === 'flying' && u > plan.start; if (c.show) c.position = at(santa(plan, u), 330 + 14 * Math.sin(u / 7e4)); }); for (const p of pins) { p.b.show = p.s.t <= t; p.d.show = p.s.t > t; } }
    glide(here, i);
    const dist = C.Cartesian3.magnitude(cam.positionWC); gl.lightingFadeOutDistance = dist * .62; gl.lightingFadeInDistance = dist * 1.5; gl.nightFadeOutDistance = dist * .62; gl.nightFadeInDistance = dist * 2.6;   // same night look at every zoom
    const km = groundKm(s, i), side = !drop && s.phase === 'flying' ? Math.max(0, 1 - km / 1500) : 0, apart = Math.max(side, walk ? .7 * Math.min(1, walk.out * 1.6) : 0); santaB.pixelOffset = new C.Cartesian2(0, 40 * side - (drop ? 74 * drop.lift : 0)); issB.pixelOffset = new C.Cartesian2(0, -46 * side);   // meeting: one above the other
    if (team) { const fly = drop ? drop.state !== 'land' : s.phase === 'flying'; team.frame(sp, at(drop ? drop.next : ahead, drop || s.phase === 'flying' ? 330 : 60), { fly, path: !!trip(), side: 18 * apart, climb: fly && trip() ? trip().climb : 0, hi: !!walk && walk.out > .15, rise: drop?.rise || 0, beside: practice ? practice.with : !!walk && walk.out > .15, roof: drop?.roof }); }
    if (craft) { const n = station(sat, t + MIN) || i; craft.frame(ip, new C.Cartesian3(n.x, n.y, n.z), LIFT * apart); }
    if (walk) { walk.frame(ip, LIFT * apart, !drop && s.phase === 'flying' && km < WALK_KM); if (walk.out > .85 && !walked) { walked = true; speak('iss', 'Hi, Santa!'); } if (!walk.out) walked = false; }   // out before the hello, back in after it
    const near = !drop && s.phase === 'flying' && km < HELLO_KM && plan.hellos.find(h => Math.abs(h.t - t) < 8 * MIN) || null;
    if (!drop && near !== helloOn) { helloOn = near; $('banner').hidden = !near; $('note').hidden = !!near; if (near) { text('bannerTitle', 'Space hello!'); const st = document.querySelector('.stamp'); st.classList.remove('hit'); void st.offsetWidth; st.classList.add('hit'); if (ready()) ring(); speak('santa', 'Hello, astronauts!'); } }
    if (near) text('bannerText', `Santa is ${mi(Math.max(km, 1))} miles from the Space Station. Wave!`);
    if (say) { const on = performance.now() < say.until, pos = say.who === 'iss' ? ip : sp, p = on && C.SceneTransforms.worldToWindowCoordinates(sc, pos), vis = p && new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, cam.positionWC).isPointVisible(pos), b = $('bubble'); b.hidden = !vis; if (vis) { text('bubble', say.words); const low = side > .1 && say.who === 'santa', m = say.who === 'santa' && team?.mouth, y = m ? Math.max(4, p.y - m.y - b.offsetHeight) : low ? p.y + (team ? 56 : 78) : p.y - 92 - (say.who === 'iss' ? (craft ? LIFT : 46) * apart : 0) - (drop && say.who === 'santa' ? 74 * drop.lift : 0), floor = $('banner').hidden ? 1e4 : $('banner').getBoundingClientRect().top - sc.canvas.getBoundingClientRect().top - b.offsetHeight - 6; b.style.transform = `translate(${Math.max(6, Math.min(sc.canvas.clientWidth - b.offsetWidth - 6, p.x + (m ? m.x : 0) - b.offsetWidth / 2))}px,${Math.min(y, floor)}px)`; } if (!on) { say = null; b.hidden = true; } }
    if (performance.now() - wordT > 400) { wordT = performance.now(); words(t, s, i); }
  }
  function words(t, s, i) {
    const hour = new Date(t).getHours(), eve = s.phase === 'flying' && (hour >= 19 || hour < 5) && t > plan.start + 6 * 60 * MIN, next = plan.hellos.find(h => h.t > t), isNow = !moved || Math.abs(t - Date.now()) < 5e3;
    text('count', String(plan.hellos.filter(h => h.t - 2.5 * MIN <= t).length));
    text('i1', `Flying over ${placeName(i)}`); text('i2', `${mi(i.kms * 3600)} miles an hour, ${mi(i.km)} miles up`);
    $('practice').hidden = !practice && s.phase !== 'before'; text('practice', practice ? 'Stop the practice flight' : 'Watch a practice flight');
    if (s.phase === 'before') { text('s1', 'Packing the sleigh'); text('s2', `Takes off in ${wait(plan.start - t)}`); text('note', 'The Space Station is up there right now. Does your tracker match?'); }
    else if (s.phase === 'after') { text('s1', 'Home at the North Pole'); text('s2', `${plan.stops.length} stops, all done`); text('note', 'Merry Christmas! Santa and the reindeer are having cocoa.'); }
    else { text('s1', s.next.kind === 'hello' ? 'Off to meet the Space Station!' : s.next.kind === 'pole' ? 'Flying home' : `Next stop: ${s.next.name}`); text('s2', next ? `Next space hello in ${wait(next.t - t)}` : 'All the space hellos are done'); text('note', eve ? "Santa only stops when you're asleep. Sweet dreams!" : isNow ? 'Check your ISS Tracker 2. It shows the same Space Station!' : 'This is where the Space Station will be on Christmas Eve.'); }
    if (drop) { const n = drop.c.name, b = drop.to.name, f = drop.state === 'fly'; text('s1', drop.state === 'stop' ? `Quick stop: ${b}` : f ? `Flying to ${b}` : drop.state === 'land' ? `On a roof in ${n}` : 'Back to work'); text('s2', drop.state === 'stop' ? `Next: ${drop.after.name}` : f ? drop.to === drop.c ? `${mi(drop.left)} miles to go` : `On the way to ${n}` : drop.state === 'land' ? 'Down the chimney he goes!' : 'Presents delivered'); }
    if (practice) {
      const d = practice, u = (performance.now() - d.t0) / 1e3, m = d.marks.find(m => u < m.out), at = m && u > m.in, more = m && d.marks[d.marks.indexOf(m) + 1]; text('note', "Santa's practice flight! This is where the Space Station will be on Christmas Eve.");
      text('s1', at ? `Quick stop: ${m.stop.name}` : m ? `Flying to ${m.stop.name}` : u < d.meet ? 'Off to meet the Space Station!' : u < d.leave ? 'Flying with the Space Station' : 'Flying home'); text('s2', u < d.meet ? m ? `Next: ${at ? more ? more.stop.name : 'the Space Station' : more ? more.stop.name : 'the Space Station'}` : `${mi(d.p.gone(d.meet) - d.p.gone(u))} miles to go` : u < d.leave ? 'Wave to the astronauts!' : 'Time for cocoa');
    }
    if (PREVIEW) text('clock', new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
  }
  sc.preRender.addEventListener(frame);

  const s0 = santa(plan, now()), i0 = station(sat, now()), first = s0.phase === 'flying' ? s0 : i0;
  cam.setView({ destination: C.Cartesian3.fromDegrees(first.lon, Math.max(-52, Math.min(58, first.lat)), heights().santa * 1.5) }); follow(s0.phase === 'flying' ? 'santa' : 'iss');
  setInterval(async () => { const o = await getOrbit(); if (o.live) Object.assign(sat, o.sat); }, 6 * 3600e3);
  document.documentElement.dataset.ready = live ? 'live' : 'saved'; try { sessionStorage.removeItem('again'); } catch {} setTimeout(() => $('loading').classList.add('gone'), 700);
}
start().catch(e => { console.error(e); $('loading').innerHTML = '<p>The 3D Earth can\'t open on this device. Try a newer phone, tablet or computer.</p>'; });
