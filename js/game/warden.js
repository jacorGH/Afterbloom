// The Last Warden: judge, jailer and boss of chapter one. It fights in two halves.
import { Foe } from './foes.js';
import { clamp, dist, rand, turn, ease } from '../engine/math.js';

const FPS = 12;

export class Warden extends Foe {
  constructor(g, spawn, id) {
    super(g, spawn, id);
    this.mood = 'calm';
    this.turnNo = 0;
    this.half = 1;
    this.shadow = 1.4;
  }

  // it waits for you to speak first
  look() {}

  hears() {}

  routine() {
    this.loop('breathing', 0.8);
    this.lookAt(this.g.hero);
  }

  begin() {
    this.mood = 'fight';
    this.awake = true;
    this.rest = 1.1;
    this.g.sound.play('warden_swing', { rate: 0.7 });
  }

  fight(dt) {
    const g = this.g;
    const h = g.hero;
    this.target = h;
    const d = dist(this, h) - h.r;
    if (this.half === 1 && this.hp < this.maxHp * 0.5) {
      this.enrage();
      return;
    }
    if (this.rest > 0) {
      if (d > 2.6) this.walkTo(h.x, h.z, 0.8, dt);
      else this.circle(dt, h, 0.3);
      return;
    }
    const near = d < 2.7;
    this.turnNo++;
    // standing on the furniture is contempt of court
    if (g.footing(h) - this.y > 1.4) this.pillars();
    else if (this.half === 2 && this.turnNo % 4 === 0) this.pillars();
    else if (near) (this.turnNo % 2 ? this.sweepAll : this.slam).call(this);
    else if (d < 9) (Math.random() < 0.6 ? this.beam : this.pillars).call(this);
    else this.rest = 0.3;
  }

  act(name, from, hit, to, wind, land, end = 1.5) {
    this.striking = name;
    this.lookAt(this.g.hero);
    this.play('attack', {
      from, to, rate: Math.max(0.2, (hit - from) / FPS / wind),
      marks: { [hit]: () => { if (this.clip) this.clip.rate = end; land(); } },
      done: () => {
        this.striking = null;
        this.rest = this.half === 2 ? rand(0.45, 0.75) : rand(0.8, 1.25);
      },
    });
  }

  // the staff swings all the way round
  sweepAll() {
    const g = this.g;
    const reach = 3.9;
    const wind = this.half === 2 ? 0.8 : 1;
    this.sign = g.fx.sign({ x: this.x, z: this.z, shape: 'ring', reach, life: wind });
    g.sound.play('warden_swing', { rate: 0.85 });
    this.act('sweep', 1, 6, 13, wind, () => {
      g.sound.play('warden_slam', { rate: 1.1 });
      g.shake(0.35);
      g.fx.ring(this.x, this.z, [1, 0.85, 0.4], 0.8, 3.9, 0.35);
      g.combat.foeHit(this, (t) => dist(this, t) - t.r < reach - 0.2, this.type.dmg, { push: 11 });
    });
  }

  // straight down in front
  slam() {
    const g = this.g;
    const wind = this.half === 2 ? 0.65 : 0.85;
    const reach = 4.2;
    this.lookAt(g.hero);
    this.sign = g.fx.sign({ x: this.x, z: this.z, dx: this.dir.x, dz: this.dir.z, shape: 'cone', reach, life: wind });
    this.act('slam', 16, 19, 23, wind, () => {
      g.sound.play('warden_slam');
      g.shake(0.5);
      const a = Math.atan2(this.dir.z, this.dir.x);
      g.fx.sparks(this.x + this.dir.x * 2, this.y + 0.3, this.z + this.dir.z * 2, [1, 0.85, 0.4], 16, 5);
      g.combat.foeHit(this, (t) => {
        const d = dist(this, t) - t.r;
        return d < reach - 0.2 && Math.abs(turn(a, Math.atan2(t.z - this.z, t.x - this.x))) < 0.75;
      }, this.type.dmg * 1.2, { push: 12 });
    }, 1.2);
  }

  // a wall of light rolls forward
  beam() {
    const g = this.g;
    const wind = 0.9;
    this.lookAt(g.hero);
    this.sign = g.fx.sign({ x: this.x, z: this.z, dx: this.dir.x, dz: this.dir.z, shape: 'line', reach: 9.5, wide: 2, life: wind });
    this.act('beam', 16, 19, 23, wind, () => {
      g.sound.play('blast');
      g.shake(0.4);
      const n = this.half === 2 ? [-0.34, 0, 0.34] : [0];
      for (const off of n) {
        const a = Math.atan2(this.dir.z, this.dir.x) + off;
        g.combat.shotFrom(this, g.hero, {
          dmg: this.type.dmg, v: 9, wave: true, r: 0.85, life: 1.05, dx: Math.cos(a), dz: Math.sin(a),
          col: [1, 0.85, 0.4], tone: [1, 0.85, 0.45, 1],
        });
      }
    }, 1.2);
  }

  // light falls from the ceiling, some of it where you're going to be
  pillars() {
    const g = this.g;
    const h = g.hero;
    g.sound.play('focusin', { rate: 0.6 });
    const n = this.half === 2 ? 7 : 4;
    this.act('pillars', 23, 26, 38, 0.7, () => {}, 1.4);
    for (let i = 0; i < n; i++) {
      g.later(0.25 + i * (this.half === 2 ? 0.24 : 0.34), () => {
        if (this.dead || g.mode === 'talk') return;
        const lead = i % 2 ? 0.55 : 0;
        const x = h.x + h.dir.x * (h.pace || 0) * lead + rand(-0.5, 0.5);
        const z = h.z + h.dir.z * (h.pace || 0) * lead + rand(-0.5, 0.5);
        this.pillar(x, z);
      });
    }
  }

  pillar(x, z) {
    const g = this.g;
    const wait = this.half === 2 ? 0.75 : 0.95;
    g.fx.sign({ x, z, shape: 'ring', reach: 1.35, life: wait, col: [1, 0.75, 0.25] });
    g.later(wait, () => {
      const y = g.world.at(x, z);
      g.fx.burst('pillar', x, y + 2, z, { s: 1.9, rate: 2.6 });
      g.fx.light(x, y + 1.5, z, [1, 0.85, 0.5], 6, 0.4, 2.2);
      g.sound.play('zap', { x, z });
      if (!this.dead) g.combat.foeHit(this, (t) => Math.hypot(t.x - x, t.z - z) < 1.4, this.type.dmg * 0.9, { push: 6, any: true });
    });
  }

  // halfway: the lights go gold, unless its feed was cut
  enrage() {
    const g = this.g;
    this.half = 2;
    this.stop();
    this.striking = 'rage';
    const cut = g.state.flags.feedCut;
    this.play('attack', { from: 0, to: 16, rate: 0.9, done: () => {
      this.striking = null;
      this.rest = 0.6;
    } });
    g.shake(0.5);
    g.sound.play(cut ? 'powerdown' : 'power');
    if (cut) {
      this.half = 1.5; // no second wind: weaker, and stunned for a while
      this.maxHalf = true;
      g.later(0.9, () => {
        this.striking = null;
        this.clip = null;
        this.stunT = 5;
        g.fx.smoke(this.x, this.y + 2, this.z, 8, 1.4);
      });
      g.ui.say('The Warden', 'FEED… INTERRUPTED. RECESS. RECESS.');
      return;
    }
    g.ui.say('The Warden', 'CONTEMPT OF COURT. THE SENTENCE IS DOUBLED.');
    g.fx.ring(this.x, this.z, [1, 0.8, 0.35], 1, 7, 0.7);
    this.shine = 0.35;
    g.combat.foeHit(this, (t) => dist(this, t) < 4, 8, { push: 14 });
  }

  update(dt) {
    super.update(dt);
    if (!this.dead && this.mood === 'fight' && !this.striking) this.dir.z = ease(this.dir.z, clamp(this.dir.z, -1, 1), 3, dt);
  }
}
