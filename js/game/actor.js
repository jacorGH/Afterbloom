// Anything alive, or that acts like it: how it moves, plays its pictures and is drawn.
import { units, effects, props } from '../engine/atlas.js';
import { clamp, ease, lerp } from '../engine/math.js';
import { MOVE } from '../config.js';

const FPS = 12; // the characters were drawn for about 12 pictures a second

export class Actor {
  constructor(g, unit, x, z, o = {}) {
    this.g = g;
    this.unit = unit;
    this.x = x;
    this.z = z;
    this.y = o.y ?? g.world.at(x, z);
    this.vy = 0; // how fast it rises or falls
    this.air = false; // off the ground
    this.arc = null; // in the middle of a leap from one spot to another
    this.r = o.r || 0.35;
    this.scale = o.scale || 1;
    this.face = o.face || 1; // 1 looks right, -1 looks left
    this.dir = { x: this.face, z: 0 }; // where it is really heading
    this.kx = 0; // being knocked back
    this.kz = 0;
    this.flash = 0;
    this.t = Math.random() * 3;
    this.anim = 'breathing';
    this.speed = 1;
    this.clip = null; // a one-off move: { anim, from, to, t, rate, done, marks }
    this.alpha = 1;
    this.tint = null;
    this.lift = 0;
    this.shadow = o.shadow || 1;
  }

  get art() {
    return units[this.unit];
  }

  get tall() {
    return ((this.art ? this.art.h : 30) / 24) * this.scale;
  }

  // loops: standing and walking
  loop(anim, speed = 1) {
    this.speed = speed;
    if (this.anim === anim) return;
    this.anim = anim;
    this.t = 0;
  }

  // one-off: plays frames from..to and calls marks[frame] on the way
  play(anim, o = {}) {
    const set = this.art.a[anim] || this.art.a.idle;
    this.clip = {
      anim,
      from: o.from ?? 0,
      to: Math.min(o.to ?? set.length - 1, set.length - 1),
      t: 0,
      rate: o.rate || 1,
      marks: { ...(o.marks || {}) },
      done: o.done,
      hold: o.hold || 0, // stay on the first picture this long
      keep: o.keep, // freeze on the last picture
    };
    return this.clip;
  }

  animate(dt) {
    this.t += dt * this.speed;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 6);
    const c = this.clip;
    if (!c) return;
    if (c.hold > 0) {
      c.hold -= dt;
      return;
    }
    c.t += dt * c.rate;
    const f = c.from + Math.floor(c.t * FPS);
    for (const k of Object.keys(c.marks)) {
      if (f >= +k) {
        const fn = c.marks[k];
        delete c.marks[k];
        fn();
        if (this.clip !== c) return;
      }
    }
    if (f > c.to) {
      if (c.keep) {
        c.t = (c.to - c.from) / FPS + 0.001;
        return;
      }
      this.clip = null;
      c.done?.();
    }
  }

  frame() {
    const a = this.art.a;
    const c = this.clip;
    if (c) {
      const set = a[c.anim] || a.idle;
      const f = c.hold > 0 ? c.from : clamp(c.from + Math.floor(c.t * FPS), c.from, c.to);
      return set[f];
    }
    const set = a[this.anim] || a.breathing || a.idle;
    return set[Math.floor(this.t * FPS) % set.length];
  }

  // ------------------------------------------------------------- off the ground
  // falls until there's something underfoot. landed(speed, how far) tells what happens then
  fall(dt) {
    if (!this.air) return;
    const w = this.g.world;
    const opt = this.moveOpt || {};
    this.vy = Math.max(-MOVE.fall, this.vy - MOVE.gravity * dt);
    const was = this.y;
    this.y += this.vy * dt;
    if (this.vy > 0) {
      this.y = Math.max(this.y, w.at(this.x, this.z));
      this.fellFrom = Math.max(this.fellFrom ?? this.y, this.y);
      return;
    }
    const f = w.floor(this.x, this.z, was, opt.swims && opt.floats);
    if (this.y > f) return;
    const v = -this.vy;
    const fell = (this.fellFrom ?? was) - f;
    this.y = f;
    this.vy = 0;
    this.air = false;
    this.fellFrom = undefined;
    this.landed?.(v, fell, w.under);
  }

  // one leap in an arc, over whatever lies between. nothing stops it
  leapTo(x, y, z, o = {}) {
    const d = Math.hypot(x - this.x, z - this.z);
    const up = Math.max(0, y - this.y);
    this.arc = {
      x0: this.x, y0: this.y, z0: this.z, x1: x, y1: y, z1: z, t: 0,
      time: o.time || 0.32 + d * 0.045 + Math.abs(y - this.y) * 0.05,
      high: o.high ?? 0.9 + d * 0.12 + up * 0.25,
      then: o.then,
    };
    this.air = false;
    this.vy = 0;
    this.lookAt({ x, z });
  }

  // true while it is still in the air
  leaping(dt) {
    const a = this.arc;
    if (!a) return false;
    a.t += dt / a.time;
    const k = Math.min(1, a.t);
    this.x = lerp(a.x0, a.x1, k);
    this.z = lerp(a.z0, a.z1, k);
    this.y = lerp(a.y0, a.y1, k) + Math.sin(k * Math.PI) * a.high;
    if (k < 1) return true;
    this.arc = null;
    this.y = a.y1;
    a.then?.();
    return false;
  }

  // slide from a blow, then stop
  slide(dt) {
    if (!this.kx && !this.kz) return;
    // a hard blow carries you over an edge
    const opt = this.moveOpt;
    if (Math.abs(this.kx) + Math.abs(this.kz) > 3.5) this.moveOpt = { ...opt, falls: true };
    if (this.g.world.move(this, this.kx * dt, this.kz * dt)) this.g.smash.thrown(this);
    this.moveOpt = opt;
    this.kx = ease(this.kx, 0, 9, dt);
    this.kz = ease(this.kz, 0, 9, dt);
    if (Math.abs(this.kx) + Math.abs(this.kz) < 0.1) this.kx = this.kz = 0;
  }

  push(dx, dz, power) {
    const l = Math.hypot(dx, dz) || 1;
    this.kx += (dx / l) * power;
    this.kz += (dz / l) * power;
  }

  lookAt(o) {
    const dx = o.x - this.x;
    const dz = o.z - this.z;
    const l = Math.hypot(dx, dz) || 1;
    this.dir = { x: dx / l, z: dz / l };
    if (Math.abs(dx) > 0.12) this.face = dx > 0 ? 1 : -1;
  }

  draw(R) {
    const f = this.frame();
    if (!f) return;
    const y = this.y + this.lift;
    const o = {
      s: this.scale,
      flip: this.face < 0,
      flash: this.flash,
      col: this.tint || (this.alpha < 1 ? [1, 1, 1, this.alpha] : undefined),
      em: this.shine || 0,
      sy: this.squash || 1,
    };
    if (this.mark) {
      // a bright line around whoever you're about to deal with
      const px = 1.15 / 24;
      const line = { ...o, flash: 2, col: this.mark, noShadow: true };
      R.cut.push(f, this.x - px, y, this.z - 0.02, line);
      R.cut.push(f, this.x + px, y, this.z - 0.02, line);
      R.cut.push(f, this.x, y - px, this.z - 0.02, line);
      R.cut.push(f, this.x, y + px, this.z - 0.02, line);
    }
    R.cut.push(f, this.x, y, this.z, o);
    // the shadow stays on the ground and shrinks as you rise, so you can see where you'll land
    const base = this.air || this.arc ? this.g.world.floor(this.x, this.z, this.y) : this.y;
    const up = clamp((this.y - base) / 7, 0, 0.6);
    const w = (0.62 + this.r) * this.shadow * (1 - up);
    R.mist.push(props.shadow, this.x, base, this.z, { flat: 1, s: w * 1.1, col: [1, 1, 1, (0.55 + (this.air ? 0.2 : 0)) * this.alpha] });
  }
}

// a burst of light or smoke from the effects sheet, played once
export class Burst {
  constructor(name, x, y, z, o = {}) {
    Object.assign(this, { name, x, y, z, t: -(o.wait || 0), s: 1, rate: 1.5, em: 1, ...o });
  }

  update(dt) {
    this.t += dt * this.rate;
    return Math.floor(this.t * FPS) < effects[this.name].length;
  }

  draw(R) {
    if (this.t < 0) return;
    const f = effects[this.name][Math.floor(this.t * FPS)];
    const batch = this.light ? R.glow : R.cut;
    batch.push(f, this.x, this.y, this.z, {
      s: this.s,
      flip: this.flip,
      em: this.em,
      flat: this.flat,
      rot: this.rot,
      col: this.col,
      noShadow: true,
    });
  }
}
