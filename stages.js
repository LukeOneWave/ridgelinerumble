// Stage layouts and scenery. y = 0 is the main floor, up is negative.
// ledges: [x, y, side], side is the direction that points off the stage.
const STAGES = [
  { name: 'Ropeway Summit', sky: ['#43306b', '#c8527a', '#ffb765'], far: '#8d4a7e', mid: '#5f3b73', near: '#37285a', rock: '#6b4a6e', top: '#7fb069', orb: ['#fff0c2', .68, .5, 58], stars: 0,
    solids: [{ x: -650, y: 0, w: 1300, h: 290 }],
    plats: [{ x: -540, y: -125, w: 230 }, { x: 310, y: -125, w: 230 }, { x: -110, y: -245, w: 220, mx: 330, sp: .007, cable: 1 }, { x: -100, y: -120, w: 200 }],
    ledges: [[-650, 0, -1], [650, 0, 1]], spawn: [-380, 380, -170, 170] },
  { name: 'Split Falls', sky: ['#17647f', '#58b9ae', '#ffe3a3'], far: '#3f9c9b', mid: '#26797f', near: '#165363', rock: '#4c6473', top: '#a5cc5f', orb: ['#fffbe0', .3, .24, 46], stars: 0, falls: 1,
    solids: [{ x: -790, y: 0, w: 580, h: 290 }, { x: -85, y: 25, w: 170, h: 250 }, { x: 210, y: -35, w: 580, h: 325 }],
    plats: [{ x: -640, y: -130, w: 210 }, { x: -100, y: -150, w: 200, my: 60, sp: .012 }, { x: 430, y: -165, w: 210 }, { x: 250, y: -290, w: 170 }, { x: -420, y: -255, w: 170 }],
    ledges: [[-790, 0, -1], [-210, 0, 1], [-85, 25, -1], [85, 25, 1], [210, -35, -1], [790, -35, 1]], spawn: [-500, 500, -300, 300] },
  { name: 'Lantern Quarry', sky: ['#131433', '#2d2c66', '#6d4b8d'], far: '#34336d', mid: '#262555', near: '#1a1a40', rock: '#565178', top: '#c9a26b', orb: ['#e9ecff', .22, .22, 40], stars: 1, lamps: 1,
    solids: [{ x: -690, y: 0, w: 1380, h: 280 }, { x: 330, y: -85, w: 360, h: 100 }],
    plats: [{ x: -590, y: -115, w: 200 }, { x: -340, y: -225, w: 210 }, { x: -20, y: -130, w: 200 }, { x: 180, y: -250, w: 190 }],
    ledges: [[-690, 0, -1], [690, -85, 1]], spawn: [-450, 450, -200, 120] },
  { name: 'Old Growth', sky: ['#2f7d79', '#93c58b', '#ffe9a8'], far: '#5fa284', mid: '#3d7f68', near: '#285f50', rock: '#6a4c3a', top: '#86b84f', orb: ['#fffbe0', .56, .3, 52], stars: 0, trees: [-330, 350],
    solids: [{ x: -740, y: 0, w: 1480, h: 290 }],
    plats: [{ x: -520, y: -125, w: 210, branch: 1 }, { x: -290, y: -245, w: 200, branch: 1 }, { x: 150, y: -140, w: 210, branch: 1 }, { x: 340, y: -260, w: 210, branch: 1 }, { x: -85, y: -350, w: 190, my: 25, sp: .015 }],
    pads: [{ x: 20, y: 0 }], ledges: [[-740, 0, -1], [740, 0, 1]], spawn: [-450, 450, -190, 230] }
];

const ridge = (seed, n, amp) => Array.from({ length: n }, (_, i) => {
  const a = Math.sin(i * 1.7 + seed) + Math.sin(i * .63 + seed * 2.1) * 1.4 + Math.sin(i * 3.9 + seed) * .45; return a * amp;
});
const RIDGES = [ridge(2, 60, 46), ridge(7, 60, 36), ridge(11, 60, 25)];
const STARS = Array.from({ length: 90 }, (_, i) => [i * .61803 % 1, i * .75488 % 1 * .55, 1 + i % 3 * .5]);

function drawSky(c, S, W, H, cam, T) {
  const g = c.createLinearGradient(0, 0, 0, H); S.sky.forEach((s, i) => g.addColorStop(i * .42, s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (S.stars) { c.fillStyle = '#fff'; for (const [x, y, r] of STARS) { c.globalAlpha = .45 + .4 * Math.sin(T * .03 + x * 90); c.beginPath(); c.arc(x * W, y * H, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
  const [col, ox, oy, or] = S.orb, X = ox * W - cam.x * .03, Y = oy * H - cam.y * .03, R = or * Math.max(.7, H / 700);
  for (const [k, a] of [[2.3, .12], [1.6, .18], [1, 1]]) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(X, Y, R * k, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.fillStyle = '#ffffff30'; for (let i = 0; i < 5; i++) { const x = ((i * 331 + T * (.12 + i * .03) - cam.x * .05) % (W + 340) + W + 340) % (W + 340) - 170, y = H * (.1 + i * .075); c.beginPath(); c.roundRect(x - 90, y, 180, 14, 7); c.roundRect(x - 45, y - 12, 110, 18, 9); c.fill(); }
  [[S.far, .56, .07], [S.mid, .7, .14], [S.near, .84, .24]].forEach(([col, base, par], k) => {
    const step = 110 - k * 14, r = RIDGES[k], off = -cam.x * par - 1600 + W / 2, y0 = H * base - cam.y * par;
    c.fillStyle = col; c.beginPath(); c.moveTo(off, H); r.forEach((v, i) => c.lineTo(off + i * step, y0 + v)); c.lineTo(off + 60 * step, H); c.fill();
    if (k === 0) { c.fillStyle = '#ffffff4d'; for (let i = 1; i < 59; i++) if (r[i] < r[i - 1] && r[i] < r[i + 1]) { const x = off + i * step, y = y0 + r[i], l = (r[i - 1] - r[i]) * .34, m = (r[i + 1] - r[i]) * .34; c.beginPath(); c.moveTo(x, y); c.lineTo(x - step * .34, y + l); c.lineTo(x - 8, y + (l + m) * .4); c.lineTo(x + 7, y + (l + m) * .7); c.lineTo(x + step * .34, y + m); c.fill(); } }
    if (k > 0) for (let i = 0; i < 59; i++) for (let j = 0; j < 3; j++) { const q = j / 3, x = off + (i + q) * step, y = y0 + r[i] + (r[i + 1] - r[i]) * q + 5, h = 22 + (i * 7 + j * 5) % 17 + k * 9; if (x < -40 || x > W + 40) continue; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + h * .3, y); c.lineTo(x - h * .3, y); c.fill(); }
  });
}

// Giant trunks and canopy behind the play area.
function drawTrees(c, S, T) {
  c.strokeStyle = '#3a2a33'; c.lineWidth = 4;
  for (const x of S.trees) {
    c.fillStyle = '#80593f'; c.beginPath(); c.moveTo(x - 62, -900); c.quadraticCurveTo(x - 50, -200, x - 105, 8); c.lineTo(x + 105, 8); c.quadraticCurveTo(x + 50, -200, x + 62, -900); c.fill(); c.stroke();
    c.strokeStyle = '#64422f'; for (let i = 0; i < 9; i++) { const X = x - 34 + (i * 29) % 70, y = -40 - i * 88; c.beginPath(); c.moveTo(X, y); c.quadraticCurveTo(X + 5, y - 30, X - 2, y - 62); c.stroke(); } c.strokeStyle = '#3a2a33';
    c.fillStyle = '#5c3d2c'; c.beginPath(); c.ellipse(x + 6, -185, 19, 27, 0, 0, 7); c.fill(); c.stroke();
  }
  for (const [col, y, r] of [['#3f8a5b', -640, 150], ['#5aa764', -690, 135]]) { c.fillStyle = col; for (let i = -9; i <= 9; i++) { c.beginPath(); c.arc(i * 125 + (y % 60), y + Math.sin(i * 2.3) * 34 + Math.sin(T * .012 + i) * 5, r, 0, 7); c.fill(); } c.fillRect(-1400, y - 700, 2800, 640); }
  c.fillStyle = '#fff6b0'; for (let i = 0; i < 16; i++) { c.globalAlpha = .4 + .4 * Math.sin(T * .05 + i * 2); c.beginPath(); c.arc(-700 + i * 93 + Math.sin(T * .01 + i) * 30, -90 - (i * 73) % 330 + Math.cos(T * .013 + i * 2) * 20, 4, 0, 7); c.fill(); } c.globalAlpha = 1;
}
function drawPad(c, p) {
  const q = Math.max(0, (p.hit || 0)) / 12; c.save(); c.translate(p.x, p.y); c.scale(1 + q * .2, 1 - q * .4); c.strokeStyle = INK; c.lineWidth = 3;
  c.fillStyle = '#f2e3c4'; c.beginPath(); c.roundRect(-13, -20, 26, 24, 6); c.fill(); c.stroke();
  c.fillStyle = '#9a7bd6'; c.beginPath(); c.moveTo(-46, -15); c.quadraticCurveTo(-32, -42, 0, -42); c.quadraticCurveTo(32, -42, 46, -15); c.quadraticCurveTo(0, -5, -46, -15); c.fill(); c.stroke();
  c.strokeStyle = '#d9c8ff'; c.lineWidth = 4; for (const x of [-20, 0, 20]) { c.beginPath(); c.moveTo(x * .7, -35); c.lineTo(x * 1.25, -20); c.stroke(); } c.restore();
}

function drawStage(c, S, T) {
  c.lineJoin = 'round'; if (S.trees) drawTrees(c, S, T);
  if (S.falls) { c.fillStyle = '#c4f2ee'; c.fillRect(-212, 45, 424, 900); c.fillStyle = '#fff'; for (let i = 0; i < 14; i++) c.fillRect(-200 + i * 30, 45 + (T * 7 + i * 157) % 820, 7, 90); }
  for (const s of S.solids) {
    c.fillStyle = S.rock; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x + s.w, s.y); c.lineTo(s.x + s.w - 6, s.y + s.h * .4);
    if (s.h < 150) { c.lineTo(s.x + s.w, s.y + s.h); c.lineTo(s.x, s.y + s.h); }
    else { c.lineTo(s.x + s.w * .84, s.y + s.h * .8); c.lineTo(s.x + s.w * .6, s.y + s.h * 1.25); c.lineTo(s.x + s.w * .42, s.y + s.h); c.lineTo(s.x + s.w * .2, s.y + s.h * 1.1); c.lineTo(s.x + 7, s.y + s.h * .45); }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#0000001f'; for (let i = 0; i < s.w / 95 - 1; i++) { const x = s.x + 45 + i * 95, y = s.y + 42 + i * 37 % 34; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 42, y - 6); c.lineTo(x + 30, y + 17); c.lineTo(x + 6, y + 20); c.fill(); }
    c.fillStyle = S.top; c.beginPath(); c.roundRect(s.x - 5, s.y, s.w + 10, 19, 8); c.fill(); c.stroke();
    c.fillStyle = '#ffffff40'; c.fillRect(s.x + 6, s.y + 4, s.w - 12, 4);
  }
  for (const p of S.plats) {
    c.strokeStyle = INK;
    if (p.cable) { c.lineWidth = 4; c.beginPath(); c.moveTo(-2600, p.y - 190); c.lineTo(2600, p.y - 190); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(p.x + 12, p.y); c.lineTo(p.x + p.w / 2, p.y - 188); c.lineTo(p.x + p.w - 12, p.y); c.stroke(); c.fillStyle = '#ffc65c'; c.beginPath(); c.arc(p.x + p.w / 2, p.y - 190, 11, 0, 7); c.fill(); c.stroke(); }
    if (p.branch) { const k = S.trees.reduce((a, b) => Math.abs(b - p.x - p.w / 2) < Math.abs(a - p.x - p.w / 2) ? b : a); c.fillStyle = '#80593f'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(k, p.y + 62); c.lineTo(p.x + 24, p.y + 12); c.lineTo(p.x + p.w - 24, p.y + 12); c.closePath(); c.fill(); c.stroke(); }
    c.lineWidth = 3.5; c.fillStyle = p.branch ? '#8fc25a' : '#c98a54'; c.beginPath(); c.roundRect(p.x, p.y, p.w, 15, 5); c.fill(); c.stroke();
    c.lineWidth = 2; for (let x = p.x + 28; x < p.x + p.w - 8; x += 30) { c.beginPath(); c.moveTo(x, p.y + 2); c.lineTo(x, p.y + 13); c.stroke(); }
    if (S.lamps) for (const x of [p.x + 14, p.x + p.w - 14]) { c.fillStyle = '#ffd75a33'; c.beginPath(); c.arc(x, p.y + 31, 27, 0, 7); c.fill(); c.fillStyle = '#ffd75a'; c.beginPath(); c.roundRect(x - 6, p.y + 22, 12, 17, 4); c.fill(); c.stroke(); }
  }
  for (const p of S.pads || []) drawPad(c, p);
}
