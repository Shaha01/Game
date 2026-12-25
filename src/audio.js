// Весь звук синтезируется на месте: ни одного готового файла.
const VOLUME = 1.5   // дальше стоит компрессор, перегруза не будет

export class Sound {
  constructor() {
    this.muted = localStorage.getItem('tishe.muted') === '1'
    this.step = 0
    this.last = {}
  }

  /** Браузер разрешает звук только после нажатия. */
  unlock() {
    if (this.ctx) { this.ctx.resume(); return }
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return
    const c = this.ctx = new C()
    this.master = c.createGain()
    this.master.gain.value = this.muted ? 0 : VOLUME
    const comp = c.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.ratio.value = 5
    this.master.connect(comp).connect(c.destination)
    const len = c.sampleRate * 2
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate)
    const d = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    // гул роя
    this.hum = c.createGain(); this.hum.gain.value = 0
    this.humF = c.createBiquadFilter(); this.humF.type = 'lowpass'; this.humF.frequency.value = 700; this.humF.Q.value = 2
    const am = c.createGain(); am.gain.value = 0.7
    const lfo = c.createOscillator(); lfo.frequency.value = 27
    const lg = c.createGain(); lg.gain.value = 0.3
    lfo.connect(lg).connect(am.gain); lfo.start()
    this.humO = [1, 1.013, 0.987, 1.498].map(k => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 190 * k
      const g = c.createGain(); g.gain.value = k > 1.2 ? 0.1 : 0.3
      o.connect(g).connect(am); o.start()
      return [o, k]
    })
    am.connect(this.humF).connect(this.hum).connect(this.master)
  }

  setMuted(m) {
    this.muted = m
    localStorage.setItem('tishe.muted', m ? '1' : '0')
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : VOLUME, this.ctx.currentTime, 0.03)
  }

  /** Гул зависит от числа пчёл, скорости и того, сжат ли ком. */
  swarm(count, speed, tight, on) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const v = on ? Math.min(0.11, 0.025 + count / 3600) * (0.7 + Math.min(speed, 5) * 0.1) : 0
    this.hum.gain.setTargetAtTime(v, t, 0.12)
    this.humF.frequency.setTargetAtTime(tight ? 1500 : 600 + speed * 110, t, 0.1)
    for (const [o, k] of this.humO) o.frequency.setTargetAtTime((tight ? 246 : 186 + speed * 6) * k, t, 0.09)
  }

  out(x = 0, gain = 1) {
    const g = this.ctx.createGain()
    g.gain.value = gain
    const p = this.ctx.createStereoPanner()
    p.pan.value = Math.max(-0.8, Math.min(0.8, x / 5.5))
    g.connect(p).connect(this.master)
    return g
  }

  tone(dst, { type = 'sine', f = 440, to, at = 0, dur = 0.2, vol = 0.2, a = 0.005, vib = 0, filter }) {
    const c = this.ctx, t = c.currentTime + at
    const o = c.createOscillator(), g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur)
    if (vib) {
      const l = c.createOscillator(), lg = c.createGain()
      l.frequency.value = 6; lg.gain.value = vib
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.1)
    }
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    let n = o
    if (filter) {
      const b = c.createBiquadFilter()
      b.type = filter[0]; b.frequency.setValueAtTime(filter[1], t); b.Q.value = filter[2] || 1
      if (filter[3]) b.frequency.exponentialRampToValueAtTime(filter[3], t + dur)
      n = o.connect(b)
    }
    n.connect(g).connect(dst)
    o.start(t); o.stop(t + dur + 0.05)
  }

  hiss(dst, { at = 0, dur = 0.2, vol = 0.2, type = 'bandpass', f = 1500, to, q = 1, a = 0.005 }) {
    const c = this.ctx, t = c.currentTime + at
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true
    const b = c.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(b).connect(g).connect(dst)
    s.start(t, Math.random()); s.stop(t + dur + 0.05)
  }

  play(name, k = 1, x = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    if (now - (this.last[name] || -1) < 0.045) return
    this.last[name] = now
    this[name + '_']?.(k, x)
  }

  phone_(k, x) {
    const o = this.out(x, 0.5)
    for (let i = 0; i < 16; i++) this.tone(o, { type: 'square', f: i % 2 ? 1320 : 1560, at: i * 0.042, dur: 0.06, vol: 0.11, filter: ['bandpass', 1900, 2] })
  }

  radio_(k, x) {
    const o = this.out(x, 0.6)
    this.hiss(o, { dur: 0.09, vol: 0.4, f: 2400, q: 0.8 })
    for (let i = 0; i < 6; i++) this.tone(o, { type: 'sawtooth', f: 110 + Math.random() * 70, at: 0.1 + i * 0.1, dur: 0.11, vol: 0.24, filter: ['bandpass', 900 + Math.random() * 1300, 5] })
    this.hiss(o, { at: 0.72, dur: 0.16, vol: 0.35, f: 2600, q: 0.8 })
    this.tone(o, { type: 'square', f: 1150, at: 0.9, dur: 0.08, vol: 0.05 })
  }

  tv_(k, x) {
    const o = this.out(x, 0.55)
    this.hiss(o, { dur: 1.2, vol: 0.22, f: 700, to: 1100, q: 0.6, a: 0.3 })
    if (Math.random() < 0.4) this.tone(o, { type: 'square', f: 2100, dur: 0.35, vol: 0.05, vib: 60 })
    for (let i = 0; i < 3; i++) this.tone(o, { type: 'triangle', f: 95, to: 60, at: i * 0.24, dur: 0.09, vol: 0.4 })
  }

  chatter_(k, x) {
    const o = this.out(x, 0.6)
    const n = 4 + (Math.random() * 4 | 0)
    for (let i = 0; i < n; i++) {
      const f = 250 + Math.random() * 150
      this.tone(o, { type: 'sawtooth', f, to: f * (0.8 + Math.random() * 0.5), at: i * 0.12, dur: 0.12, vol: 0.2, a: 0.02, filter: ['bandpass', 700 + Math.random() * 1500, 6, 900 + Math.random() * 1200] })
    }
  }

  arcade_(k, x) {
    const o = this.out(x, 0.4)
    const s = [523, 659, 784, 1047, 988, 784, 659, 587]
    const r = Math.random() * 8 | 0
    for (let i = 0; i < 5; i++) this.tone(o, { type: 'square', f: s[(r + i * 3) % 8], at: i * 0.07, dur: 0.06, vol: 0.12 })
  }

  boom_(k, x) {
    const o = this.out(x, 0.7)
    this.tone(o, { f: 130, to: 42, dur: 0.24, vol: 0.7 })
    const n = [55, 55, 65.4, 49][this.step++ % 4]
    this.tone(o, { type: 'sawtooth', f: n, at: 0.18, dur: 0.3, vol: 0.3, filter: ['lowpass', 420, 4] })
    this.hiss(o, { at: 0.32, dur: 0.05, vol: 0.18, type: 'highpass', f: 6000 })
  }

  snore_(k, x) {
    const o = this.out(x, 0.8)
    this.hiss(o, { dur: 1.1, vol: 0.4, type: 'lowpass', f: 260, to: 640, q: 5, a: 0.5 })
    this.tone(o, { type: 'sawtooth', f: 48, to: 62, dur: 1.0, vol: 0.32, a: 0.4, filter: ['lowpass', 380, 5] })
    this.tone(o, { f: 560, to: 900, at: 1.35, dur: 0.5, vol: 0.05, a: 0.1 })
  }

  bike_() {
    const c = this.ctx, t = c.currentTime
    const o = this.out(-4, 0.9)
    const s = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), sh = c.createWaveShaper()
    const cv = new Float32Array(256); for (let i = 0; i < 256; i++) cv[i] = Math.tanh((i / 128 - 1) * 5)
    sh.curve = cv
    s.type = 'sawtooth'
    s.frequency.setValueAtTime(46, t); s.frequency.linearRampToValueAtTime(118, t + 0.9); s.frequency.linearRampToValueAtTime(74, t + 1.1); s.frequency.linearRampToValueAtTime(104, t + 2.4)
    f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(2200, t + 0.95); f.frequency.linearRampToValueAtTime(240, t + 2.5)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6)
    s.connect(sh).connect(f).connect(g).connect(o); s.start(t); s.stop(t + 2.7)
    this.hiss(o, { at: 0.2, dur: 2, vol: 0.25, type: 'lowpass', f: 500, a: 0.7 })
  }

  karaoke_(k, x) {
    const o = this.out(x, 0.6)
    // своя мелодия: 8 тактов по 4 ноты, поёт фальшиво
    const mel = [67, 69, 71, 74, 72, 71, 69, 67, 64, 67, 69, 71, 69, 67, 66, 64, 67, 69, 71, 76, 74, 72, 71, 69, 72, 71, 69, 67, 66, 69, 67, 67]
    const bass = [43, 48, 40, 45, 43, 48, 50, 43]
    const b = this.step++ % 8
    const hz = m => 440 * 2 ** ((m - 69) / 12)
    for (let i = 0; i < 4; i++) {
      const f = hz(mel[b * 4 + i]) * (0.975 + Math.random() * 0.05)
      this.tone(o, { type: 'sawtooth', f: f * 0.94, to: f, at: i * 0.5, dur: 0.52, vol: 0.2, a: 0.05, vib: 9, filter: ['bandpass', 1100, 1.6] })
      this.hiss(o, { at: i * 0.5 + 0.25, dur: 0.05, vol: 0.08, type: 'highpass', f: 5000 })
    }
    for (const n of [0, 4, 7]) this.tone(o, { type: 'triangle', f: hz(bass[b] + 12 + n), dur: 1.9, vol: 0.08 })
    this.tone(o, { type: 'triangle', f: hz(bass[b]), dur: 1.0, vol: 0.4 })
  }

  rooster_(k, x) {
    const o = this.out(x, 0.6)
    const s = [[520, 640, 0, 0.16], [640, 760, 0.18, 0.16], [760, 980, 0.36, 0.3], [980, 560, 0.66, 0.62]]
    for (const [f, to, at, dur] of s) {
      this.tone(o, { type: 'sawtooth', f, to, at, dur, vol: 0.32, a: 0.03, vib: 14, filter: ['bandpass', 1500, 2] })
      this.hiss(o, { at, dur, vol: 0.05, f: 2200, q: 3 })
    }
  }

  gecko_(k, x) {
    const o = this.out(x, 0.5)
    for (let i = 0; i < 2; i++) {
      this.tone(o, { type: 'square', f: 520 * k, to: 430 * k, at: i * 0.42, dur: 0.1, vol: 0.2, filter: ['bandpass', 1300, 4] })
      this.tone(o, { type: 'square', f: 310 * k, to: 250 * k, at: 0.13 + i * 0.42, dur: 0.17, vol: 0.24, filter: ['bandpass', 900, 4] })
    }
  }

  snap_(k, x) { this.tone(this.out(x, 0.5), { f: 900, to: 180, dur: 0.07, vol: 0.4 }) }
  off_(k, x) {
    const o = this.out(x, 0.6)
    this.hiss(o, { dur: 0.03, vol: 0.6, f: 2500 })
    this.tone(o, { f: 190, to: 70, at: 0.02, dur: 0.16, vol: 0.5 })
    this.tone(o, { type: 'triangle', f: 784, at: 0.1, dur: 0.3, vol: 0.12 })
  }
  sting_() { this.tone(this.out(0, 0.6), { type: 'sawtooth', f: 340, to: 1500, dur: 0.12, vol: 0.3 }) }
  scream_(k, x) {
    const o = this.out(x, 0.6)
    this.tone(o, { type: 'sawtooth', f: 420 * k, to: 760 * k, at: 0.08, dur: 0.22, vol: 0.3, a: 0.03, filter: ['bandpass', 1400, 2] })
    this.tone(o, { type: 'sawtooth', f: 760 * k, to: 480 * k, at: 0.28, dur: 0.9, vol: 0.32, a: 0.03, vib: 30, filter: ['bandpass', 1500, 2] })
  }
  cell_(k) {
    const s = [0, 2, 4, 7, 9]
    const f = 392 * 2 ** ((s[k % 5] + 12 * ((k / 5 | 0) % 2)) / 12)
    const o = this.out(0, 0.5)
    this.tone(o, { type: 'triangle', f, dur: 0.35, vol: 0.2 })
    this.tone(o, { f: f * 3, dur: 0.12, vol: 0.05 })
  }
  pick_() { this.tone(this.out(0, 0.4), { f: 420 + Math.random() * 200, to: 900, dur: 0.07, vol: 0.12 }) }
  fall_(k) { this.tone(this.out(0, 0.5), { type: 'triangle', f: 300, to: 90, dur: 0.22, vol: Math.min(0.4, 0.08 + k * 0.01) }) }
  wake_() {
    const o = this.out(3, 0.8)
    this.tone(o, { type: 'sawtooth', f: 120, to: 190, dur: 0.25, vol: 0.4, a: 0.03, filter: ['bandpass', 600, 2, 1200] })
    this.tone(o, { type: 'sawtooth', f: 190, to: 95, at: 0.3, dur: 0.5, vol: 0.45, a: 0.03, filter: ['bandpass', 1000, 2, 500] })
  }
  spray_() { this.hiss(this.out(2.5, 0.5), { dur: 5.4, vol: 0.32, type: 'highpass', f: 3500, a: 0.1 }) }
  hour_() { const o = this.out(0, 0.5); this.tone(o, { type: 'square', f: 988, dur: 0.07, vol: 0.09 }); this.tone(o, { type: 'square', f: 988, at: 0.14, dur: 0.07, vol: 0.09 }) }
  vote_() { const o = this.out(0, 0.5); [392, 494, 587].forEach((f, i) => this.tone(o, { type: 'triangle', f, at: i * 0.09, dur: 0.5, vol: 0.2 })) }
  win_() { const o = this.out(0, 0.6); [392, 494, 587, 784, 988].forEach((f, i) => { this.tone(o, { type: 'triangle', f, at: i * 0.13, dur: 1.4, vol: 0.18 }); this.tone(o, { f: f / 2, at: i * 0.13, dur: 1.2, vol: 0.12 }) }) }
  lose_() { const o = this.out(0, 0.6); [392, 370, 330, 247].forEach((f, i) => this.tone(o, { type: 'triangle', f, at: i * 0.24, dur: 0.8, vol: 0.22 })) }
}
