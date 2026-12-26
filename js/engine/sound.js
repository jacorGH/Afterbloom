// Music, effects and the quiet noises of a place.
// All effects live in one file. A click near its start tells us how late this
// phone's decoder runs, so every effect still starts on time.
import { clamp, rand } from './math.js';

const DIR = './assets/';

export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = { music: 0.7, fx: 0.8 };
    this.want = null; // the track that should be playing
    this.tracks = new Map();
    this.last = new Map();
    this.ear = { x: 0, z: 0 };
    this.shift = 0;
  }

  // must be called from a tap
  start() {
    if (this.ctx) {
      this.wake();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.master = c.createDynamicsCompressor();
    this.master.threshold.value = -9;
    this.master.ratio.value = 6;
    this.master.connect(c.destination);
    this.busMusic = c.createGain();
    this.busFx = c.createGain();
    this.busAir = c.createGain();
    this.duck = c.createGain();
    this.busMusic.connect(this.duck).connect(this.master);
    this.busFx.connect(this.master);
    this.busAir.connect(this.busFx);
    this.setVolumes(this.volume);
    this.ready = this.loadFx();
    if (this.want) this.music(this.want, true);
    if (this.airKind) this.air(this.airKind, true);
    this.wake();
  }

  wake() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  // an iPhone on silent also silences web games, unless they say they're here to play music
  static get canBeLoud() {
    return !!navigator.audioSession;
  }

  loud(on) {
    const s = navigator.audioSession;
    const type = on ? 'playback' : 'auto';
    if (!s || s.type === type) return;
    s.type = type;
    // the phone takes notice when the sound starts again
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().then(() => this.ctx.resume()).catch(() => {});
  }

  sleep() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  setVolumes(v) {
    Object.assign(this.volume, v);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.busMusic.gain.setTargetAtTime(this.volume.music ** 1.6, t, 0.05);
    this.busFx.gain.setTargetAtTime(this.volume.fx ** 1.6, t, 0.05);
  }

  async fetchBuffer(url, rate) {
    const data = await (await fetch(url)).arrayBuffer();
    // decoding at a lower rate keeps the memory small on phones
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new Off(1, 1, rate);
    return new Promise((done, fail) => {
      const p = off.decodeAudioData(data, done, fail);
      if (p && p.then) p.then(done, fail);
    });
  }

  async loadFx() {
    try {
      this.info = this.info || (await (await fetch(`${DIR}sfx/sound.json`)).json());
      const b = await this.fetchBuffer(`${DIR}sfx/sfx.m4a`, 32000);
      const d = b.getChannelData(0);
      const from = Math.floor(0.1 * b.sampleRate);
      const to = Math.floor(0.42 * b.sampleRate);
      let at = from;
      for (let i = from; i < to; i++) if (Math.abs(d[i]) > Math.abs(d[at])) at = i;
      this.shift = Math.abs(d[at]) > 0.1 ? at / b.sampleRate - this.info.mark : 0;
      this.fx = b;
    } catch (e) {
      console.warn('No sound effects:', e.message);
    }
  }

  // o: vol, rate, x and z for a place in the world, gap: least time between repeats
  play(name, o = {}) {
    if (!this.ctx || !this.fx || this.ctx.state !== 'running') return;
    const clip = this.info.sfx[name];
    if (!clip) {
      console.warn('No sound called', name);
      return;
    }
    const now = this.ctx.currentTime;
    if (now - (this.last.get(name) || -9) < (o.gap ?? 0.04)) return;
    this.last.set(name, now);
    let vol = o.vol ?? 1;
    let pan = 0;
    if (o.x !== undefined) {
      const dx = o.x - this.ear.x;
      const d = Math.hypot(dx, o.z - this.ear.z);
      vol *= clamp(1.15 - d / 15, 0, 1) ** 1.4;
      pan = clamp(dx / 11, -0.7, 0.7);
      if (vol < 0.02) return;
    }
    const s = this.ctx.createBufferSource();
    s.buffer = this.fx;
    s.playbackRate.value = (o.rate || 1) * (o.exact ? 1 : rand(0.95, 1.05));
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(g);
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(this.busFx);
    } else g.connect(this.busFx);
    s.start(now, clip[0] + this.shift, clip[1]);
  }

  // one of several, so repeats don't sound the same
  any(names, o) {
    this.play(names[Math.floor(Math.random() * names.length)], o);
  }

  async music(name, again = false) {
    if (this.want === name && !again) return;
    this.want = name;
    if (!this.ctx) return;
    const old = this.playing;
    if (old) {
      old.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      old.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.45);
      old.src.stop(this.ctx.currentTime + 2.2);
      this.playing = null;
    }
    if (!name) return;
    try {
      this.info = this.info || (await (await fetch(`${DIR}sfx/sound.json`)).json());
      let b = this.tracks.get(name);
      if (!b) {
        b = await this.fetchBuffer(`${DIR}music/${name}.m4a`, 32000);
        this.tracks.set(name, b);
        // two tracks in memory are enough
        for (const k of this.tracks.keys()) {
          if (this.tracks.size <= 2) break;
          if (k !== name) this.tracks.delete(k);
        }
      }
      if (this.want !== name || this.playing) return;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = b;
      src.loop = true;
      src.loopStart = 0.1;
      src.loopEnd = 0.1 + this.info.music[name];
      gain.gain.value = 0.0001;
      gain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.7);
      src.connect(gain).connect(this.busMusic);
      src.start(0, 0.1);
      this.playing = { name, src, gain };
    } catch (e) {
      console.warn('No music:', e.message);
    }
  }

  // lowers the music for a moment: talking, freeze-aim, big moments
  hush(level = 0.45) {
    if (this.ctx) this.duck.gain.setTargetAtTime(level, this.ctx.currentTime, 0.12);
  }

  // wind, hum and drips, made from filtered noise
  air(kind, again = false) {
    if (this.airKind === kind && !again) return;
    this.airKind = kind;
    if (!this.ctx) return;
    const c = this.ctx;
    for (const n of this.airNodes || []) {
      n.gain.gain.setTargetAtTime(0, c.currentTime, 0.4);
      n.src.stop(c.currentTime + 2);
      n.lfo.stop(c.currentTime + 2);
    }
    this.airNodes = [];
    const layers = {
      wind: [[420, 0.5, 0.05, 0.11], [900, 0.8, 0.018, 0.23]],
      shelter: [[90, 1.2, 0.09, 0.05], [2400, 3, 0.004, 0.4]],
      court: [[140, 1.5, 0.08, 0.07], [520, 2, 0.012, 0.16]],
    }[kind];
    if (!layers) return;
    if (!this.hiss) {
      this.hiss = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
      const d = this.hiss.getChannelData(0);
      let v = 0;
      for (let i = 0; i < d.length; i++) {
        v = v * 0.96 + (Math.random() * 2 - 1) * 0.12;
        d[i] = v * Math.min(1, i / 4000, (d.length - i) / 4000);
      }
    }
    for (const [freq, q, vol, sway] of layers) {
      const src = c.createBufferSource();
      src.buffer = this.hiss;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const gain = c.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(vol * 6, c.currentTime, 1.5);
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = sway;
      depth.gain.value = freq * 0.35;
      lfo.connect(depth).connect(f.frequency);
      lfo.start();
      src.connect(f).connect(gain).connect(this.busAir);
      src.start(0, Math.random() * 3);
      this.airNodes.push({ src, gain, lfo });
    }
  }
}
