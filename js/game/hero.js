// You: walking, cutting, shooting, dodging and sneaking.
import { Actor } from './actor.js';
import { Legs } from './legs.js';
import { HERO, MOVE, DIFFICULTY } from '../config.js';
import { OUTFITS } from './data.js';
import { props, units } from '../engine/atlas.js';
import { clamp, ease, dist, rand, turn } from '../engine/math.js';

export class Hero extends Actor {
  constructor(g, x, z, y) {
    super(g, OUTFITS[g.state.outfit].unit, x, z, { r: HERO.radius, y });
    this.moveOpt = { swims: true, floats: true, falls: true };
    this.legs = new Legs(this);
    this.last = { x, z, y: this.y }; // the last firm ground you stood on
    this.combo = 0;
    this.comboT = 0;
    this.dodgeT = 0;
    this.dodgeRest = 0;
    this.safe = 0;
    this.charges = this.maxCharges;
    this.chargeT = 0;
    this.focus = this.maxFocus;
    this.sneaking = false;
    this.ghosts = [];
    this.stepT = 0;
    this.healing = 0;
    this.quietT = 0; // seconds since you last did something loud
    this.wear();
  }

  wear() {
    const o = OUTFITS[this.g.state.outfit];
    this.outfit = o;
    this.unit = o.unit;
    this.scale = o.scale;
    this.clip = null;
    this.acting = null;
  }

  // ------------------------------------------------------------- numbers
  get maxHp() {
    const s = this.g.state;
    return HERO.health + (s.level - 1) * 8 + (this.g.has('tough') ? 30 : 0) + (s.flags.bathed ? 15 : 0);
  }

  get maxFocus() {
    return HERO.focus + this.g.skill('pistol') * 4;
  }

  get maxCharges() {
    return 6 + (this.g.has('hairtrigger') ? 2 : 0);
  }

  get bladePower() {
    const u = this.g.state.built;
    const gear = 1 + (u.blade1 ? 0.25 : 0) + (u.blade2 ? 0.3 : 0);
    return 12 * gear * (1 + this.g.skill('blade') * 0.07);
  }

  get pistolPower() {
    const u = this.g.state.built;
    const gear = 1 + (u.coil1 ? 0.25 : 0) + (u.coil2 ? 0.3 : 0);
    return 13 * gear * (1 + this.g.skill('pistol') * 0.07);
  }

  get armor() {
    return this.outfit.armor + (this.g.state.built.lining ? 0.12 : 0);
  }

  get hp() {
    return this.g.state.hp;
  }

  set hp(v) {
    this.g.state.hp = clamp(v, 0, this.maxHp);
  }

  get busy() {
    return this.acting || this.dodgeT > 0 || this.dead;
  }

  // ------------------------------------------------------------- every frame
  update(dt, input) {
    this.animate(dt);
    this.slide(dt);
    this.comboT -= dt;
    this.dodgeRest -= dt;
    this.safe -= dt;
    this.quietT += dt;
    if (this.dead) {
      this.fall(dt);
      return;
    }
    if (!this.air && !this.legs.wet) Object.assign(this.last, { x: this.x, z: this.z, y: this.y });
    this.recharge(dt);
    if (this.frozenT > 0) {
      this.iced(dt, input);
      return;
    }
    if (this.healing > 0) {
      const bite = Math.min(this.healing, dt * 42);
      this.healing -= bite;
      this.hp += bite;
    }
    this.squash = ease(this.squash || 1, this.sneaking && !this.air ? 0.84 : 1, 12, dt);
    for (const q of this.ghosts) q.t += dt;
    this.ghosts = this.ghosts.filter((q) => q.t < 0.28);
    if (this.leaping(dt)) {
      this.loop('run', 1.4);
      if (Math.random() < dt * 50) this.ghosts.push({ x: this.x, y: this.y, z: this.z, f: this.frame(), flip: this.face < 0, t: 0 });
      return;
    }
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      const k = HERO.dodgeSpeed * (0.35 + 0.65 * clamp(this.dodgeT / HERO.dodgeTime, 0, 1));
      this.g.smash.barge(this, this.dodgeDir); // straight through a crate, if there's one in the way
      this.g.world.move(this, this.dodgeDir.x * k * dt, this.dodgeDir.z * k * dt);
      if (Math.random() < dt * 40) this.ghosts.push({ x: this.x, y: this.y, z: this.z, f: this.frame(), flip: this.face < 0, t: 0 });
      // a dash in the air holds its height
      if (this.air) this.vy = Math.max(this.vy, 0) * 0.5 + MOVE.gravity * dt;
      this.fall(dt);
      return;
    }
    if (this.aside) this.glide(dt);
    else if (input) this.steer(dt, input);
    else this.legs.idle(dt);
    this.fall(dt);
  }

  // the word HOLD, said at you. it wears off, or you crack it, or you BREAK it
  freeze(sec, hopeless = false) {
    this.frozenT = sec;
    this.acting = null;
    this.clip = null;
    this.dodgeT = 0;
    this.legs.reset();
    this.setSneak(false);
    this.g.fx.burst('frozen', this.x, this.y + 1.1, this.z + 0.1, { s: 0.7, rate: 1.7, em: 0.55, col: [0.8, 0.9, 1, 1] });
    if (!hopeless) this.g.tips.show('frozen');
  }

  iced(dt, input) {
    const g = this.g;
    this.frozenT -= dt;
    this.fall(dt);
    this.loop('breathing', 0);
    if (input && (input.hit('jump') || input.hit('attack') || input.hit('dodge'))) {
      this.frozenT -= 0.24;
      g.fx.sparks(this.x, this.y + 1, this.z + 0.3, [0.8, 0.94, 1], 5, 3);
      g.sound.play('shatter', { vol: 0.4, rate: 1.5, gap: 0.05 });
    }
    if (this.frozenT <= 0) this.thaw();
  }

  thaw() {
    this.frozenT = 0;
    this.safe = Math.max(this.safe, 0.5);
    this.g.fx.sparks(this.x, this.y + 1, this.z, [0.8, 0.94, 1], 18, 5);
    this.g.sound.play('shatter');
  }

  landed(speed, fell, under) {
    this.legs.landed(speed, fell, under);
  }

  steer(dt, input) {
    const g = this.g;
    const legs = this.legs;
    const hands = !legs.pull && !legs.dropping && !legs.wet; // free to use a weapon
    if (input.hit('sneak') && !this.air && !legs.wet) this.setSneak(!this.sneaking);
    if (input.hit('dodge') && !legs.pull && !legs.dropping) this.dodge(input);
    if (this.dodgeT > 0) return;
    if (input.hit('tonic')) g.drinkTonic();
    if (hands) {
      if (input.hit('shoot') || (input.isHeld('shoot') && !this.acting)) this.shoot(input);
      else if (input.hit('attack') || (input.isHeld('attack') && !this.acting && !this.air && this.comboT < 0.1)) this.cut(input);
    }
    const pace = this.stride(dt, input);
    this.pace = pace;
    if (input.push && !this.acting && !legs.grip && !legs.dropping) {
      this.dir = { x: input.x, z: input.z };
      if (Math.abs(input.x) > 0.15) this.face = input.x > 0 ? 1 : -1;
    }
    legs.update(dt, input, pace);
    if (pace && !this.air && !legs.wet) this.steps(dt, pace);
    this.gait(pace);
  }

  // how fast you want to go
  stride(dt, input) {
    const g = this.g;
    if (!input.push) {
      this.runT = 0;
      return 0;
    }
    const run = HERO.walk + (HERO.run - HERO.walk) * clamp((input.push - 0.45) / 0.5, 0, 1);
    let pace = this.sneaking ? HERO.sneak * (g.has('softsoles') ? 1.33 : 1) : run;
    // with nobody after you, a run becomes a sprint
    const open = g.world.outdoors && !g.fighting && !this.sneaking && input.push > 0.85 && !this.acting;
    this.runT = open ? (this.runT || 0) + dt : 0;
    if (this.runT > MOVE.sprintAfter) pace *= 1 + (MOVE.sprint - 1) * clamp((this.runT - MOVE.sprintAfter) / 0.5, 0, 1);
    pace *= this.outfit.speed * (1 + (this.legs.level - 1) * 0.012) * (this.acting ? 0.22 : 1) * (g.fedT > 0 ? 1.12 : 1);
    if (this.slowT > 0) {
      this.slowT -= dt;
      pace *= 0.6;
    }
    return pace;
  }

  // the pictures that go with what your legs are doing
  gait(pace) {
    const legs = this.legs;
    if (legs.pull || legs.grip) this.loop('run', this.vy > 1 || legs.pull ? 1.35 : 0);
    else if (this.air) this.loop('run', legs.gliding ? 0.35 : 0.5);
    else if (legs.wet) this.loop('run', pace > 0.2 ? 0.75 : 0.4);
    else if (pace > 0.2) this.loop('run', clamp(pace / 4.4, 0.55, 1.6));
    else this.loop('breathing', 1);
  }

  // when a talk starts: two steps to the side, so nobody hides behind you
  stepAside(who) {
    const w = this.g.world;
    this.aside = null;
    const gap = who.r + 1.05;
    if (Math.abs(who.x - this.x) < gap - 0.1) {
      const first = this.x < who.x ? -1 : 1;
      for (const s of [first, -first]) {
        // beside them, or as far to the side on this side of their counter
        for (const z of [who.z + 0.25, this.z]) {
          const x = who.x + s * gap;
          if (!w.free(x, z, this.r, { y: this.y }) || !w.sees(this.x, this.z, x, z, this.y, this.y)) continue;
          this.aside = { x, z, t: 1, who };
          return;
        }
      }
    }
    this.lookAt(who);
    this.loop('breathing');
  }

  glide(dt) {
    const a = this.aside;
    a.t -= dt;
    const d = dist(this, a);
    if (d < 0.12 || a.t < 0) {
      this.aside = null;
      this.lookAt(a.who);
      this.loop('breathing');
      return;
    }
    this.lookAt(a);
    this.loop('run', 0.9);
    const v = Math.min(4.2, d / Math.max(dt, 0.001));
    this.g.world.move(this, this.dir.x * v * dt, this.dir.z * v * dt);
  }

  steps(dt, pace) {
    this.stepT -= dt * pace;
    if (this.stepT > 0) return;
    this.stepT = 1.55;
    const loud = pace > 3.4 && !this.sneaking;
    const hard = this.g.world.id !== 'reach';
    const n = Math.random() < 0.5 ? 1 : 2;
    this.g.sound.play((hard ? 'steel' : 'step') + n, { vol: this.sneaking ? 0.25 : 0.8 });
    if (loud) {
      this.g.fx.dust(this.x, this.y, this.z, 1);
      this.g.noise(this.x, this.z, 3.6 * this.outfit.sneak, 0.25);
    }
  }

  setSneak(on) {
    this.sneaking = on;
    this.g.ui.hud.sneak(on);
    this.g.sound.play('ui_tab', { rate: on ? 0.8 : 1.15 });
    if (on) this.g.tips.show('sneak');
  }

  recharge(dt) {
    if (this.charges >= this.maxCharges) return;
    this.chargeT -= dt;
    if (this.chargeT > 0) return;
    this.charges++;
    this.chargeT = this.g.has('hairtrigger') ? 0.62 : 0.95;
  }

  // ------------------------------------------------------------- picking who to hit
  // where you push the stick matters most, then who is close. nobody behind you is safe
  pick(range, input, wide = 2.6, high = 1.8) {
    let best = null;
    let score = 1e9;
    const steer = input && input.push > 0.25;
    const want = steer ? Math.atan2(input.z, input.x) : Math.atan2(this.dir.z, this.dir.x);
    for (const f of this.g.targets()) {
      const d = dist(this, f) - f.r;
      if (d > range || Math.abs(f.y - this.y) > high) continue;
      const off = Math.abs(turn(want, Math.atan2(f.z - this.z, f.x - this.x)));
      if (steer && off > wide && d > 1.4) continue;
      const v = d + off * (steer ? 1.5 : 0.55);
      if (v < score && this.g.sees(this, f)) {
        score = v;
        best = f;
      }
    }
    return best;
  }

  // ------------------------------------------------------------- the blade
  cut(input) {
    if (this.air && !this.dead && this.g.state.built.sword && this.legs.height > 1.5 && this.vy < 4) {
      this.drop();
      return;
    }
    if (this.busy || !this.g.state.built.sword) {
      if (!this.g.state.built.sword && !this.busy) this.g.sound.play('empty');
      return;
    }
    const g = this.g;
    if (this.comboT < -0.35) this.combo = 0;
    const n = this.combo % 3;
    const [from, to, hit] = this.outfit.cuts[n];
    const foe = this.pick(3.1, input);
    if (foe) {
      this.lookAt(foe);
      const gap = dist(this, foe) - foe.r - 0.85;
      if (gap > 0) this.push(foe.x - this.x, foe.z - this.z, clamp(gap * 9, 2, 13));
    } else {
      // nobody to cut: whatever's in front of you will do
      const thing = g.smash.pick(this, 1.7, input, 1.25);
      if (thing) this.lookAt(g.smash.target(thing, this));
      else if (input && input.push) this.lookAt({ x: this.x + input.x, z: this.z + input.z });
      if (input && input.push) this.push(this.dir.x, this.dir.z, 3.4);
    }
    this.acting = 'cut';
    this.reveal();
    if (this.air) this.vy = Math.max(this.vy, 3); // a cut in the air holds you up for a moment
    const last = n === 2;
    g.sound.play(['swing1', 'swing2', 'swing3'][n]);
    const wait = (hit - from) / 12;
    this.play('attack', {
      from, to, rate: Math.max(1.9, wait / 0.12),
      marks: {
        [hit]: () => {
          g.combat.sweep(this, {
            reach: last ? 2.15 : 1.9,
            arc: last && g.has('redarc') ? 7 : 2.3,
            dmg: this.bladePower * (last ? 1.7 : 1),
            air: this.air,
            high: this.air ? 2.2 : 1.6,
            push: last ? 9 : 4,
            heavy: last,
          });
          if (last && g.has('redarc')) g.fx.ring(this.x, this.z, [1, 0.35, 0.4], 0.5, 1.9, 0.3);
          if (this.clip) this.clip.rate = 2.3;
        },
        // the next cut may start before this one has quite finished
        [Math.min(to, hit + 2)]: () => (this.acting = null),
      },
      done: () => (this.acting = null),
    });
    this.combo++;
    this.comboT = last ? 0.34 : 0.05;
    if (last) this.combo = 0;
  }

  // from a height: straight down, blade first
  drop() {
    const legs = this.legs;
    this.reveal();
    this.acting = null;
    legs.dropping = true;
    legs.grip = null;
    legs.gliding = false;
    legs.vx = legs.vz = 0;
    this.combo = 0;
    this.vy = -MOVE.drop * 0.6;
    this.safe = Math.max(this.safe, 0.3);
    const [from, to, hit] = this.outfit.cuts[2];
    this.play('attack', { from: Math.max(from, hit - 1), to: Math.min(hit, to), rate: 1.4, keep: true });
    this.g.sound.play('swing3', { rate: 0.8 });
    this.g.tips.show('dropped');
  }

  // the ground feels it too, and the higher you came from the more
  dropLand(fell) {
    const g = this.g;
    const far = clamp(fell, 1.5, 12);
    const wide = (g.has('meteor') ? 2.7 : 1.9) + far * 0.09;
    this.clip = null;
    this.acting = null;
    this.squash = 0.62;
    this.safe = Math.max(this.safe, 0.25);
    // from high enough, not even stone holds
    g.combat.slam(this, wide, this.bladePower * (1.25 + far * (g.has('meteor') ? 0.36 : 0.26)), fell > 3.4 ? 3 : 2);
    g.fx.ringAt(this.x, this.y, this.z, [1, 0.85, 0.55], 0.4, wide, 0.35);
    g.fx.dust(this.x, this.y, this.z, 12);
    g.fx.sparks(this.x, this.y + 0.3, this.z, [1, 0.85, 0.5], 10, 4);
    g.sound.play('thud', { rate: 0.8 });
    g.shake(0.22 + far * 0.03);
    g.buzz(30);
    g.noise(this.x, this.z, 8, 0.8);
    g.practice('legs', 2);
  }

  // ------------------------------------------------------------- the pistol
  shoot(input) {
    if (this.busy) return;
    const g = this.g;
    if (!g.state.built.pistol) return;
    if (this.charges < 1) {
      g.sound.play('empty', { gap: 0.3 });
      return;
    }
    let foe = this.pick(10, input, 0.95, 8);
    if (!foe) {
      const thing = g.smash.pick(this, 9, input, 0.6, 8);
      if (thing) foe = g.smash.target(thing, this);
    }
    if (foe) this.lookAt(foe);
    else if (input && input.push) this.lookAt({ x: this.x + input.x, z: this.z + input.z });
    this.charges--;
    this.chargeT = Math.max(this.chargeT, 1.15);
    this.acting = 'shoot';
    this.reveal();
    const [from, to, hit] = this.outfit.shot;
    this.play('attack', {
      from, to, rate: 2.6,
      marks: {
        [hit]: () => g.combat.fire(this, foe, { dmg: this.pistolPower }),
        [Math.min(to, hit + 3)]: () => (this.acting = null),
      },
      done: () => (this.acting = null),
    });
  }

  // attacking gives you away
  reveal() {
    this.quietT = 0;
    this.g.words.endQuiet();
  }

  // ------------------------------------------------------------- getting out of the way
  dodge(input) {
    if (this.dodgeRest > 0 || this.dead) return;
    const legs = this.legs;
    if (this.air) {
      if (legs.dashed) return; // once for each jump
      legs.dashed = true;
      legs.grip = null;
      legs.gliding = false;
    }
    const d = input.push > 0.1 ? { x: input.x, z: input.z } : { x: -this.dir.x, z: -this.dir.z };
    legs.vx = d.x * HERO.run;
    legs.vz = d.z * HERO.run;
    this.dodgeDir = d;
    this.dodgeT = HERO.dodgeTime;
    this.dodgeRest = HERO.dodgeRest;
    this.safe = HERO.dodgeSafe;
    this.closeCall = false;
    this.acting = null;
    this.clip = null;
    this.combo = 0;
    this.loop('run', 1.6);
    this.g.sound.play('dodge');
    this.g.fx.dust(this.x, this.y, this.z, 5);
  }

  // a blow went by under your feet
  overIt() {
    if (this.closeCall) return;
    this.closeCall = true;
    this.focus = Math.min(this.maxFocus, this.focus + 7);
    this.g.fx.word('Over it!', this.x, this.y + this.tall, this.z, 'good');
  }

  hurt(dmg, from, o = {}) {
    const g = this.g;
    if (this.dead || g.mode === 'talk' || g.mode === 'scene' || g.cheat) return false;
    if (this.safe > 0) {
      if (this.dodgeT > 0 && !this.closeCall) {
        this.closeCall = true;
        this.focus = Math.min(this.maxFocus, this.focus + 9);
        g.fx.word('Close!', this.x, this.y + this.tall, this.z, 'good');
        g.slow(0.35, 0.22);
      }
      return false;
    }
    const d = DIFFICULTY[g.settings.difficulty];
    const real = Math.max(1, Math.round(dmg * d.hurt * (1 - Math.min(0.6, this.armor)) * (g.aim.firing ? 0.25 : 1)));
    this.hp -= real;
    this.flash = 1;
    this.safe = 0.32;
    this.healing = Math.max(0, this.healing - real);
    if (from) this.push(this.x - from.x, this.z - from.z, o.push || 5);
    g.fx.word(`${real}`, this.x, this.y + this.tall, this.z, 'bad');
    g.fx.burst('hitred', this.x, this.y + 1, this.z + 0.2, { s: 0.8, rate: 2.4 });
    g.sound.any(['hurt1', 'hurt2', 'hurt3']);
    g.shake(0.18 + real * 0.006);
    g.buzz(25);
    g.lastFight = 0;
    if (this.hp <= 0) this.die();
    else if (!this.acting) this.play('hit', { rate: 1.6 }); // never cut a move short: it would never finish
    if (this.hp > 0 && this.hp < this.maxHp * 0.4 && g.count('tonic')) g.tips.show('tonic');
    return true;
  }

  die() {
    this.dead = true;
    this.legs.reset();
    this.acting = null;
    this.clip = null;
    this.play('death', { keep: true, rate: 1.1 });
    this.g.fallen();
  }

  draw(R) {
    for (const q of this.ghosts) {
      R.mist.push(q.f, q.x, q.y, q.z, { s: this.scale, flip: q.flip, em: 1, col: [0.45, 0.85, 1, 0.42 * (1 - q.t / 0.28)] });
    }
    super.draw(R);
    if (this.frozenT > 0) R.mist.push(props.iceblock, this.x, this.y - 0.08, this.z + 0.12, { s: 0.86, col: [1, 1, 1, Math.min(1, this.frozenT * 3)] });
    if (this.legs.gliding) this.drawToggle(R);
    // seen through hills that stand in the way
    R.ghost.push(this.frame(), this.x, this.y, this.z, {
      s: this.scale, flip: this.face < 0, sy: this.squash || 1, em: 1, col: [0.5, 0.75, 1, 0.45],
    });
    if (this.sneaking && !this.air) {
      R.mist.push(props.ring, this.x, this.y + 0.02, this.z, { flat: 1, s: 0.62, col: [0.5, 0.95, 0.95, 0.28 + rand(0, 0.03)] });
    }
  }

  // Toggle has got you. It's harder than it looks
  drawToggle(R) {
    const t = this.g.time;
    const a = units.toggle.a;
    const set = a.run || a.breathing;
    const f = set[Math.floor(t * 14) % set.length];
    const y = this.y + this.tall * 0.86 + Math.sin(t * 9) * 0.05;
    R.cut.push(f, this.x, y, this.z + 0.02, { s: 0.92, flip: this.face < 0 });
    const spin = Math.floor(t * 30) % 2;
    R.cut.push(props[spin ? 'rotor1' : 'rotor2'], this.x, y + (units.toggle.h / 24) * 0.92 + 0.1, this.z + 0.03, { s: 1, em: 0.3, noShadow: true });
  }
}
