// Santa art for the LUNARA OLED, drawn in the astronaut's sticker style but in pure white-on-black
// (the SSD1306 has no colours). Shapes are SVG path strings drawn with Path2D, so the same code runs
// in the design canvas and in the local preview. ART[v](pose) -> {w, h, ops}; pose 0 = reach, 1 = gather.
var INK = '#0d1829', PAL = { W: '#f7f5f4', R: '#e5372c', G: '#b9b9bb' }, OUT = 5, MONO = false;   // MONO: skip app-only details
function circle(cx, cy, r) { return 'M' + (cx - r) + ',' + cy + ' a' + r + ',' + r + ' 0 1,0 ' + (2 * r) + ',0 a' + r + ',' + r + ' 0 1,0 ' + (-2 * r) + ',0 Z'; }
function ell(cx, cy, rx, ry) { return 'M' + (cx - rx) + ',' + cy + ' a' + rx + ',' + ry + ' 0 1,0 ' + (2 * rx) + ',0 a' + rx + ',' + ry + ' 0 1,0 ' + (-2 * rx) + ',0 Z'; }
function rrect(x, y, w, h, r) { return 'M' + (x + r) + ',' + y + ' h' + (w - 2 * r) + ' a' + r + ',' + r + ' 0 0 1 ' + r + ',' + r + ' v' + (h - 2 * r) + ' a' + r + ',' + r + ' 0 0 1 ' + (-r) + ',' + r + ' h' + (-(w - 2 * r)) + ' a' + r + ',' + r + ' 0 0 1 ' + (-r) + ',' + (-r) + ' v' + (-(h - 2 * r)) + ' a' + r + ',' + r + ' 0 0 1 ' + r + ',' + (-r) + ' Z'; }
function P(pts) { return 'M' + pts.map(function (q) { return q[0] + ',' + q[1]; }).join(' L'); }
// op kinds: ['fill', d, key] shape in PAL[key] (W white, R red, G grey) with an ink outline · ['ink', d] solid ink
// · ['limb', d, w, key] fat rounded stroke with an ink outline · ['line', d, w] ink detail line
// · ['thread', d, w] thin white stroke, no outline.  halo > 0 first lays the white sticker border under everything.
function drawOps(g, ops, halo) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  var i, o, p;
  if (halo) for (i = 0; i < ops.length; i++) {
    o = ops[i]; p = new Path2D(o[1]); g.strokeStyle = PAL.W; g.fillStyle = PAL.W;
    if (o[0] === 'fill' || o[0] === 'ink') { g.lineWidth = OUT + 2 * halo; g.stroke(p); g.fill(p); }
    else { g.lineWidth = (o[2] || 4) + 2 * OUT + 2 * halo; g.stroke(p); }
  }
  for (i = 0; i < ops.length; i++) {
    o = ops[i]; if (MONO && o[o.length - 1] === 'app') continue; p = new Path2D(o[1]);
    if (o[0] === 'fill') { g.fillStyle = PAL[o[2] || 'W']; g.fill(p); g.strokeStyle = INK; g.lineWidth = OUT; g.stroke(p); }
    else if (o[0] === 'ink') { g.fillStyle = INK; g.fill(p); }
    else if (o[0] === 'limb') { g.strokeStyle = INK; g.lineWidth = o[2] + 2 * OUT; g.stroke(p); g.strokeStyle = PAL[o[3] || 'W']; g.lineWidth = o[2]; g.stroke(p); }
    else if (o[0] === 'line') { g.strokeStyle = INK; g.lineWidth = o[2]; g.stroke(p); }
    else if (o[0] === 'thread') { g.strokeStyle = PAL.W; g.lineWidth = o[2]; g.stroke(p); }
  }
}

// ------------------------------------------------------------------ shared pieces
// Santa's head, beard and hat, facing us. (cx, cy) = centre of the face; hat tip flops to the right (he flies left).
function santaHead(cx, cy, r) {
  var o = [], k = r / 31;
  o.push(['fill', 'M' + (cx - 30 * k) + ',' + (cy + 10 * k) + ' Q' + (cx - 38 * k) + ',' + (cy + 62 * k) + ' ' + cx + ',' + (cy + 70 * k) + ' Q' + (cx + 38 * k) + ',' + (cy + 62 * k) + ' ' + (cx + 30 * k) + ',' + (cy + 10 * k) + ' Z']);   // beard
  o.push(['fill', circle(cx, cy, r)]);                                                                       // face
  o.push(['fill', 'M' + (cx - 28 * k) + ',' + (cy - 18 * k) + ' Q' + (cx - 14 * k) + ',' + (cy - 76 * k) + ' ' + (cx + 50 * k) + ',' + (cy - 54 * k) + ' Q' + (cx + 32 * k) + ',' + (cy - 46 * k) + ' ' + (cx + 28 * k) + ',' + (cy - 18 * k) + ' Z', 'R']);   // hat
  o.push(['fill', circle(cx + 54 * k, cy - 52 * k, 12 * k)]);                                                // pompom
  o.push(['fill', rrect(cx - 36 * k, cy - 28 * k, 72 * k, 18 * k, 9 * k)]);                                  // fur band
  o.push(['ink', ell(cx - 12 * k, cy + 3 * k, 4.5 * k, 7 * k)], ['ink', ell(cx + 12 * k, cy + 3 * k, 4.5 * k, 7 * k)]);   // eyes
  o.push(['fill', circle(cx - 21 * k, cy + 14 * k, 5 * k), 'R', 'app'], ['fill', circle(cx + 21 * k, cy + 14 * k, 5 * k), 'R', 'app']); // cheeks (app only)
  o.push(['fill', ell(cx - 11 * k, cy + 24 * k, 13 * k, 8 * k)], ['fill', ell(cx + 11 * k, cy + 24 * k, 13 * k, 8 * k)]); // moustache
  o.push(['fill', circle(cx, cy + 16 * k, 7 * k), 'R', 'app']);                                              // nose (app only)
  return o;
}

// ------------------------------------------------------------------ Version A: side-on team (flying left)
function deerSide(x, y, reach) {
  var o = [];
  if (!reach) y -= 6;
  var legs = reach
    ? [[[x + 30, y + 10], [x + 54, y + 26], [x + 78, y + 22]], [[x - 26, y + 12], [x - 50, y + 30], [x - 72, y + 32]],
       [[x + 36, y + 6], [x + 62, y + 14], [x + 84, y + 6]], [[x - 18, y + 14], [x - 38, y + 38], [x - 60, y + 44]]]
    : [[[x + 26, y + 12], [x + 18, y + 48]], [[x - 28, y + 12], [x - 20, y + 48]],
       [[x + 38, y + 10], [x + 36, y + 52]], [[x - 16, y + 14], [x - 4, y + 52]]];
  for (var i = 0; i < 4; i++) o.push(['limb', P(legs[i]), 12, 'G']);
  o.push(['fill', ell(x + 46, y - 16, 10, 7), 'W']);                                                          // tail
  o.push(['fill', 'M' + (x - 44) + ',' + (y - 2) + ' L' + (x - 70) + ',' + (y - 44) + ' L' + (x - 34) + ',' + (y - 58) + ' L' + (x - 8) + ',' + (y - 20) + ' Z', 'G']);   // neck
  o.push(['fill', rrect(x - 46, y - 24, 92, 46, 23), 'G']);                                                   // body
  o.push(['limb', 'M' + (x - 44) + ',' + (y - 8) + ' Q' + (x - 30) + ',' + (y - 16) + ' ' + (x - 14) + ',' + (y - 30), 7, 'R']);   // collar
  o.push(['fill', circle(x - 34, y - 6, 7)]);                                                                 // bell
  // far antler, then near antler
  o.push(['limb', 'M' + (x - 74) + ',' + (y - 80) + ' Q' + (x - 82) + ',' + (y - 100) + ' ' + (x - 76) + ',' + (y - 116) + ' M' + (x - 80) + ',' + (y - 100) + ' L' + (x - 94) + ',' + (y - 106), 7]);
  o.push(['limb', 'M' + (x - 50) + ',' + (y - 82) + ' Q' + (x - 50) + ',' + (y - 108) + ' ' + (x - 34) + ',' + (y - 124) + ' M' + (x - 49) + ',' + (y - 100) + ' L' + (x - 64) + ',' + (y - 112) + ' M' + (x - 43) + ',' + (y - 114) + ' L' + (x - 52) + ',' + (y - 130), 8]);
  o.push(['fill', ell(x - 34, y - 78, 8, 13), 'G']);                                                          // ear
  o.push(['fill', circle(x - 58, y - 56, 29), 'G']);                                                          // head
  o.push(['fill', rrect(x - 102, y - 60, 48, 30, 15)]);                                                       // muzzle
  o.push(['ink', circle(x - 96, y - 50, 8)]);                                                                 // nose
  o.push(['ink', ell(x - 64, y - 64, 5, 7.5)]);                                                               // eye
  o.push(['line', 'M' + (x - 88) + ',' + (y - 38) + ' Q' + (x - 78) + ',' + (y - 33) + ' ' + (x - 68) + ',' + (y - 38), 4]);   // smile
  return o;
}
function versionA(pose) {
  var reach = pose === 0, o = [];
  o.push(['thread', 'M196,116 L246,118 M338,118 Q372,106 402,112', 4]);                                       // reins
  o = o.concat(deerSide(124, 136, reach));
  o = o.concat(deerSide(270, 136, !reach));
  o.push(['fill', 'M486,112 Q474,62 510,52 L506,40 L530,38 L528,52 Q566,62 556,112 Z', 'G']);                 // sack
  o.push(['line', 'M508,53 L528,53', 5]);
  o.push(['fill', rrect(400, 86, 76, 60, 26), 'R']);                                                          // coat
  o.push(['limb', 'M344,196 Q322,196 324,178 Q326,164 340,166 M344,196 L546,196 Q566,196 566,180', 9, 'G']);  // runner
  o.push(['limb', 'M388,172 L388,196 M520,172 L520,196', 8, 'G']);                                            // struts
  o.push(['fill', 'M366,172 Q344,150 352,122 Q358,98 380,104 Q396,110 388,126 Q384,134 394,134 L500,134 Q514,134 520,116 Q530,84 562,80 Q574,80 572,94 L566,150 Q562,172 540,172 Z', 'R']);   // sleigh
  o.push(['thread', 'M398,152 L548,152', 5]);                                                                 // trim
  o = o.concat(santaHead(438, 52, 31));
  var arm = reach ? [[410, 104], [386, 80], [380, 50]] : [[410, 104], [382, 88], [366, 64]];
  o.push(['limb', P(arm), 15, 'R']);
  o.push(['fill', circle(arm[2][0], arm[2][1] - 4, 13)]);                                                     // mitten
  return { w: 600, h: 238, ox: 8, oy: 34, ops: o };
}

// ------------------------------------------------------------------ Version B: head-on, coming at you
function deerFront(x, y, leftUp) {
  var o = [];
  var up = function (s) { return [[x + s * 18, y + 40], [x + s * 30, y + 58], [x + s * 16, y + 72]]; };
  var down = function (s) { return [[x + s * 18, y + 40], [x + s * 20, y + 92]]; };
  o.push(['limb', P(leftUp ? up(-1) : down(-1)), 14, 'G'], ['limb', P(leftUp ? down(1) : up(1)), 14, 'G']);
  o.push(['fill', rrect(x - 34, y - 6, 68, 62, 28), 'G']);                                                    // chest
  o.push(['fill', ell(x, y + 30, 18, 20)]);                                                                   // belly
  o.push(['limb', 'M' + (x - 16) + ',' + (y - 60) + ' Q' + (x - 22) + ',' + (y - 90) + ' ' + (x - 40) + ',' + (y - 106) + ' M' + (x - 24) + ',' + (y - 84) + ' L' + (x - 46) + ',' + (y - 80) + ' M' + (x - 33) + ',' + (y - 100) + ' L' + (x - 30) + ',' + (y - 120), 8]);
  o.push(['limb', 'M' + (x + 16) + ',' + (y - 60) + ' Q' + (x + 22) + ',' + (y - 90) + ' ' + (x + 40) + ',' + (y - 106) + ' M' + (x + 24) + ',' + (y - 84) + ' L' + (x + 46) + ',' + (y - 80) + ' M' + (x + 33) + ',' + (y - 100) + ' L' + (x + 30) + ',' + (y - 120), 8]);
  o.push(['fill', ell(x - 42, y - 42, 14, 9), 'G'], ['fill', ell(x + 42, y - 42, 14, 9), 'G']);               // ears
  o.push(['fill', circle(x, y - 30, 38), 'G']);                                                               // head
  o.push(['fill', ell(x, y - 14, 23, 17)]);                                                                   // muzzle
  o.push(['ink', circle(x, y - 21, 9)]);                                                                      // nose
  o.push(['ink', ell(x - 16, y - 42, 5, 8)], ['ink', ell(x + 16, y - 42, 5, 8)]);                             // eyes
  o.push(['line', 'M' + (x - 9) + ',' + (y - 6) + ' Q' + x + ',' + (y + 1) + ' ' + (x + 9) + ',' + (y - 6), 4]);   // smile
  o.push(['limb', 'M' + (x - 22) + ',' + (y + 6) + ' Q' + x + ',' + (y + 16) + ' ' + (x + 22) + ',' + (y + 6), 7, 'R']);   // collar
  o.push(['fill', circle(x, y + 14, 7)]);                                                                     // bell
  return o;
}
function versionB(pose) {
  var a = pose === 0, o = [], bobL = a ? -6 : 2, bobR = a ? 2 : -6;
  o.push(['fill', rrect(190, 118, 80, 60, 28), 'R']);                                                         // coat
  o.push(['limb', 'M168,222 Q156,256 180,256 M292,222 Q304,256 280,256', 9, 'G']);                            // runner tips
  o.push(['fill', rrect(152, 156, 156, 76, 32), 'R']);                                                        // sleigh front
  o.push(['thread', 'M176,180 L284,180', 5]);
  o.push(['thread', 'M160,214 Q146,236 132,' + (262 + bobL) + ' M300,214 Q314,236 328,' + (262 + bobR), 4]);  // reins
  var arm = a ? [[262, 134], [296, 110], [300, 76]] : [[262, 134], [298, 122], [316, 96]];
  o.push(['limb', P(arm), 15, 'R']);
  o.push(['fill', circle(arm[2][0], arm[2][1] - 4, 13)]);
  o = o.concat(santaHead(230, 84, 35));
  o = o.concat(deerFront(102, 262 + bobL, a));
  o = o.concat(deerFront(358, 262 + bobR, !a));
  return { w: 460, h: 372, ox: 0, oy: 6, ops: o };
}
var ART = { A: versionA, B: versionB };

// Draw art v/pose into a w x h canvas context, fitted to height H (keeps aspect), centred at cx, cy.
function drawArt(g, v, pose, cx, cy, H, halo) {
  var a = ART[v](pose), s = H / a.h;
  g.save(); g.translate(cx - a.w * s / 2, cy - a.h * s / 2); g.scale(s, s); g.translate(a.ox, a.oy);
  drawOps(g, a.ops, halo || 0); g.restore();
  return a.w * s;
}
// 1-bit version at height H px: {w, h, lit, mask} using the lamp tool's rule (lit = light, mask = any ink).
function bitmap(v, pose, H) {
  var a = ART[v](pose), W = Math.max(1, Math.round(H * a.w / a.h)), SS = 4;
  var c = document.createElement('canvas'); c.width = W * SS; c.height = H * SS;
  var keep = OUT; OUT = H < 20 ? 1.5 : H < 40 ? 3.5 : 5; MONO = true;   // tiny sizes: nearly a plain silhouette
  var g = c.getContext('2d'); drawArt(g, v, pose, W * SS / 2, H * SS / 2, H * SS); OUT = keep; MONO = false;
  var d = g.getImageData(0, 0, W * SS, H * SS).data, lit = new Uint8Array(W * H), mask = new Uint8Array(W * H);
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
    var nl = 0, nm = 0;
    for (var j = 0; j < SS; j++) for (var i = 0; i < SS; i++) {
      var k = ((y * SS + j) * W * SS + x * SS + i) * 4;
      if (d[k + 3] >= 128) { nm++; var red = d[k] > 150 && d[k + 1] < 110 && d[k + 2] < 110; if (red || (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255 > 0.55) nl++; }
    }
    mask[y * W + x] = nm >= SS * SS / 2 ? 1 : 0; lit[y * W + x] = nl >= SS * SS / 2 ? 1 : 0;
  }
  return { w: W, h: H, lit: lit, mask: mask };
}

// ------------------------------------------------------------------ app badges (colour only): Santa's face, one reindeer
function badgeSanta() { return { w: 240, h: 320, ox: 0, oy: 0, ops: santaHead(92, 166, 62) }; }
function badgeDeer() {
  var o = deerFront(76, 134, true);
  o.push(['fill', circle(76, 113, 10), 'R', 'app']);                                                          // red nose (app only)
  return { w: 152, h: 246, ox: 0, oy: 0, ops: o };
}
ART.S = badgeSanta; ART.D = badgeDeer;
