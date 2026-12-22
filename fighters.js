// Fighter definitions: stats, moves and drawing. Coordinates are relative to the
// fighter's feet, facing right, y pointing down.
const INK = '#1c1533';
const PCOL = ['#ff5a4f', '#38b6ff', '#ffc42e', '#5fd38a'];

// Move: active from frame a to b, over dur frames. Hit circle at ox,oy radius r.
const mv = (a, b, dur, ox, oy, r, dmg, ang, base, grow, extra) =>
  ({ a, b, dur, ox, oy, r, dmg, ang, base, grow, ...extra });

const BASIC = {
  jab:   mv(4, 7, 17, 46, -38, 25, 4, 40, 3.5, 3),
  side:  mv(12, 16, 37, 60, -38, 33, 14, 38, 6, 17, { charge: 1 }),
  up:    mv(10, 16, 35, 8, -90, 37, 13, 88, 6, 16, { charge: 1 }),
  down:  mv(9, 14, 33, 46, -12, 29, 11, 28, 5, 14, { charge: 1, both: 1 }),
  nair:  mv(4, 16, 27, 0, -36, 47, 8, 45, 4, 9),
  fair:  mv(8, 12, 30, 50, -36, 33, 11, 40, 5, 12),
  uair:  mv(6, 11, 27, 4, -86, 33, 9, 85, 5, 11),
  dair:  mv(12, 17, 36, 4, 10, 31, 12, -80, 4, 11),
  ledge: mv(8, 14, 28, 44, -30, 34, 7, 40, 5, 6)
};

const shot = (f, o) => G.shots.push({
  o: f, x: f.x + f.dir * 40, y: f.y - 42, vx: f.dir * 9, vy: 0, g: 0, r: 13, life: 70,
  dmg: 6, ang: 40, base: 4, grow: 5, t: 0, dir: f.dir, ...o
});

const ROSTER = [
  { name: 'Moss', col: '#8a5a3c', bg: '#9ccf7a', blurb: 'Stubborn stump. Slow, sturdy, hits like a falling tree.',
    run: 4.7, air: 3.7, jump: 12.6, jumps: 2, weight: 1.18, grav: .62, size: 1.14, pow: 1.08, lag: 1.1,
    sp: {
      n: mv(99, 0, 42, 0, 0, 0, 0, 0, 0, 0, { tick(f, t) { if (t === 16) shot(f, { kind: 'log', vx: f.dir * 6.5, vy: -6, g: .4, r: 19, life: 110, dmg: 10, base: 5, grow: 8, roll: 1 }); } }),
      s: mv(12, 30, 48, 30, -40, 40, 12, 42, 6, 11, { armor: 1, tick(f, t) { if (t > 10 && t < 30) { f.vx = f.dir * 9.5; if (!f.ground) f.vy = Math.min(f.vy, 1); } } }),
      u: mv(6, 22, 40, 0, -60, 42, 9, 80, 6, 8, { rise: 1, tick(f, t) { if (t === 6) { f.vy = -17.5; FX.puff(f.x, f.y, '#9ccf7a', 10); } } }),
      d: mv(14, 21, 46, 0, -10, 78, 13, 65, 6, 12, { tick(f, t) { if (t < 14) { f.vx *= .8; if (!f.ground) { f.vy = 15; if (t === 13) f.t = 12; } } if (t === 14) { FX.ring(f.x, f.y, 95, '#9ccf7a'); G.shake = 9; } } })
    } },
  { name: 'Kettle', col: '#e07b45', bg: '#f9b98a', blurb: 'Copper hothead. Controls space with steam and a returning lid.',
    run: 5.7, air: 4.4, jump: 13, jumps: 2, weight: 1.08, grav: .6, size: 1, pow: 1.05, lag: .94,
    sp: {
      n: mv(99, 0, 34, 0, 0, 0, 0, 0, 0, 0, { tick(f, t) { if (t === 9 || t === 16) shot(f, { kind: 'steam', vx: f.dir * 8, vy: t === 9 ? -.6 : .6, r: 17, life: 34, dmg: 4, base: 3, grow: 4 }); } }),
      s: mv(99, 0, 34, 0, 0, 0, 0, 0, 0, 0, { tick(f, t) { if (t === 11 && !G.shots.some(s => s.o === f && s.kind === 'lid')) shot(f, { kind: 'lid', vx: f.dir * 14, r: 17, life: 90, dmg: 8, ang: 50, base: 5, grow: 6, boomerang: 1 }); } }),
      u: mv(8, 34, 42, 0, 6, 30, 5, 70, 4, 5, { rise: 1, tick(f, t) { if (t > 7 && t < 35) { f.vy = Math.max(f.vy - 1.7, -10.5); FX.puff(f.x, f.y, '#fff', 1); } } }),
      d: mv(12, 20, 42, 0, -38, 80, 10, 60, 6, 10, { tick(f, t) { if (t === 12) { FX.ring(f.x, f.y - 38, 95, '#fff'); FX.puff(f.x, f.y - 38, '#fff', 18); } if (!f.ground) f.vy = Math.min(f.vy, 2); } })
    } },
  { name: 'Wick', col: '#ffcf4a', bg: '#7f8df0', blurb: 'Runaway lantern. Fast, fragile, hard to pin down.',
    run: 7.5, air: 5.4, jump: 13.6, jumps: 2, weight: .83, grav: .68, size: .92, pow: .92, lag: .84,
    sp: {
      n: mv(99, 0, 24, 0, 0, 0, 0, 0, 0, 0, { tick(f, t) { if (t === 7) shot(f, { kind: 'spark', vx: f.dir * 10, vy: 2, g: .45, r: 10, life: 75, dmg: 5, base: 3, grow: 3, bounce: 1 }); } }),
      s: mv(9, 19, 34, 0, -36, 38, 9, 55, 5, 10, { tick(f, t) { if (t === 9) f.inv = Math.max(f.inv, 6); if (t > 8 && t < 20) { f.vx = f.dir * 17; f.vy = 0; } if (t === 20) f.vx *= .3; } }),
      u: mv(14, 19, 34, 0, -36, 46, 8, 80, 5, 8, { rise: 1, tick(f, t) {
        if (t < 13) { f.vx *= .8; f.vy *= .5; }
        if (t === 13) { FX.puff(f.x, f.y - 36, '#ffe48a', 12); f.x += f.in.x * 130; f.y -= 225; f.vx = f.in.x * 4; f.vy = -4; f.inv = Math.max(f.inv, 8); FX.puff(f.x, f.y - 36, '#ffe48a', 12); } } }),
      d: mv(8, 13, 34, 0, -38, 70, 6, 88, 9, 4, { tick(f, t) { if (t === 8) FX.ring(f.x, f.y - 36, 85, '#ffe48a'); } })
    } },
  { name: 'Gale', col: '#2fb5a8', bg: '#8fe0dc', blurb: 'Snapped-string kite. Floats, flaps, and turns shots around.',
    run: 5.5, air: 5.3, jump: 11.6, jumps: 4, weight: .94, grav: .45, size: 1, pow: 1.07, lag: .93,
    sp: {
      n: mv(99, 0, 32, 0, 0, 0, 0, 0, 0, 0, { tick(f, t) { if (t === 11) for (const v of [-2.6, 0, 2.6]) shot(f, { kind: 'dart', vx: f.dir * 11, vy: v, r: 9, life: 32, dmg: 3, base: 3, grow: 3 }); } }),
      s: mv(8, 26, 42, 26, -34, 34, 10, 45, 5, 10, { tick(f, t) { if (t > 7 && t < 28) { f.vx = f.dir * 11; f.vy = (t - 17) * -.45; } } }),
      u: mv(5, 28, 38, 0, -60, 36, 6, 85, 5, 6, { rise: 1, tick(f, t) { if (t === 5 || t === 15 || t === 25) { f.vy = -11.5; FX.puff(f.x, f.y, '#c9fffa', 5); } } }),
      d: mv(6, 26, 38, 0, -38, 62, 7, 60, 6, 6, { reflect: 1, tick(f, t) { f.vy = Math.min(f.vy, 1.5); if (t % 8 === 6) FX.ring(f.x, f.y - 38, 70, '#c9fffa'); } })
    } }
];

function curMove(f) { return f.st === 'attack' ? f.mv : null; }

// Joint positions for the current state.
function pose(f) {
  const T = f.anim, p = { rot: 0, sy: 1, by: 0, hf: [32, -22], hb: [-29, -23], ff: [11, 0], fb: [-11, 0] };
  const m = curMove(f);
  if (f.st === 'hurt' || f.st === 'stun') {
    p.rot = f.st === 'hurt' ? -T * .22 : Math.sin(T * .15) * .18;
    p.hf = [30, -58]; p.hb = [-30, -54]; p.ff = [18, -6]; p.fb = [-18, -3];
  } else if (m) {
    const k = f.t < m.a ? -Math.min(1, f.t / Math.min(m.a, 12)) : f.t <= m.b + 3 ? 1 : Math.max(0, 1 - (f.t - m.b - 3) / 14);
    if (m.r && m.r < 45) {
      const tx = m.ox * .95, ty = m.oy;
      if (k < 0) { p.hf = [27 + k * 45, -40 + k * 12]; p.rot = k * .2 * (tx > 20 ? 1 : 0); }
      else { p.hf = [27 + (tx - 27) * k, -34 + (ty + 34) * k]; p.rot = k * .24 * (tx > 20 ? 1 : 0); }
      if (ty > 0) { p.ff = [6, 14 * Math.max(0, k)]; p.hf = [30, -52]; }
      if (m.both) p.hb = [-46 * Math.max(k, .5), -14];
      if (m.both) p.by = 9;
    } else if (m.r) {
      p.rot = f.t < m.a ? 0 : f.t <= m.b ? (f.t - m.a) / Math.max(6, m.b - m.a) * 6.28 : 0;
      if (m.r > 60) p.rot = 0;
      p.hf = [42, -44]; p.hb = [-42, -44]; if (f.t < m.a) p.sy = .84;
    } else { p.hf = [f.t < 9 ? 6 : 46, -44]; p.rot = f.t < 9 ? -.15 : .12; }
    if (f.charge) p.rot += Math.sin(T * 1.4) * .05;
  } else if (f.st === 'shield') { p.sy = .86; p.hf = [22, -46]; p.hb = [-4, -46]; }
  else if (f.st === 'roll') { p.rot = f.t / 24 * 6.28 * (f.vx * f.dir < 0 ? -1 : 1); p.sy = .8; }
  else if (f.st === 'ledge') { p.hf = [22, -76]; p.hb = [14, -76]; p.ff = [2, 8]; p.fb = [-10, 4]; p.rot = .1; }
  else if (!f.ground) {
    const u = f.vy < 0;
    p.hf = u ? [26, -58] : [32, -48]; p.hb = u ? [-26, -20] : [-32, -48];
    p.ff = u ? [12, -10] : [13, 3]; p.fb = u ? [-12, 4] : [-10, -3]; p.rot = f.vx * f.dir * .02;
  } else if (Math.abs(f.vx) > 1) {
    const c = T * .3 * Math.min(1.2, Math.abs(f.vx) / 5 + .4), s = Math.sin(c), q = Math.cos(c);
    p.ff = [s * 19, Math.min(0, -q * 11)]; p.fb = [-s * 19, Math.min(0, q * 11)];
    p.hf = [22 - s * 16, -24]; p.hb = [-18 + s * 16, -24]; p.rot = .13; p.by = -Math.abs(q) * 3;
  } else { p.by = Math.sin(T * .08) * 1.6; p.sy = 1 + Math.sin(T * .08) * .02; p.hf[1] += p.by; p.hb[1] += p.by; }
  return p;
}

function drawFighter(c, f) {
  const d = ROSTER[f.ci], p = pose(f), hurt = f.st === 'hurt', T = f.anim, band = PCOL[f.slot];
  c.save(); c.scale(f.dir * d.size, d.size);
  c.translate(0, -36); c.rotate(p.rot); c.translate(0, 36);
  c.lineJoin = c.lineCap = 'round';
  const limb = (x0, y0, x1, y1, w, col) => {
    const mx = (x0 + x1) / 2 + (y1 - y0) * .18, my = (y0 + y1) / 2 + 3;
    for (const [lw, s] of [[w + 5, INK], [w, col]]) { c.lineWidth = lw; c.strokeStyle = s; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke(); }
  };
  const blob = (x, y, rx, ry, col) => { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.stroke(); };
  const eye = (x, y, r = 4) => {
    c.fillStyle = c.strokeStyle = INK; c.lineWidth = 2.6;
    if (hurt) { c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke(); }
    else if (T % 190 < 7) { c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.stroke(); }
    else { c.beginPath(); c.ellipse(x, y, r * .8, r * 1.25, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 1, y - 2, r * .36, 0, 7); c.fill(); }
  };
  const shape = (path, col) => { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); path(); c.closePath(); c.fill(); c.stroke(); };
  const sash = (y, w) => { c.fillStyle = band; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(-w, y, w * 2, 8, 4); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-w + 2, y + 2); c.quadraticCurveTo(-w - 12, y + Math.sin(T * .2) * 5, -w - 20 - Math.min(10, Math.abs(f.vx)), y + 8 + Math.sin(T * .2 + 1) * 5); c.lineTo(-w + 2, y + 9); c.closePath(); c.fill(); c.stroke(); };

  if (f.ci === 0) { // Moss, a tree stump
    limb(-18, -40, ...p.hb, 9, '#6c432c'); limb(-10, -14, ...p.fb, 12, '#6c432c'); limb(10, -14, ...p.ff, 12, '#8a5a3c');
    c.save(); c.translate(0, p.by); c.scale(1, p.sy);
    shape(() => { c.moveTo(-23, -66); c.quadraticCurveTo(-20, -35, -29, -10); c.quadraticCurveTo(0, -3, 29, -10); c.quadraticCurveTo(20, -35, 23, -66); }, '#8a5a3c');
    c.strokeStyle = '#5b3622'; c.lineWidth = 2.5; for (const x of [-17, -9, 20]) { c.beginPath(); c.moveTo(x, -56); c.lineTo(x * 1.1, -40); c.stroke(); }
    blob(0, -66, 23, 8, '#efc58e'); c.strokeStyle = '#b98250'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, -66, 14, 4.6, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(0, -66, 6, 2, 0, 0, 7); c.stroke();
    limb(-8, -68, -10, -82, 2, '#5c9c45'); shape(() => { c.moveTo(-10, -82); c.quadraticCurveTo(-28, -92, -30, -78); c.quadraticCurveTo(-18, -74, -10, -82); }, '#7cc65a'); shape(() => { c.moveTo(-10, -82); c.quadraticCurveTo(4, -100, 12, -86); c.quadraticCurveTo(2, -78, -10, -82); }, '#9bdc72');
    sash(-26, 25); eye(3, -45); eye(16, -45);
    c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(-3, -54); c.lineTo(7, -51); c.moveTo(21, -53); c.lineTo(13, -51); c.stroke();
    c.restore(); limb(20, -29, ...p.hf, 10, '#8a5a3c'); blob(p.hf[0], p.hf[1], 11, 11, '#7cc65a');
  } else if (f.ci === 1) { // Kettle, a copper kettle
    limb(-16, -40, ...p.hb, 6, '#8c4a2b'); limb(-9, -14, ...p.fb, 7, '#8c4a2b'); limb(9, -14, ...p.ff, 7, '#b65c33');
    blob(p.fb[0] + 3, p.fb[1] - 3, 9, 5, '#5b3a55'); blob(p.ff[0] + 3, p.ff[1] - 3, 9, 5, '#5b3a55');
    c.save(); c.translate(0, p.by); c.scale(1, p.sy);
    c.lineWidth = 11; c.strokeStyle = INK; c.beginPath(); c.arc(-20, -40, 17, 1.7, 4.7); c.stroke(); c.lineWidth = 5.5; c.strokeStyle = '#5b3a55'; c.stroke();
    shape(() => { c.moveTo(20, -30); c.quadraticCurveTo(36, -34, 35, -56); c.lineTo(46, -58); c.quadraticCurveTo(46, -22, 18, -16); }, '#c9653a');
    blob(0, -36, 28, 26, '#e07b45'); c.fillStyle = '#ffb27c'; c.beginPath(); c.ellipse(-11, -47, 8, 5, -.6, 0, 7); c.fill();
    if (!G.shots.some(s => s.o === f && s.kind === 'lid')) { blob(0, -61, 17, 6, '#c9653a'); blob(0, -70, 5, 5, '#5b3a55'); }
    sash(-24, 26); eye(4, -40); eye(17, -40);
    if (f.anim % 50 < 25) { c.fillStyle = '#fffb'; c.beginPath(); c.arc(42 + (f.anim % 50) * .3, -64 - (f.anim % 50) * .7, 3 + (f.anim % 50) * .13, 0, 7); c.fill(); }
    c.restore(); limb(20, -25, ...p.hf, 6, '#b65c33'); blob(p.hf[0], p.hf[1], 9, 9, '#5b3a55');
  } else if (f.ci === 2) { // Wick, a lantern
    const g = c.createRadialGradient(0, -36, 5, 0, -36, 62); g.addColorStop(0, '#ffe48a99'); g.addColorStop(1, '#ffe48a00'); c.fillStyle = g; c.beginPath(); c.arc(0, -36, 62, 0, 7); c.fill();
    limb(-13, -36, ...p.hb, 5, '#3d3f7d'); limb(-8, -14, ...p.fb, 6, '#3d3f7d'); limb(8, -14, ...p.ff, 6, '#5457a6');
    c.save(); c.translate(0, p.by); c.scale(1, p.sy);
    c.lineWidth = 7; c.strokeStyle = INK; c.beginPath(); c.arc(0, -76, 9, 2.6, 6.9); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#aab0ff'; c.stroke();
    shape(() => { c.moveTo(-15, -61); c.quadraticCurveTo(-27, -36, -17, -14); c.lineTo(17, -14); c.quadraticCurveTo(27, -36, 15, -61); }, '#fff0b8');
    const w = Math.sin(T * .25) * 4;
    c.fillStyle = '#ff9a3c'; c.beginPath(); c.moveTo(-14, -20); c.quadraticCurveTo(-18, -42, w, -58); c.quadraticCurveTo(19, -40, 14, -20); c.fill();
    c.fillStyle = '#ffd75a'; c.beginPath(); c.moveTo(-9, -20); c.quadraticCurveTo(-11, -36, w * .5, -47); c.quadraticCurveTo(13, -34, 9, -20); c.fill();
    shape(() => { c.moveTo(-20, -60); c.lineTo(-9, -72); c.lineTo(9, -72); c.lineTo(20, -60); }, '#5457a6');
    sash(-18, 20); eye(1, -34, 3.7); eye(12, -34, 3.7);
    c.restore(); limb(16, -24, ...p.hf, 5, '#5457a6'); blob(p.hf[0], p.hf[1], 8, 8, '#ffcf4a');
  } else { // Gale, a kite
    c.strokeStyle = INK; c.lineWidth = 3; const pts = [];
    for (let i = 0; i < 6; i++) pts.push([-6 - i * 9 - Math.min(20, Math.abs(f.vx) * 2) * i / 5, -8 - i * 3 + Math.sin(T * .16 - i * .8) * i * 2]);
    c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke();
    for (const i of [2, 4]) { const [x, y] = pts[i]; shape(() => { c.moveTo(x, y); c.lineTo(x - 7, y - 7); c.lineTo(x - 7, y + 6); c.lineTo(x, y); c.lineTo(x + 7, y - 6); c.lineTo(x + 7, y + 7); }, band); }
    limb(-14, -42, ...p.hb, 5, '#1b7f7c'); limb(-5, -16, ...p.fb, 5, '#1b7f7c'); limb(5, -16, ...p.ff, 5, '#2fb5a8');
    c.save(); c.translate(0, p.by); c.scale(1, p.sy);
    const L = [[0, -84], [29, -48], [0, -7], [-29, -48]], cols = ['#ff8a70', '#2fb5a8', '#1f8f8a', '#ffd9a0'];
    for (let i = 0; i < 4; i++) { c.fillStyle = cols[i]; c.beginPath(); c.moveTo(0, -48); c.lineTo(...L[i]); c.lineTo(...L[(i + 1) % 4]); c.fill(); }
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); L.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -84); c.lineTo(0, -7); c.moveTo(-29, -48); c.lineTo(29, -48); c.stroke();
    blob(4, -48, 14, 10, '#fff3dc'); eye(0, -48, 3.4); eye(10, -48, 3.4);
    c.restore(); limb(14, -34, ...p.hf, 5, '#2fb5a8'); shape(() => { const [x, y] = p.hf; c.moveTo(x - 7, y - 8); c.lineTo(x + 11, y); c.lineTo(x - 7, y + 8); }, '#ff8a70');
  }
  c.restore();
}

function drawShot(c, s) {
  c.save(); c.translate(s.x, s.y); c.strokeStyle = INK; c.lineWidth = 3;
  if (s.kind === 'log') { c.rotate(s.t * .16 * s.dir); c.fillStyle = '#8a5a3c'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#efc58e'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.strokeStyle = '#b98250'; c.beginPath(); c.arc(1, 0, 7, 0, 7); c.stroke(); }
  else if (s.kind === 'steam') { c.globalAlpha = Math.min(1, s.life / 14); c.fillStyle = '#fff'; for (const [x, y, r] of [[-9, 2, 10], [4, -5, 13], [7, 7, 9]]) { c.beginPath(); c.arc(x, y, r + s.t * .15, 0, 7); c.fill(); } }
  else if (s.kind === 'lid') { c.rotate(s.t * .5); c.fillStyle = '#c9653a'; c.beginPath(); c.ellipse(0, 0, 19, 8, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#5b3a55'; c.beginPath(); c.arc(0, -9, 5, 0, 7); c.fill(); }
  else if (s.kind === 'spark') { c.rotate(s.t * .3); c.fillStyle = '#ffd75a'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 6 : 14; c.lineTo(Math.cos(i * .785) * r, Math.sin(i * .785) * r); } c.closePath(); c.fill(); c.stroke(); }
  else { c.rotate(Math.atan2(s.vy, s.vx)); c.fillStyle = '#ff8a70'; c.beginPath(); c.moveTo(14, 0); c.lineTo(-10, -8); c.lineTo(-5, 0); c.lineTo(-10, 8); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}
