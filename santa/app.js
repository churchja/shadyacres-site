import { flightPlan, orbit, station, santa, groundKm, placeName, SPARE_ORBIT } from './flight.js';
import { CREW } from './crew.js';
const C = window.Cesium, $ = i => document.getElementById(i), q = new URLSearchParams(location.search), PREVIEW = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, MIN = 60e3, HELLO_KM = 1300;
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

// ---------- words
const mi = km => Math.round(km * .621371).toLocaleString('en-US');
function wait(ms) { const m = Math.max(0, Math.round(ms / MIN)), h = Math.floor(m / 60), d = Math.floor(h / 24), s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; return d ? `${s(d, 'day')} ${s(h % 24, 'hour')}` : h ? `${s(h, 'hour')} ${s(m % 60, 'minute')}` : m ? s(m, 'minute') : 'less than a minute'; }
const text = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };

// ---------- bells, made in the browser (only after a tap)
let audio;
function ring() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); const out = audio.createGain(); out.gain.value = .16; out.connect(audio.destination);
    [0, .16, .32, .56, .72, .88].forEach((d, i) => [2489, 3322, 4186, 5274].forEach((f, k) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d; o.frequency.value = f * (1 + (i % 3) * .006); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 / (k + 1), t + .004); g.gain.exponentialRampToValueAtTime(.001, t + .28 + .1 * (3 - k)); o.connect(g).connect(out); o.start(t); o.stop(t + .7); })); } catch {}
}
let say = null; const speak = (who, words, ms = 2600) => { say = { who, words, until: performance.now() + ms }; };

async function start() {
  const { sat, live } = await getOrbit(), d = new Date(), plan = flightPlan(d.getFullYear(), sat);
  C.Ion.defaultAccessToken = ''; // no online map service
  const w = new C.CesiumWidget('globe', { baseLayer: false, creditContainer: 'credits', msaaSamples: 4, shouldAnimate: false, scene3DOnly: true });
  w.targetFrameRate = 40; w.resolutionScale = Math.min(devicePixelRatio || 1, 2) / (devicePixelRatio || 1); w.useBrowserRecommendedResolution = false;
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

  // ---------- camera: glides after whoever is picked; a drag hands it to the child
  let mode = 'free', view = null;
  const wide = () => { const r = sc.canvas.clientWidth / sc.canvas.clientHeight; return r < 1 ? 1.95 / Math.max(r, .42) ** .72 : 1.5; };
  const heights = () => ({ santa: 7.6e6 * wide(), iss: 7.6e6 * wide(), earth: 1.32e7 * wide() });
  function follow(m) { mode = m; for (const [id, k] of [['santaCard', 'santa'], ['issCard', 'iss'], ['earthBtn', 'earth']]) $(id).setAttribute('aria-pressed', String(k === m)); if (m !== 'free') { const c = cam.positionCartographic; view = { d: C.Cartesian3.normalize(cam.positionWC, new C.Cartesian3()), h: c.height }; } }
  function glide(s, i) {
    if (mode === 'free') return; const t = mode === 'iss' ? i : s, lat = mode === 'earth' ? t.lat * .5 : Math.max(-60, Math.min(82, t.lat));
    const want = C.Cartesian3.normalize(C.Cartesian3.fromDegrees(t.lon, lat, 0), new C.Cartesian3()), k = calm || speed > 100 ? 1 : .07, H = heights()[mode];
    if (C.Cartesian3.dot(view.d, want) < -.98) view.d.z += .3;                       // opposite side: go round, not through
    C.Cartesian3.normalize(C.Cartesian3.lerp(view.d, want, k, view.d), view.d); view.h += (H - view.h) * k;
    const g = C.Cartographic.fromCartesian(C.Cartesian3.multiplyByScalar(view.d, 6.4e6, new C.Cartesian3()));
    cam.setView({ destination: C.Cartesian3.fromRadians(g.longitude, g.latitude, view.h) });
    const H1 = sc.canvas.clientHeight, up = $('deck').offsetHeight - (sc.canvas.clientWidth < 700 && H1 > 640 ? 130 : 0); cam.lookDown(Math.atan(up / H1 * Math.tan(cam.frustum.fovy / 2)));   // centre him above the cards
  }
  for (const e of ['pointerdown', 'wheel']) sc.canvas.addEventListener(e, () => mode !== 'free' && follow('free'), { passive: true });
  new C.ScreenSpaceEventHandler(sc.canvas).setInputAction(e => { const p = sc.pick(e.position); if (p?.id === 'santa') { follow('santa'); ring(); speak('santa', 'Ho ho ho!'); tapSanta(); } if (p?.id === 'iss') { follow('iss'); speak('iss', 'Hello, Earth!'); } }, C.ScreenSpaceEventType.LEFT_CLICK);
  $('santaCard').onclick = () => { follow('santa'); tapSanta(); }; $('issCard').onclick = () => follow('iss'); $('earthBtn').onclick = () => follow('earth');
  $('bells').onclick = () => { ring(); speak('santa', 'Ho ho ho!'); };

  // ---------- the secret: type SANTA, or tap Santa five times (one tap for each letter). It opens the crew check-in.
  // The names are typed by the crew and kept on this device only. They are not in this page and are never sent anywhere.
  const saved = () => { try { return localStorage.crewNames || ''; } catch { return ''; } }, box = $('checkin'); let shown = false, taps = 0, tapT = 0, typed = '';
  function greet(names) { shown = true; text('crew', names); follow('santa'); ring(); speak('santa', `Ho ho ho! Hi, ${names}!`, 6000); }
  function secret() { if (box.open) return; const n = saved(); if (n && !shown) return greet(n); $('names').value = n; box.showModal(); $('names').focus(); }
  function tapSanta() { const t = performance.now(); taps = t - tapT < 1300 ? taps + 1 : 1; tapT = t; if (taps > 1) speak('santa', 'SANTA'.slice(0, taps).split('').join(' '), 1500); if (taps === 5) { taps = 0; secret(); } }
  addEventListener('keydown', e => { if (box.open || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return; typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'santa') { typed = ''; e.preventDefault(); secret(); } });
  $('notNow').onclick = () => box.close('no');
  box.addEventListener('close', () => { if (box.returnValue !== 'ok') return; box.returnValue = ''; const n = $('names').value.trim().replace(/\s+/g, ' '); try { n ? localStorage.crewNames = n : localStorage.removeItem('crewNames'); } catch {} if (n) greet(n); else { shown = false; text('crew', CREW); } });

  // ---------- practice flight: before Christmas Eve, plays one real meeting from the plan, sped up, then goes back to now
  let turn = 0; const evening = Math.max(0, plan.hellos.findIndex(h => h.t > plan.start + 15 * 60 * MIN));
  function endPractice() { practice = null; realClock(); pathT = crumbT = wordT = 0; follow('iss'); }
  $('practice').onclick = () => { if (practice) return endPractice(); practice = plan.hellos[(evening + turn++) % plan.hellos.length]; setClock(practice.t - 11 * MIN, 30); pathT = crumbT = wordT = 0; ring(); follow('santa'); };

  // ---------- every frame, and the slower words
  let helloOn = null, pathT = 0, crumbT = 0, wordT = 0; const jd = new C.JulianDate(); text('of', `of ${plan.hellos.length}`);
  function frame() {
    if (practice && now() > practice.t + 7 * MIN) endPractice();
    const t = now(), s = santa(plan, t), i = station(sat, t); if (!i) return;
    C.JulianDate.fromDate(new Date(t), jd); w.clock.currentTime = C.JulianDate.clone(jd);
    const sp = at(s, s.phase === 'flying' ? 330 : 60), ip = new C.Cartesian3(i.x, i.y, i.z); santaB.position = sp; issB.position = ip;
    const ahead = santa(plan, t + MIN), east = ((ahead.lon - s.lon + 540) % 360) - 180 > .02, pose = calm || s.phase !== 'flying' ? 0 : Math.floor(performance.now() / 260) % 2; santaB.setImage(`sleigh${pose}${+east}`, SLEIGH[pose][+east]);
    if (Math.abs(t - pathT) > 20e3) { pathT = t; const p = []; for (let m = -12; m <= 78; m += 1.5) { const a = station(sat, t + m * MIN); if (a) p.push(new C.Cartesian3(a.x, a.y, a.z)); } orbitLine.positions = p; }
    if (Math.abs(t - crumbT) > 4e3) { crumbT = t; crumbs.forEach((c, k) => { const u = t - (k + 1.5) * 1.6 * MIN; c.show = s.phase === 'flying' && u > plan.start; if (c.show) c.position = at(santa(plan, u), 330 + 14 * Math.sin(u / 7e4)); }); for (const p of pins) { p.b.show = p.s.t <= t; p.d.show = p.s.t > t; } }
    glide(s, i);
    const dist = C.Cartesian3.magnitude(cam.positionWC); gl.lightingFadeOutDistance = dist * .62; gl.lightingFadeInDistance = dist * 1.5; gl.nightFadeOutDistance = dist * .62; gl.nightFadeInDistance = dist * 2.6;   // same night look at every zoom
    const km = groundKm(s, i), side = s.phase === 'flying' ? Math.max(0, 1 - km / 1500) : 0; santaB.pixelOffset = new C.Cartesian2(0, 40 * side); issB.pixelOffset = new C.Cartesian2(0, -46 * side);   // meeting: one above the other
    const near = s.phase === 'flying' && km < HELLO_KM && plan.hellos.find(h => Math.abs(h.t - t) < 8 * MIN) || null;
    if (near !== helloOn) { helloOn = near; $('banner').hidden = !near; $('note').hidden = !!near; if (near) { const st = document.querySelector('.stamp'); st.classList.remove('hit'); void st.offsetWidth; st.classList.add('hit'); if (audio) ring(); speak('santa', 'Hello, astronauts!'); } }
    if (near) text('bannerText', `Santa is ${mi(Math.max(km, 1))} miles from the Space Station. Wave!`);
    if (say) { const on = performance.now() < say.until, pos = say.who === 'iss' ? ip : sp, p = on && C.SceneTransforms.worldToWindowCoordinates(sc, pos), vis = p && new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, cam.positionWC).isPointVisible(pos), b = $('bubble'); b.hidden = !vis; if (vis) { text('bubble', say.words); b.style.transform = `translate(${Math.max(6, Math.min(sc.canvas.clientWidth - b.offsetWidth - 6, p.x - b.offsetWidth / 2))}px,${p.y + (side > .1 && say.who === 'santa' ? 78 : -92)}px)`; } if (!on) { say = null; b.hidden = true; } }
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
    if (practice) text('note', "Santa's practice flight! This is where the Space Station will be on Christmas Eve.");
    if (PREVIEW) text('clock', new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
  }
  sc.preRender.addEventListener(frame);

  const s0 = santa(plan, now()), i0 = station(sat, now()), first = s0.phase === 'flying' ? s0 : i0;
  cam.setView({ destination: C.Cartesian3.fromDegrees(first.lon, Math.max(-52, Math.min(58, first.lat)), heights().santa * 1.5) }); follow(s0.phase === 'flying' ? 'santa' : 'iss');
  setInterval(async () => { const o = await getOrbit(); if (o.live) Object.assign(sat, o.sat); }, 6 * 3600e3);
  document.documentElement.dataset.ready = live ? 'live' : 'saved'; try { sessionStorage.removeItem('again'); } catch {} setTimeout(() => $('loading').classList.add('gone'), 700);
}
start().catch(e => { console.error(e); $('loading').innerHTML = '<p>The 3D Earth can\'t open on this device. Try a newer phone, tablet or computer.</p>'; });
