// Sleigh bells, hooves on the roof and Santa's voice, the same ones the LUNARA moon lamp plays.
// The bells and hooves are made in the browser; the voice is a CC0 recording by Bollenator (freesound.org, sound 325180).
let ac = null, outNode = null, voiceEnd = 0, clipWait = null;
function bus() { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); outNode = ac.createGain(); outNode.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); return ac; }
export const ready = () => !!ac;
export function unlock() { try { bus(); clip(); } catch {} }   // call from a tap or a key press
function noise(a, sec) { var b = a.createBuffer(1, Math.ceil(a.sampleRate * sec), a.sampleRate), d = b.getChannelData(0), i; for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; var s = a.createBufferSource(); s.buffer = b; return s; }
function kicks(g, hits, t0, top, tau, vol) {
  var v = 0, tp = t0, j; g.gain.setValueAtTime(0, t0);
  for (j = 0; j < hits.length; j++) {
    v = Math.min(top * 1.6, v * Math.exp(-(hits[j][0] - tp) / tau) + top * hits[j][1]); tp = hits[j][0] + 0.004;
    g.gain.setTargetAtTime(v * vol, hits[j][0], 0.001); g.gain.setTargetAtTime(0, tp, tau);
  }
}
var BELLS = [[2900, 45, 1.2], [3085, 35, 0.82], [3350, 8, 0.1], [5830, 25, 0.24], [6858, 25, 0.3],
             [9932, 40, 0.85], [10160, 30, 0.5], [10427, 40, 1.05], [10700, 30, 0.55], [10980, 40, 0.85], [11250, 30, 0.5],
             [11536, 40, 1], [11800, 30, 0.5], [12060, 40, 0.75], [12300, 30, 0.45], [12505, 40, 0.75]];
var TAILS = [[2988, 0.5], [10427, 1], [11536, 0.9], [12505, 0.5]];
var SHAKE = [[0, 1], [0.05, 0.5], [0.11, 0.7], [0.19, 0.4], [0.27, 0.55]];
function sleighBells(dur, vol, delay, gap) {
  var a = bus(); if (!a) return 0; var t0 = a.currentTime + 0.03 + (delay || 0), t = t0, strikes = [], i, j, c;
  while (t < t0 + dur) {
    var swell = Math.min(1, 0.45 + (t - t0) / 0.5);
    for (j = 0; j < SHAKE.length; j++) strikes.push([Math.max(t0 + 0.001, t + SHAKE[j][0] + (Math.random() - 0.5) * 0.03), SHAKE[j][1] * swell * (0.4 + 1.1 * Math.random())]);
    t += (gap || 0.36) + (Math.random() - 0.5) * 0.03;
  }
  strikes.sort(function (p, q) { return p[0] - q[0]; });
  var end = t0 + dur + 1.6, some = function (odds) { return strikes.filter(function () { return Math.random() < odds; }).map(function (s) { return [s[0] + Math.random() * 0.012, s[1]]; }); };
  for (c = 0; c < 2; c++) {
    var ns = noise(a, 2), env = a.createGain(); ns.loop = true; kicks(env, some(0.75), t0, 0.8, 0.1, vol);
    ns.connect(env);
    for (i = c; i < BELLS.length; i += 2) {
      var bp = a.createBiquadFilter(), b2 = a.createBiquadFilter(), bg = a.createGain(), f = BELLS[i][0] * (1 + (Math.random() - 0.5) * 0.01);
      bp.type = b2.type = 'bandpass'; bp.frequency.value = b2.frequency.value = f; bp.Q.value = b2.Q.value = BELLS[i][1]; bg.gain.value = BELLS[i][2];
      env.connect(bp); bp.connect(b2); b2.connect(bg); bg.connect(outNode);
    }
    ns.start(t0); ns.stop(end);
  }
  for (i = 0; i < TAILS.length; i++) {
    var o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = TAILS[i][0];
    kicks(g, some(0.5), t0, 0.003 * TAILS[i][1], 0.25, vol); o.connect(g); g.connect(outNode); o.start(t0); o.stop(end);
  }
  return (delay || 0) + dur + 1.6;
}
var HOOF_ENV = [[0, -10], [0.3, -13], [0.6, -10], [0.9, -8], [1.3, -4], [1.7, 0], [1.95, 0], [2.2, -5], [2.5, -9], [2.9, -15],
                [3.3, -16], [3.6, -23], [3.9, -32], [4.6, -41], [5.3, -52]];
var HOOF_VOICES = [['lowpass', 130, 0.8, 0.85, 0.04, 0.6, 0], ['bandpass', 190, 1.2, 1.3, 0.03, 0.7, 0], ['bandpass', 320, 1.4, 1.0, 0.024, 0.6, 0],
                   ['bandpass', 900, 0.8, 0.7, 0.014, 0.5, 1.5], ['highpass', 2500, 0.7, 0.11, 0.006, 0.5, 1.5]];
var HOOF_RING = [54, 97, 151, 194, 269];
function hoofLevel(t) {
  var i = 1; while (i < HOOF_ENV.length - 1 && HOOF_ENV[i][0] < t) i++;
  var p = HOOF_ENV[i - 1], q = HOOF_ENV[i], k = Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0])));
  return Math.pow(10, (p[1] + (q[1] - p[1]) * k) / 20);
}
function herd(vol) {
  var a = bus(); if (!a) return 0; var t0 = a.currentTime + 0.05, hits = [], t = 0.02, i, end = t0 + 5.5;
  while (t < 5.2) { hits.push([t0 + t, hoofLevel(t) * (0.5 + Math.random())]); t += 0.055 + Math.random() * 0.07; }
  var some = function (odds, early) { return hits.filter(function () { return Math.random() < odds; }).map(function (h) { return [h[0] + Math.random() * 0.01, h[1] * (1 + (early || 0) * Math.exp(-(h[0] - t0) / 0.5))]; }); };
  for (i = 0; i < HOOF_VOICES.length; i++) {
    var v = HOOF_VOICES[i], ns = noise(a, 2), f = a.createBiquadFilter(), g = a.createGain(); ns.loop = true;
    f.type = v[0]; f.frequency.value = v[1]; f.Q.value = v[2]; kicks(g, some(v[5], v[6]), t0, v[3], v[4], vol);
    ns.connect(f); f.connect(g); g.connect(outNode); ns.start(t0); ns.stop(end);
  }
  for (i = 0; i < HOOF_RING.length; i++) {
    var o = a.createOscillator(), og = a.createGain(); o.type = 'sine'; o.frequency.value = HOOF_RING[i];
    kicks(og, some(0.3), t0, 0.1, 0.05, vol); o.connect(og); og.connect(outNode); o.start(t0); o.stop(end);
  }
  [['lowpass', 260, 0.7, 0.65], ['bandpass', 1100, 0.5, 0.16]].forEach(function (b) {
    var bed = noise(a, 2), bf = a.createBiquadFilter(), bg = a.createGain(), k; bed.loop = true; bf.type = b[0]; bf.frequency.value = b[1]; bf.Q.value = b[2];
    bg.gain.setValueAtTime(0, t0); for (k = 0; k < HOOF_ENV.length; k++) bg.gain.linearRampToValueAtTime(b[3] * vol * Math.pow(10, HOOF_ENV[k][1] / 20), t0 + HOOF_ENV[k][0] + 0.03);
    bed.connect(bf); bf.connect(bg); bg.connect(outNode); bed.start(t0); bed.stop(end);
  });
  sleighBells(1.2, 0.52 * vol, 0.7, 0.27);
  return 3.1;
}
function knocks(vol, delay, n) {
  var a = bus(); if (!a) return 0; var t = a.currentTime + 0.05 + (delay || 0), t0 = t, i;
  for (i = 0; i < n; i++) {
    var ns = noise(a, 0.12), lp = a.createBiquadFilter(), g = a.createGain(), pan = a.createStereoPanner ? a.createStereoPanner() : null, v = 0.5 * vol * (i % 2 ? 0.6 : 1) * (0.8 + Math.random() * 0.4);
    lp.type = 'lowpass'; lp.frequency.value = 260 + Math.random() * 120; lp.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    ns.connect(lp); lp.connect(g);
    if (pan) { pan.pan.value = -0.5 + i / Math.max(1, n - 1); g.connect(pan); pan.connect(outNode); } else g.connect(outNode);
    ns.start(t); ns.stop(t + 0.13);
    var o = a.createOscillator(), og = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.08);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(v * 0.7, t + 0.005); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og); og.connect(outNode); o.start(t); o.stop(t + 0.12);
    t += i % 2 ? 0.3 + Math.random() * 0.16 : 0.13 + Math.random() * 0.04;
  }
  return (delay || 0) + t - t0;
}
function hooves(vol) { herd(0.6 * vol); knocks(vol, 0, 9); return 3.1; }
function clip() { return clipWait ||= fetch('audio/hoho-merry.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => bus().decodeAudioData(b, ok, no))).catch(e => { clipWait = null; throw e; }); }
// 'merry' is the whole recording ("Ho ho ho! Merry Christmas!"); otherwise it stops after the three ho's
function hoho(which, vol = 1) {
  const a = bus(); if (a.currentTime < voiceEnd) return; const whole = which === 'merry', len = whole ? 3.75 : 1.5; voiceEnd = a.currentTime + len;
  clip().then(buf => { const s = a.createBufferSource(), g = a.createGain(), t = a.currentTime; s.buffer = buf; g.gain.setValueAtTime(vol, t); s.connect(g); g.connect(outNode); s.start(t); voiceEnd = t + len; if (!whole) { g.gain.setValueAtTime(vol, t + len - .15); g.gain.linearRampToValueAtTime(0, t + len); s.stop(t + len + .02); } }).catch(() => { voiceEnd = 0; });
}
const safe = f => (...a) => { try { return f(...a); } catch {} };
export const play = { bells: safe((sec = 1.5, vol = .7) => sleighBells(sec, vol)), hooves: safe(() => hooves(1)), hoho: safe(hoho) };
