// Synthesised sound effects and an original looping tune. Starts on the first input.
const Snd = {
  on: true, ac: null, step: 0, next: 0,
  boot() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    this.ac = new A(); this.out = this.ac.createGain(); this.out.gain.value = this.on ? .5 : 0; this.out.connect(this.ac.destination);
    const n = this.ac.createBuffer(1, this.ac.sampleRate * .5, this.ac.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = n; this.next = this.ac.currentTime + .1; setInterval(() => this.music(), 60);
  },
  set(v) { this.on = v; if (this.out) this.out.gain.value = v ? .5 : 0; },
  tone(fr, to, len, vol, type = 'square', at) {
    if (!this.ac) return; const t = at ?? this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len);
  },
  noise(len, vol, freq, at) {
    if (!this.ac) return; const t = at ?? this.ac.currentTime, s = this.ac.createBufferSource(), g = this.ac.createGain(), f = this.ac.createBiquadFilter();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t); s.stop(t + len);
  },
  hit(p) { this.noise(.12 + p * .12, .5 + p * .4, 900 - p * 500); this.tone(230 - p * 90, 50, .14 + p * .16, .35, 'triangle'); },
  swing() { this.noise(.09, .16, 2200); }, jump() { this.tone(260, 520, .1, .1, 'triangle'); },
  shoot() { this.tone(620, 260, .13, .1, 'sawtooth'); }, block() { this.tone(900, 700, .08, .13, 'triangle'); },
  ko() { this.noise(.5, 1, 280); this.tone(420, 35, .6, .4, 'sawtooth'); }, beep(h) { this.tone(h ? 880 : 440, h ? 880 : 440, h ? .4 : .14, .2, 'triangle'); },
  music() {
    if (!this.ac || !this.on || this.ac.state !== 'running') { if (this.ac) this.next = this.ac.currentTime + .1; return; }
    if (this.next < this.ac.currentTime - .3) this.next = this.ac.currentTime + .05;
    const roots = [45, 45, 41, 43, 45, 48, 41, 40], hz = m => 440 * 2 ** ((m - 69) / 12), len = 60 / 138 / 4;
    const lead = [69, 0, 0, 72, 0, 71, 0, 67, 69, 0, 64, 0, 0, 0, 67, 0, 65, 0, 0, 69, 0, 72, 0, 74, 71, 0, 0, 67, 0, 0, 62, 0,
      76, 0, 0, 74, 0, 72, 0, 69, 72, 0, 67, 0, 64, 0, 0, 0, 65, 0, 69, 0, 72, 0, 77, 0, 76, 0, 0, 71, 0, 68, 0, 0];
    while (this.next < this.ac.currentTime + .2) {
      const s = this.step % 128, r = roots[s >> 4], t = this.next, b = s % 16;
      if ([0, 3, 6, 8, 11, 14].includes(b)) this.tone(hz(r - 0), hz(r), .16, .16, 'sawtooth', t);
      if (b % 8 === 0) this.tone(130, 40, .13, .4, 'sine', t); if (b % 8 === 4) this.noise(.1, .22, 1700, t); if (b % 2 === 0) this.noise(.03, .07, 7000, t);
      const n = lead[s >> 1]; if (s % 2 === 0 && n) this.tone(hz(n), hz(n), .24, .065, 'square', t);
      this.next += len; this.step++;
    }
  }
};
