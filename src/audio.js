// Real recordings for the trains, doors and station room (see CREDITS.md), and one recorded-style
// English announcer. Only tiny interface ticks (card tap, footsteps, gate) are synthesised.
import script from './lines.json';

const CLIPS = ['arrive', 'depart', 'motor', 'ride', 'room', 'doorclose', 'dooropen'];
export class Sound {
  constructor() { this.on = true; this.ready = false; this.queue = []; this.buf = {}; this.caption = () => {}; this.data = {}; for (const k of CLIPS) this.data[k] = fetch(`audio/${k}.mp3`).then((r) => r.arrayBuffer()).catch(() => null); }

  start() {
    if (this.ready) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = (this.ctx = new C()); this.ready = true;
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.95 : 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 6; lim.attack.value = 0.004; this.master.connect(lim).connect(c.destination);
    this.world = c.createGain(); this.world.connect(this.master); // ducked while the announcer speaks
    this.hall = this.reverb(1.7, 2.6, 5200); const wet = c.createGain(); wet.gain.value = 0.2; this.hall.connect(wet).connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.sfx.connect(this.hall);
    // announcer: ceiling speakers, so a little less bass and a soft room tail, nothing more
    const hp = (this.pa = c.createBiquadFilter()), sh = c.createBiquadFilter(), g = c.createGain(), send = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 130; sh.type = 'peaking'; sh.frequency.value = 2600; sh.gain.value = 1.5; g.gain.value = 1.15; send.gain.value = 0.55;
    hp.connect(sh).connect(g).connect(this.master); g.connect(send).connect(this.hall);
    const nb = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    for (const k of CLIPS) this.data[k].then((d) => d && c.decodeAudioData(d)).then((b) => { if (!b) return; this.buf[k] = b; if (k === 'room') this.room = this.loop(b, this.world, 0); if (k === 'ride') { this.cabin = this.loop(b, this.world, 0); this.passing = this.loop(b, this.world, 0, true); } }).catch(() => {});
  }
  reverb(sec, decay, cut) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate), v = c.createConvolver(), a = Math.exp((-2 * Math.PI * cut) / c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { y = (1 - a) * (Math.random() * 2 - 1) + a * y; d[i] = y * (1 - i / n) ** decay; } } v.buffer = b; return v;
  }
  loop(b, out, vol) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 14000; g.gain.value = vol; s.connect(f).connect(g).connect(p).connect(out); s.start(0, Math.random() * b.duration); return { s, g, p, f }; }
  toggle() { this.on = !this.on; if (this.ready) this.master.gain.setTargetAtTime(this.on ? 0.95 : 0, this.ctx.currentTime, 0.05); return this.on; }

  // one-shot recording. Returns a handle whose volume and pan can be moved, for trains that come and go.
  shot(k, vol = 1, { offset = 0, rate = 1 } = {}) {
    const b = this.buf[k]; if (!this.ready || !b || vol < 0.02 || offset >= b.duration) return null;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(vol, c.currentTime + 0.08);
    s.connect(g).connect(p).connect(this.world); s.start(0, offset);
    return { set: (v, x) => { g.gain.setTargetAtTime(v, c.currentTime, 0.12); p.pan.setTargetAtTime(x, c.currentTime, 0.12); }, stop: (t = 0.6) => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, t / 3); s.stop(c.currentTime + t + 0.2); } };
  }
  // Called every frame with how the world should sound.
  ambience({ inside, speed, under, pass, pan }) {
    if (!this.ready) return; const t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.25), s = Math.min(1, speed / 26);
    if (this.room) { set(this.room.g.gain, inside ? 0.12 : under ? 0.5 : 0.42); set(this.room.f.frequency, inside ? 1600 : 14000); }
    if (this.cabin) { set(this.cabin.g.gain, inside ? s ** 0.8 * (under ? 0.75 : 0.55) : 0); set(this.cabin.s.playbackRate, 0.62 + s * 0.42); set(this.cabin.f.frequency, 900 + s * 9000); }
    if (this.passing) { set(this.passing.g.gain, pass); set(this.passing.p.pan, pan); }
  }

  tone(f, at, dur, vol, type = 'sine', slide) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  hiss(at, dur, freq, vol, q = 0.8) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(f).connect(g).connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  play(name, v = 1) {
    if (!this.ready || !this.on || v < 0.03) return; const r = Math.random();
    if (name === 'step') { this.hiss(0, 0.05, 1500 + r * 500, 0.05, 0.7); this.hiss(0.004, 0.09, 190 + r * 60, 0.2, 1.1); }
    if (name === 'click') this.hiss(0, 0.03, 2600, 0.12);
    if (name === 'tap') { this.tone(1980, 0, 0.11, 0.09); this.tone(3960, 0, 0.06, 0.02); }
    if (name === 'deny') [0, 0.16].forEach((t) => this.tone(520, t, 0.12, 0.1));
    if (name === 'coin') { this.tone(1320, 0, 0.16, 0.07); this.tone(1760, 0.09, 0.3, 0.07); }
    if (name === 'gate') { this.hiss(0, 0.16, 700, 0.16, 1.2); this.tone(120, 0, 0.12, 0.22, 'sine', 70); this.hiss(0.2, 0.05, 1900, 0.1); }
    if (name === 'chime') [[587.3, 0], [440, 0.42]].forEach(([f, t]) => { this.tone(f, t, 1.5, 0.11); this.tone(f * 2.01, t, 0.8, 0.028); this.tone(f * 3.02, t, 0.35, 0.01); });
    if (name === 'stamp') { this.hiss(0, 0.07, 260, 0.6, 1); this.tone(880, 0.14, 0.4, 0.05); this.tone(1320, 0.24, 0.6, 0.05); }
    if (name === 'doorOpen') this.shot('dooropen', 0.8 * v);
    if (name === 'doorClose') this.shot('doorclose', 0.75 * v);
  }

  // ---------- announcer ----------
  load(id) { return (this.data['v' + id] ||= fetch(`audio/${id}.mp3`).then((r) => r.arrayBuffer()).then((d) => this.ctx.decodeAudioData(d)).catch(() => null)); }
  clear(fade = 0.12) { this.queue = []; this.token = null; this.busy = false; clearTimeout(this.timer); this.caption(''); if (this.talk) { const { s, g } = this.talk; g.gain.setTargetAtTime(0, this.ctx.currentTime, fade); try { s.stop(this.ctx.currentTime + fade * 5); } catch { /* already over */ } this.talk = null; } this.duck(1); }
  duck(v) { if (this.ready) this.world.gain.setTargetAtTime(v, this.ctx.currentTime, 0.25); }
  // ids from lines.json. A new announcement replaces whatever is being said.
  announce(ids, { chime = true } = {}) { if (!this.ready) return; this.clear(); this.queue = [...ids]; this.busy = true; const token = (this.token = {}); if (chime) this.play('chime'); ids.forEach((i) => this.load(i)); this.timer = setTimeout(() => this.token === token && this.next(), chime ? 1150 : 60); }
  async next() {
    const id = this.queue.shift(), token = (this.token = {}); if (!id) { this.busy = false; this.talk = null; this.caption(''); this.duck(1); return; }
    const b = await this.load(id); if (this.token !== token) return;
    this.caption(script.text[id] || '', id); this.duck(0.42); const go = () => this.token === token && this.next();
    if (b) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.connect(g).connect(this.pa); s.start(); this.talk = { s, g }; }
    this.timer = setTimeout(go, ((b ? b.duration : script.dur[id] || 4) + 0.35) * 1000);
  }
}
