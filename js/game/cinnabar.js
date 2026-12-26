// Lord Cinnabar, who bought four Words and wants the fifth. Boss of chapter two.
// He says them at you the way you say them at others, in letters big enough to dodge.
import { Foe } from './foes.js';
import { clamp, dist, rand, turn } from '../engine/math.js';
import { props } from '../engine/atlas.js';
import { DIFFICULTY } from '../config.js';

const FPS = 12;
const INK = [1, 0.36, 0.26];

export class Cinnabar extends Foe {
  constructor(g, spawn, id) {
    super(g, spawn, id);
    this.mood = 'calm';
    this.half = 1;
    this.turnNo = 0;
    this.last = '';
    this.shadow = 1.2;
    // about as long a fight for a talker as for a swordsman
    this.hp = this.maxHp = Math.round(this.type.hp * clamp(0.76 + g.state.level * 0.05, 0.85, 1.3));
    if (g.state.flags.cinnabarDone) {
      this.asleepForGood = true;
      this.unit = 'cinnabar2';
      this.scale = 1.12;
    }
  }

  // he waits until you've finished talking
  look() {}

  hears() {}

  routine() {
    this.loop('breathing', 0.9);
    if (!this.asleepForGood) this.lookAt(this.g.hero);
  }

  begin() {
    this.mood = 'fight';
    this.awake = true;
    this.rest = 1;
    // you've been here before: he remembers it as well as you do
    if (this.g.words.level('break') && this.g.place === 'roof') {
      this.hp = this.maxHp * 0.62;
      this.unmask();
    }
  }

  // somebody said his real name
  rattle() {
    if (this.half === 1) this.hp = this.maxHp * 0.68;
    this.stunT = 1.6;
    this.g.ui.say('Lord Cinnabar', 'Nobody CALLS me that!', 3);
  }

  // ------------------------------------------------------------- choosing what to do
  fight() {
    const g = this.g;
    const h = g.hero;
    this.target = h;
    const d = dist(this, h) - h.r;
    if (this.half === 1 && this.hp < this.maxHp * 0.5) {
      this.askNicely();
      return;
    }
    const up = g.footing(h) - this.y;
    // he won't stand there and be chopped at
    if (this.heat > 110 && d < 3.6) {
      this.do_away();
      return;
    }
    if (this.rest > 0) {
      const dt = this.step;
      if (Math.abs(up) > 1.1) this.circle(dt, h, 0.2);
      else if (d > 3) this.walkTo(h.x, h.z, 0.75, dt);
      else this.circle(dt, h, 0.4);
      return;
    }
    this.turnNo++;
    const near = d < 2.9 && Math.abs(up) < 1.1;
    const list = this.half === 1
      ? near ? ['blades', 'whirl', 'blades', 'rise'] : Math.abs(up) > 1.1 ? ['pounce', 'come', 'lanterns'] : ['come', 'letters', 'rise', 'lanterns']
      : near ? ['dance', 'whirl', 'blades', 'hold', 'rise'] : Math.abs(up) > 1.1 ? ['pounce', 'come', 'letters'] : ['hush', 'come', 'letters', 'lanterns', 'dance'];
    const pool = list.filter((m) => m !== this.last);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.last = pick;
    this[`do_${pick}`]();
  }

  update(dt) {
    this.step = dt;
    this.heat = Math.max(0, (this.heat || 0) - dt * 26);
    if (this.asleepForGood) {
      this.animate(dt);
      this.fall(dt);
      if (!this.clip) this.loop('breathing', 0.5);
      return;
    }
    super.update(dt);
    // knocked clean off the roof. he's not staying down there
    if (this.y < -1) {
      const g = this.g;
      g.fx.burst('puff', this.x, this.y + 0.8, this.z, { s: 1.6 });
      Object.assign(this, { x: 23, z: 20, y: g.world.floor(23, 20), air: false, vy: 0, kx: 0, kz: 0 });
      g.fx.burst('blink', this.x, this.y + 0.9, this.z, { s: 1.4, rate: 2 });
      this.over(0.8);
    }
  }

  // which pictures go with a blow: he moves differently once the mask is off
  cuts(kind) {
    if (this.half === 1) return { one: [0, 6, 9], two: [8, 11, 17], word: [0, 3, 4] }[kind];
    return { one: [0, 14, 17], two: [18, 24, 26], word: [36, 38, 39], spin: [25, 28, 36] }[kind];
  }

  act(kind, wind, land, o = {}) {
    const [from, hit, to] = this.cuts(kind);
    this.striking = o.name || kind;
    this.lookAt(this.g.hero);
    this.play('attack', {
      from, to, rate: Math.max(0.2, (hit - from) / FPS / wind),
      marks: { [hit]: () => {
        if (this.clip) this.clip.rate = o.end || 1.6;
        land();
      } },
      done: () => {
        if (o.next && !this.dead && this.stunT <= 0) o.next();
        else this.over(o.rest);
      },
    });
  }

  over(rest) {
    this.striking = null;
    this.rest = (rest ?? (this.half === 2 ? rand(0.2, 0.42) : rand(0.35, 0.65))) * DIFFICULTY[this.g.settings.difficulty].rest;
  }

  // ------------------------------------------------------------- steel
  slash(reach, arc, dmg, push = 8) {
    const g = this.g;
    const a = Math.atan2(this.dir.z, this.dir.x);
    g.sound.play('cinnabar_swing', { x: this.x, z: this.z, gap: 0.05 });
    return g.combat.foeHit(this, (t) => {
      const d = dist(this, t) - t.r;
      return d < reach && (d < 0.3 || Math.abs(turn(a, Math.atan2(t.z - this.z, t.x - this.x))) < arc / 2);
    }, dmg, { push });
  }

  warn(shape, reach, life, o = {}) {
    this.sign = this.g.fx.sign({ x: this.x, y: this.y, z: this.z, dx: this.dir.x, dz: this.dir.z, shape, reach, life, ...o });
    return this.sign;
  }

  // one, two
  do_blades() {
    const wind = this.half === 2 ? 0.55 : 0.72;
    this.lookAt(this.g.hero);
    this.warn('cone', 3.3, wind);
    this.act('one', wind, () => this.slash(3.1, 1.7, this.type.dmg), {
      next: () => {
        const again = wind * 0.75;
        this.lookAt(this.g.hero);
        this.warn('cone', 3.5, again);
        this.act('two', again, () => {
          this.g.world.move(this, this.dir.x * 0.8, this.dir.z * 0.8);
          this.slash(3.3, 1.7, this.type.dmg * 1.1, 11);
          this.g.shake(0.2);
        });
      },
    });
  }

  // both blades, all the way round, for people who stand too close
  do_whirl() {
    const g = this.g;
    const wind = this.half === 2 ? 0.45 : 0.58;
    this.warn('ring', 2.7, wind);
    this.act('two', wind, () => {
      g.shake(0.2);
      g.fx.ringAt(this.x, this.y, this.z, INK, 0.5, 2.6, 0.3);
      g.sound.play('cinnabar_swing', { x: this.x, z: this.z, rate: 1.15 });
      g.combat.foeHit(this, (t) => dist(this, t) - t.r < 2.5, this.type.dmg * 0.9, { push: 10 });
    });
  }

  // back out of reach, and something thrown before he's landed
  do_away() {
    const g = this.g;
    const h = g.hero;
    const w = g.world;
    this.heat = 0;
    const a0 = Math.atan2(this.z - h.z, this.x - h.x);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.8]) {
      const x = h.x + Math.cos(a0 + off) * 6.2;
      const z = h.z + Math.sin(a0 + off) * 5.4;
      const y = w.floor(x, z, this.y + 0.6);
      if (y < this.y - 1.5 || !w.free(x, z, 0.5, { y })) continue;
      this.stop();
      this.striking = 'away';
      g.sound.play('dodge', { x: this.x, z: this.z, rate: 0.8 });
      this.leapTo(x, y, z, { time: 0.42, high: 1.1, then: () => {
        this.lookAt(h);
        g.fx.dust(this.x, this.y, this.z, 5);
        this.last = '';
        this[Math.random() < 0.55 ? 'do_letters' : 'do_come']();
      } });
      return;
    }
    this.do_whirl();
  }

  // with the mask off: across, down, and round and round after you
  do_dance() {
    const g = this.g;
    this.lookAt(g.hero);
    this.warn('cone', 3.4, 0.6);
    this.act('one', 0.6, () => this.slash(3.2, 1.9, this.type.dmg), {
      next: () => {
        this.lookAt(g.hero);
        this.warn('line', 4.6, 0.5, { wide: 1.3 });
        this.act('two', 0.5, () => {
          g.world.move(this, this.dir.x * 1.6, this.dir.z * 1.6);
          this.slash(3.4, 1.2, this.type.dmg * 1.15, 9);
          g.shake(0.3);
        }, {
          next: () => {
            this.warn('ring', 2.7, 0.55, { follow: this });
            this.act('spin', 0.55, () => {
              for (let k = 0; k < 3; k++) {
                g.later(k * 0.2, () => {
                  if (this.dead || this.stunT > 0) return;
                  this.lookAt(g.hero);
                  g.world.move(this, this.dir.x * 0.7, this.dir.z * 0.7);
                  g.sound.play('cinnabar_swing', { x: this.x, z: this.z, rate: 1.2 });
                  g.combat.foeHit(this, (t) => dist(this, t) - t.r < 2.5, this.type.dmg * 0.7, { push: 7 });
                });
              }
            }, { end: 1.1, rest: 1.25 });
          },
        });
      },
    });
  }

  // you went somewhere higher, or lower. so does he
  do_pounce() {
    const g = this.g;
    const h = g.hero;
    const spot = this.foothold(h) || { x: h.x, y: g.footing(h), z: h.z };
    this.striking = 'pounce';
    g.fx.sign({ x: spot.x, y: spot.y, z: spot.z, shape: 'ring', reach: 1.9, life: 0.95 });
    g.sound.play('cinnabar_swing', { rate: 0.8 });
    g.later(0.25, () => {
      if (this.dead || this.stunT > 0) return;
      this.leapTo(spot.x, spot.y, spot.z, { time: 0.7, high: 3, then: () => {
        g.shake(0.35);
        g.fx.dust(this.x, this.y, this.z, 9);
        g.fx.ringAt(this.x, this.y, this.z, INK, 0.4, 2, 0.35);
        g.combat.foeHit(this, (t) => dist(this, t) - t.r < 1.7, this.type.dmg, { push: 9 });
        this.over(0.8);
      } });
    });
  }

  // ------------------------------------------------------------- the four words he bought
  say(id) {
    this.g.words.cry(id, this, INK);
  }

  // COME: get out of the line, or put something in it
  do_come() {
    const g = this.g;
    const h = g.hero;
    const wind = this.half === 2 ? 0.85 : 1.05;
    this.say('come');
    this.lookAt(h);
    const aim = { ...this.dir };
    this.warn('line', 11, wind, { wide: 1.5, col: [1, 0.6, 0.25] });
    this.act('word', wind, () => {
      const ax = h.x - this.x;
      const az = h.z - this.z;
      const along = ax * aim.x + az * aim.z;
      const off = Math.abs(ax * aim.z - az * aim.x);
      for (let k = 1; k < 9; k++) g.fx.sparks(this.x + aim.x * k * 1.2, this.y + 1, this.z + aim.z * k * 1.2, [1, 0.65, 0.3], 3, 2);
      if (h.dead || along < 0 || along > 11.4 || off > 1 || h.safe > 0 || !g.sees(this, h)) return;
      h.legs.reset();
      h.acting = h.clip = null;
      const x = this.x + aim.x * 1.5;
      const z = this.z + aim.z * 1.5;
      h.leapTo(x, g.world.floor(x, z, this.y + 0.5), z, { time: 0.3, high: 0.8 });
      this.caught = true;
    }, {
      next: () => {
        if (!this.caught) {
          this.over(0.7);
          return;
        }
        // caught. there's just time to roll away
        this.caught = false;
        this.lookAt(h);
        this.warn('cone', 3.4, 0.6);
        this.act('two', 0.6, () => this.slash(3.2, 1.8, this.type.dmg * 1.25, 12));
      },
    });
  }

  // RISE: he throws you into the sky, which isn't always to his advantage
  do_rise() {
    const g = this.g;
    const h = g.hero;
    const wind = this.half === 2 ? 0.7 : 0.85;
    this.say('rise');
    const s = g.fx.sign({ x: h.x, y: g.footing(h), z: h.z, shape: 'ring', reach: 1.7, life: wind, col: [0.5, 1, 0.85], follow: h });
    g.later(wind * 0.6, () => (s.follow = null));
    this.act('word', wind, () => {
      g.fx.burst('tornado', s.x, s.y + 1.6, s.z + 0.1, { s: 1.4, rate: 2.4 });
      g.fx.dust(s.x, s.y, s.z, 8);
      g.shake(0.25);
      if (h.dead || h.safe > 0 || Math.hypot(h.x - s.x, h.z - s.z) > 1.7 || Math.abs(h.y - s.y) > 1.6) return;
      h.hurt(9, null, { push: 0 });
      if (h.dead) return;
      h.legs.reset();
      h.acting = h.clip = null;
      h.legs.leave(19);
      g.tips.show('above');
    });
  }

  // his own lanterns, one after another, on your head
  do_lanterns() {
    const g = this.g;
    const h = g.hero;
    const n = this.half === 2 ? 7 : 5;
    g.sound.play('cinnabar_swing', { rate: 1.4 });
    this.act('one', 0.6, () => {});
    for (let i = 0; i < n; i++) {
      g.later(0.3 + i * (this.half === 2 ? 0.22 : 0.3), () => {
        if (this.dead || this.asleepForGood || g.mode === 'talk') return;
        const lead = i % 2 ? 0.55 : 0;
        const x = h.x + h.dir.x * (h.pace || 0) * lead + rand(-0.6, 0.6);
        const z = h.z + h.dir.z * (h.pace || 0) * lead + rand(-0.6, 0.6);
        this.drop(x, z, g.footing(h));
      });
    }
  }

  drop(x, z, y0) {
    const g = this.g;
    const wait = 0.85;
    const y = g.world.floor(x, z, y0 + 0.5);
    g.fx.sign({ x, y, z, shape: 'ring', reach: 1.3, life: wait, col: [1, 0.55, 0.25] });
    this.falling.push({ x, y, z, t: 0, wait });
    g.later(wait, () => {
      g.fx.boom(x, z, 0.7, y);
      g.sound.play('boom', { x, z, vol: 0.5, rate: 1.5 });
      if (!this.dead && !this.asleepForGood) g.combat.foeHit(this, (t) => Math.hypot(t.x - x, t.z - z) < 1.35 && Math.abs(t.y - y) < 1.4, this.type.dmg * 0.75, { push: 6, any: true });
    });
  }

  // a page of the Ledger, thrown
  do_letters() {
    const g = this.g;
    const wind = 0.75;
    this.lookAt(g.hero);
    const n = this.half === 2 ? 7 : 5;
    this.warn('cone', 7, wind, { col: [1, 0.7, 0.3] });
    this.act('one', wind, () => {
      g.sound.play('archer_shot', { rate: 0.8 });
      const a = Math.atan2(this.dir.z, this.dir.x);
      for (let k = 0; k < n; k++) {
        const b = a + (k - (n - 1) / 2) * 0.21;
        g.combat.shotFrom(this, g.hero, { dmg: this.type.dmg * 0.6, v: 9.5, life: 1.5, dx: Math.cos(b), dz: Math.sin(b), frame: 'twinkle', col: [1, 0.72, 0.35], spin: 11 });
      }
    });
  }

  // HUSH: you can't hear him, and you can't see him. watch the ground behind you
  do_hush() {
    const g = this.g;
    const h = g.hero;
    this.say('hush');
    this.striking = 'hush';
    this.gone = 1.5;
    g.sound.hush(0.25);
    g.fx.burst('puff', this.x, this.y + 0.8, this.z + 0.2, { s: 1.8 });
    g.later(1.0, () => {
      if (this.dead || this.asleepForGood) return;
      const back = Math.atan2(-h.dir.z, -h.dir.x) + rand(-0.5, 0.5);
      const x = h.x + Math.cos(back) * 1.5;
      const z = h.z + Math.sin(back) * 1.5;
      const y = g.world.floor(x, z, g.footing(h) + 0.5);
      g.fx.sign({ x, y, z, shape: 'ring', reach: 2.5, life: 0.7 });
      g.later(0.55, () => {
        g.sound.hush(1);
        this.gone = 0;
        if (this.dead || this.asleepForGood) return;
        Object.assign(this, { x, y, z, air: false });
        this.lookAt(h);
        g.fx.burst('blink', x, y + 0.9, z, { s: 1.2, rate: 2 });
        this.act('two', 0.15, () => {
          g.sound.play('cinnabar_swing');
          g.shake(0.25);
          g.combat.foeHit(this, (t) => dist(this, t) - t.r < 2.4, this.type.dmg * 1.2, { push: 10 });
        }, { rest: 1.1 });
      });
    });
  }

  // HOLD: be out of the ring, or off the ground
  do_hold() {
    const g = this.g;
    const h = g.hero;
    this.say('hold');
    this.warn('ring', 5.2, 1.05, { col: [0.55, 0.8, 1] });
    this.act('word', 1.05, () => {
      g.fx.ringAt(this.x, this.y, this.z, [0.6, 0.85, 1], 0.5, 5.2, 0.4);
      g.sound.play('word_hold', { vol: 0.5, rate: 1.4 });
      if (h.dead || h.safe > 0 || h.y > this.y + 0.9 || dist(this, h) > 5.2) return;
      h.freeze(2.2);
      this.iced = true;
    }, {
      next: () => {
        if (!this.iced) {
          this.over(0.6);
          return;
        }
        this.iced = false;
        // slowly, so you can see it coming
        const l = dist(this, h) || 1;
        const near = Math.max(0, l - 1.8);
        g.world.move(this, ((h.x - this.x) / l) * near, ((h.z - this.z) / l) * near);
        this.lookAt(h);
        this.warn('cone', 3.4, 1.15);
        this.act('two', 1.15, () => this.slash(3.2, 1.6, this.type.dmg * 1.5, 13), { rest: 1.1 });
      },
    });
  }

  // ------------------------------------------------------------- halfway
  // he holds you still and asks for the word. and that's when you remember it
  askNicely() {
    const g = this.g;
    const h = g.hero;
    this.half = 1.5;
    this.stop();
    this.striking = 'asking';
    this.guarded = true;
    g.combat.shots = [];
    g.fx.signs = [];
    this.lookAt(h);
    this.say('hold');
    h.lookAt(this);
    h.freeze(99, true);
    h.safe = 99;
    g.input.dropStick();
    g.shake(0.4);
    this.play('attack', { from: 0, to: 4, rate: 0.5, keep: true });
    g.later(1.1, () => g.ui.say('Lord Cinnabar', 'THERE. Now we can talk properly. The fifth word, please. I’ll wait.', 3.4));
    g.later(4.6, () => {
      if (h.dead) return;
      const said = () => {
        h.safe = 1.2;
        this.unmask();
        this.stunT = 3;
        this.push(this.x - h.x, this.z - h.z, 14);
        this.hurtBy(70);
      };
      h.thaw();
      h.lookAt(this);
      if (g.words.level('break')) {
        g.words.speak('break', true);
        said();
        return;
      }
      g.ui.wheel.learn('break', () => {
        g.story.learned('break');
        said();
      }, 'It was never the Crown’s. It was yours.');
    });
  }

  unmask() {
    const g = this.g;
    this.guarded = false;
    this.half = 2;
    this.clip = null;
    this.striking = null;
    this.unit = 'cinnabar2';
    this.scale = 1.12;
    g.fx.sparks(this.x, this.y + 2.2, this.z, [1, 0.8, 0.35], 26, 6);
    g.fx.ringAt(this.x, this.y, this.z, INK, 0.6, 5, 0.6);
    g.sound.play('shatter', { rate: 0.7 });
    g.later(3.2, () => !this.asleepForGood && g.ui.say('Lord Cinnabar', 'My MASK. That was GOLD!', 3));
  }

  hurtBy(n) {
    this.hp = Math.max(this.maxHp * 0.2, this.hp - n);
    this.flash = 1;
    this.g.fx.word(`${n}`, this.x, this.y + this.tall, this.z, 'big');
  }

  hurt(dmg, from, o = {}) {
    if (this.guarded || this.asleepForGood) {
      this.g.fx.sparks(this.x, this.y + 1.2, this.z + 0.3, [1, 0.8, 0.4], 4, 3);
      return;
    }
    this.heat = (this.heat || 0) + dmg;
    super.hurt(dmg, from, o);
  }

  // beaten, not dead. he sits down on his own roof
  die(from) {
    const g = this.g;
    if (g.place === 'range') {
      super.die(from);
      return;
    }
    if (this.asleepForGood) return;
    this.stop();
    this.hp = 1;
    this.mood = 'calm';
    this.asleepForGood = true;
    this.gone = 0;
    this.play('hit', { rate: 0.5 });
    g.sound.play('cinnabar_death');
    g.sound.hush(1);
    g.combat.shots = [];
    g.fx.signs = [];
    g.slow(0.25, 0.9);
    g.shake(0.6);
    g.buzz(60);
    g.state.stats.kills++;
    g.story.cinnabarFell(this);
  }

  // ------------------------------------------------------------- pictures
  get falling() {
    return (this.drops ||= []);
  }

  draw(R) {
    const real = 1 / 60;
    this.see = clamp((this.see ?? 1) + (this.gone > 0 ? -real * 5 : real * 6), 0, 1);
    this.fade = this.see;
    if (this.see > 0.02) super.draw(R);
    for (const d of this.falling) {
      d.t += real * (this.g.mode === 'play' ? this.g.timeScale : 0);
      const k = clamp(d.t / d.wait, 0, 1);
      R.cut.push(props.lanternred, d.x, d.y + (1 - k * k) * 11, d.z, { s: 0.95, em: 0.7 });
    }
    this.drops = this.falling.filter((d) => d.t < d.wait);
  }
}
