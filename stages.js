// Stage layouts and scenery. y = 0 is the main floor, up is negative.
// ledges: [x, y, side], side is the direction that points off the stage.
const STAGES = [
  { name: 'Ropeway Summit', sky: ['#43306b', '#c8527a', '#ffb765'], far: '#8d4a7e', mid: '#5f3b73', near: '#37285a', rock: '#6b4a6e', top: '#7fb069', orb: ['#fff0c2', .68, .5, 58], stars: 0,
    solids: [{ x: -400, y: 0, w: 800, h: 230 }],
    plats: [{ x: -330, y: -125, w: 190 }, { x: -90, y: -235, w: 180, mx: 170, sp: .009, cable: 1 }],
    ledges: [[-400, 0, -1], [400, 0, 1]], spawn: [-270, 270, -90, 90] },
  { name: 'Split Falls', sky: ['#17647f', '#58b9ae', '#ffe3a3'], far: '#3f9c9b', mid: '#26797f', near: '#165363', rock: '#4c6473', top: '#a5cc5f', orb: ['#fffbe0', .3, .24, 46], stars: 0, falls: 1,
    solids: [{ x: -490, y: 0, w: 370, h: 260 }, { x: 120, y: -35, w: 370, h: 295 }],
    plats: [{ x: -85, y: -120, w: 170, my: 55, sp: .014 }, { x: 260, y: -165, w: 150 }],
    ledges: [[-490, 0, -1], [-120, 0, 1], [120, -35, -1], [490, -35, 1]], spawn: [-330, 330, -200, 200] },
  { name: 'Lantern Quarry', sky: ['#131433', '#2d2c66', '#6d4b8d'], far: '#34336d', mid: '#262555', near: '#1a1a40', rock: '#565178', top: '#c9a26b', orb: ['#e9ecff', .22, .22, 40], stars: 1, lamps: 1,
    solids: [{ x: -430, y: 0, w: 860, h: 220 }, { x: 190, y: -85, w: 240, h: 100 }],
    plats: [{ x: -350, y: -110, w: 150 }, { x: -160, y: -215, w: 190 }],
    ledges: [[-430, 0, -1], [430, -85, 1]], spawn: [-320, 300, -170, 60] }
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

function drawStage(c, S, T) {
  c.lineJoin = 'round';
  if (S.falls) { c.fillStyle = '#c4f2ee'; c.fillRect(-122, 40, 244, 900); c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) c.fillRect(-112 + i * 27, 40 + (T * 7 + i * 157) % 820, 7, 90); }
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
    if (p.cable) { c.lineWidth = 4; c.beginPath(); c.moveTo(-1500, p.y - 190); c.lineTo(1500, p.y - 190); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(p.x + 12, p.y); c.lineTo(p.x + p.w / 2, p.y - 188); c.lineTo(p.x + p.w - 12, p.y); c.stroke(); c.fillStyle = '#ffc65c'; c.beginPath(); c.arc(p.x + p.w / 2, p.y - 190, 11, 0, 7); c.fill(); c.stroke(); }
    c.lineWidth = 3.5; c.fillStyle = '#c98a54'; c.beginPath(); c.roundRect(p.x, p.y, p.w, 15, 5); c.fill(); c.stroke();
    c.lineWidth = 2; for (let x = p.x + 28; x < p.x + p.w - 8; x += 30) { c.beginPath(); c.moveTo(x, p.y + 2); c.lineTo(x, p.y + 13); c.stroke(); }
    if (S.lamps) for (const x of [p.x + 14, p.x + p.w - 14]) { c.fillStyle = '#ffd75a33'; c.beginPath(); c.arc(x, p.y + 31, 27, 0, 7); c.fill(); c.fillStyle = '#ffd75a'; c.beginPath(); c.roundRect(x - 6, p.y + 22, 12, 17, 4); c.fill(); c.stroke(); }
  }
}
