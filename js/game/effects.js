// Sparks, smoke, leaves on the wind, warnings on the ground and brief lights.
import { props } from '../engine/atlas.js';
import { TAU, rand, pickOne, clamp } from '../engine/math.js';
import { Burst } from './actor.js';
import { WATER } from '../world/world.js';

const MOST = 700;

export class Effects {
  constructor(g) {
    this.g = g;
    this.bits = [];
    this.bursts = [];
    this.lights = [];
    this.signs = []; // warnings painted on the ground
    this.words = []; // numbers and short words that float up
  }

  clear() {
    this.bits.length = this.bursts.length = this.lights.length = this.signs.length = this.words.length = 0;
  }

  // one little particle
  bit(o) {
    if (this.bits.length > MOST) return;
    this.bits.push({
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fall: 0, drag: 0, t: 0, life: 1, frame: 'mote',
      s: 1, s1: null, col: [1, 1, 1, 1], kind: 'glow', flat: false, rot: 0, spin: 0, em: 1, ...o,
    });
  }

  burst(name, x, y, z, o) {
    this.bursts.push(new Burst(name, x, y, z, o));
  }

  light(x, y, z, col, rad, life, i = 1.6) {
    this.lights.push({ x, y, z, r: col[0], g: col[1], b: col[2], rad, life, t: 0, i });
  }

  // a warning: where a blow is about to land. shape: 'cone' or 'ring'
  sign(o) {
    const s = { t: 0, life: 0.7, shape: 'cone', col: [1, 0.25, 0.2], ...o };
    this.signs.push(s);
    return s;
  }

  // text that floats up from a spot
  word(text, x, y, z, kind = '') {
    this.words.push({ text, x: x + rand(-0.15, 0.15), y, z, kind, t: 0, life: kind === 'big' ? 1.3 : 0.9 });
    if (this.words.length > 24) this.words.shift();
  }

  update(dt) {
    for (const p of this.bits) {
      p.t += dt;
      p.vy -= p.fall * dt;
      if (p.drag) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      if (p.floor !== undefined && p.y < p.floor) {
        p.y = p.floor;
        p.vy *= -0.3;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.45;
      }
    }
    this.bits = this.bits.filter((p) => p.t < p.life);
    this.bursts = this.bursts.filter((b) => b.update(dt));
    for (const l of this.lights) l.t += dt;
    this.lights = this.lights.filter((l) => l.t < l.life);
    for (const s of this.signs) s.t += dt;
    this.signs = this.signs.filter((s) => s.t < s.life && !s.off);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter((w) => w.t < w.life);
  }

  draw(R) {
    for (const p of this.bits) {
      if (p.t < 0) continue;
      const k = p.t / p.life;
      let s = p.s1 === null ? p.s : p.s + (p.s1 - p.s) * k;
      if (p.late) s *= clamp((1 - k) * 4, 0, 1); // stays as it is, then shrinks away
      const a = p.steady ? p.col[3] : p.col[3] * (1 - k);
      const batch = p.kind === 'glow' ? R.glow : p.kind === 'mist' ? R.mist : R.cut;
      batch.push(props[p.frame], p.x, p.y, p.z, {
        s, rot: p.rot, flat: p.flat, em: p.em, noShadow: true, flip: p.flip,
        col: p.kind === 'cut' ? [p.col[0], p.col[1], p.col[2], 1] : [p.col[0], p.col[1], p.col[2], a],
      });
    }
    for (const b of this.bursts) b.draw(R);
    for (const s of this.signs) this.drawSign(R, s);
  }

  drawSign(R, s) {
    const k = Math.min(1, s.t / s.life);
    const at = s.follow || s;
    const y = (s.follow ? this.g.footing(s.follow) : s.y ?? this.g.world.at(at.x, at.z)) + 0.02;
    const a = 0.2 + k * 0.42;
    const c = [...s.col, a];
    if (s.shape === 'cone') {
      const rot = Math.atan2(-s.dz, s.dx);
      R.mist.push(props.cone, at.x, y, at.z, { flat: 1, rot, s: (s.reach * 24) / 46, col: c });
      R.mist.push(props.cone, at.x, y, at.z, { flat: 1, rot, s: ((s.reach * 24) / 46) * k, col: c });
    } else if (s.shape === 'line') {
      const rot = Math.atan2(-s.dz, s.dx);
      const mx = at.x + (s.dx * s.reach) / 2;
      const mz = at.z + (s.dz * s.reach) / 2;
      R.mist.push(props.bar, mx, y, mz, { flat: 1, rot, w: s.reach, h: s.wide * (0.3 + k * 0.7), col: c });
    } else {
      const d = (s.reach * 48) / 46;
      R.mist.push(props.disc, at.x, y, at.z, { flat: 1, s: d * k, col: [...s.col, a * 0.7] });
      R.mist.push(props.ringthick, at.x, y, at.z, { flat: 1, s: d, col: [...s.col, 0.75] });
    }
  }

  lamps() {
    return this.lights.map((l) => ({ ...l, i: l.i * (1 - l.t / l.life) }));
  }

  // ------------------------------------------------------------- ready-made
  dust(x, y, z, n = 1, col = [0.72, 0.62, 0.74]) {
    for (let i = 0; i < n; i++) {
      this.bit({
        x: x + rand(-0.2, 0.2), y: y + 0.1, z: z + rand(-0.1, 0.1), vx: rand(-0.5, 0.5), vy: rand(0.2, 0.7),
        life: rand(0.35, 0.6), frame: 'glow', s: 0.22, s1: 0.62, col: [...col, 0.4], kind: 'mist',
      });
    }
  }

  sparks(x, y, z, col, n = 8, power = 3) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const v = rand(0.4, 1) * power;
      this.bit({
        x, y, z, vx: Math.cos(a) * v, vy: rand(0.5, 1.2) * power * 0.7, vz: Math.sin(a) * v * 0.7,
        fall: 10, life: rand(0.25, 0.55), frame: 'mote', s: rand(0.9, 1.6), col: [...col, 1], floor: y - 0.9,
      });
    }
  }

  ring(x, z, col, from, to, life) {
    this.ringAt(x, this.g.world.at(x, z), z, col, from, to, life);
  }

  ringAt(x, y, z, col, from = 0.3, to = 1.6, life = 0.45) {
    this.bit({ x, y: y + 0.03, z, frame: 'ring', flat: true, life, s: from, s1: to, col: [...col, 0.9] });
  }

  // into the water. k: how hard
  splash(x, z, k = 1) {
    const y = WATER;
    this.ringAt(x, y, z, [0.8, 0.85, 1], 0.3, 1 + k, 0.6);
    for (let i = 0; i < 8 + k * 10; i++) {
      const a = rand(0, TAU);
      const v = rand(0.5, 1.6) * (0.6 + k * 0.5);
      this.bit({
        x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.7, vy: rand(1.5, 4) * (0.6 + k * 0.4), fall: 12,
        life: rand(0.4, 0.8), frame: 'mote', s: rand(0.9, 1.9), col: [0.8, 0.86, 1, 0.9], floor: y,
      });
    }
  }

  smoke(x, y, z, n = 1, s = 1) {
    for (let i = 0; i < n; i++) {
      this.bit({
        x: x + rand(-0.2, 0.2), y, z, vx: rand(-0.1, 0.35), vy: rand(0.4, 0.9), life: rand(1.2, 2.4),
        frame: 'glow', s: 0.4 * s, s1: 1.7 * s, col: [0.3, 0.26, 0.38, 0.4], kind: 'mist',
      });
    }
  }

  heal(e) {
    for (let i = 0; i < 14; i++) {
      this.bit({
        x: e.x + rand(-0.5, 0.5), y: e.y + rand(0, 0.7), z: e.z + rand(-0.2, 0.3), vy: rand(0.9, 2),
        life: rand(0.5, 1), frame: 'twinkle', s: rand(0.5, 0.9), col: [1, 0.55, 0.5, 1],
      });
    }
    this.light(e.x, e.y + 1, e.z, [1, 0.5, 0.45], 4, 0.6);
  }

  boom(x, z, s = 1, y = this.g.world.at(x, z)) {
    this.burst('boom', x, y + 0.9 * s, z + 0.2, { s: 1.7 * s, rate: 1.5 });
    for (let i = 0; i < 4; i++) {
      const a = rand(0, TAU);
      this.burst('smallboom', x + Math.cos(a) * s * 1.1, y + rand(0.4, 1.7) * s, z + Math.sin(a) * s * 0.7 + 0.3, { s: rand(1, 1.6) * s, rate: 1.6, wait: 0.1 + i * 0.09 });
    }
    this.ringAt(x, y, z, [1, 0.7, 0.35], 0.4, 3.4 * s, 0.4);
    this.sparks(x, y + 0.5, z, [1, 0.7, 0.3], 22, 6 * s);
    this.smoke(x, y + 0.6, z, 6, 1.3 * s);
    this.light(x, y + 1.2, z, [1, 0.6, 0.3], 9 * s, 0.55, 2.6);
    this.g.shake(0.5 * s);
  }

  // ------------------------------------------------------------- the air itself
  weather(dt) {
    const g = this.g;
    const c = g.R.cam;
    const w = g.world;
    if (w.outdoors) {
      // red leaves drift past, more of them in the wind
      if (Math.random() < dt * 9) {
        const x = c.x + rand(-10, 12);
        const z = c.z + rand(-13, 6);
        this.bit({
          x, z, y: w.at(x, z) + rand(1, 4.5), vx: rand(-1.6, -0.6), vy: rand(-0.5, -0.12), vz: rand(-0.1, 0.35),
          life: rand(3, 5.5), frame: `leaf${Math.floor(rand(0, 4))}`, s: rand(0.8, 1.3), spin: rand(-3, 3),
          col: [...pickOne([[0.75, 0.24, 0.34], [0.55, 0.16, 0.3], [0.95, 0.5, 0.4]]), 1], kind: 'cut', em: 0,
        });
      }
      if (Math.random() < dt * 5) this.mote(c.x + rand(-9, 9), c.z + rand(-11, 5), [1, 0.86, 0.62], 0.5);
      if (g.sky.dark > 0.5 && Math.random() < dt * 9) this.mote(c.x + rand(-9, 9), c.z + rand(-10, 5), [0.45, 1, 0.9], 0.9);
      this.air(dt);
    } else if (Math.random() < dt * 5) {
      this.mote(c.x + rand(-7, 7), c.z + rand(-7, 5), w.id === 'court' ? [0.6, 0.78, 1] : [0.8, 0.85, 0.95], 0.4);
    }
    for (const s of w.sources) {
      if (s.gone || Math.abs(s.x - c.x) > 12 || Math.abs(s.z - c.z) > 14) continue;
      this.source(s, dt);
    }
  }

  // warm air you can ride, and the haze at the edge of the map
  air(dt) {
    const g = this.g;
    const c = g.R.cam;
    const w = g.world;
    for (const d of w.drafts) {
      if (Math.abs(d.x - c.x) > 13 || Math.abs(d.z - c.z) > 17 || Math.random() > dt * 26) continue;
      const a = rand(0, TAU);
      const r = d.r * Math.sqrt(Math.random());
      this.bit({
        x: d.x + Math.cos(a) * r, z: d.z + Math.sin(a) * r, y: w.at(d.x, d.z) + rand(0, 2), vy: rand(3.4, 5.4),
        life: rand(0.8, 1.5), frame: Math.random() < 0.3 ? 'twinkle' : 'mote', s: rand(0.7, 1.4), col: [0.55, 1, 0.95, 0.75],
      });
    }
    if (!w.def.haze || g.showroom) return;
    const sides = [[0, null], [w.W, null], [null, 0], [null, w.H]];
    for (const [x, z] of sides) {
      const far = x === null ? Math.abs(z - c.z) : Math.abs(x - c.x);
      if (far > 15 || Math.random() > dt * 8) continue;
      this.bit({
        x: (x ?? c.x + rand(-12, 12)) + rand(-1.6, 1.6), z: (z ?? c.z + rand(-13, 7)) + rand(-1.6, 1.6),
        y: Math.max(WATER, w.at(clamp(x ?? c.x, 1, w.W - 1), clamp(z ?? c.z, 1, w.H - 1))) + rand(0, 1.8),
        vx: rand(-0.25, 0.25), life: rand(3, 5), frame: 'glow', s: rand(2, 3), s1: rand(4, 6), col: [0.8, 0.7, 0.9, 0.34], kind: 'mist',
      });
    }
  }

  mote(x, z, col, a) {
    this.bit({
      x, z, y: this.g.world.at(x, z) + rand(0.2, 2.6), vx: rand(-0.2, 0.2), vy: rand(0.02, 0.22), life: rand(2, 4),
      frame: 'mote', s: rand(0.5, 1), col: [...col, a],
    });
  }

  source(s, dt) {
    if (s.kind === 'fire') {
      for (let i = 0; i < 2; i++) {
        if (Math.random() > dt * 26) continue;
        this.bit({
          x: s.x + rand(-0.22, 0.22), y: s.y + rand(0, 0.1), z: s.z + rand(-0.05, 0.1), vy: rand(0.9, 1.9),
          vx: rand(-0.15, 0.15), life: rand(0.35, 0.7), frame: 'glow', s: rand(0.35, 0.6), s1: 0.05,
          col: [1, rand(0.35, 0.65), 0.15, 0.85],
        });
      }
      if (Math.random() < dt * 5) this.sparks(s.x, s.y + 0.3, s.z, [1, 0.6, 0.25], 1, 1.4);
    } else if (s.kind === 'steam' && Math.random() < dt * 7) {
      this.bit({
        x: s.x + rand(-0.2, 0.2), y: s.y, z: s.z, vy: rand(0.4, 0.9), vx: rand(-0.1, 0.2), life: rand(1, 1.9),
        frame: 'glow', s: 0.3, s1: 1.3, col: [0.75, 0.78, 0.9, 0.28], kind: 'mist',
      });
    } else if (s.kind === 'motes' && Math.random() < dt * 14) {
      const a = rand(0, TAU);
      const d = rand(0, s.r);
      this.mote(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, pickOne([[0.45, 1, 0.95], [0.75, 0.5, 1]]), 1);
    } else if (s.kind === 'spark' && Math.random() < dt * 1.3) {
      this.sparks(s.x + rand(-0.5, 0.5), s.y, s.z, [0.6, 0.95, 1], 6, 2);
      this.light(s.x, s.y, s.z, [0.6, 0.95, 1], 4, 0.15, 1.3);
    } else if (s.kind === 'drip' && Math.random() < dt * 1.5) {
      this.bit({ x: s.x, y: s.y, z: s.z, fall: 9, life: 0.75, frame: 'mote', s: 1, col: [0.7, 0.85, 1, 0.9], steady: true });
    } else if (s.kind === 'dust' && Math.random() < dt * 4) {
      this.mote(s.x + rand(-2, 2), s.z + rand(-1.5, 1.5), [1, 0.92, 0.75], 0.8);
    }
  }
}
