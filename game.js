// Match simulation (fixed 60 steps a second), CPU players, camera, HUD, intro and menus.
const $ = id => document.getElementById(id);
const cv = $('view'), cx = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
let BLAST = { l: -1150, r: 1150, t: -900, b: 560 }; // set per stage
const NOIN = () => ({ x: 0, y: 0, jump: 0, atk: 0, spc: 0, shd: 0 });
const G = { f: [], shots: [], items: [], nextItem: 300, parts: [], stage: STAGES[0], shake: 0, T: 0, cam: { x: 0, y: -120, z: .8 }, live: false, count: 0, over: 0, demo: true, flash: 0 };
let mode = 'intro', introT = 0;

let cfg = { slots: [{ t: 'human', c: 1 }, { t: 'cpu', c: 0 }, { t: 'off', c: 2 }, { t: 'off', c: 3 }], stage: 0, mode: 'lives', lives: 3, mins: 2, teams: 0, ff: 0, cpu: 2, items: 2, sound: true };
try { const s = JSON.parse(localStorage.getItem('ridgeline-rumble')); if (s && s.slots?.length === 4 && s.slots.every(q => ROSTER[q.c]) && STAGES[s.stage]) cfg = { ...cfg, ...s }; } catch {}
cfg.slots.forEach((q, i) => { q.team ??= i % 2; });
const save = () => { try { localStorage.setItem('ridgeline-rumble', JSON.stringify(cfg)); } catch {} };

/* ---------- effects ---------- */
const FX = {
  add(p) { if (G.parts.length < 320) G.parts.push({ t: 0, vx: 0, vy: 0, ...p }); },
  puff(x, y, col, n) { for (let i = 0; i < n; i++) this.add({ k: 'dot', x: x + rnd(-14, 14), y: y + rnd(-10, 6), vx: rnd(-2.5, 2.5), vy: rnd(-2.5, 1), r: rnd(5, 12), life: 26, col }); },
  ring(x, y, r, col) { this.add({ k: 'ring', x, y, r, col, life: 18 }); },
  hit(x, y, p) { this.add({ k: 'star', x, y, r: 26 + p * 46, life: 11, col: '#fff' }); for (let i = 0; i < 5 + p * 12; i++) { const a = rnd(0, 6.28), v = rnd(3, 7 + p * 9); this.add({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(2, 6), life: 22, col: i % 2 ? '#ffc65c' : '#ff5a4f' }); } },
  zed(x, y) { this.add({ k: 'zed', x, y, vx: 1, vy: -1.6, life: 50, col: '#fff' }); },
  blast(x, y, ang, col) { this.add({ k: 'beam', x, y, ang, col, life: 42 }); }
};

/* ---------- match ---------- */
function mk(ci, slot, kind, x) {
  return { ci, slot, kind, x, y: 0, vx: 0, vy: 0, dir: x > 0 ? -1 : 1, st: 'free', t: 0, anim: slot * 37, pct: 0, lives: cfg.lives, jumps: 0, ground: null,
    in: NOIN(), pr: NOIN(), sh: 100, inv: 0, stun: 0, freeze: 0, drop: 0, ledgeCd: 0, charge: 0, hit: null, spent: false, dodged: false, last: null, lastT: 0, dead: 0, out: false, ko: 0, falls: 0, dealt: 0, cd: {}, slow: 0, boost: 0, holding: null, holder: null, item: null, big: 0, swift: 0, spirit: 0, show: 0, ai: {} };
}
function setup(slots, stage, demo) {
  G.stage = STAGES[stage]; G.items = []; G.nextItem = 260; G.shots = [];
  const sl = G.stage.solids; BLAST = { l: Math.min(...sl.map(q => q.x)) - 430, r: Math.max(...sl.map(q => q.x + q.w)) + 430, t: -800, b: 560 }; G.parts = []; G.T = 0; G.demo = demo; G.over = 0; G.shake = 0; G.count = demo ? 0 : 200; G.live = demo;
  G.stage.plats.forEach(p => { p.hx ??= p.x; p.hy ??= p.y; p.x = p.hx; p.y = p.hy; });
  G.f = slots.map((s, i) => ({ s, i })).filter(q => q.s.t !== 'off').map((q, n) => mk(q.s.c, q.i, q.s.t, G.stage.spawn[n]));
  G.timed = !demo && cfg.mode === 'time'; G.time = cfg.mins * 3600; G.teams = !demo && !!cfg.teams; G.ff = G.teams && !!cfg.ff; G.sudden = false; G.banner = 0; G.word = 'Timber!'; G.win = null;
  if (G.teams) { // red starts on the left, blue on the right
    const used = new Set(); for (const t of [0, 1]) for (const f of G.f) if (cfg.slots[f.slot].team === t) { f.team = t; const k = [[0, 2, 3, 1], [1, 3, 2, 0]][t].find(q => !used.has(q)); used.add(k); f.x = G.stage.spawn[k]; f.dir = f.x > 0 ? -1 : 1; }
  }
  for (const f of G.f) { f.y = Math.min(...G.stage.solids.filter(s => f.x > s.x && f.x < s.x + s.w).map(s => s.y), 0); f.pyy = f.y; }
  G.cam = { x: 0, y: -120, z: .8 };
}
const demoMatch = () => setup(ROSTER.map((_, c) => c).sort(() => Math.random() - .5).slice(0, 4).map(c => ({ t: 'cpu', c })), Math.floor(Math.random() * STAGES.length), true);

function setSt(f, st) { f.st = st; f.t = 0; f.charge = 0; f.boost = 0; }
function begin(f, m) { setSt(f, 'attack'); f.mv = m; f.hit = new Set(); f.acc = 0; f.lag = ROSTER[f.ci].lag; }

function control(f) {
  const d = ROSTER[f.ci], I = f.in, P = f.pr, press = k => I[k] && !P[k];
  if (f.st === 'ledge') {
    f.vx = f.vy = 0; f.t++;
    const away = I.x * f.dir < -.5;
    if (f.t > 8 && press('atk')) { leaveLedge(f, 1); begin(f, d.mv.ledge); }
    else if (f.t > 8 && (press('jump') || I.y < -.5)) { leaveLedge(f, 0); f.vy = -d.jump * 1.03; f.vx = f.dir * 2; }
    else if (f.t > 8 && I.x * f.dir > .5) leaveLedge(f, 1);
    else if ((f.t > 10 && (I.y > .5 || away)) || f.t > 220) leaveLedge(f, 0);
    return;
  }
  if (f.st === 'hurt') { f.vx += I.x * .1; if (--f.stun <= 0) setSt(f, 'free'); return; }
  if (f.st === 'stun') { f.vx *= .85; if (--f.stun <= 0) { setSt(f, 'free'); f.sh = Math.max(f.sh, 60); } return; }
  if (f.st === 'roll') { f.t++; if (f.ground) f.vx = f.rollDir * 8 * (f.t < 18 ? 1 : .3); if (f.t > 24) { setSt(f, 'free'); f.vx *= .3; } return; }
  if (f.st === 'shield') {
    f.vx *= .8; f.sh -= .32;
    if (f.item && press('atk')) { if (Math.abs(I.x) > .4) f.dir = Math.sign(I.x); throwItem(f, I); return; }
    if (f.sh <= 0) { setSt(f, 'stun'); f.stun = 150; f.vy = -9; f.ground = null; FX.ring(f.x, f.y - 36, 90, colOf(f)); Snd.ko(); return; }
    if (Math.abs(I.x) > .6 && Math.abs(P.x) <= .6) { setSt(f, 'roll'); f.rollDir = Math.sign(I.x); f.inv = Math.max(f.inv, 18); return; }
    if (press('jump')) { setSt(f, 'free'); } else { if (!I.shd || !f.ground) setSt(f, 'free'); return; }
  } else f.sh = Math.min(100, f.sh + .16);

  if (f.st === 'attack') {
    const m = f.mv;
    f.acc = (f.acc || 0) + 1 / f.lag; while (f.acc >= 1) {
      f.acc--;
      if (m.charge && f.t === m.a - 4 && I.atk && f.charge < 50) { f.charge++; f.vx *= .8; f.acc = 0; return; }
      f.t++; m.tick?.(f, f.t); if (f.st !== 'attack' || f.mv !== m) return;
      if (m.multi && f.t > m.a && (f.t - m.a) % m.multi === 0) f.hit.clear();
      if (f.t === m.a && m.r && !G.demo) Snd.swing();
    }
    if (m.rise && f.vy < -.5) f.ground = null; // lift off when used from the floor
    if (f.ground) { if (!m.tick) f.vx *= .84; else f.vx *= .92; } else if (!m.tick || m.rise) f.vx = clamp(f.vx + I.x * .32, -d.air, d.air);
    if (f.t >= m.dur) { setSt(f, 'free'); if (f.item && f.item.uses <= 0) { f.item = null; FX.puff(f.x + f.dir * 30, f.y - 40, '#cf9763', 7); } if (m.rise && !f.ground) f.spent = true; }
    return;
  }
  // free
  const fast = f.swift > 0 ? 1.35 : 1, run = d.run * fast * (f.slow > 0 ? .55 : 1);
  if (f.ground) {
    if (I.shd && f.sh > 8) { setSt(f, 'shield'); return; }
    if (Math.abs(I.x) > .25) { f.dir = Math.sign(I.x); f.vx += clamp(I.x * run - f.vx, -.9, .9); } else f.vx *= .74;
    if (I.y > .6 && P.y <= .6 && f.ground.plat) { f.drop = 12; f.ground = null; f.y += 3; }
  } else {
    if (Math.abs(I.x) > .25) f.vx += clamp(I.x * d.air * fast - f.vx, -.42, .42); else f.vx *= .985;
    if (I.y > .6 && f.vy > 0) f.vy = Math.min(f.vy + .5, 15);
    if (press('shd') && !f.dodged && !f.spent) { setSt(f, 'roll'); f.rollDir = 0; f.dodged = true; f.inv = Math.max(f.inv, 20); f.vx = I.x * 7; f.vy = I.y * 6; return; }
  }
  if (press('jump') && !f.spent) {
    if (f.ground) { f.vy = -d.jump; f.ground = null; f.jumps = d.jumps - 1; Snd.jump(); FX.puff(f.x, f.y, '#ffffffaa', 4); }
    else if (f.jumps > 0) { f.jumps--; f.vy = -d.jump * .94; f.vx = I.x * d.air; Snd.jump(); FX.ring(f.x, f.y, 30, '#fff'); }
  }
  if (f.spent) return;
  if (press('atk')) {
    const near = !f.item && reachItem(f);
    if (near) { f.item = { kind: near.kind, uses: near.uses }; near.life = 0; if (!G.demo) Snd.tone(400, 700, .1, .15, 'triangle'); FX.ring(f.x, f.y - 40, 34, '#fff'); return; }
    if (f.item && (!ITEMS[f.item.kind].mv || Math.abs(I.y) <= .5)) { useItem(f, I); return; }
    if (Math.abs(I.x) > .4) f.dir = Math.sign(I.x);
    const up = I.y < -.5, dn = I.y > .5, sd = Math.abs(I.x) > .4;
    begin(f, f.ground ? (up ? d.mv.up : dn ? d.mv.down : sd ? d.mv.side : d.mv.jab) : (up ? d.mv.uair : dn ? d.mv.dair : sd ? d.mv.fair : d.mv.nair));
  } else if (press('spc')) {
    if (Math.abs(I.x) > .4) f.dir = Math.sign(I.x);
    const k = I.y < -.5 ? 'u' : I.y > .5 ? 'd' : Math.abs(I.x) > .4 ? 's' : 'n', m = d.sp[k];
    if (f.cd[k] > 0) { FX.puff(f.x, f.y - 60, '#ffffff88', 2); return; } // still recharging
    if (m.cd) f.cd[k] = m.cd;
    begin(f, !f.ground && m.inAir ? m.inAir : m);
  }
}
function leaveLedge(f, climb) {
  const l = f.ledge; setSt(f, 'free'); f.ledgeCd = 32;
  if (climb) { f.x = l[0] - l[2] * 34; f.y = l[1]; f.vx = f.vy = 0; f.inv = Math.max(f.inv, 14); f.ground = null; } else f.x = l[0] + l[2] * 24;
}

function physics(f) {
  if (f.st === 'ledge' || f.st === 'held') return;
  const d = ROSTER[f.ci], S = G.stage, hurt = f.st === 'hurt';
  if (f.ground) {
    const g = f.ground; if (g.plat) { f.x += g.dx || 0; f.y = g.y; }
    if (f.x < g.x - 8 || f.x > g.x + g.w + 8) { f.ground = null; f.jumps = Math.min(f.jumps, d.jumps - 1); }
  }
  if (!f.ground) { f.vy = Math.min(f.vy + (hurt ? .5 : d.grav), hurt ? 22 : f.vy > 12 ? 15 : 12); if (hurt) { f.vx *= .972; if (f.vy < 0) f.vy *= .975; } }
  else f.vy = 0;
  const ox = f.x, oy = f.y; f.x += f.vx; f.y += f.vy;
  for (const s of S.solids) {
    const inX = f.x > s.x - 16 && f.x < s.x + s.w + 16;
    if (!f.ground && f.vy >= 0 && inX && oy <= s.y + 1 && f.y >= s.y) land(f, s);
    else if (f.y > s.y + 3 && f.y - 60 < s.y + s.h && inX) {
      if (ox <= s.x - 16) { f.x = s.x - 16; f.vx = hurt ? -f.vx * .6 : 0; }
      else if (ox >= s.x + s.w + 16) { f.x = s.x + s.w + 16; f.vx = hurt ? -f.vx * .6 : 0; }
      else if (oy - 60 >= s.y + s.h - 4) { f.y = s.y + s.h + 60; f.vy = Math.max(1, -f.vy * .4); }
      else if (f.y - s.y < 45) land(f, s);
      else f.x = f.x < s.x + s.w / 2 ? s.x - 16 : s.x + s.w + 16;
    }
  }
  if (!f.ground && f.vy >= 0 && f.drop <= 0) for (const p of S.plats) if (f.x > p.x - 10 && f.x < p.x + p.w + 10 && oy <= p.y + 3 + Math.abs(p.dy || 0) && f.y >= p.y) land(f, p);
  if (!f.ground && f.vy > 0 && f.ledgeCd <= 0 && f.st !== 'hurt' && f.st !== 'stun' && f.st !== 'roll' && f.in.y < .5 && !(f.st === 'attack' && !f.mv.rise))
    for (const l of S.ledges) if ((f.x - l[0]) * l[2] > -4 && (f.x - l[0]) * l[2] < 42 && f.y - l[1] > 18 && f.y - l[1] < 98 && !G.f.some(o => o !== f && o.st === 'ledge' && o.ledge === l)) {
      setSt(f, 'ledge'); f.ledge = l; f.dir = -l[2]; f.x = l[0] + l[2] * 20; f.y = l[1] + 72; f.vx = f.vy = 0; f.spent = f.dodged = false; f.jumps = ROSTER[f.ci].jumps - 1; f.inv = Math.max(f.inv, 24); break;
    }
  if (f.x < BLAST.l || f.x > BLAST.r || f.y > BLAST.b || (f.y < BLAST.t && f.st === 'hurt')) knockedOut(f);
}
function land(f, s) {
  const pad = (G.stage.pads || []).find(p => Math.abs(p.x - f.x) < 46 && p.y === s.y);
  if (pad && f.vy > 5) { pad.hit = 12; f.y = s.y; f.vy = -19.5; f.jumps = ROSTER[f.ci].jumps - 1; f.spent = f.dodged = false; if (!G.demo) Snd.jump(); FX.ring(f.x, f.y - 20, 50, '#d9c8ff'); return; }
  if (f.st === 'hurt' && f.vy > 9) { f.y = s.y; f.vy *= -.55; FX.puff(f.x, f.y, '#fff', 5); return; }
  if (f.vy > 6) FX.puff(f.x, s.y, '#ffffff99', 3);
  f.ground = s; s.plat = G.stage.plats.includes(s); f.y = s.y; f.vy = 0; f.jumps = ROSTER[f.ci].jumps; f.spent = f.dodged = false;
  if (f.st === 'hurt' && f.stun < 14) setSt(f, 'free');
  if (f.st === 'attack' && f.mv.aerial) { setSt(f, 'free'); f.vx *= .5; }
}

const THORN = { dmg: 8, ang: 45, base: 6, grow: 9 };
const during = (f, w) => w && f.t >= w[0] && f.t <= w[1];
function strike(o, f, h, dir, x, y, isShot) {
  if (f.inv > 0 || f.out || f.dead || spared(o, f)) return false;
  const c = f.st === 'attack' ? f.mv : null, shieldUp = f.st === 'shield';
  if (h.soft) { // clouds: wear down and slow, no flinch
    if (shieldUp) return false;
    f.pct = Math.min(999, f.pct + h.dmg); o.dealt += h.dmg; f.show = 6; f.slow = 40; if (o !== f) { f.last = o; f.lastT = 240; } return true;
  }
  if (c && during(f, c.counter)) {
    Snd.block(); f.inv = 26; if (isShot) return true;
    let nx = o.x - o.dir * 46; if (o.ground && !overStage(nx)) nx = o.x + o.dir * 46;
    FX.puff(f.x, f.y - 30, '#ffc39b', 12); f.x = nx; f.y = o.y; f.ground = o.ground; f.vx = f.vy = 0; f.dir = Math.sign(o.x - nx) || 1; begin(f, c.then); o.freeze = 14; return true;
  }
  if (c && during(f, c.thorns)) {
    Snd.block(); f.pct += h.dmg * .35; o.dealt += h.dmg * .35; f.show = 8; f.freeze = 5;
    if (!isShot) strike(f, o, THORN, -dir, x, y, true); return true;
  }
  if (shieldUp) { f.sh -= h.dmg * 1.9; f.vx = dir * h.dmg * .4; Snd.block(); FX.ring(x, y, 24, '#fff'); if (!isShot) o.freeze = 4; return true; }
  let pow = ROSTER[o.ci].pow * (o.big > 0 ? 1.2 : 1) * (o.spirit > 0 && (isShot || h.name) ? 1.35 : 1); if (!isShot) { pow *= 1 + (o.charge || 0) / 50 * .4 + (o.boost || 0); if (h.part === 'head' && owned(o, 'antler').length) pow *= .7; }
  const dmg = h.dmg * pow;
  f.pct = Math.min(999, f.pct + dmg); f.show = 14; if (o !== f) { o.dealt += dmg; f.last = o; f.lastT = 360; } if (h.chill) f.slow = h.chill;
  if (c && c.armor && f.t < c.b && dmg < 13) { Snd.block(); f.freeze = 4; return true; }
  if (h.dizzy && f.ground) { setSt(f, 'stun'); f.stun = h.dizzy; f.freeze = 6; FX.hit(x, y, .3); return true; }
  const v = (h.base + h.grow * 1.65 * f.pct / 100) * (.6 + pow * .4) / (ROSTER[f.ci].weight * (f.big > 0 ? 1.25 : 1)), a = h.ang * Math.PI / 180, p = clamp(v / 28, 0, 1);
  f.vx = Math.cos(a) * v * dir; f.vy = -Math.sin(a) * v; if (f.ground && f.vy > 0) f.vy = -v * .7; f.ground = null; f.y -= 1;
  if (v > 15) letGo(f);
  setSt(f, 'hurt'); f.stun = Math.round(8 + v * 1.45); f.dir = -dir; f.spent = false;
  f.freeze = Math.round((h.multi ? 1 : 3) + p * 9); if (!isShot) o.freeze = f.freeze; G.shake = Math.max(G.shake, p * 14); FX.hit(x, y, p); if (!G.demo) Snd.hit(p);
  return true;
}
// Summons and structures can be hit. A beaver hitting its own dam fires splinters.
function damageShot(s, by) {
  if (s.kind === 'dam' && by === s.o) { s.life = 0; FX.puff(s.x, s.y, '#cf9763', 14); G.shake = 6; for (const v of [-4, -1.5, 1, 3]) shot(by, { kind: 'quill', x: s.x, y: s.y - 6, vx: by.dir * 13, vy: v - 1, r: 10, life: 34, dmg: 4, ang: 40, base: 4, grow: 5 }); return; }
  if (by === s.o || ally(by, s.o)) return;
  s.hp--; FX.hit(s.x, s.y, .2); Snd.block(); if (s.hp <= 0) { s.life = 0; FX.puff(s.x, s.y, '#fff', 8); }
}
function hits(f) {
  const m = f.mv; if (f.st !== 'attack' || !m.r || f.t < m.a || f.t > m.b || f.freeze) return;
  const s = sizeOf(f), spots = m.both ? [1, -1] : [1];
  if (m.reflect) for (const q of G.shots) if (q.o !== f && !spared(q.o, f) && !q.hp && !q.soft && Math.hypot(q.x - f.x, q.y - f.y + 38) < m.r + 22) { q.o = f; q.vx *= -1.25; q.dir *= -1; q.dmg *= 1.2; q.life = Math.max(q.life, 50); q.boomerang = 0; q.seen = null; Snd.block(); }
  for (const k of spots) {
    const x = f.x + m.ox * s * f.dir * k, y = f.y + m.oy * s;
    if (!m.grab) for (const q of [...G.shots]) if (q.hp && !(q.delay > 0) && !f.hit.has(q) && Math.hypot(x - q.x, y - q.y) < m.r * s + q.r) { f.hit.add(q); damageShot(q, f); }
    if (!m.grab) for (const q of [...G.items]) if (q.kind === 'crate' && q.life > 0 && Math.hypot(x - q.x, y - q.y + 23) < m.r * s + 24) breakCrate(q);
    for (const e of G.f) {
      if (e === f || f.hit.has(e) || e.out || e.dead || spared(f, e)) continue;
      const es = sizeOf(e), ny = clamp(y, e.y - 62 * es, e.y - 14);
      if (Math.hypot(x - e.x, y - ny) >= m.r * s + 21 * es) continue;
      if (m.grab) {
        if (e.inv > 0 || e.st === 'held') continue;
        setSt(e, 'held'); e.holder = f; e.ground = null; e.vx = e.vy = 0; begin(f, m.then); f.holding = e; Snd.block(); return;
      }
      const dir = m.r > 45 || m.both ? Math.sign(e.x - f.x) || f.dir : f.dir;
      if (strike(f, e, m, dir, (x + e.x) / 2, (y + ny) / 2)) f.hit?.add(e);
      if (f.st !== 'attack' || f.mv !== m) return; // countered
    }
  }
}
function knockedOut(f) {
  const x = clamp(f.x, BLAST.l + 60, BLAST.r - 60), y = clamp(f.y, BLAST.t + 60, BLAST.b - 60);
  FX.blast(x, y, Math.atan2(-120 - y, -x), colOf(f)); G.shake = 16; if (!G.demo) Snd.ko();
  if (!G.over) {
    f.falls++; if (f.last && f.lastT > 0 && !ally(f.last, f)) f.last.ko++;
    if (!G.demo && (!G.timed || G.sudden)) f.lives--;
  }
  letGo(f); f.big = f.swift = f.spirit = f.slow = 0; f.last = null; f.pct = 0; f.vx = f.vy = 0; setSt(f, 'free'); f.ground = null; f.spent = false; f.sh = 100;
  if (f.lives <= 0) { f.out = true; f.place = G.f.filter(q => !q.out).length + 1; } else f.dead = 70;
  const left = G.f.filter(q => !q.out); if (!G.demo && !G.over && new Set(left.map(sideOf)).size <= 1) { G.over = 1; G.win = left[0] || f; }
}
// A side is a team, or a single fighter when teams are off.
const sideOf = f => f.team ?? 'solo' + f.slot;
const score = f => f.ko - f.falls;
const sideScore = k => G.f.filter(f => sideOf(f) === k).reduce((n, f) => n + score(f), 0);
function timeUp() {
  const sides = [...new Set(G.f.map(sideOf))], top = Math.max(...sides.map(sideScore)), tied = sides.filter(k => sideScore(k) === top);
  if (tied.length === 1) { G.over = 1; G.word = 'Time!'; G.win = G.f.filter(f => sideOf(f) === tied[0]).sort((a, b) => score(b) - score(a))[0]; return; }
  // Tied: one life each, at high damage, no items lying around.
  G.sudden = true; G.banner = 130; G.shots = []; G.items = []; Snd.beep(1);
  for (const f of G.f) {
    f.item = null; f.holding = null;
    if (!tied.includes(sideOf(f))) { f.out = true; f.place = tied.length + 1; continue; }
    setSt(f, 'free'); f.lives = 1; f.dead = 0; f.pct = 150; f.vx = f.vy = 0; f.ground = null; f.last = null; f.freeze = 0; f.big = f.swift = f.spirit = f.slow = 0; f.sh = 100; respawn(f); f.y = -300; f.inv = 80;
  }
}
function respawn(f) { f.x = G.stage.spawn[f.slot]; f.y = -430; f.inv = 130; f.vy = 0; f.jumps = ROSTER[f.ci].jumps; }

function shots() {
  for (const s of G.shots) {
    if (s.delay > 0) { s.delay--; continue; }
    if (s.life <= 0) continue;
    s.t++; s.life--;
    if (s.boomerang) { s.vx -= s.dir * .55; if (s.t > 24) { s.vy += clamp((s.o.y - 62 - s.y) * .02, -.5, .5); if (s.t === 28) s.seen = null; if (Math.hypot(s.x - s.o.x, s.y - s.o.y + 62) < 38 || (s.o.x - s.x) * s.dir > 60) s.life = 0; } }
    if (s.drag) s.vx *= s.drag;
    if (s.seek) { const e = G.f.filter(q => q !== s.o && !ally(q, s.o) && !q.out && !q.dead).sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0]; if (e) { s.vx += clamp((e.x - s.x) * .004, -.12, .12); s.vy = clamp((e.y - 40 - s.y) * .02, -1.6, 1.6); } }
    s.vy += s.g; const oy = s.y; s.x += s.vx; s.y += s.vy;
    if (s.crawl) { if (![...G.stage.solids, ...G.stage.plats].some(q => s.x > q.x && s.x < q.x + q.w && Math.abs(q.y - s.y - 14) < 12)) s.life = 0; }
    else if (!s.soft && !s.boomerang && !s.still) {
      let on = false;
      for (const q of [...G.stage.solids, ...(s.roll ? G.stage.plats : [])]) if (s.x > q.x && s.x < q.x + q.w && s.y + s.r > q.y && s.y < q.y + (q.h || 12)) {
        if (s.roll && oy + s.r <= q.y + 14) { s.y = q.y - s.r; s.vy = 0; on = true; if (s.impact) s.life = 0; if (s.settle) s.vx = q.dx || 0; }
        else if (s.kind === 'wolf') { s.x -= s.vx; if (s.vy >= 0) s.vy = -11; }
        else if (q.h) s.life = 0;
      }
      if (s.kind === 'wolf' && on && !overStage(s.x + s.vx * 4) && G.stage.solids.some(q => (q.x + q.w / 2 - s.x) * s.vx > 0)) s.vy = -10; // leap gaps
    }
    if (s.life <= 0) continue;
    if (s.clears || s.kind === 'dam') for (const q of G.shots) if (q.o !== s.o && !ally(q.o, s.o) && !q.soft && !(q.delay > 0) && q.life > 0 && Math.hypot(q.x - s.x, q.y - s.y) < s.r + q.r) {
      if (s.clears) { if (q.hp) damageShot(q, s.o); else q.life = 0; } else if (q.kind !== 'dam' && q.kind !== 'decoy') { q.life = 0; damageShot(s, q.o); }
    }
    if (s.kind === 'dam') { for (const f of G.f) if (f !== s.o && !ally(f, s.o) && !f.out && !f.dead && f.st !== 'held' && Math.abs(f.x - s.x) < 40 && f.y > s.y - 24 && f.y < s.y + 60) { const k = f.x < s.x ? -1 : 1; f.x = s.x + k * 40; if (f.vx * k < 0) f.vx = 0; } continue; }
    for (const f of G.f) if ((f !== s.o || s.all) && !f.out && !f.dead && f.inv <= 0 && s.life > 0) {
      const seen = s.seen?.get(f); if (seen !== undefined && (!s.rehit || s.t - seen < s.rehit)) continue;
      if (Math.hypot(s.x - f.x, s.y - clamp(s.y, f.y - 62, f.y - 12)) < s.r + 21 && strike(s.o, f, s, (s.still ? 0 : Math.sign(s.vx)) || Math.sign(f.x - s.x) || s.dir, s.x, s.y, true)) {
        if (s.pierce) (s.seen ??= new Map()).set(f, s.t); else { s.life = 0; if (s.kind === 'decoy') { FX.ring(s.x, s.y, 70, '#ffc39b'); FX.puff(s.x, s.y, '#e2703a', 14); } }
      }
    }
  }
  for (const s of [...G.shots]) if (s.life <= 0 && s.boom) boom(s);
  G.shots = G.shots.filter(s => s.life > 0 && s.x > BLAST.l - 200 && s.x < BLAST.r + 200 && s.y < 700);
}

/* ---------- CPU ---------- */
function think(f) {
  const I = NOIN(), a = f.ai, L = G.demo ? 3 : cfg.cpu, S = G.stage, d = ROSTER[f.ci];
  if (f.dead || f.out) return I;
  if (a.hold > 0) { a.hold--; return a.keep; }
  const foes = G.f.filter(e => e !== f && !ally(e, f) && !e.out && !e.dead); if (!foes.length) return I;
  for (const s of G.shots) if (s.kind === 'decoy' && s.o !== f && !ally(s.o, f) && L < 4) foes.push({ x: s.x, y: s.y + s.r, st: 'free', pct: 0, inv: 0 }); // fall for decoys
  const e = foes.reduce((m, q) => Math.hypot(q.x - f.x, q.y - f.y) < Math.hypot(m.x - f.x, m.y - f.y) ? q : m);
  const dx = e.x - f.x, dy = e.y - f.y, ad = Math.abs(dx), over = x => S.solids.find(s => x > s.x && x < s.x + s.w);
  if (f.st === 'ledge') { if (f.t > 26 - L * 5) { const r = Math.random(); if (r < .4) I.x = f.dir; else if (r < .75) I.jump = 1; else I.atk = 1; } return I; }
  const under = over(f.x);
  if (f.ground && over(f.x + Math.sign(f.vx) * 55)) a.goal = null;
  if (!f.ground && (!under || f.y > under.y + 10)) { // get back to the stage
    // Mid-leap between islands, keep heading for the far one.
    const s = a.goal && f.y < a.goal.y + 60 ? a.goal : S.solids.reduce((m, q) => Math.abs(q.x + q.w / 2 - f.x) - q.w / 2 < Math.abs(m.x + m.w / 2 - f.x) - m.w / 2 ? q : m);
    const edge = f.x < s.x + s.w / 2 ? s.x : s.x + s.w, side = f.x < edge ? 1 : -1, wall = Math.abs(f.x - edge) < 24 && f.y > s.y + 90;
    I.x = wall ? 0 : side;
    if (f.vy > 1 && f.jumps > 0 && f.y > s.y - 40 && !f.pr.jump) I.jump = 1;
    else if (f.vy > 2 && f.jumps <= 0 && !f.spent && f.y > s.y + 30 && !f.pr.spc && Math.random() < .3 + L * .2) { I.spc = 1; I.y = -1; }
    return I;
  }
  if (f.st === 'shield') { I.shd = (a.sh = (a.sh || 0) - 1) > 0 ? 1 : 0; return I; }
  const danger = G.shots.some(s => s.o !== f && !spared(s.o, f) && Math.abs(s.x - f.x) < 120 && (f.x - s.x) * s.vx > 0 && Math.abs(s.y - f.y + 40) < 60) || (e.st === 'attack' && e.t < e.mv.a && ad < 105 && Math.abs(dy) < 80);
  const sd = d.sp.d; if (danger && (sd.counter || sd.thorns) && f.st === 'free' && !f.cd.d && !f.pr.spc && Math.random() < .02 + L * .025) { I.spc = 1; I.y = 1; return I; }
  if (danger && Math.random() < .025 + L * .055) { if (f.ground) { I.shd = 1; a.sh = 18; } else I.shd = 1; return I; }
  // go for an item if one is close and nobody is in the way
  let it = null;
  if (ad > 110 && L > 0) for (const q of G.items) { const t = ITEMS[q.kind]; if (!q.on || (f.item && !t.take) || (q.kind === 'honey' && f.pct < 15)) continue; const D = Math.abs(q.x - f.x); if (D < 430 && Math.abs(q.y - f.y) < 150 && (!it || D < Math.abs(it.x - f.x))) it = q; }
  const gx = it ? it.x - f.x : dx, gy = it ? it.y - f.y : dy, gd = Math.abs(gx);
  // move
  a.wander = (a.wander || 0) - 1; if (a.wander < 0) { a.wander = rnd(20, 70); a.back = Math.random() < .32 - L * .06; }
  I.x = gd > (it ? 24 : 48) ? Math.sign(gx) * (a.back && !it ? -1 : 1) : 0;
  const ahead = f.x + I.x * 55;
  if (f.ground && !f.ground.plat && I.x && !over(ahead)) {
    const far = S.solids.find(s => s !== f.ground && (s.x + s.w / 2 - f.x) * I.x > 0 && gx * I.x > 100);
    if (far) { I.jump = !f.pr.jump ? 1 : 0; a.goal = far; } else I.x = 0;
  }
  const wall = S.solids.find(s => f.ground && s !== f.ground && ahead > s.x && ahead < s.x + s.w && s.y < f.y - 5); if (wall && !f.pr.jump) I.jump = 1;
  if (gy < -80 && gd < 230 && !f.pr.jump && Math.random() < .1 && (f.ground || f.vy > 0)) I.jump = 1;
  if (gy > 70 && f.ground?.plat && Math.random() < .12) { I.y = 1; I.x = 0; }
  if (it) { if (!ITEMS[it.kind].take && f.st === 'free' && !f.pr.atk && Math.abs(gy) < 40 && gd < (it.kind === 'crate' ? 55 : 45)) { I.atk = 1; I.x = 0; I.jump = 0; f.dir = Math.sign(gx) || f.dir; } return I; }
  // attack
  if (f.st !== 'free' || f.pr.atk || f.pr.spc) return I;
  if (Math.random() < .035 + L * .06) {
    const act = (k, x, y, n = 0) => { I[k] = 1; I.x = x; I.y = y; I.jump = 0; if (n) { a.hold = n; a.keep = { ...I }; } };
    const sx = Math.sign(dx) || 1, kill = e.pct > 75, r = Math.random();
    if (e.inv > 0) return I;
    const special = () => { // any special that suits this distance and is ready
      const ok = ['n', 's', 'd'].filter(k => { const m = d.sp[k]; return m.use && !f.cd[k] && ad >= m.use[0] && ad <= m.use[1] && (k !== 's' || [.25, .5, .75, 1].every(q => over(f.x + sx * q * Math.min(260, ad + 60)))); });
      const k = ok[Math.floor(Math.random() * ok.length)]; if (!k) return;
      if (k === 's') act('spc', sx, 0, d.sp.s.hold === 0 ? Math.min(60, Math.round(ad / 9) + 12) : 0); else if (k === 'd') act('spc', 0, 1); else if (f.dir === sx) act('spc', 0, 0); else I.x = sx;
    };
    const rg = f.item && ITEMS[f.item.kind].range;
    if (rg && ad > rg[0] && ad < rg[1] && Math.abs(dy) < 70 && r < .8) { act('atk', f.dir === sx ? 0 : sx, 0); return I; }
    if (ad < (f.item ? 125 : 100) && Math.abs(dy) < 50) { if (!f.ground) act('atk', ad > 40 ? sx : 0, 0); else if (kill || r < .3) act('atk', sx, 0, kill && L > 1 ? Math.floor(rnd(0, 20)) : 0); else if (r < .55) { f.dir = sx; act('atk', 0, 0); } else if (r < .74) act('atk', 0, 1); else special(); }
    else if (ad < 60 && dy < -40 && dy > -160) act('atk', 0, -1);
    else if (ad < 45 && dy > 20 && dy < 110 && !f.ground && under) act('atk', 0, 1);
    else if (sd.heal && !f.cd.d && f.pct > 40 && ad > 300) act('spc', 0, 1);
    else if (Math.abs(dy) < 70 && r < .5) special();
  }
  return I;
}

/* ---------- input ---------- */
const keys = {}, touch = NOIN();
const K1 = { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', atk: 'KeyF', spc: 'KeyG', shd: 'KeyH', j: 'Space' };
const K2 = { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', atk: 'KeyK', spc: 'KeyL', shd: 'Semicolon' };
function readKeys(I, k) {
  if (keys[k.l]) I.x = -1; if (keys[k.r]) I.x = 1; if (keys[k.u]) I.y = -1; if (keys[k.d]) I.y = 1;
  // Up also jumps, unless it is aiming an attack or special.
  if (keys[k.u] && !keys[k.atk] && !keys[k.spc] || k.j && keys[k.j]) I.jump = 1;
  for (const b of ['atk', 'spc', 'shd']) if (keys[k[b]]) I[b] = 1;
}
function readPad(I, p) {
  if (!p) return; const b = i => p.buttons[i]?.pressed, x = p.axes[0] || 0, y = p.axes[1] || 0;
  if (Math.abs(x) > .25) I.x = x; if (Math.abs(y) > .35) I.y = y; if (b(14)) I.x = -1; if (b(15)) I.x = 1; if (b(12)) I.y = -1; if (b(13)) I.y = 1;
  if (b(2) || b(3)) I.jump = 1; if (b(0)) I.atk = 1; if (b(1)) I.spc = 1; if (b(4) || b(5) || b(6) || b(7)) I.shd = 1;
}
const pads = () => { try { return [...navigator.getGamepads()].filter(Boolean); } catch { return []; } };
function readHumans() {
  const H = G.f.filter(f => f.kind === 'human'), P = pads();
  H.forEach((f, j) => {
    const I = NOIN(); if (j === 0) { readKeys(I, K1); if (H.length === 1) readKeys(I, K2); if (touch.x) I.x = touch.x; if (touch.y) I.y = touch.y; for (const b of ['jump', 'atk', 'spc', 'shd']) if (touch[b]) I[b] = 1; }
    if (j === 1) readKeys(I, K2);
    readPad(I, P[P.length >= H.length || H.length < 3 ? j : j - 2]); f.in = I;
  });
}

/* ---------- step ---------- */
function step() {
  G.T++;
  for (const p of G.parts) { p.t++; p.x += p.vx; p.y += p.vy; p.vx *= .93; p.vy *= .93; } G.parts = G.parts.filter(p => p.t < p.life);
  G.shake *= .86;
  if (G.count > 0) { G.count--; if (G.count === 180 || G.count === 130 || G.count === 80) Snd.beep(0); if (G.count === 30) { G.live = true; Snd.beep(1); } }
  if (G.banner > 0) G.banner--;
  if (G.timed && G.live && !G.over && !G.sudden) { G.time--; if (G.time <= 600 && G.time > 0 && G.time % 60 === 0) Snd.beep(0); if (G.time <= 0) timeUp(); }
  if (G.over) { G.over++; if (G.over % 3) return; }
  for (const p of G.stage.plats) { const x = p.x, y = p.y; if (p.mx) p.x = p.hx + Math.sin(G.T * p.sp) * p.mx; if (p.my) p.y = p.hy + Math.sin(G.T * p.sp) * p.my; p.dx = p.x - x; p.dy = p.y - y; }
  readHumans();
  for (const p of G.stage.pads || []) if (p.hit > 0) p.hit--;
  stepItems();
  for (const f of G.f) {
    if (f.out) continue; f.anim++; if (f.show) f.show--; if (f.lastT) f.lastT--;
    if (f.dead) { if (--f.dead === 0) respawn(f); continue; }
    if (f.kind === 'cpu') f.in = think(f);
    if (!G.live) f.in = NOIN();
    if (f.freeze > 0) { f.freeze--; continue; }
    if (f.inv > 0) f.inv--; if (f.drop > 0) f.drop--; if (f.ledgeCd > 0) f.ledgeCd--;
    if (f.slow > 0) f.slow--; for (const k of ['big', 'swift', 'spirit']) if (f[k] > 0) f[k]--; for (const k in f.cd) if (f.cd[k] > 0) f.cd[k] -= f.spirit > 0 ? 5 : 1;
    if (f.st === 'held') { const h = f.holder; if (h.st === 'attack' && h.mv.hold && h.holding === f) { f.x = h.x + h.dir * h.mv.hold.x; f.y = h.y - h.mv.hold.y; f.pr = f.in; } else { setSt(f, 'free'); f.ground = null; } continue; }
    control(f); physics(f); f.pr = f.in;
  }
  // Standing fighters nudge apart instead of stacking on one spot.
  for (const a of G.f) for (const b of G.f) if (a.slot < b.slot && a.ground && a.ground === b.ground && !a.out && !b.out && !a.dead && !b.dead && a.st !== 'roll' && b.st !== 'roll' && a.st !== 'held' && b.st !== 'held') {
    const gap = b.x - a.x; if (Math.abs(gap) < 38) { const s = (gap || 1) > 0 ? 1 : -1; a.x -= s * 1.6; b.x += s * 1.6; }
  }
  for (const f of G.f) if (!f.out && !f.dead) hits(f);
  shots();
  if (G.over > 130 && mode === 'fight') results();
}

/* ---------- drawing ---------- */
let W = 0, H = 0, DPR = 1;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; }
addEventListener('resize', resize); resize();

function camera() {
  const A = G.f.filter(f => !f.out && !f.dead), c = G.cam; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const f of A) { x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); y0 = Math.min(y0, f.y); y1 = Math.max(y1, f.y); }
  if (!A.length) { x0 = x1 = 0; y0 = y1 = -80; }
  x0 = clamp(x0, BLAST.l + 200, BLAST.r - 560); x1 = clamp(x1, BLAST.l + 560, BLAST.r - 200); y0 = clamp(y0, -640, 0); y1 = clamp(y1, -200, 330);
  const z = clamp(Math.min(W / (x1 - x0 + 380), H / (y1 - y0 + 360)), .2, Math.max(.5, Math.min(1.5, Math.min(W / 760, H / 440))));
  c.x += ((x0 + x1) / 2 - c.x) * .07; c.y += ((y0 + y1) / 2 - 40 - c.y) * .07; c.z += (z - c.z) * .05;
}
function drawWorld() {
  const S = G.stage, c = G.cam, sh = calm ? 0 : G.shake;
  drawSky(cx, S, W, H, c, G.T);
  cx.save(); cx.translate(W / 2 + rnd(-sh, sh), H / 2 + rnd(-sh, sh)); cx.scale(c.z, c.z); cx.translate(-c.x, -c.y);
  drawStage(cx, S, G.T);
  for (const q of G.items) drawLoose(cx, q);
  for (const f of G.f) {
    if (f.out || f.dead) continue;
    for (const [k, col] of [['swift', '#7cc65a'], ['spirit', '#c9a6ff'], ['big', '#ffc65c']]) if (f[k] > 0 && (f[k] > 90 || f[k] % 12 < 6)) { cx.globalAlpha = .28; cx.fillStyle = col; cx.beginPath(); cx.ellipse(f.x, f.y - 38 * sizeOf(f), 50 * sizeOf(f) + Math.sin(f.anim * .2) * 4, 60 * sizeOf(f), 0, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    if (f.inv > 90) { cx.fillStyle = colOf(f); cx.globalAlpha = .25; cx.beginPath(); cx.ellipse(f.x, f.y - 36, 48, 58, 0, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    cx.save(); cx.translate(f.x + (f.freeze && f.st === 'hurt' && !calm ? rnd(-4, 4) : 0), f.y);
    if (f.inv > 0 && f.anim % 6 < 3) cx.globalAlpha = .5; if (f.spent) cx.filter = 'brightness(.6)';
    drawFighter(cx, f); cx.restore();
    if (f.st === 'attack' && f.mv.r && f.t >= f.mv.a && f.t <= f.mv.b + 2) swoosh(f);
    if (f.st === 'shield') { cx.globalAlpha = .45; cx.fillStyle = colOf(f); cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.beginPath(); cx.arc(f.x, f.y - 36, 22 + f.sh * .3, 0, 7); cx.fill(); cx.globalAlpha = 1; cx.stroke(); }
    if (f.st === 'stun') for (let i = 0; i < 3; i++) { const a = f.anim * .1 + i * 2.1; cx.fillStyle = '#ffc65c'; cx.beginPath(); cx.arc(f.x + Math.cos(a) * 30, f.y - 96 + Math.sin(a) * 8, 6, 0, 7); cx.fill(); }
    if (!G.demo) tag(f);
  }
  for (const s of G.shots) drawShot(cx, s);
  for (const p of G.parts) part(p);
  cx.restore();
}
function swoosh(f) {
  const m = f.mv, s = sizeOf(f), k = (f.t - m.a) / (m.b - m.a + 2); cx.save(); cx.globalAlpha = .75 * (1 - k); cx.strokeStyle = '#fff'; cx.lineCap = 'round';
  for (const q of m.both ? [1, -1] : [1]) { const a = m.r > 45 ? k * 6 : Math.atan2(m.oy + 36, m.ox * f.dir * q); cx.lineWidth = 11 * (1 - k * .6); cx.beginPath(); cx.arc(f.x + m.ox * s * f.dir * q * .55, f.y + (m.oy * .6 - 14) * s, m.r * s * 1.05, a - 1, a + 1); cx.stroke(); } cx.restore();
}
function tag(f) {
  const y = f.y - 104 * sizeOf(f); cx.font = '800 17px Figtree,sans-serif'; cx.textAlign = 'center'; cx.lineWidth = 5; cx.strokeStyle = INK; cx.fillStyle = colOf(f);
  const t = f.kind === 'cpu' ? 'CPU' + (G.teams ? ' ' + (f.slot + 1) : '') : 'P' + (f.slot + 1); cx.lineJoin = 'round'; cx.strokeText(t, f.x, y); cx.fillText(t, f.x, y);
  // Pointer when a fighter is off screen.
  const c = G.cam, sx = (f.x - c.x) * c.z + W / 2, sy = (f.y - 36 - c.y) * c.z + H / 2;
  if (sx < 0 || sx > W || sy < 0 || sy > H) { cx.beginPath(); cx.arc(c.x + (clamp(sx, 26, W - 26) - W / 2) / c.z, c.y + (clamp(sy, 26, H - 26) - H / 2) / c.z, 16 / c.z, 0, 7); cx.fill(); cx.stroke(); }
}
function part(p) {
  const k = p.t / p.life; cx.save(); cx.globalAlpha = 1 - k; cx.fillStyle = cx.strokeStyle = p.col; cx.translate(p.x, p.y);
  if (p.k === 'dot') { cx.beginPath(); cx.arc(0, 0, p.r * (1 - k * .5), 0, 7); cx.fill(); }
  else if (p.k === 'zed') { cx.font = '26px "Titan One",sans-serif'; cx.fillText('z', 0, 0); }
  else if (p.k === 'ring') { cx.lineWidth = 9 * (1 - k); cx.beginPath(); cx.arc(0, 0, p.r * (.3 + k * .7), 0, 7); cx.stroke(); }
  else if (p.k === 'star') { cx.beginPath(); for (let i = 0; i < 16; i++) { const r = p.r * (i % 2 ? .4 : 1) * (.6 + k * .6), a = i * .3927 + p.x; cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } cx.fill(); }
  else { cx.rotate(p.ang); for (const [w, col] of [[95, p.col], [52, '#fff3dc']]) { cx.fillStyle = col; cx.beginPath(); cx.moveTo(-160, -w * (1 - k)); cx.lineTo(900 * Math.min(1, k * 4), 0); cx.lineTo(-160, w * (1 - k)); cx.fill(); } }
  cx.restore();
}
function word(t, x, y, size, col, al = 'center') { cx.font = `${size}px "Titan One",Figtree,sans-serif`; cx.textAlign = al; cx.lineJoin = 'round'; cx.lineWidth = size * .2; cx.strokeStyle = INK; cx.strokeText(t, x, y); cx.fillStyle = col; cx.fillText(t, x, y); }
function hud() {
  const n = G.f.length, w = Math.min(210, (W - 16) / n), x0 = W / 2 - w * n / 2, small = w < 150;
  G.f.forEach((f, i) => {
    const x = x0 + i * w, y = H - 68; cx.globalAlpha = f.out ? .35 : 1;
    cx.fillStyle = '#1c1533cc'; cx.beginPath(); cx.roundRect(x + 4, y, w - 8, 58, 12); cx.fill(); cx.fillStyle = colOf(f); cx.beginPath(); cx.roundRect(x + 4, y, small ? 7 : 56, 58, 12); cx.fill();
    if (!small) { cx.save(); cx.beginPath(); cx.roundRect(x + 4, y, 56, 58, 12); cx.clip(); cx.translate(x + 30, y + 64); cx.scale(.72, .72); drawFighter(cx, { ...f, item: null, big: 0, st: 'free', vx: 0, ground: true, dir: 1, anim: 30, mv: null }); cx.restore(); }
    const tx = x + (small ? 18 : 68), p = Math.round(f.pct), heat = clamp(p / 130, 0, 1), j = f.show && !calm ? rnd(-3, 3) : 0;
    word(p + '%', tx + j, y + 31 + j, small ? 22 : 29, `rgb(255,${Math.round(243 - heat * 160)},${Math.round(220 - heat * 160)})`, 'left');
    cx.fillStyle = colOf(f); if (G.timed && !G.sudden) { cx.font = '800 14px Figtree,sans-serif'; cx.textAlign = 'left'; const n = score(f); cx.fillText(`${n > 0 ? '+' : ''}${n} ${small ? '' : Math.abs(n) === 1 ? 'point' : 'points'}`, tx, y + 49); } else for (let k = 0; k < f.lives; k++) { cx.beginPath(); cx.arc(tx + 6 + k * 14, y + 46, 5, 0, 7); cx.fill(); }
    if (f.item && !small) { const d = ITEMS[f.item.kind]; cx.save(); cx.translate(x + w - 34, y + 24); cx.scale(.62, .62); if (d.len) { cx.rotate(-.6); cx.translate(-d.len / 2, 0); } drawItem(cx, f.item.kind); cx.restore(); if (d.uses > 1) { cx.font = '800 14px Figtree,sans-serif'; cx.textAlign = 'right'; cx.fillStyle = '#fff3dc'; cx.fillText('x' + Math.max(0, f.item.uses), x + w - 12, y + 49); } }
    const sp = ROSTER[f.ci].sp, big = Object.keys(sp).reduce((m, k) => (sp[k].cd || 0) > (sp[m].cd || 0) ? k : m, 'n'), tot = sp[big].cd;
    if (tot > 200) { const q = 1 - (f.cd[big] || 0) / tot; cx.fillStyle = '#ffffff33'; cx.fillRect(tx, y + 53, w - (small ? 30 : 82), 3); cx.fillStyle = q >= 1 ? '#ffc65c' : '#fff'; cx.fillRect(tx, y + 53, (w - (small ? 30 : 82)) * q, 3); }
    cx.globalAlpha = 1;
  });
  if (G.timed) { // clock, with team totals either side
    const t = Math.max(0, Math.ceil(G.time / 60)), hot = t <= 10 && !G.sudden, z = Math.min(44, W * .09) * (hot && !calm ? 1.1 + .15 * ((G.time % 60) / 60) : 1);
    word(G.sudden ? 'Sudden death' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, W / 2, 48, G.sudden ? z * .7 : z, hot || G.sudden ? '#ff5a4f' : '#fff3dc');
    if (G.teams && !G.sudden) for (const k of [0, 1]) word(String(sideScore(k)), W / 2 + (k ? 1 : -1) * Math.min(105, W * .19), 48, Math.min(40, W * .08), TEAMS[k].col);
  }
  if (G.banner > 0) word('Sudden death', W / 2, H * .4, Math.min(W * .11, 100), '#ff5a4f');
  const S = Math.min(W * .16, 130);
  if (G.count > 30) word(G.count > 180 ? 'Ready' : String(Math.ceil((G.count - 30) / 50)), W / 2, H * .4, S, '#ffc65c'); else if (G.count > 0) word('Rumble!', W / 2, H * .4, S, '#ff5a4f');
  if (G.over) word(G.word, W / 2, H * .4, S * Math.min(1, G.over / 14), '#ffc65c');
}

/* ---------- opening cinematic ---------- */
const SHOT = .95, CLASH = 2.6 + SHOT * ROSTER.length, INTRO_END = CLASH + 3;
const actors = ROSTER.map((_, i) => mk(i, i % 4, 'cpu', -1));
function intro(t) {
  const ease = k => 1 - (1 - clamp(k, 0, 1)) ** 3, U = Math.min(W, H * 1.5);
  if (t < 2.6) { // the mountain at dusk
    drawSky(cx, STAGES[0], W, H, { x: t * 260, y: 420 - ease(t / 2.6) * 420 }, t * 60);
    cx.globalAlpha = clamp((t - .4) * 2, 0, 1) * clamp((2.5 - t) * 3, 0, 1); word('One summit.', W / 2, H * .36, U * .085, '#fff3dc'); cx.globalAlpha = 1;
  } else if (t < CLASH) { // one shot per fighter
    const q = (t - 2.6) / SHOT, i = Math.min(ROSTER.length - 1, Math.floor(q)), k = q - i, d = ROSTER[i], a = actors[i], inn = ease(k * 4), side = i % 2 ? -1 : 1;
    cx.fillStyle = d.bg; cx.fillRect(0, 0, W, H);
    cx.save(); cx.translate(W / 2, H / 2); cx.fillStyle = '#ffffff38'; for (let r = 0; r < 14; r++) { cx.rotate(6.283 / 14); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(W + H, -(W + H) * .09); cx.lineTo(W + H, (W + H) * .09); cx.fill(); } cx.restore();
    cx.fillStyle = INK; cx.beginPath(); cx.moveTo(0, H * .8); cx.lineTo(W, H * .72); cx.lineTo(W, H); cx.lineTo(0, H); cx.fill();
    a.dir = side; a.anim = t * 60; a.ground = {}; a.vx = 0; if (k > .3) { a.st = 'attack'; a.mv = d.mv.side; a.t = Math.min(a.mv.a + 2, (k - .3) * 60); } else { a.st = 'free'; a.vx = 6; }
    cx.save(); cx.translate(W / 2 - side * (U * .24 + (1 - inn) * W), H * .79); const z = U / 178 / d.size * (1 + k * .07); cx.scale(z, z); drawFighter(cx, a); if (a.st === 'attack' && a.t >= a.mv.a && k < .75) { a.x = a.y = 0; swoosh(a); } cx.restore();
    word(d.name, W / 2 + side * (U * .3 + (1 - ease(k * 4 - .5)) * W), H * .34, U * .12, '#fff3dc');
    word(d.kind, W / 2 + side * (U * .3 + (1 - ease(k * 4 - .5)) * W), H * .34 + U * .075, U * .055, '#ffc65c');
    if (k < .08) { cx.fillStyle = '#fff'; cx.globalAlpha = calm ? 0 : .8 - k * 10; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; }
  } else { // the clash, then the title
    const k = (t - CLASH) / 1.1, z = U / 560, S = STAGES[2]; drawSky(cx, S, W, H, { x: t * 40, y: 0 }, t * 60);
    cx.save(); cx.translate(W / 2, H * .86); cx.scale(z, z); cx.fillStyle = S.rock; cx.strokeStyle = INK; cx.lineWidth = 4; cx.fillRect(-1500, 0, 3000, 400); cx.fillStyle = S.top; cx.fillRect(-1500, 0, 3000, 16);
    actors.forEach((a, i) => { const s = i < 4 ? -1 : 1, near = 46 + (i % 4) * 66; a.dir = -s; a.anim = t * 60 + i * 9; a.x = s * (near + Math.max(0, 1 - k) * 420); a.vx = k < 1 ? 7 * -s : 0; a.ground = {}; if (k > .85) { a.st = 'attack'; a.mv = ROSTER[i].mv[i % 4 ? 'up' : 'side']; a.t = Math.min(a.mv.a + 2, (k - .85) * 50); } else a.st = 'free'; cx.save(); cx.translate(a.x, 0); drawFighter(cx, a); cx.restore(); });
    if (k > 1) { const p = Math.min(1, (k - 1) * 2); cx.fillStyle = '#fff'; cx.globalAlpha = 1 - p; cx.beginPath(); for (let i = 0; i < 20; i++) { const r = (i % 2 ? 40 : 110) * (1 + p * 2); cx.lineTo(Math.cos(i * .314) * r, -45 + Math.sin(i * .314) * r); } cx.fill(); cx.globalAlpha = 1; }
    cx.restore();
    if (k > 1.05) { const s = 1 + (1 - ease((k - 1.05) * 3)) * 2; word('Ridgeline', W / 2, H * .24, U * .13 * s, '#ffc65c'); word('Rumble', W / 2, H * .24 + U * .13, U * .13 * s, '#ff5a4f'); }
  }
  cx.font = '700 15px Figtree,sans-serif'; cx.textAlign = 'right'; cx.fillStyle = '#fff3dc'; cx.strokeStyle = INK; cx.lineWidth = 4; cx.strokeText('Tap or press any key to skip', W - 20, H - 20); cx.fillText('Tap or press any key to skip', W - 20, H - 20);
}

/* ---------- screens ---------- */
const coarse = matchMedia('(pointer: coarse)').matches;
function show(m) {
  mode = m; for (const s of ['title', 'select', 'help', 'pause', 'results']) $(s).classList.toggle('on', s === m);
  $('touch').classList.toggle('on', m === 'fight' && coarse && G.f.some(f => f.kind === 'human')); $('pbtn').classList.toggle('on', m === 'fight');
  for (const k in keys) keys[k] = false; Object.assign(touch, NOIN()); $('nub').style.transform = '';
  document.activeElement?.blur?.(); ({ title: $('play'), select: $('start'), help: $('helpx'), pause: $('resume'), results: $('again') })[m]?.focus({ preventScroll: true });
}
function endIntro() { demoMatch(); show('title'); }
function startMatch() {
  if (cfg.teams && new Set(cfg.slots.filter(s => s.t !== 'off').map(s => s.team)).size < 2) { $('warn').textContent = 'Each team needs at least one fighter.'; return; }
  if (cfg.slots.filter(s => s.t !== 'off').length < 2) { $('warn').textContent = 'Turn on at least two fighters.'; return; }
  $('warn').textContent = ''; save(); setup(cfg.slots, cfg.stage, false); show('fight');
}
function results() {
  const w = G.win; $('rname').textContent = G.teams ? `${TEAMS[w.team].name} team wins` : `${ROSTER[w.ci].name} the ${ROSTER[w.ci].kind} ${w.kind === 'cpu' ? '(CPU)' : `(P${w.slot + 1})`} wins`;
  const won = f => sideOf(f) === sideOf(w), rank = f => (won(f) ? 0 : 100) + (G.timed ? -score(f) : f.out ? f.place : 0);
  $('rscore').hidden = !G.timed; $('rnote').textContent = G.sudden ? 'Decided in sudden death.' : G.timed && G.teams ? `Final score: Red ${sideScore(0)}, Blue ${sideScore(1)}` : '';
  $('rbody').innerHTML = [...G.f].sort((a, b) => rank(a) - rank(b)).map(f => `<tr><td><span class="dot" style="background:${colOf(f)}"></span>${ROSTER[f.ci].name} ${f.kind === 'cpu' ? 'CPU' : 'P' + (f.slot + 1)}</td>${G.timed ? `<td>${score(f)}</td>` : ''}<td>${f.ko}</td><td>${f.falls}</td><td>${Math.round(f.dealt)}%</td></tr>`).join('');
  show('results');
}
$('items').innerHTML = ITEM_KEYS.map(k => `<div><canvas width="112" height="96"></canvas><p><b>${ITEMS[k].name}</b><br>${ITEMS[k].say}</p></div>`).join('');
$('slots').innerHTML = cfg.slots.map((_, i) => `<div class="slot" style="background:${PCOL[i]}"><canvas width="400" height="260"></canvas><div class="pick"><button data-s="${i}" data-d="-1" aria-label="Previous fighter, slot ${i + 1}">&#9664;</button><span><b></b><i></i></span><button data-s="${i}" data-d="1" aria-label="Next fighter, slot ${i + 1}">&#9654;</button></div><button data-type="${i}"></button><button data-team="${i}"></button></div>`).join('');
let active = 0;
$('roster').innerHTML = ROSTER.map((d, i) => `<button data-pick="${i}" style="background:${d.bg}" aria-label="${d.name} the ${d.kind}"><canvas width="160" height="150"></canvas>${d.kind}</button>`).join('');
function drawSelect() {
  const A = ROSTER[cfg.slots[active].c];
  $('info').innerHTML = `<h3>${A.name} the ${A.kind}</h3><p>${A.blurb}</p><dl>${[['n', 'Special'], ['s', 'Side + special'], ['u', 'Up + special'], ['d', 'Down + special']].map(([k, t]) => `<div><dt>${A.sp[k].name}</dt><dd><em>${t}</em> ${A.sp[k].say}</dd></div>`).join('')}</dl>`;
  document.querySelectorAll('[data-pick]').forEach((b, i) => b.setAttribute('aria-pressed', i === cfg.slots[active].c));
  document.querySelectorAll('.slot').forEach((el, i) => {
    const s = cfg.slots[i], d = ROSTER[s.c]; el.classList.toggle('off', s.t === 'off'); el.querySelector('b').textContent = d.name; el.querySelector('i').textContent = d.kind; el.classList.toggle('act', i === active); el.style.background = cfg.teams ? TEAMS[s.team].col : PCOL[i]; const tb = el.querySelector('[data-team]'); tb.hidden = !cfg.teams; tb.textContent = TEAMS[s.team].name + ' team'; tb.setAttribute('aria-label', `Slot ${i + 1}: ${TEAMS[s.team].name} team. Switch team`);
    el.querySelector('[data-type]').textContent = { human: 'Player ' + (cfg.slots.slice(0, i + 1).filter(q => q.t === 'human').length), cpu: 'CPU', off: 'Off' }[s.t];
  });
  const chips = (id, list, key) => $(id).innerHTML = list.map(([v, t]) => `<button data-k="${key}" data-v="${v}" aria-pressed="${cfg[key] === v}">${t}</button>`).join('');
  chips('oStage', STAGES.map((s, i) => [i, s.name]), 'stage'); chips('oMode', [['lives', 'Lives'], ['time', 'Timed']], 'mode'); chips('oTeams', [[0, 'Off'], [1, 'On']], 'teams'); chips('oFf', [[0, 'Off'], [1, 'On']], 'ff');
  const timed = cfg.mode === 'time'; $('lLives').textContent = timed ? 'Minutes' : 'Lives'; $('fFf').hidden = !cfg.teams;
  if (timed) chips('oLives', [1, 2, 3, 5].map(n => [n, n]), 'mins'); else chips('oLives', [1, 2, 3, 5].map(n => [n, n]), 'lives'); chips('oItems', ['Off', 'Low', 'Normal', 'High'].map((t, i) => [i, t]), 'items'); chips('oCpu', [[1, 'Easy'], [2, 'Normal'], [3, 'Hard'], [4, 'Brutal']], 'cpu');
}
function drawPortraits() {
  document.querySelectorAll('#roster canvas').forEach((k, i) => { const c = k.getContext('2d'); c.clearRect(0, 0, 160, 150); c.save(); c.translate(80, 142); c.scale(1.12, 1.12); drawFighter(c, { ...actors[i], slot: active, team: cfg.teams ? cfg.slots[active].team : null, st: 'free', ground: {}, vx: 0, dir: 1, anim: performance.now() * .06 + i * 23 }); c.restore(); });
  document.querySelectorAll('.slot canvas').forEach((k, i) => { const c = k.getContext('2d'), s = cfg.slots[i], a = actors[s.c]; c.clearRect(0, 0, 400, 260); c.fillStyle = '#ffffff55'; c.beginPath(); c.ellipse(200, 238, 95, 13, 0, 0, 7); c.fill(); c.save(); c.translate(200, 238); c.scale(1.95, 1.95); drawFighter(c, { ...a, slot: i, team: cfg.teams ? s.team : null, st: 'free', ground: {}, vx: 0, dir: i > 1 ? -1 : 1, anim: performance.now() * .06 + i * 40 }); c.restore(); });
}
$('select').addEventListener('click', e => {
  const cd = e.target.closest('.slot canvas'); if (cd) { active = [...document.querySelectorAll('.slot canvas')].indexOf(cd); drawSelect(); return; }
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.d) { const s = cfg.slots[D.s]; s.c = (s.c + +D.d + ROSTER.length) % ROSTER.length; active = +D.s; } else if (D.pick) { const s = cfg.slots[active]; s.c = +D.pick; if (s.t === 'off') s.t = 'cpu'; } else if (D.type) { const s = cfg.slots[D.type], o = ['human', 'cpu', 'off']; s.t = o[(o.indexOf(s.t) + 1) % 3]; active = +D.type; } else if (D.team) { const s = cfg.slots[D.team]; s.team = 1 - s.team; active = +D.team; } else if (D.k) { cfg[D.k] = D.k === 'mode' ? D.v : +D.v; if (D.k === 'teams' && cfg.teams && cfg.slots.filter(s => s.t !== 'off').length < 3) cfg.slots.forEach(s => { if (s.t === 'off') s.t = 'cpu'; }); } else return;
  save(); drawSelect(); if (D.k) document.querySelector(`[data-k="${D.k}"][data-v="${D.v}"]`)?.focus();
});
function sound() { Snd.set(cfg.sound); $('snd').textContent = $('snd2').textContent = cfg.sound ? 'Sound on' : 'Sound off'; $('snd').setAttribute('aria-pressed', cfg.sound); }
const toggleSound = () => { cfg.sound = !cfg.sound; save(); sound(); };
const bind = (id, fn) => $(id).addEventListener('click', fn);
bind('play', () => { drawSelect(); show('select'); }); bind('how', () => { document.querySelectorAll('#items canvas').forEach((k, i) => { const c = k.getContext('2d'), n = ITEM_KEYS[i], d = ITEMS[n]; c.clearRect(0, 0, 112, 96); c.save(); c.translate(56, 50); c.scale(1.35, 1.35); if (d.len) { c.rotate(-.5); c.translate(-d.len / 2 + 3, 0); } drawItem(c, n); c.restore(); }); show('help'); }); bind('helpx', () => show('title')); bind('replay', () => { introT = 0; show('intro'); });
bind('snd', toggleSound); bind('snd2', toggleSound); bind('start', startMatch); bind('back', () => show('title'));
bind('pbtn', () => show('pause')); bind('resume', () => show('fight')); bind('restart', startMatch); bind('again', startMatch);
for (const id of ['quit', 'change']) bind(id, () => { demoMatch(); drawSelect(); show('select'); });

addEventListener('keydown', e => {
  Snd.boot(); if (e.repeat && mode === 'fight') { e.preventDefault(); return; }
  if (mode === 'intro') { if (!e.repeat) { endIntro(); e.preventDefault(); } return; }
  if (mode === 'fight') { if (e.code === 'Escape' || e.code === 'KeyP') { show('pause'); return; } if (!e.ctrlKey && !e.metaKey) { keys[e.code] = true; e.preventDefault(); } }
  else if (e.code === 'Escape' && mode !== 'results' && mode !== 'title') show(mode === 'pause' ? 'fight' : 'title');
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'fight') show('pause'); });
addEventListener('pointerdown', () => { Snd.boot(); });
cv.addEventListener('click', () => { if (mode === 'intro') endIntro(); });
const stick = $('stick'), nub = $('nub');
const aim = e => { const r = stick.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); touch.x = Math.abs(x) > .25 ? clamp(x / l * 1.3, -1, 1) : 0; touch.y = Math.abs(y) > .4 ? clamp(y / l * 1.2, -1, 1) : 0; nub.style.transform = `translate(${x / l * 40}px,${y / l * 40}px)`; };
stick.addEventListener('pointerdown', e => { stick.setPointerCapture(e.pointerId); aim(e); }); stick.addEventListener('pointermove', e => { if (stick.hasPointerCapture(e.pointerId)) aim(e); });
for (const ev of ['pointerup', 'pointercancel']) stick.addEventListener(ev, () => { touch.x = touch.y = 0; nub.style.transform = ''; });
document.querySelectorAll('.tb').forEach(b => { b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); touch[b.dataset.b] = 1; }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { touch[b.dataset.b] = 0; }); });

/* ---------- loop ---------- */
let last = performance.now(), acc = 0, padStart = false;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const ps = pads().some(p => p.buttons[9]?.pressed); if (ps && !padStart) { if (mode === 'intro') endIntro(); else if (mode === 'fight') show('pause'); else if (mode === 'pause') show('fight'); else if (mode === 'select' || mode === 'results') startMatch(); else if (mode === 'title') $('play').click(); } padStart = ps;
  if (mode === 'intro') { introT += dt; if (introT >= INTRO_END) endIntro(); else intro(introT); }
  if (mode !== 'intro') {
    if (mode !== 'pause' && mode !== 'results') { acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 6) { step(); acc -= 1 / 60; if (mode !== 'intro') camera(); } if (n > 5) acc = 0; }
    drawWorld(); if (!G.demo) hud(); if (mode === 'select') drawPortraits();
  }
  requestAnimationFrame(frame);
}
sound(); if (calm) endIntro(); requestAnimationFrame(frame);
