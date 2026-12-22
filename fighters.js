// Fighter definitions: stats, moves and drawing. Coordinates are relative to the
// fighter's feet, facing right, y pointing down.
const INK = '#1c1533';
const PCOL = ['#ff5a4f', '#38b6ff', '#ffc42e', '#5fd38a'];
const TEAMS = [{ name: 'Red', col: '#ff5a4f' }, { name: 'Blue', col: '#38b6ff' }];
const colOf = f => f.team != null ? TEAMS[f.team].col : PCOL[f.slot % 4];
const ally = (a, b) => a !== b && a.team != null && a.team === b.team;
const spared = (a, b) => ally(a, b) && !G.ff; // teammates cannot hurt each other unless friendly fire is on

// Move: active from frame a to b, over dur frames. Hit circle at ox,oy radius r.
// Extras: part (which body part strikes), charge, both (hits both sides), multi
// (hits again every n frames), armor, grab, counter, thorns, dizzy, reflect,
// rise (recovery move), cd (cooldown frames), use (distances the CPU likes).
const mv = (a, b, dur, ox, oy, r, dmg, ang, base, grow, extra) =>
  ({ a, b, dur, ox, oy, r, dmg, ang, base, grow, ...extra });
const cast = (dur, extra) => mv(999, 0, dur, 0, 0, 0, 0, 0, 0, 0, extra);
const kit = (jab, side, up, down, nair, fair, uair, dair) => {
  for (const m of [side, up, down]) m.charge = 1;
  for (const m of [nair, fair, uair, dair]) m.aerial = 1;
  return { jab, side, up, down, nair, fair, uair, dair, ledge: mv(8, 14, 28, 44, -30, 34, 7, 40, 5, 6, { part: 'paw' }) };
};

const shot = (f, o) => G.shots.push({
  o: f, x: f.x + f.dir * 40, y: f.y - 42, vx: f.dir * 9, vy: 0, g: 0, r: 13, life: 70,
  dmg: 6, ang: 40, base: 4, grow: 5, t: 0, dir: f.dir, ...o
});
const owned = (f, kind) => G.shots.filter(s => s.o === f && s.kind === kind);
const overStage = x => G.stage.solids.some(s => x > s.x && x < s.x + s.w);
const packmate = (f, x, dir, delay) => shot(f, { kind: 'wolf', x, y: f.y - 30, vx: dir * 9.5, dir, g: .6, r: 22, life: 120, dmg: 5, ang: 48, base: 5, grow: 5, roll: 1, pierce: 1, hp: 1, delay });
const cloud = (f, o) => shot(f, { kind: 'cloud', r: 40, life: 190, dmg: 2, soft: 1, rehit: 20, pierce: 1, drag: .93, ...o });
// Release whoever this fighter is holding, with a throw.
const release = (f, h) => { const e = f.holding; f.holding = null; if (e && e.st === 'held' && e.holder === f) { setSt(e, 'free'); e.inv = 0; strike(f, e, h, f.dir, e.x, e.y - 36, true); } };

const ROSTER = [
  { name: 'Bruin', kind: 'Bear', bg: '#e9b872', fur: '#7a4a2e', dark: '#5b3421', belly: '#c08a5a', blurb: 'Slow and huge. Get close, grab hold, throw.',
    run: 5.3, air: 4, jump: 12.9, jumps: 2, weight: 1.3, grav: .63, size: 1.2, pow: 1.17, lag: .97, torso: [25, 24], limb: 12,
    mv: kit(
      mv(5, 9, 21, 46, -36, 28, 6, 45, 4, 4, { part: 'paw' }),
      mv(15, 20, 42, 56, -38, 37, 17, 40, 6, 18, { part: 'two' }),
      mv(11, 17, 38, 16, -84, 40, 14, 86, 6, 15, { part: 'paw' }),
      mv(13, 18, 40, 40, -10, 36, 14, 60, 5, 13, { part: 'two' }),
      mv(6, 18, 32, 0, -36, 50, 9, 45, 4, 9, { part: 'two' }),
      mv(12, 17, 37, 48, -30, 37, 14, 35, 5, 13, { part: 'paw' }),
      mv(8, 13, 31, 6, -84, 35, 11, 85, 5, 10, { part: 'head' }),
      mv(15, 24, 42, 0, 6, 36, 14, -80, 4, 11, { part: 'legs' })),
    sp: {
      n: cast(44, { name: 'Roar', say: 'A wall of sound that shoves rivals back and wipes out projectiles.', part: 'roar', use: [70, 230], tick(f, t) { if (t === 15) { shot(f, { kind: 'roar', vx: f.dir * 8, r: 36, life: 24, dmg: 6, ang: 25, base: 8, grow: 4, pierce: 1, clears: 1 }); G.shake = 7; } } }),
      s: mv(11, 19, 44, 38, -36, 32, 0, 0, 0, 0, { name: 'Bear hug', say: 'Lunging grab that beats shields. Squeezes, then throws.', part: 'two', grab: 1, use: [30, 110], tick(f, t) { if (t > 8 && t < 20) f.vx = f.dir * 7.5; },
        then: cast(46, { part: 'two', hold: { x: 32, y: 8 }, tick(f, t) { f.vx = 0; const e = f.holding; if (e && t % 9 === 0 && t < 32) { e.pct += 2; f.dealt += 2; e.show = 8; FX.hit(e.x, e.y - 36, .1); } if (t === 34) release(f, { dmg: 8, ang: 38, base: 8, grow: 11 }); } }) }),
      u: mv(6, 60, 78, 0, -20, 44, 12, 70, 6, 10, { name: 'Timber slam', say: 'A big leap that crashes back down on the stage.', rise: 1, part: 'two', tick(f, t) {
        if (t === 6) { f.vy = -18; f.slam = 0; FX.puff(f.x, f.y, '#d9b38a', 8); }
        if (t > 32 && t < 58 && !f.ground && overStage(f.x) && f.y < 20) { f.vy = 15; f.slam = 1; }
        if (f.ground && t > 12 && t < 61) { f.t = 61; if (f.slam) { FX.ring(f.x, f.y, 100, '#d9b38a'); G.shake = 10; } } } }),
      d: cast(96, { name: 'Hibernate', say: 'Nap to heal 16% damage. Anyone can wake you.', part: 'sleep', cd: 900, heal: 1, tick(f, t) { f.vx *= .8; if (t > 18 && t % 5 === 0) f.pct = Math.max(0, f.pct - 1); if (t % 26 === 20) FX.zed(f.x + 20, f.y - 70); } })
    } },

  { name: 'Sable', kind: 'Wolf', bg: '#a9b7e8', fur: '#6f7a94', dark: '#4a526b', belly: '#dfe5f0', blurb: 'Quick hunter who never fights alone.',
    run: 7.7, air: 5.3, jump: 13.4, jumps: 2, weight: .88, grav: .66, size: 1, pow: .9, lag: .88, torso: [19, 20], limb: 8, quad: 1,
    mv: kit(
      mv(3, 14, 21, 38, -46, 24, 2, 30, 1.6, 1.5, { part: 'head', multi: 5 }),
      mv(10, 14, 32, 54, -36, 31, 12, 36, 6, 16, { part: 'head' }),
      mv(8, 15, 32, 0, -80, 37, 11, 88, 6, 15, { part: 'spin' }),
      mv(6, 11, 26, 44, -8, 28, 8, 75, 5, 8, { part: 'legs' }),
      mv(4, 15, 25, 0, -36, 45, 7, 45, 4, 8, { part: 'spin' }),
      mv(7, 11, 27, 48, -40, 31, 9, 40, 5, 12, { part: 'head' }),
      mv(5, 10, 25, 4, -82, 32, 8, 85, 5, 10, { part: 'head' }),
      mv(9, 20, 32, 16, 2, 28, 3, -60, 3, 3, { part: 'two', multi: 4 })),
    sp: {
      n: cast(36, { name: 'Howl', say: 'Call one packmate to run in and bite.', part: 'roar', cd: 170, use: [90, 520], tick(f, t) { if (t === 14) { FX.ring(f.x, f.y - 60, 60, '#dfe5f0'); packmate(f, f.x - f.dir * 70, f.dir, 0); } } }),
      s: mv(8, 24, 36, 32, -34, 33, 10, 48, 5, 11, { name: 'Pounce', say: 'A long, fast leap, fangs first.', part: 'head', use: [90, 250], tick(f, t) { if (t === 7) { f.vx = f.dir * 14; f.vy = -6.5; f.ground = null; } if (t > 7 && t < 22) f.vx = f.dir * 12; } }),
      u: mv(6, 26, 40, 0, -44, 42, 3, 82, 5, 5, { name: 'Moon leap', say: 'Spinning climb that bites all the way up.', rise: 1, part: 'spin', multi: 7, tick(f, t) { if (t === 6) { f.vy = -18.5; f.vx = f.in.x * 5; } } }),
      d: cast(48, { name: 'Pack hunt', say: 'The whole pack charges from both sides. Long cooldown.', part: 'roar', cd: 900, use: [60, 480], tick(f, t) { if (t === 20) { G.shake = 6; FX.ring(f.x, f.y - 60, 110, '#dfe5f0'); for (let i = 0; i < 3; i++) packmate(f, f.x - f.dir * (60 + i * 30), f.dir, i * 13); for (let i = 0; i < 2; i++) packmate(f, f.x + f.dir * 420, -f.dir, 16 + i * 16); } } })
    } },

  { name: 'Birch', kind: 'Moose', bg: '#b9d08b', fur: '#8c6247', dark: '#62412f', belly: '#b98c69', blurb: 'Long reach and a charge nobody wants to meet.',
    run: 5.6, air: 4.3, jump: 12.8, jumps: 2, weight: 1.2, grav: .64, size: 1.16, pow: 1, lag: 1.05, torso: [22, 22], limb: 9, quad: 1,
    mv: kit(
      mv(5, 8, 20, 48, -20, 25, 5, 40, 4, 4, { part: 'legs' }),
      mv(14, 19, 41, 60, -58, 39, 15, 42, 6, 17, { part: 'head' }),
      mv(11, 18, 38, 14, -98, 42, 14, 88, 6, 15, { part: 'head' }),
      mv(11, 16, 37, 50, -14, 30, 13, 28, 6, 14, { part: 'legs', both: 1 }),
      mv(6, 15, 30, 0, -34, 48, 8, 45, 4, 9, { part: 'legs' }),
      mv(10, 15, 34, 50, -58, 37, 12, 42, 5, 13, { part: 'head' }),
      mv(8, 14, 31, 8, -98, 39, 11, 86, 5, 11, { part: 'head' }),
      mv(13, 19, 39, 6, 10, 31, 14, -82, 4, 12, { part: 'legs' })),
    sp: {
      n: cast(40, { name: 'Antler throw', say: 'Hurl your antlers. They fly back, but head attacks are weaker until then.', part: 'roar', use: [120, 420], tick(f, t) { if (t === 14 && !owned(f, 'antler').length) shot(f, { kind: 'antler', y: f.y - 66, vx: f.dir * 15, r: 26, life: 100, dmg: 10, ang: 48, base: 5, grow: 8, boomerang: 1, pierce: 1 }); } }),
      s: mv(15, 80, 104, 40, -44, 40, 11, 40, 7, 11, { name: 'Stampede', say: 'Hold special to keep charging. The longer the run, the harder the hit.', part: 'charge', armor: 1, use: [140, 420], hold: 0, tick(f, t) {
        if (t === 12) f.gone = f.ground;
        if (t < 13) { f.vx *= .7; if (t % 4 === 0) FX.puff(f.x - f.dir * 20, f.y, '#d9c7a5', 2); return; }
        if (t < 80) { f.boost = Math.min(.75, (t - 13) / 65); f.vx = f.dir * (7 + f.boost * 7); if (t % 5 === 0) FX.puff(f.x - f.dir * 24, f.y, '#d9c7a5', 2); if (f.gone && !f.ground) { f.t = 88; f.vx *= .3; } else if (!f.in.spc && t > 26) f.t = 80; } // brakes at a ledge
        else f.vx *= .86; } }),
      u: mv(7, 24, 44, 10, -84, 44, 11, 84, 7, 9, { name: 'Antler buck', say: 'Rear up and launch anyone overhead.', rise: 1, part: 'head', tick(f, t) { if (t === 7) { f.vy = -18.5; f.vx = f.in.x * 7; } } }),
      d: mv(15, 21, 48, 0, -8, 62, 12, 70, 6, 11, { name: 'Quake stomp', say: 'Shockwaves roll along the ground both ways.', part: 'stomp', use: [0, 200], tick(f, t) {
        if (t < 15) { f.vx *= .8; if (!f.ground && overStage(f.x) && f.y < 20) { f.vy = 15; if (t === 14) f.t = 13; } }
        if (t === 15 && f.ground) { G.shake = 11; FX.ring(f.x, f.y, 80, '#d9c7a5'); for (const d of [1, -1]) shot(f, { kind: 'quake', x: f.x + d * 50, y: f.y - 14, vx: d * 7.5, dir: d, r: 16, life: 34, dmg: 6, ang: 75, base: 6, grow: 5, crawl: 1, pierce: 1 }); } } })
    } },

  { name: 'Russet', kind: 'Fox', bg: '#ffc39b', fur: '#e2703a', dark: '#4b2b2a', belly: '#fff1df', blurb: 'All tricks. Make them swing at nothing.',
    run: 7.2, air: 5.4, jump: 13.8, jumps: 2, weight: .84, grav: .66, size: .94, pow: .97, lag: .85, torso: [16, 18], limb: 7, quad: 1,
    mv: kit(
      mv(3, 6, 14, 40, -34, 23, 3, 45, 3, 3, { part: 'paw' }),
      mv(10, 16, 33, 56, -30, 34, 11, 40, 6, 16, { part: 'tail' }),
      mv(8, 14, 31, 6, -82, 35, 10, 88, 6, 15, { part: 'legs' }),
      mv(7, 13, 28, 46, -8, 30, 8, 25, 5, 12, { part: 'tail', both: 1 }),
      mv(4, 14, 24, 0, -34, 44, 7, 45, 4, 8, { part: 'spin' }),
      mv(7, 11, 27, 50, -34, 31, 9, 40, 5, 12, { part: 'legs' }),
      mv(5, 11, 25, 0, -82, 35, 8, 85, 5, 10, { part: 'spin' }),
      mv(10, 16, 32, 6, 6, 27, 10, -78, 4, 11, { part: 'head' })),
    sp: {
      n: cast(26, { name: 'Decoy', say: 'Leave a fake fox behind. It bursts when touched.', part: 'paw', cd: 150, use: [80, 400], tick(f, t) { if (t === 10) { owned(f, 'decoy').forEach(s => s.life = 0); FX.puff(f.x, f.y - 30, '#ffc39b', 10); shot(f, { kind: 'decoy', x: f.x, y: f.y - 26, vx: 0, g: .6, r: 26, life: 420, dmg: 10, ang: 65, base: 6, grow: 8, roll: 1, hp: 1 }); f.vx = -f.dir * 9; f.inv = Math.max(f.inv, 8); } } }),
      s: mv(22, 27, 42, 40, -34, 36, 11, 42, 6, 12, { name: 'Slip behind', say: 'Dash straight through a rival and strike their back.', part: 'legs', use: [60, 190], tick(f, t) { if (t === 7) { f.inv = Math.max(f.inv, 14); FX.puff(f.x, f.y - 30, '#ffc39b', 6); } if (t > 7 && t < 19) { f.vx = f.dir * 15; f.vy = 0; } if (t === 19) { f.vx = 0; if (G.f.some(e => e !== f && !ally(e, f) && !e.out && !e.dead && (f.x - e.x) * f.dir > 0 && Math.abs(f.x - e.x) < 180)) f.dir *= -1; } } }),
      u: mv(28, 62, 78, 14, 0, 32, 12, 55, 6, 10, { name: 'Snow dive', say: 'Leap high, then plunge nose first like a fox hunting in snow.', rise: 1, part: 'dive', tick(f, t) {
        if (t === 6) { f.vy = -19.5; f.vx = f.in.x * 5; }
        if (t > 30 && t < 62 && !f.ground && overStage(f.x) && f.y < 20) { f.vy = 14; f.vx = f.dir * 5; }
        if (f.ground && t > 12 && t < 63) { f.t = 63; f.vx = 0; FX.puff(f.x, f.y, '#fff', 10); } } }),
      d: cast(44, { name: 'Outfox', say: 'Counter. Get hit during the pose and you reappear behind them.', part: 'guard', counter: [4, 28], tick(f) { f.vx *= .85; if (!f.ground) f.vy = Math.min(f.vy, 2); },
        then: mv(5, 11, 28, 40, -36, 40, 13, 42, 7, 13, { part: 'tail' }) })
    } },

  { name: 'Hush', kind: 'Owl', bg: '#b7a6df', fur: '#9a7452', dark: '#6a4c37', belly: '#f0ddba', blurb: 'Rules the air with five jumps and sharp talons.',
    run: 4.9, air: 5.5, jump: 11.4, jumps: 5, weight: .86, grav: .42, size: .98, pow: 1.14, lag: .87, torso: [22, 25], limb: 7,
    mv: kit(
      mv(4, 7, 17, 42, -40, 24, 4, 40, 3.5, 3, { part: 'head' }),
      mv(12, 17, 36, 54, -38, 36, 12, 38, 6, 16, { part: 'two' }),
      mv(9, 16, 34, 0, -82, 40, 11, 88, 6, 15, { part: 'two' }),
      mv(9, 14, 32, 42, -12, 31, 10, 28, 5, 13, { part: 'two', both: 1 }),
      mv(5, 17, 27, 0, -36, 49, 7, 45, 4, 9, { part: 'spin' }),
      mv(8, 13, 29, 44, -16, 32, 11, 42, 5, 12, { part: 'legs' }),
      mv(6, 13, 27, 0, -82, 38, 9, 85, 5, 10, { part: 'two' }),
      mv(10, 16, 32, 0, 8, 32, 12, -82, 4, 12, { part: 'legs' })),
    sp: {
      n: cast(32, { name: 'Feather fan', say: 'Three feathers spread out ahead.', part: 'two', use: [90, 330], tick(f, t) { if (t === 11) for (const v of [-2.6, 0, 2.6]) shot(f, { kind: 'feather', vx: f.dir * 11, vy: v, r: 9, life: 32, dmg: 3, base: 3, grow: 3 }); } }),
      s: mv(8, 26, 42, 22, -14, 32, 0, 0, 0, 0, { name: 'Talon snatch', say: 'Swoop in, grab a rival, carry them up and drop them.', part: 'dive', grab: 1, use: [70, 230], tick(f, t) { if (t > 7 && t < 28) { f.vx = f.dir * 11; if (!f.ground || t > 20) { f.vy = (t - 17) * -.4; if (f.vy < 0) f.ground = null; } } },
        then: cast(44, { part: 'two', hold: { x: 0, y: -52 }, tick(f, t) { if (t < 28) { f.ground = null; f.vy = -5.5; f.vx = f.dir * 2.5; } if (t === 28) release(f, { dmg: 11, ang: 28, base: 6, grow: 12 }); } }) }),
      u: mv(5, 30, 40, 0, -60, 38, 5, 85, 5, 5, { name: 'Wingbeats', say: 'Three strong flaps, steerable.', rise: 1, part: 'flap', tick(f, t) { if (t === 5 || t === 16 || t === 27) { f.vy = -11.5; FX.puff(f.x, f.y, '#f0ddba', 5); } } }),
      d: mv(8, 24, 38, 20, -38, 58, 5, 25, 8, 4, { name: 'Gust / Dive', say: 'Ground: a gust that turns shots around. Air: a plunging talon strike.', part: 'flap', reflect: 1, use: [0, 100], tick(f, t) { if (t % 8 === 0) FX.ring(f.x + f.dir * 24, f.y - 38, 62, '#fff'); },
        inAir: mv(8, 60, 74, 0, 4, 34, 13, 50, 6, 11, { part: 'legs', tick(f, t) { if (t < 8) f.vy = -2; else if (t < 60) { if (overStage(f.x) && f.y < 20) { f.vy = 17; f.vx *= .8; } else f.t = 60; } if (f.ground && t > 8 && t < 61) { f.t = 61; FX.ring(f.x, f.y, 60, '#f0ddba'); } } }) })
    } },

  { name: 'Chisel', kind: 'Beaver', bg: '#9fd6d2', fur: '#8a5230', dark: '#4d3227', belly: '#cf9763', blurb: 'Builds cover, then breaks it over your head.',
    run: 5.4, air: 4.2, jump: 12.8, jumps: 2, weight: 1.1, grav: .61, size: 1, pow: 1.09, lag: .93, torso: [23, 22], limb: 8,
    mv: kit(
      mv(4, 13, 21, 38, -42, 24, 2, 35, 1.8, 1.6, { part: 'head', multi: 5 }),
      mv(13, 18, 38, 60, -24, 35, 15, 38, 6, 17, { part: 'tail' }),
      mv(10, 16, 35, 10, -80, 36, 12, 88, 6, 15, { part: 'head' }),
      mv(12, 17, 37, 46, -6, 34, 13, 78, 6, 13, { part: 'tail' }),
      mv(5, 17, 28, 0, -34, 47, 8, 45, 4, 9, { part: 'spin' }),
      mv(9, 13, 31, 46, -36, 32, 11, 40, 5, 12, { part: 'two' }),
      mv(7, 12, 28, 0, -80, 36, 10, 85, 5, 11, { part: 'tail' }),
      mv(13, 19, 37, 0, 8, 35, 14, -84, 4, 12, { part: 'tail' })),
    sp: {
      n: cast(42, { name: 'Log roll', say: 'Send a heavy log bouncing along the floor.', part: 'two', cd: 60, use: [110, 480], tick(f, t) { if (t === 16) shot(f, { kind: 'log', vx: f.dir * 6.5, vy: -5, g: .4, r: 19, life: 110, dmg: 9, base: 5, grow: 8, roll: 1 }); } }),
      s: mv(9, 34, 46, 34, -40, 32, 2.4, 40, 3.4, 2.6, { name: 'Gnaw rush', say: 'Barrel forward, chewing the whole way.', part: 'head', multi: 5, use: [40, 170], tick(f, t) { if (t > 8 && t < 35) f.vx = f.dir * 8; } }),
      u: mv(7, 32, 44, 0, 14, 34, 3, 80, 5, 4, { name: 'Geyser', say: 'Ride a spout of river water.', rise: 1, part: 'stomp', multi: 9, tick(f, t) { if (t > 6 && t < 33) { f.vy = Math.max(f.vy - 1.8, -11); FX.add({ k: 'dot', x: f.x + rnd(-10, 10), y: f.y + 10, vy: 7, r: 12, life: 24, col: t % 2 ? '#7fd4f0' : '#fff' }); } } }),
      d: cast(34, { name: 'Build dam', say: 'Raise a wall that blocks rivals and shots. Hit it yourself to fire splinters.', part: 'two', cd: 260, use: [130, 420], tick(f, t) { if (t === 14 && f.ground) { owned(f, 'dam').forEach(s => s.life = 0); FX.puff(f.x + f.dir * 58, f.y - 20, '#cf9763', 8); shot(f, { kind: 'dam', x: f.x + f.dir * 58, y: f.y - 30, vx: 0, g: .6, r: 30, life: 480, dmg: 0, roll: 1, hp: 3 }); } } })
    } },

  { name: 'Juniper', kind: 'Skunk', bg: '#cfe08a', fur: '#33304a', dark: '#1f1c33', belly: '#f4f1ea', blurb: 'Owns whatever space she has just ruined.',
    run: 5.9, air: 4.7, jump: 13, jumps: 2, weight: 1.04, grav: .6, size: .97, pow: 1.1, lag: .88, torso: [18, 20], limb: 8,
    mv: kit(
      mv(4, 7, 17, 42, -32, 24, 4, 42, 3.5, 3, { part: 'paw' }),
      mv(12, 18, 36, 56, -44, 38, 13, 40, 6, 16, { part: 'tail' }),
      mv(9, 16, 34, -4, -88, 40, 12, 88, 6, 15, { part: 'tail' }),
      mv(8, 13, 30, 46, -10, 29, 10, 30, 5, 13, { part: 'legs', both: 1 }),
      mv(5, 16, 27, 0, -36, 48, 8, 45, 4, 9, { part: 'spin' }),
      mv(9, 14, 30, 52, -42, 34, 11, 40, 5, 12, { part: 'tail' }),
      mv(6, 13, 27, -4, -86, 37, 9, 85, 5, 11, { part: 'tail' }),
      mv(12, 17, 35, 0, 8, 30, 11, -78, 4, 11, { part: 'legs' })),
    sp: {
      n: cast(34, { name: 'Stink cloud', say: 'A drifting cloud that wears rivals down and slows them.', part: 'tail', cd: 80, use: [80, 330], tick(f, t) { if (t === 12) cloud(f, { vx: f.dir * 11 }); } }),
      s: cast(40, { name: 'Backblast', say: 'Turn around and spray at point blank. The kick pushes you away.', part: 'tail', use: [30, 140], tick(f, t) { if (t === 12) { for (let i = 0; i < 9; i++) FX.add({ k: 'dot', x: f.x + f.dir * 45, y: f.y - 40, vx: f.dir * rnd(5, 14), vy: rnd(-3, 3), r: rnd(8, 16), life: 24, col: '#b9d84a' }); shot(f, { kind: 'spray', x: f.x + f.dir * 48, vx: f.dir * 10, r: 32, life: 13, dmg: 12, ang: 35, base: 6, grow: 12, pierce: 1 }); f.vx = -f.dir * 11; } } }),
      u: mv(6, 20, 40, 0, 4, 36, 7, 75, 5, 6, { name: 'Gas jump', say: 'Blast skyward and leave a cloud below.', rise: 1, part: 'stomp', tick(f, t) { if (t === 6) { f.vy = -18.5; f.vx = f.in.x * 5; cloud(f, { x: f.x, y: f.y - 20, vx: 0, life: 110 }); } } }),
      d: mv(24, 31, 56, 0, -40, 92, 8, 60, 5, 5, { name: 'Handstand warning', say: 'Slow windup, huge spray. Leaves grounded rivals dizzy.', part: 'handstand', cd: 480, dizzy: 75, use: [0, 100], tick(f, t) { f.vx *= .8; if (t === 24) { FX.ring(f.x, f.y - 40, 115, '#b9d84a'); FX.puff(f.x, f.y - 40, '#b9d84a', 22); } } })
    } },

  { name: 'Thistle', kind: 'Porcupine', bg: '#f0a9b4', fur: '#75604f', dark: '#3c3040', belly: '#d9bd97', blurb: 'Go on, punch the porcupine.',
    run: 5, air: 4.2, jump: 12.6, jumps: 2, weight: 1.08, grav: .6, size: .98, pow: 1.01, lag: 1, torso: [21, 20], limb: 8,
    mv: kit(
      mv(5, 8, 18, 40, -30, 24, 4, 40, 3.5, 3, { part: 'paw' }),
      mv(13, 18, 38, 50, -36, 38, 14, 40, 6, 17, { part: 'tail' }),
      mv(10, 18, 36, -4, -76, 42, 12, 88, 6, 15, { part: 'curl' }),
      mv(9, 17, 34, 40, -14, 34, 11, 35, 5, 13, { part: 'curl', both: 1 }),
      mv(5, 22, 33, 0, -34, 48, 3, 45, 3.4, 4, { part: 'spin', multi: 7 }),
      mv(10, 15, 32, 46, -36, 34, 11, 40, 5, 12, { part: 'tail' }),
      mv(7, 14, 29, -2, -76, 38, 10, 85, 5, 11, { part: 'curl' }),
      mv(12, 20, 38, 0, 4, 35, 13, -80, 4, 11, { part: 'curl' })),
    sp: {
      n: cast(36, { name: 'Quill volley', say: 'Five quick quills in a tight line.', part: 'tail', use: [100, 420], tick(f, t) { if (t >= 9 && t <= 21 && t % 3 === 0) shot(f, { kind: 'quill', y: f.y - 42 + rnd(-10, 10), vx: f.dir * 14, r: 8, life: 34, dmg: 2, ang: 30, base: 2, grow: 2 }); } }),
      s: mv(10, 36, 50, 30, -34, 38, 3, 42, 4, 3.4, { name: 'Back it up', say: 'Charge in reverse, quills first. Shrugs off light hits.', part: 'tail', armor: 1, multi: 6, use: [40, 190], tick(f, t) { if (t > 9 && t < 36) f.vx = f.dir * 8.5; } }),
      u: mv(6, 26, 42, 0, -36, 46, 4, 80, 5, 5, { name: 'Quill spin', say: 'Spin upward, raining quills below.', rise: 1, part: 'spin', multi: 10, tick(f, t) { if (t === 6) { f.vy = -18; f.vx = f.in.x * 4; } if (t === 12 || t === 20) for (const v of [-4, 0, 4]) shot(f, { kind: 'quill', x: f.x, y: f.y - 10, vx: v, vy: 9, dir: Math.sign(v) || f.dir, r: 8, life: 34, dmg: 2, ang: 40, base: 3, grow: 2 }); } }),
      d: cast(58, { name: 'Bristle', say: 'Raise every quill. Anyone who hits you gets the worst of it.', part: 'guard', thorns: [5, 44], cd: 60, tick(f) { f.vx *= .8; } })
    } }
];

const curMove = f => f.st === 'attack' ? f.mv : null;

// Joint positions for the current state.
function pose(f) {
  const T = f.anim, d = ROSTER[f.ci], p = { rot: 0, sy: 1, by: 0, flip: 1, head: [0, 0], tail: 0, item: -.95, hf: [28, -20], hb: [-24, -20], ff: [11, 0], fb: [-11, 0] }, m = curMove(f);
  if (['hurt', 'stun', 'held'].includes(f.st)) {
    p.rot = f.st === 'hurt' ? -T * .22 : Math.sin(T * .15) * .18; p.hf = [30, -52]; p.hb = [-30, -48]; p.ff = [18, -6]; p.fb = [-18, -3];
  } else if (m) {
    const a = Math.min(m.a, 14), b = m.a > 900 ? m.dur * .6 : m.b, k = f.t < a ? -Math.min(1, f.t / Math.min(a, 12)) : f.t <= b + 3 ? 1 : Math.max(0, 1 - (f.t - b - 3) / 14), hit = Math.max(0, k), wind = Math.max(0, -k), tx = m.r ? m.ox : 44, ty = m.r ? m.oy : -36, go = q => [q[0] + (tx - q[0]) * hit - wind * 16, q[1] + (ty - q[1]) * hit - wind * 8];
    const L = tx > 20 ? 1 : 0; p.rot = k * .2 * L;
    switch (m.part) {
      case 'paw': p.hf = go(p.hf); break;
      case 'swing': p.hf = [26 + 16 * hit - 10 * wind, -34 - 16 * wind]; p.rot = k * .22; p.item = f.t < a ? -.95 - 1.2 * wind : f.t <= b + 3 ? -2.1 + 2.8 * Math.min(1, (f.t - a) / Math.max(1, b - a)) : -.95 + 1.6 * hit; break;
      case 'thrust': p.hf = [22 + 26 * hit - 18 * wind, -34]; p.rot = k * .2; p.item = 0; break;
      case 'aim': p.hf = [34 - f.t * .3, -38]; p.item = -Math.max(0, 6 - f.t) * .05; break;
      case 'two': p.hf = go(p.hf); p.hb = m.both ? [-tx * .8 * Math.max(.5, hit), ty] : [p.hf[0] - (Math.abs(tx) < 20 ? 34 : 10), p.hf[1] + 7]; if (m.r > 45) { p.hf = [44, -40]; p.hb = [-44, -40]; } break;
      case 'head': p.head = ty < -70 ? [4 * k, -16 * hit + 8 * wind] : ty > -5 ? [8 * hit, 26 * hit] : [17 * k, 5 * hit]; p.rot = ty < -70 ? -.2 * hit : k * .32; break;
      case 'legs': p.ff = [11 + (tx - 11) * hit, Math.min(ty * .9, 14) * hit - wind * 12]; p.rot = ty > 0 ? 0 : -k * .22; if (ty < -60) { p.rot = -hit * .9; p.ff = [44 * hit, -40 * hit]; } if (m.both) p.fb = [-tx * hit, ty * hit]; p.hf = [22, -40]; break;
      case 'tail': p.flip = f.t > 3 && k > -.9 || hit ? -1 : 1; p.tail = hit * (ty < -60 ? 1.1 : ty > -12 ? -.7 : 0) + wind * .5; p.rot = -.18 * hit; p.stretch = hit; if (ty > 0) { p.flip = 1; p.tail = -1.3 * hit; } break;
      case 'spin': p.rot = f.t < m.a ? 0 : (f.t - m.a) / Math.max(8, m.b - m.a) * 6.28 * (m.multi ? 2 : 1); if (f.t > m.b) p.rot = 0; p.hf = [34, -30]; p.hb = [-34, -30]; break;
      case 'roar': p.head = [2 - wind * 5, -4 - hit * 4]; p.rot = -.14 - hit * .08; p.open = hit; p.hf = [30, -32]; p.hb = [-30, -28]; break;
      case 'charge': p.rot = .5; p.head = [6, 10]; { const c = T * .75; p.ff = [Math.sin(c) * 22, -4]; p.fb = [-Math.sin(c) * 22, -4]; p.hf = [30 + Math.cos(c) * 14, -10]; p.hb = [4 - Math.cos(c) * 14, -10]; } break;
      case 'stomp': p.sy = f.t < m.a ? 1.1 : .82; p.ff = [12, f.t < m.a ? -14 : 0]; p.hf = [30, -48]; p.hb = [-30, -48]; break;
      case 'dive': p.rot = f.vy > 2 ? 1.5 : f.ground ? .4 : -.3; if (m.grab) { p.rot = .5; p.ff = [26, 4]; p.fb = [14, 8]; } p.hf = [32, -44]; p.hb = [-30, -40]; break;
      case 'flap': { const q = Math.sin(f.t * .57) * 26; p.hf = [44, -40 + q]; p.hb = [-44, -40 + q]; } break;
      case 'handstand': p.rot = f.t < 6 || f.t > 46 ? 0 : 3.14; p.hf = [20, -66]; p.hb = [-14, -66]; p.ff = [14, -2]; break;
      case 'curl': p.sy = .8; p.head = [-6, 12]; p.rot = hit * (tx ? .5 : 1); p.bristle = 1; break;
      case 'guard': p.sy = .92; p.rot = -.12; p.hf = [20, -40]; p.hb = [6, -34]; p.bristle = 1; break;
      case 'sleep': p.sy = .72 + Math.sin(T * .07) * .04; p.head = [4, 16]; p.hf = [24, -8]; p.hb = [-22, -8]; p.sleep = 1; break;
    }
    if (f.charge) p.rot += Math.sin(T * 1.4) * .05;
  } else if (f.st === 'shield') { p.sy = .86; p.hf = [22, -42]; p.hb = [-4, -42]; }
  else if (f.st === 'roll') { p.rot = f.t / 24 * 6.28 * (f.vx * f.dir < 0 ? -1 : 1); p.sy = .8; }
  else if (f.st === 'ledge') { p.hf = [22, -74]; p.hb = [14, -74]; p.ff = [2, 8]; p.fb = [-10, 4]; p.rot = .1; }
  else if (!f.ground) {
    const u = f.vy < 0; p.hf = u ? [28, -46] : [34, -42]; p.hb = u ? [-28, -16] : [-34, -42]; p.ff = u ? [12, -10] : [13, 3]; p.fb = u ? [-12, 4] : [-10, -3]; p.rot = f.vx * f.dir * .02;
    if (d.jumps > 3 && u) { const q = Math.sin(T * .7) * 20; p.hf = [42, -38 + q]; p.hb = [-42, -38 + q]; }
  } else if (Math.abs(f.vx) > 1) {
    const c = T * .3 * Math.min(1.25, Math.abs(f.vx) / 5 + .4), s = Math.sin(c), q = Math.cos(c);
    p.ff = [s * 19, Math.min(0, -q * 11)]; p.fb = [-s * 19, Math.min(0, q * 11)]; p.hf = [22 - s * 16, -22]; p.hb = [-18 + s * 16, -22]; p.rot = .13; p.by = -Math.abs(q) * 3;
    if (d.quad && Math.abs(f.vx) > 3) { p.rot = .5; p.hf = [30 - s * 16, -8 + Math.min(0, q * 8)]; p.hb = [12 + s * 16, -8 + Math.min(0, -q * 8)]; p.ff[0] -= 8; p.fb[0] -= 8; } // on all fours
  } else { p.by = Math.sin(T * .08) * 1.4; p.sy = 1 + Math.sin(T * .08) * .02; p.hf[1] += p.by; p.hb[1] += p.by; }
  return p;
}

function drawFighter(c, f) {
  const d = ROSTER[f.ci], K = d.kind, p = pose(f), T = f.anim, band = colOf(f), ko = f.st === 'hurt' || f.st === 'stun' || f.st === 'held';
  const [bw, bh] = d.torso, by = -10 - bh;
  c.save(); c.scale(f.dir * sizeOf(f) * p.flip, sizeOf(f)); c.lineJoin = c.lineCap = 'round';
  const rot = p.rot * p.flip; c.translate(0, -34); c.rotate(rot); c.translate(0, 34);
  const line = (pts, w, col) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); };
  const limb = (x0, y0, x1, y1, w, col) => { for (const [lw, s] of [[w + 5, INK], [w, col]]) { c.lineWidth = lw; c.strokeStyle = s; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * .18, (y0 + y1) / 2 + 3, x1, y1); c.stroke(); } };
  const blob = (x, y, rx, ry, col, a = 0, ln = 3) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, 7); c.fill(); if (ln) { c.strokeStyle = INK; c.lineWidth = ln; c.stroke(); } };
  const poly = (q, col, ln = 3) => { c.fillStyle = col; c.beginPath(); q.forEach((v, i) => v.length > 2 ? c.quadraticCurveTo(...v) : i ? c.lineTo(...v) : c.moveTo(...v)); c.closePath(); c.fill(); if (ln) { c.strokeStyle = INK; c.lineWidth = ln; c.stroke(); } };
  const eye = (x, y, r = 3.8, bg) => {
    if (bg) blob(x, y, r * 2, r * 2.1, bg, 0, 2); c.fillStyle = c.strokeStyle = K === 'Skunk' ? '#fff' : INK; c.lineWidth = 2.6; c.beginPath();
    if (ko) { c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke(); }
    else if (p.sleep || T % 190 < 7) { c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.stroke(); }
    else { c.ellipse(x, y, r * .85, r * 1.2, 0, 0, 7); c.fill(); c.fillStyle = K === 'Skunk' ? INK : '#fff'; c.beginPath(); c.arc(x + 1, y - 1.5, r * .42, 0, 7); c.fill(); }
  };
  const quills = (x, y, r, from, to, n) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / (n - 1), L = r * (p.bristle ? 1.42 : 1.12) * (i % 2 ? 1 : .88), cs = Math.cos(a), sn = Math.sin(a), w = 5; poly([[x + cs * r * .45 - sn * w, y + sn * r * .45 + cs * w], [x + cs * L, y + sn * L], [x + cs * r * .45 + sn * w, y + sn * r * .45 - cs * w]], i % 2 ? '#f4e6cf' : '#5a4660', 2.2); } };

  // tail, behind everything
  c.save(); c.translate(-bw + 4, by + bh * .55); c.rotate(p.tail + Math.sin(T * .09) * .06); const st = 1 + (p.stretch || 0) * .25; c.scale(st, st);
  if (K === 'Wolf') { poly([[4, -6], [-20, -20, -36, -2], [-24, 8, 4, 6]], d.fur); poly([[-25, -9], [-32, -8, -36, -2], [-30, 2, -24, 3]], d.belly, 0); }
  if (K === 'Fox') { poly([[4, -6], [-22, -34, -50, -10], [-36, 16, 4, 8]], d.fur); poly([[-32, -18], [-42, -17, -50, -10], [-42, 2, -31, 5], [-37, -6, -32, -18]], d.belly, 2.5); }
  if (K === 'Moose') blob(-3, -8, 7, 5, d.dark);
  if (K === 'Bear') blob(-2, -4, 8, 8, d.fur);
  if (K === 'Beaver') { poly([[2, -7], [-22, -16, -42, -8], [-52, 0, -42, 9], [-22, 15, 2, 8]], d.dark); for (let i = 0; i < 4; i++) line([[-14 - i * 8, -9], [-20 - i * 8, 9]], 1.6, '#8d6652'); line([[-8, 0], [-44, 0]], 1.6, '#8d6652'); }
  if (K === 'Skunk') { poly([[4, 0], [-30, 2, -32, -34], [-34, -66, -8, -62], [8, -58, 0, -42], [-14, -44, -12, -26], [-8, -10, 6, -8]], d.fur); poly([[-10, -8], [-25, -14, -24, -36], [-24, -56, -8, -55], [-17, -46, -18, -30], [-18, -16, -10, -8]], d.belly, 0); }
  c.restore();
  if (K === 'Porcupine') quills(-6, by - 6, 38, 2.2, 5.1, 13);

  // far limbs, legs
  const wing = K === 'Owl', legs = K === 'Moose' || K === 'Fox' || K === 'Wolf' ? d.dark : wing ? '#e8a33c' : d.fur;
  const arm = (x, y, q, col) => { if (!wing) { limb(x, y, ...q, d.limb, col); if (K === 'Bear') for (const k of [-5, 0, 5]) line([[q[0] + 5, q[1] + k], [q[0] + 11, q[1] + k]], 2.5, '#fff3dc'); return; }
    const dx = q[0] - x, dy = q[1] - y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, s = Math.sign(dx) || 1; poly([[x, y - 8], [x + dx * .6 - nx * 6 * s, y + dy * .6 - ny * 6 * s, ...q], [q[0] - dx * .15 + nx * 13 * s, q[1] - dy * .15 + ny * 13 * s], [q[0] - dx * .35 + nx * 9 * s, q[1] - dy * .35 + ny * 9 * s], [x + dx * .4 + nx * 19 * s, y + dy * .4 + ny * 19 * s], [x, y + 13]], col); };
  arm(-bw * .6, by - 4, p.hb, d.dark);
  limb(-9, -14, ...p.fb, wing ? 4 : d.limb, wing ? '#c9862c' : d.dark); limb(9, -14, ...p.ff, wing ? 4 : d.limb, legs);
  if (wing) for (const q of [p.fb, p.ff]) for (const k of [-6, 0, 6]) line([q, [q[0] + k, q[1] + 6]], 3, INK);

  // torso
  c.save(); c.translate(0, p.by); c.scale(1, p.sy);
  blob(0, by, bw, bh, d.fur); blob(5, by + 4, bw * .62, bh * .72, d.belly, 0, 0);
  if (wing) for (let r = 0; r < 3; r++) for (let i = -1; i < 2; i++) { c.strokeStyle = d.fur; c.lineWidth = 2; c.beginPath(); c.arc(5 + i * 9 + (r % 2) * 4, by - 4 + r * 8, 4, .3, 2.8); c.stroke(); }
  if (K === 'Moose') blob(-6, by - bh * .7, 17, 10, d.dark);

  // neck, then scarf in the player's colour
  const hy = by - bh - 9; if (p.head[1] < -6) limb(1, by - bh + 6, 3 + p.head[0], hy + p.head[1] + 4, 17, d.fur);
  const sw = Math.min(10, Math.abs(f.vx || 0));
  poly([[-14, hy + 15], [-26, hy + 12 + Math.sin(T * .2) * 5, -34 - sw, hy + 20 + Math.sin(T * .2 + 1) * 5], [-26, hy + 27, -13, hy + 23]], band, 2.5);
  c.fillStyle = band; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(-17, hy + 12, 36, 10, 5); c.fill(); c.stroke();

  // head
  c.translate(5 + p.head[0], hy + p.head[1]); c.rotate(-rot * (Math.abs(rot) < 1 ? .75 : 0));
  const mouth = (x, y, r) => { if (p.open) { blob(x, y, r, r * 1.25 * p.open + 1, '#a5273f', 0, 2.5); poly([[x - 3, y - r], [x, y - r + 6], [x + 3, y - r]], '#fff', 0); } };
  if (K === 'Bear') {
    for (const x of [-14, 10]) { blob(x, -16, 8, 8, d.fur); blob(x, -16, 4, 4, d.belly, 0, 0); }
    blob(0, 0, 22, 20, d.fur); mouth(14, 15, 7); blob(13, 6, 12, 9, d.belly); blob(20, 1, 5, 3.6, INK, 0, 0); eye(1, -4); eye(14, -5); line([[-4, -12], [4, -10]], 3.5, d.dark); line([[19, -12], [12, -10]], 3.5, d.dark);
  } else if (K === 'Wolf' || K === 'Fox') {
    const fox = K === 'Fox', e = fox ? 5 : 0;
    for (const x of [-12, 7]) { poly([[x - 8, -9], [x - 3, -33 - e], [x + 9, -13]], d.fur); poly([[x - 5.5, -19 - e * .5], [x - 3, -33 - e], [x + 3, -24 - e * .5]], d.dark, 0); }
    poly([[-20, -6], [-14, -20, 2, -18], [16, -18, 20, -4], [32, 0, 34, 6], [28, 13, 14, 13], [2, 21, -10, 14], [-28, 16, -20, -6]], d.fur);
    mouth(17, 14, 6); poly([[-18, 8], [-6, 2, 6, 5], [20, 1, 33, 7], [26, 13, 14, 12], [2, 20, -9, 13], [-16, 14, -18, 8]], d.belly, 0); blob(33, 4, 4, 3.4, INK, 0, 0);
    eye(4, -4); eye(17, -5); if (!fox) { line([[-1, -12], [8, -8]], 3.4, INK); line([[23, -11], [16, -9]], 3.4, INK); poly([[22, 11], [24, 17], [27, 10]], '#fff', 1.5); }
  } else if (K === 'Moose') {
    const bare = owned(f, 'antler').length; if (!bare) for (const s of [-1, 1]) { c.save(); c.translate(-2 + s * 7, -14); c.scale(s, 1); antler(c); c.restore(); } else for (const x of [-9, 6]) blob(x, -18, 4, 4, '#e8cf9f');
    poly([[-14, -10], [-30, -14, -28, -4], [-18, 0, -12, -4]], d.dark); blob(-1, -3, 16, 16, d.fur); mouth(20, 20, 7);
    poly([[4, -14], [22, -12, 31, 2], [38, 14, 26, 18], [10, 20, 4, 10]], d.fur); blob(3, -2, 13, 12.5, d.fur, 0, 0); blob(25, 9, 11, 9, d.belly); blob(30, 6, 2.4, 3, INK, 0, 0); blob(22, 6, 2.4, 3, INK, 0, 0); poly([[2, 13], [4, 28], [10, 14]], d.dark); eye(4, -5); eye(14, -6);
  } else if (K === 'Owl') {
    poly([[-19, -8], [-21, -28], [-6, -18]], d.dark); poly([[19, -8], [22, -28], [7, -18]], d.dark); blob(0, 0, 22, 19, d.fur);
    blob(-6, 0, 11.5, 12, d.belly, 0, 2); blob(11, 0, 11.5, 12, d.belly, 0, 2); eye(-4, 0, 5.4, '#ffc42e'); eye(12, 0, 5.4, '#ffc42e'); poly([[0, 4], [8, 4], [5, 15]], '#e8a33c', 2.5);
  } else if (K === 'Beaver') {
    for (const x of [-15, 10]) blob(x, -14, 5.5, 5.5, d.dark); blob(0, 0, 21, 18, d.fur); blob(12, 7, 12, 8.5, d.belly);
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; for (const x of [9, 15]) { c.beginPath(); c.roundRect(x, 11, 6, 10, 1.5); c.fill(); c.stroke(); } blob(18, 2, 5, 3.6, INK, 0, 0); eye(1, -4); eye(14, -5);
  } else if (K === 'Skunk') {
    for (const x of [-13, 9]) blob(x, -14, 6, 6, d.fur); poly([[-19, 0], [-18, -18, 1, -18], [18, -17, 21, -2], [32, 2, 30, 8], [16, 17, -2, 16], [-19, 15, -19, 0]], d.fur);
    poly([[-15, -12], [-2, -20, 7, -16], [17, -8, 28, 1], [12, -4, 4, -9], [-6, -12, -15, -12]], d.belly, 0); blob(30, 4, 4, 3.4, '#f58fa6', 0, 2); eye(4, 1); eye(17, 0);
  } else {
    quills(-7, 0, 31, 2.3, 5.5, 11); blob(0, 1, 18, 16, d.fur); blob(11, 6, 12, 9, d.belly); blob(21, 3, 4.4, 3.6, INK, 0, 0); eye(3, -3); eye(14, -4); line([[-2, -11], [6, -8]], 3, INK); line([[19, -11], [13, -8]], 3, INK);
  }
  c.restore();
  if (f.item) { c.save(); c.translate(...p.hf); if (ITEMS[f.item.kind].len) c.rotate(p.item); else c.translate(6, -14); drawItem(c, f.item.kind); c.restore(); }
  arm(bw * .68, by - 3, p.hf, d.fur);
  c.restore();
}
function antler(c) { c.fillStyle = '#e8cf9f'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-3, 2); c.quadraticCurveTo(8, -2, 11, -9); c.lineTo(7, -23); c.lineTo(15, -16); c.lineTo(17, -31); c.lineTo(23, -18); c.lineTo(31, -31); c.lineTo(31, -15); c.lineTo(41, -20); c.quadraticCurveTo(38, 2, 18, 0); c.quadraticCurveTo(8, 4, -1, 8); c.closePath(); c.fill(); c.stroke(); }

function drawShot(c, s) {
  if (s.delay > 0) return;
  c.save(); c.translate(s.x, s.y); c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round';
  const fake = (ci, vx) => ({ ci, slot: s.o.slot, team: s.o.team, st: 'free', vx, vy: 0, ground: {}, dir: s.dir, anim: s.t + 20 });
  if (s.kind === 'wolf') { c.globalAlpha = Math.min(1, s.life / 12, s.t / 6); c.translate(0, s.r); c.scale(.78, .78); drawFighter(c, fake(1, 9)); }
  else if (s.kind === 'decoy') { c.globalAlpha = s.life < 60 && s.life % 10 < 5 ? .4 : .88; c.translate(0, s.r); drawFighter(c, fake(3, 0)); }
  else if (s.kind === 'antler') { c.rotate(s.t * .42 * s.dir); c.translate(-18, 12); antler(c); }
  else if (s.kind === 'log') { c.rotate(s.t * .16 * s.dir); for (const [r, col] of [[19, '#8a5a3c'], [13, '#efc58e']]) { c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); if (r > 15) c.stroke(); } c.strokeStyle = '#b98250'; c.beginPath(); c.arc(1, 0, 7, 0, 7); c.stroke(); }
  else if (s.kind === 'dam') { for (let r = 0; r < 4; r++) for (const x of [-17, 0, 17]) { const X = x + (r % 2 ? 6 : -3); c.fillStyle = (r + x) % 2 ? '#a06a42' : '#8a5a3c'; c.beginPath(); c.roundRect(X - 15, 15 - r * 15, 32, 14, 6); c.fill(); c.stroke(); } if (s.hp < 3) { c.beginPath(); c.moveTo(-8, -28); c.lineTo(2, -8); c.lineTo(-6, 6); if (s.hp < 2) c.lineTo(8, 26); c.stroke(); } }
  else if (s.kind === 'sap' || s.kind === 'nest') { c.rotate(s.t * .2 * s.dir); drawItem(c, s.kind); }
  else if (s.kind === 'snare') drawItem(c, 'snare');
  else if (s.kind === 'thrown') { c.rotate(s.t * .4 * s.dir); c.translate(-ITEMS[s.what].len / 2, 0); drawItem(c, s.what); }
  else if (s.kind === 'blast') { c.globalAlpha = s.life / 7; for (const [r, col] of [[1, '#ff8a3c'], [.68, '#ffd05a'], [.36, '#fff']]) { c.fillStyle = col; c.beginPath(); c.arc(0, 0, s.r * r, 0, 7); c.fill(); } }
  else if (s.kind === 'swarm') { c.globalAlpha = Math.min(1, s.life / 30); for (let i = 0; i < 9; i++) { const a = s.t * .13 * (i % 2 ? 1 : -1) + i * 2.4, R = 12 + i * 4, x = Math.cos(a) * R, y = Math.sin(a * 1.3) * R * .8; c.lineWidth = 1.5; c.fillStyle = '#ffffffcc'; c.beginPath(); c.ellipse(x, y - 5, 3, 5, 0, 0, 7); c.fill(); c.fillStyle = i % 2 ? '#ffc42e' : '#f0a020'; c.beginPath(); c.ellipse(x, y, 6, 4.4, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke(); } }
  else if (s.kind === 'cone') { c.rotate(s.t * .3); c.fillStyle = '#8a5a3c'; c.beginPath(); c.ellipse(0, 0, 13, 9, 0, 0, 7); c.fill(); c.stroke(); c.lineWidth = 2; for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x - 2, -7); c.lineTo(x + 3, 0); c.lineTo(x - 2, 7); c.stroke(); } }
  else if (s.kind === 'cloud' || s.kind === 'spray') { c.globalAlpha = Math.min(.72, s.life / 30, s.t / 6); for (const [x, y, r, col] of [[-20, 8, 22, '#9cba35'], [16, 12, 24, '#9cba35'], [0, -8, 28, '#b9d84a'], [22, -10, 17, '#d2ea72'], [-20, -12, 15, '#d2ea72']]) { c.fillStyle = col; c.beginPath(); c.arc(x + Math.sin(s.t * .06 + r) * 4, y, r * s.r / 40, 0, 7); c.fill(); } }
  else if (s.kind === 'roar') { c.globalAlpha = Math.min(1, s.life / 10); c.scale(s.dir, 1); for (const [k, col] of [[0, '#fff'], [14, '#ffe0a8'], [28, '#ffc65c']]) { c.strokeStyle = col; c.lineWidth = 7; c.beginPath(); c.arc(-26 - k * .4, 0, 38 + s.t * .8 - k * .6, -.8, .8); c.stroke(); } }
  else if (s.kind === 'quake') { c.fillStyle = '#d9c7a5'; c.beginPath(); c.moveTo(-26, 16); c.lineTo(-12, -6); c.lineTo(-4, 6); c.lineTo(6, -20); c.lineTo(14, 4); c.lineTo(24, 16); c.closePath(); c.fill(); c.stroke(); }
  else { c.rotate(Math.atan2(s.vy, s.vx)); c.lineWidth = 2.5; c.fillStyle = s.kind === 'feather' ? '#f0ddba' : '#f4e6cf'; c.beginPath(); if (s.kind === 'feather') { c.moveTo(16, 0); c.quadraticCurveTo(0, -11, -14, -3); c.lineTo(-10, 0); c.lineTo(-14, 4); c.quadraticCurveTo(0, 9, 16, 0); } else { c.moveTo(17, 0); c.lineTo(-13, -4); c.lineTo(-13, 4); } c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}
