// Items: weapons to swing, things to throw, and power-ups. Weapons are drawn with
// the grip at the origin, pointing along +x. Everything else is centred.
const throwAs = o => (f, I) => {
  const up = I.y < -.5, dn = I.y > .5;
  shot(f, { x: f.x + f.dir * 26, y: f.y - 48, vx: up || (dn && !f.ground) ? 0 : f.dir * (Math.abs(I.x) > .4 ? 14 : 10), vy: up ? -15 : dn ? 8 : -4.5, g: .5, r: 14, life: 160, dmg: 3, ang: 40, base: 3, grow: 2, roll: 1, ...o });
};
const AIM = cast(20, { part: 'aim' }), TOSS = cast(20, { part: 'paw' });
const ITEMS = {
  club: { name: 'Knotty club', say: 'Slow and brutal. Launches hard.', uses: 7, len: 58, freq: 3,
    mv: mv(13, 18, 38, 62, -40, 42, 16, 42, 7, 18, { part: 'swing' }) },
  paddle: { name: 'Canoe paddle', say: 'Quick, wide swings that bat projectiles back.', uses: 10, len: 66, freq: 3,
    mv: mv(8, 14, 26, 58, -38, 40, 9, 50, 5, 10, { part: 'swing', reflect: 1 }) },
  pike: { name: 'Icicle pike', say: 'Long, fast jabs that chill and slow.', uses: 10, len: 72, freq: 3,
    mv: mv(6, 11, 22, 82, -38, 30, 8, 32, 4, 9, { part: 'thrust', chill: 90 }) },
  popper: { name: 'Pinecone popper', say: 'Fires ten pinecones, one per tap.', uses: 10, len: 46, freq: 3, range: [70, 560], act: f => {
    begin(f, AIM); shot(f, { kind: 'cone', x: f.x + f.dir * 62, y: f.y - 44, vx: f.dir * 15, r: 11, life: 55, dmg: 5, ang: 35, base: 4, grow: 5 }); FX.puff(f.x + f.dir * 66, f.y - 44, '#fff', 3); if (!G.demo) Snd.shoot(); } },
  sap: { name: 'Sap bomb', say: 'Throw it and stand back. The blast hits everyone, you included.', uses: 1, freq: 3, range: [110, 420],
    act: throwAs({ kind: 'sap', impact: 1, boom: 'blast' }) },
  nest: { name: 'Hornet nest', say: 'Bursts into a swarm that chases your rivals.', uses: 1, freq: 2, range: [90, 420],
    act: throwAs({ kind: 'nest', impact: 1, boom: 'swarm' }) },
  snare: { name: 'Bramble snare', say: 'Lies in wait and roots the first rival to step in it.', uses: 1, freq: 2, range: [90, 380],
    act: throwAs({ kind: 'snare', life: 900, dmg: 5, dizzy: 80, r: 18, settle: 1, hp: 1 }) },
  honey: { name: 'Honey jar', say: 'Heals 30% damage.', freq: 2, take: f => { f.pct = Math.max(0, f.pct - 30); FX.ring(f.x, f.y - 36, 60, '#ffc42e'); } },
  acorn: { name: 'Mighty acorn', say: 'Makes you bigger, heavier and stronger for 9 seconds.', freq: 1, take: f => { f.big = 540; FX.ring(f.x, f.y - 36, 90, '#e2a35a'); } },
  clover: { name: 'Swift clover', say: 'Faster on the ground and in the air for 9 seconds.', freq: 2, take: f => { f.swift = 540; FX.ring(f.x, f.y - 36, 60, '#7cc65a'); } },
  lantern: { name: 'Spirit lantern', say: 'Stronger specials that recharge five times faster for 9 seconds.', freq: 1, take: f => { f.spirit = 540; FX.ring(f.x, f.y - 36, 80, '#c9a6ff'); } },
  crate: { name: 'Camp crate', say: 'Hit it to break it open. Two items inside.', freq: 2 }
};
const ITEM_KEYS = Object.keys(ITEMS), LOOSE = ITEM_KEYS.filter(k => k !== 'crate');
const RATES = [0, 900, 540, 260]; // frames between drops: off, low, normal, high
const pickItem = keys => { let n = Math.random() * keys.reduce((s, k) => s + ITEMS[k].freq, 0); return keys.find(k => (n -= ITEMS[k].freq) < 0) || keys[0]; };
const dropItem = (kind, x, y, o) => G.items.push({ kind, x, y, vx: 0, vy: 0, t: 0, life: 1100, uses: ITEMS[kind].uses, ...o });
const sizeOf = f => ROSTER[f.ci].size * (f.big > 0 ? 1.32 : 1);

function useItem(f, I) {
  const k = f.item.kind, d = ITEMS[k];
  if (Math.abs(I.x) > .4) f.dir = Math.sign(I.x);
  f.item.uses--;
  if (d.mv) { begin(f, d.mv); f.lastUse = f.item.uses <= 0; return; }
  if (k !== 'popper') { begin(f, TOSS); if (!G.demo) Snd.swing(); }
  d.act(f, I);
  if (f.item.uses <= 0) f.item = null;
}
// Shield + attack throws whatever is held.
function throwItem(f, I) {
  const it = f.item, d = ITEMS[it.kind]; f.item = null; begin(f, TOSS); if (!G.demo) Snd.swing();
  if (d.act && it.kind !== 'popper') d.act(f, I); else throwAs({ kind: 'thrown', what: it.kind, life: 60, dmg: 10, base: 5, grow: 8, roll: 0 })(f, I);
}
function letGo(f) { if (f.item) { dropItem(f.item.kind, f.x, f.y - 50, { vx: rnd(-3, 3), vy: -5, uses: f.item.uses, landed: 1 }); f.item = null; } }
function boom(s) {
  if (s.boom === 'blast') { shot(s.o, { kind: 'blast', x: s.x, y: s.y, vx: 0, r: 92, life: 7, dmg: 15, ang: 55, base: 8, grow: 13, pierce: 1, all: 1, still: 1 }); FX.puff(s.x, s.y, '#ffb23c', 18); FX.puff(s.x, s.y, '#fff3dc', 8); FX.ring(s.x, s.y, 130, '#ff8a3c'); G.shake = 15; if (!G.demo) Snd.ko(); }
  else { shot(s.o, { kind: 'swarm', x: s.x, y: s.y - 20, vx: 0, r: 46, life: 260, dmg: 2, soft: 1, rehit: 22, pierce: 1, drag: .97, seek: 1 }); FX.puff(s.x, s.y, '#e8c06a', 10); }
}
function breakCrate(q) { q.life = 0; FX.puff(q.x, q.y - 20, '#cf9763', 16); if (!G.demo) Snd.block(); for (const v of [-2.6, 2.6]) dropItem(pickItem(LOOSE), q.x, q.y - 24, { vx: v, vy: -7, landed: 1 }); }

function stepItems() {
  const every = RATES[G.demo ? 2 : cfg.items];
  if (every && G.live && !G.over && --G.nextItem <= 0) {
    G.nextItem = every * rnd(.7, 1.3);
    if (G.items.length < 6) { const spots = [...G.stage.solids.filter(s => s.w > 200), ...G.stage.plats], s = spots[Math.floor(Math.random() * spots.length)]; dropItem(pickItem(ITEM_KEYS), rnd(s.x + 30, s.x + s.w - 30), BLAST.t + 230); }
  }
  for (const q of G.items) {
    q.t++; q.life--;
    if (q.on) { q.x += q.on.dx || 0; q.y = q.on.y; q.vx = 0; }
    else {
      q.vy = Math.min(q.vy + .45, q.landed ? 13 : 4.2); const oy = q.y; q.x += q.vx; q.y += q.vy;
      for (const s of [...G.stage.solids, ...G.stage.plats]) if (!q.on && q.vy >= 0 && q.x > s.x && q.x < s.x + s.w && oy <= s.y + 4 && q.y >= s.y) { q.on = s; q.y = s.y; q.landed = 1; }
    }
    const d = ITEMS[q.kind];
    if (d.take && q.t > 12) for (const f of G.f) if (q.life > 0 && !f.out && !f.dead && f.st !== 'held' && Math.abs(f.x - q.x) < 40 && q.y > f.y - 80 && q.y < f.y + 26) { d.take(f); q.life = 0; if (!G.demo) Snd.tone(520, 1040, .22, .18, 'triangle'); }
  }
  G.items = G.items.filter(q => q.life > 0 && q.y < BLAST.b);
}
const reachItem = f => G.items.find(q => !ITEMS[q.kind].take && q.kind !== 'crate' && Math.abs(q.x - f.x) < 52 && Math.abs(q.y - f.y + 14) < 54);

function drawItem(c, k) {
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 3;
  const P = (q, col, open) => { c.beginPath(); q.forEach((v, i) => v.length > 2 ? c.quadraticCurveTo(...v) : i ? c.lineTo(...v) : c.moveTo(...v)); if (!open) c.closePath(); if (col) { c.fillStyle = col; c.fill(); } c.stroke(); };
  const O = (x, y, a, b, col, ln = 1) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = col; c.fill(); if (ln) c.stroke(); };
  const R = (x, y, w, h, r, col) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = col; c.fill(); c.stroke(); };
  if (k === 'club') { P([[-8, -4], [18, -6], [34, -13], [56, -12], [62, 0], [55, 12], [32, 11], [18, 5], [-8, 4]], '#9a6238'); O(42, -2, 6, 4.5, '#6f4326'); O(27, 3, 3, 2.4, '#6f4326', 0); P([[46, -12], [51, -21], [54, -11]], '#9a6238'); }
  else if (k === 'paddle') { R(-10, -3.5, 46, 7, 3, '#d9a25c'); P([[34, -4], [44, -13, 60, -11], [72, 0, 60, 11], [44, 13, 34, 4]], '#e8564a'); c.beginPath(); c.moveTo(46, -10); c.lineTo(46, 10); c.moveTo(53, -11); c.lineTo(53, 11); c.strokeStyle = '#fff3dc'; c.stroke(); }
  else if (k === 'pike') { R(-12, -3.5, 40, 7, 3, '#8a5a3c'); P([[24, -7], [46, -8], [78, 0], [46, 8], [24, 7]], '#a9e4f7'); c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(32, -2); c.lineTo(56, -1); c.stroke(); }
  else if (k === 'popper') { R(-6, 2, 9, 15, 3, '#6f4326'); R(-14, -10, 54, 17, 6, '#a06a42'); O(40, -1.5, 5, 9.5, '#efc58e'); O(40, -1.5, 2.5, 6, '#4d3227', 0); c.strokeStyle = '#5c9c45'; c.lineWidth = 4; c.beginPath(); c.moveTo(4, -10); c.lineTo(4, 6); c.moveTo(24, -10); c.lineTo(24, 6); c.stroke(); }
  else if (k === 'sap') { P([[2, -14], [6, -24], [15, -25]], null, 1); O(0, 0, 16, 15, '#f39a2b'); O(-5, -5, 5, 4, '#ffd98a', 0); O(16, -26, 4, 4, '#ff5a4f'); }
  else if (k === 'nest') { P([[0, -20], [15, -16, 16, 0], [13, 17, 0, 18], [-14, 17, -16, 0], [-15, -16, 0, -20]], '#d6b27a'); c.strokeStyle = '#9b7443'; for (const y of [-9, 0, 9]) { c.beginPath(); c.moveTo(-12, y); c.quadraticCurveTo(0, y + 6, 12, y); c.stroke(); } O(4, 5, 4, 4, INK, 0); }
  else if (k === 'snare') { c.lineWidth = 7; c.beginPath(); c.ellipse(0, 4, 20, 8, 0, 0, 7); c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#6fae4a'; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = i * .7, x = Math.cos(a) * 20, y = 4 + Math.sin(a) * 8; P([[x - 3, y], [x + Math.cos(a) * 3, y - 11], [x + 3, y]], '#e58fb0'); } }
  else if (k === 'honey') { P([[-12, -8], [-17, 2, -13, 14], [13, 14], [17, 2, 12, -8]], '#ffb52e'); R(-13, -15, 26, 8, 3, '#fff3dc'); O(0, 4, 7, 5, '#fff3dc'); O(-9, 0, 2, 5, '#ffe6a6', 0); }
  else if (k === 'acorn') { P([[-13, -3], [-12, 13, 0, 20], [12, 13, 13, -3]], '#e2a35a'); P([[-17, -3], [-15, -17, 0, -17], [15, -17, 17, -3]], '#8a5a3c'); P([[0, -17], [2, -25]], null, 1); O(-6, 5, 2.5, 5, '#ffd9a3', 0); }
  else if (k === 'clover') { P([[0, 4], [3, 14], [-3, 20]], null, 1); for (const [x, y] of [[-8, -8], [8, -8], [-8, 5], [8, 5]]) O(x, y, 8.5, 8, '#6cc458'); O(0, -1, 3, 3, '#d5f2b8', 0); }
  else if (k === 'lantern') { c.fillStyle = '#c9a6ff55'; c.beginPath(); c.arc(0, 0, 27, 0, 7); c.fill(); c.beginPath(); c.arc(0, -17, 7, 3.1, 6.3); c.stroke(); R(-10, -13, 20, 27, 6, '#efe3ff'); P([[-5, 9], [-7, -2, 0, -9], [7, -2, 5, 9]], '#a36bf0'); R(-12, -17, 24, 6, 2, '#5b4a86'); R(-12, 11, 24, 6, 2, '#5b4a86'); }
  else { R(-23, -23, 46, 46, 4, '#c98a54'); c.lineWidth = 2.5; for (const y of [-8, 8]) { c.beginPath(); c.moveTo(-22, y); c.lineTo(22, y); c.stroke(); } R(-23, -23, 9, 46, 3, '#8a5a3c'); R(14, -23, 9, 46, 3, '#8a5a3c'); P([[0, -10], [9, 6], [-9, 6]], '#6fae4a'); }
}
function drawLoose(c, q) {
  const d = ITEMS[q.kind]; c.save(); c.translate(q.x, q.y - (q.kind === 'crate' ? 23 : d.len ? 10 : 18));
  if (q.life < 180 && q.life % 14 < 6) c.globalAlpha = .35;
  if (!q.landed) { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-26, -52); c.lineTo(0, -14); c.lineTo(26, -52); c.stroke(); c.fillStyle = '#7cc65a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-32, -50); c.quadraticCurveTo(0, -92, 32, -50); c.quadraticCurveTo(0, -62, -32, -50); c.fill(); c.stroke(); }
  if (d.take) c.translate(0, Math.sin(q.t * .08) * 3);
  if (d.len) { c.rotate(-.18); c.translate(-d.len / 2 + 4, 0); } drawItem(c, q.kind); c.restore();
}
