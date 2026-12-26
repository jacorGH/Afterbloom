// Everything that wants to hurt you: what it notices, where it walks, how it strikes.
import { Actor } from './actor.js';
import { FOES } from './data.js';
import { STEALTH, DIFFICULTY } from '../config.js';
import { props } from '../engine/atlas.js';
import { clamp, dist, ease, rand, turn, TAU } from '../engine/math.js';

const FPS = 12;

export class Foe extends Actor {
  constructor(g, spawn, id) {
    const type = FOES[spawn.type];
    // high: it stands on whatever is there, a roof for instance
    const y = spawn.high ? g.world.floor(spawn.x, spawn.z) : undefined;
    super(g, type.unit, spawn.x, spawn.z, { y, r: type.r, scale: type.scale, face: spawn.face || (Math.random() < 0.5 ? 1 : -1) });
    this.type = type;
    this.kind = spawn.type;
    this.spawn = spawn;
    this.id = id;
    this.name = spawn.name || type.name;
    this.camp = spawn.camp;
    this.faction = type.faction;
    this.hp = this.maxHp = type.hp;
    this.home = { x: spawn.x, y: this.y, z: spawn.z, dir: { ...this.dir } };
    this.mood = 'calm'; // calm, curious, fight, search
    this.aware = 0; // 0 to 1: how sure it is that it sees you
    this.stunT = 0;
    this.slowT = 0;
    this.weakT = 0;
    this.rest = rand(0.2, 1);
    this.walkAt = 0;
    this.waitT = rand(0, 2);
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.moveOpt = type.swims ? { swims: true } : undefined;
    this.asleep = !!spawn.asleep;
    this.fade = 1;
  }

  get hostile() {
    return this.g.hostile(this);
  }

  // ------------------------------------------------------------- every frame
  update(dt) {
    if (this.frozenT > 0 && !this.dead) {
      this.frozenT -= dt;
      this.flash = Math.max(0, this.flash - dt * 6);
      this.hurtT = (this.hurtT || 0) - dt;
      if (this.frozenT <= 0) this.thaw();
      return;
    }
    this.animate(dt);
    if (this.leaping(dt)) {
      this.loop('run', 0.6);
      return;
    }
    this.slide(dt);
    this.fall(dt);
    if (this.dead) {
      this.deadT += dt;
      this.fade = clamp(3.2 - this.deadT, 0, 1);
      return;
    }
    this.stunT -= dt;
    this.slowT -= dt;
    this.weakT -= dt;
    this.rest -= dt;
    this.hurtT = (this.hurtT || 0) - dt;
    if (this.type.still || this.air) return;
    if (this.stunT > 0) {
      this.loop('breathing', 0.6);
      if (Math.random() < dt * 5) this.g.fx.bit({ x: this.x + rand(-0.3, 0.3), y: this.y + this.tall, z: this.z, vy: 0.4, life: 0.5, frame: 'twinkle', s: 0.6, col: [1, 0.95, 0.5, 1] });
      return;
    }
    if (this.striking) {
      if (this.leapT > 0) {
        this.leapT -= dt;
        this.g.world.move(this, this.dir.x * 11 * dt, this.dir.z * 11 * dt);
      }
      return;
    }
    if (this.asleep) {
      this.dream(dt);
      return;
    }
    this.look(dt);
    if (this.mood === 'fight') this.fight(dt);
    else if (this.mood === 'curious' || this.mood === 'search') this.investigate(dt);
    else this.routine(dt);
  }

  // the word HOLD
  freeze(sec) {
    this.stop();
    this.arc = null;
    this.frozenT = Math.max(this.frozenT || 0, sec);
    this.g.fx.burst('frozen', this.x, this.y + 1.1, this.z + 0.1, { s: 0.42 + this.tall * 0.12, rate: 1.7, em: 0.55, col: [0.8, 0.9, 1, 1] });
  }

  thaw() {
    const g = this.g;
    this.frozenT = 0;
    g.fx.sparks(this.x, this.y + this.tall * 0.5, this.z, [0.8, 0.94, 1], 14, 4);
    g.sound.play('shatter', { x: this.x, z: this.z, gap: 0.1 });
    this.rest = Math.max(this.rest, 0.5);
    if (this.y > g.footing(this) + 0.3) this.air = true;
  }

  // the word HUSH: what was I doing?
  forget() {
    if (this.dead || this.type.still || this.spawn.trial) return;
    this.stop();
    this.mood = 'curious';
    this.goal = { x: this.x + rand(-2, 2), z: this.z + rand(-2, 2) };
    this.searchT = 3;
    this.pauseT = 1.2;
    this.aware = 0;
    this.g.fx.word('…?', this.x, this.y + this.tall + 0.3, this.z, 'ask');
  }

  // knocked off something high
  landed(speed, fell) {
    const g = this.g;
    g.fx.dust(this.x, this.y, this.z, 4);
    if (fell < 2.2 || this.dead) return;
    g.sound.play('thud', { x: this.x, z: this.z });
    this.hurt(Math.round((fell - 1.4) * 15), null, { heavy: true });
    g.fx.word('Thud!', this.x, this.y + this.tall, this.z, 'big');
    if (!this.dead) this.stunT = Math.max(this.stunT, this.type.boss ? 0.6 : 1.3);
  }

  // ------------------------------------------------------------- noticing you
  look(dt) {
    const g = this.g;
    const h = g.hero;
    if (h.dead || g.showroom) {
      this.aware = Math.max(0, this.aware - dt);
      if (this.mood === 'fight') this.calm();
      return;
    }
    const d = dist(this, h);
    const hush = g.words.quiet > 0 && !this.type.boss;
    if (this.mood === 'fight') {
      if (hush && d > 2.8 && !this.striking) {
        this.forget();
        return;
      }
      this.lostT = g.sees(this, h) ? 0 : (this.lostT || 0) + dt;
      const far = dist(this, this.home) > (this.type.boss ? 13 : 19) || d > 17;
      if ((this.lostT > 6 || far) && !this.spawn.trial) {
        this.mood = 'search';
        this.goal = { x: h.x, z: h.z };
        this.searchT = 5;
        this.aware = 0.6;
      }
      return;
    }
    const foe = this.hostile;
    const trespass = !foe && !!this.faction && g.trespassing() === this.faction && !this.asleep;
    if (!foe && !trespass) {
      this.aware = Math.max(0, this.aware - dt * STEALTH.drain);
      return;
    }
    const range = this.range();
    let gain = 0;
    if (d < range && g.sees(this, h)) {
      const off = Math.abs(turn(Math.atan2(this.dir.z, this.dir.x), Math.atan2(h.z - this.z, h.x - this.x)));
      const near = d < (h.sneaking ? 0.85 : 1.9);
      if (off < STEALTH.cone || near) gain = STEALTH.fill * (1.5 - d / range) * (near ? 1.6 : 1);
    }
    this.seesYou = gain > 0;
    if (gain > 0) {
      this.aware = Math.min(1, this.aware + gain * dt);
      this.goal = { x: h.x, z: h.z };
      if (this.aware > 0.4 && this.mood === 'calm') this.wonder();
      if (h.sneaking) g.practice('sneak', dt * 3);
    } else this.aware = Math.max(0, this.aware - dt * STEALTH.drain * (this.mood === 'calm' ? 1 : 0.4));
    if (h.sneaking && !gain && d < 7) g.practice('sneak', dt * 2.2);
    if (this.aware >= 1) {
      if (trespass) g.caughtTrespassing(this);
      else this.alarm();
    }
  }

  range() {
    const g = this.g;
    const h = g.hero;
    let r = STEALTH.range * this.type.sight * DIFFICULTY[g.settings.difficulty].sight;
    if (this.spawn.lookout) r *= 1.1;
    if (g.sky.dark > 0.5 && g.world.outdoors) r *= STEALTH.night;
    if (h.sneaking) r *= STEALTH.crouch * h.outfit.sneak * (1 - g.skill('sneak') * 0.05);
    else r *= 0.6 + 0.4 * h.outfit.sneak;
    if (g.disguisedFrom(this)) r *= 0.3;
    if (h.y - this.y > 2.1) r *= 0.5; // hardly anybody looks up
    if (h.legs.swimming) r *= 0.6;
    if (g.words.quiet > 0) r *= 0.18;
    if (this.mood !== 'calm') r *= 1.25;
    return r;
  }

  wonder() {
    this.mood = 'curious';
    this.searchT = 4;
    this.pauseT = 0.7;
    this.g.fx.word('?', this.x, this.y + this.tall + 0.3, this.z, 'ask');
    this.g.sound.play('ui_tab', { x: this.x, z: this.z, rate: 0.7 });
  }

  // something made a noise. where is the place it came from
  hears(x, z, strength, place) {
    if (this.dead || this.type.still || this.mood === 'fight' || this.frozenT > 0) return;
    if (this.asleep) {
      if (strength > 0.9) this.wakeUp();
      return;
    }
    if (!this.hostile && !place) return;
    if (this.g.disguisedFrom(this) && strength < 0.9) return;
    this.goal = { x, z };
    if (this.mood === 'calm') this.wonder();
    if (!place) this.aware = Math.min(0.95, this.aware + strength * 0.4);
    this.searchT = 5;
  }

  dream(dt) {
    const h = this.g.hero;
    this.loop('breathing', 0.35);
    const d = dist(this, h) + Math.abs(this.y - h.y) * 1.5;
    const loud = h.sneaking ? 0.95 : h.pace > 3.4 ? 3.4 : 2.1;
    if (d < loud && !h.dead) this.aware += dt * (h.sneaking ? 0.5 : 1.5);
    else this.aware = Math.max(0, this.aware - dt * 0.2);
    if (h.sneaking && d < 5) this.g.practice('sneak', dt * 2.6);
    if (this.aware > 1) this.wakeUp();
  }

  wakeUp() {
    this.asleep = false;
    this.alarm();
  }

  // it has seen you: it and its friends come running
  alarm(told = false) {
    if (this.dead || this.mood === 'fight') return;
    const g = this.g;
    this.asleep = false;
    this.mood = 'fight';
    this.aware = 1;
    this.lostT = 0;
    this.rest = Math.max(this.rest, told ? 0.7 : 0.35);
    g.fx.word('!', this.x, this.y + this.tall + 0.3, this.z, 'alert');
    g.lastFight = 0;
    if (told) return;
    g.sound.play('spotted', { gap: 0.8 });
    g.later(0.55, () => {
      for (const f of g.foes) {
        if (f !== this && f.camp === this.camp && dist(f, this) < 11 && !f.asleep) f.alarm(true);
      }
    });
  }

  calm() {
    this.mood = 'calm';
    this.aware = 0;
    this.way = null;
  }

  // ------------------------------------------------------------- quiet times
  routine(dt) {
    const s = this.spawn;
    const route = s.walk;
    if (route) {
      if (this.waitT > 0) {
        this.waitT -= dt;
        this.loop('breathing');
        return;
      }
      const [x, z] = route[this.walkAt % route.length];
      if (this.walkTo(x, z, 0.36, dt)) {
        this.walkAt++;
        this.waitT = rand(0.8, 2.2);
      }
      return;
    }
    if (dist(this, this.home) > 0.5) {
      this.walkTo(this.home.x, this.home.z, 0.5, dt);
      return;
    }
    this.loop('breathing');
    if (s.post || s.sits) return;
    this.waitT -= dt;
    if (this.waitT < 0) {
      this.waitT = rand(2, 5);
      const a = rand(0, TAU);
      this.dir = { x: Math.cos(a), z: Math.sin(a) };
      this.face = this.dir.x > 0 ? 1 : -1;
    }
  }

  investigate(dt) {
    this.searchT -= dt;
    if (this.pauseT > 0) {
      this.pauseT -= dt;
      this.lookAt(this.goal);
      this.loop('breathing');
      return;
    }
    if (this.searchT < 0) {
      this.calm();
      return;
    }
    if (dist(this, this.goal) > 1) this.walkTo(this.goal.x, this.goal.z, 0.6, dt);
    else {
      this.loop('breathing');
      this.waitT -= dt;
      if (this.waitT < 0) {
        this.waitT = 0.9;
        const a = rand(0, TAU);
        this.dir = { x: Math.cos(a), z: Math.sin(a) };
        this.face = this.dir.x > 0 ? 1 : -1;
      }
    }
  }

  // heads for a spot, going round walls. true once it's there
  walkTo(x, z, share, dt) {
    const g = this.g;
    const d = Math.hypot(x - this.x, z - this.z);
    if (d < 0.35) return true;
    const up = this.y > g.world.at(this.x, this.z) + 1; // on a roof: no map of it, so just walk
    let tx = x;
    let tz = z;
    this.pathT = (this.pathT || 0) - dt;
    if (d > 1.4) {
      if (this.pathT <= 0) {
        this.pathT = rand(0.5, 0.8);
        this.way = up || (g.world.sees(this.x, this.z, x, z) && !this.stuck) ? null : g.world.path(this.x, this.z, x, z);
      }
      if (this.way && this.way.length) {
        while (this.way.length > 1 && Math.hypot(this.way[0].x - this.x, this.way[0].z - this.z) < 0.6) this.way.shift();
        tx = this.way[0].x;
        tz = this.way[0].z;
      }
    }
    const l = Math.hypot(tx - this.x, tz - this.z) || 1;
    let dx = (tx - this.x) / l;
    let dz = (tz - this.z) / l;
    for (const f of g.foes) {
      if (f === this || f.dead) continue;
      const q = dist(this, f);
      if (q < 0.95 && q > 0.01) {
        dx += ((this.x - f.x) / q) * (0.95 - q) * 1.4;
        dz += ((this.z - f.z) / q) * (0.95 - q) * 1.4;
      }
    }
    const n = Math.hypot(dx, dz) || 1;
    const v = this.type.speed * share * (this.slowT > 0 ? 0.45 : 1);
    this.dir = { x: ease(this.dir.x, dx / n, 9, dt), z: ease(this.dir.z, dz / n, 9, dt) };
    if (Math.abs(dx) > 0.2) this.face = dx > 0 ? 1 : -1;
    const was = { x: this.x, z: this.z };
    const hit = g.world.move(this, (dx / n) * v * dt, (dz / n) * v * dt);
    this.stuck = hit && dist(was, this) < v * dt * 0.4;
    this.loop('run', clamp(v / 3.4, 0.5, 1.3));
    return false;
  }

  // ------------------------------------------------------------- fighting
  fight(dt) {
    const g = this.g;
    const t = this.type;
    this.mark2 = null;
    let target = g.hero;
    for (const f of g.friends) if (!f.down && dist(this, f) < dist(this, g.hero) - 2.5) target = f;
    this.target = target;
    const d = dist(this, target) - target.r;
    const sees = g.sees(this, target);
    const far = !!t.keep;
    const up = g.footing(target) - this.y;
    if (Math.abs(up) > 1.15 && !(far && sees)) {
      this.apart(dt, target, up, d, sees);
      return;
    }
    this.apartT = 0;
    if (this.rest <= 0 && sees && d < t.reach && (far || g.turnToStrike(this))) {
      this.strike(target);
      return;
    }
    if (far && sees) {
      if (d < t.keep - 1) this.backOff(dt, target);
      else if (d > t.reach - 0.8) this.walkTo(target.x, target.z, 1, dt);
      else this.circle(dt, target, 0.35);
      return;
    }
    const wait = !far && !g.turnToStrike(this, true);
    if (sees && (wait || this.rest > 0.25) && d < 3.4) {
      if (d < 2.1) this.backOff(dt, target);
      else this.circle(dt, target, 0.42);
      return;
    }
    this.walkTo(target.x, target.z, 1, dt);
  }

  // you're on a roof and it isn't, or the other way round.
  // light ones jump after you. heavy ones find something to throw
  apart(dt, target, up, d, sees) {
    const g = this.g;
    this.apartT = (this.apartT || 0) + dt;
    const jumps = !this.type.heavy || this.type.leaps;
    if (jumps && this.apartT > 0.8 && d < 5.6 && Math.abs(up) < 6 && g.turnToStrike(this)) {
      const spot = this.foothold(target);
      if (spot) {
        this.apartT = 0;
        g.fx.sign({ x: spot.x, y: spot.y, z: spot.z, shape: 'ring', reach: 0.8, life: 0.62 });
        g.sound.play(`${this.type.sound}_swing`, { x: this.x, z: this.z, vol: 0.7 });
        this.leapTo(spot.x, spot.y, spot.z, {
          time: 0.62,
          then: () => {
            g.fx.dust(this.x, this.y, this.z, 4);
            this.rest = Math.max(this.rest, 0.3);
          },
        });
        return;
      }
    }
    if (this.apartT > 1.3 && this.rest <= 0 && d < 9.5 && sees) {
      this.hurl(target);
      return;
    }
    if (d > 1.6) this.walkTo(target.x, target.z, 1, dt);
    else this.circle(dt, target, 0.4);
  }

  // room beside someone, on the same roof
  foothold(target) {
    const w = this.g.world;
    const y0 = this.g.footing(target);
    const a0 = Math.atan2(this.z - target.z, this.x - target.x);
    for (const r of [1.1, 0.7, 1.6]) {
      for (const off of [0, 0.7, -0.7, 1.5, -1.5, 2.6]) {
        const x = target.x + Math.cos(a0 + off) * r;
        const z = target.z + Math.sin(a0 + off) * r;
        const y = w.floor(x, z, y0 + 0.4);
        if (Math.abs(y - y0) < 0.9 && w.free(x, z, 0.3, { y })) return { x, y, z };
      }
    }
    return null;
  }

  // a stone, or whatever is lying about. it lands where you were when it left the hand
  hurl(target) {
    const g = this.g;
    const at = { x: target.x, y: g.footing(target), z: target.z };
    const [, from, hit, to] = this.type.moves[0] || ['cut', 0, 2, 4];
    this.lookAt(target);
    this.striking = 'hurl';
    const wind = 0.55;
    const fly = 0.3 + dist(this, target) * 0.05;
    this.sign = g.fx.sign({ ...at, shape: 'ring', reach: 0.95, life: wind + fly });
    this.play('attack', {
      from, to, rate: Math.max(0.2, (hit - from) / FPS / wind),
      marks: { [hit]: () => {
        this.sign = null;
        g.combat.toss(this, at.x, at.z, 'rock', at.y, { dmg: Math.min(16, this.type.dmg * 0.6) * (this.weakT > 0 ? 0.5 : 1) });
      } },
      done: () => this.finish(),
    });
  }

  circle(dt, target, share) {
    const dx = target.x - this.x;
    const dz = target.z - this.z;
    const l = Math.hypot(dx, dz) || 1;
    const v = this.type.speed * share * (this.slowT > 0 ? 0.5 : 1);
    const hit = this.g.world.move(this, (-dz / l) * this.side * v * dt, (dx / l) * this.side * v * dt);
    if (hit || Math.random() < dt * 0.3) this.side *= -1;
    this.lookAt(target);
    this.loop('run', 0.7);
  }

  backOff(dt, target) {
    const l = dist(this, target) || 1;
    const v = this.type.speed * 0.6 * (this.slowT > 0 ? 0.5 : 1);
    const hit = this.g.world.move(this, ((this.x - target.x) / l) * v * dt, ((this.z - target.z) / l) * v * dt);
    this.lookAt(target);
    this.loop('run', 0.7);
    if (hit) this.circle(dt, target, 0.5);
  }

  // the warning, then the blow
  strike(target) {
    const g = this.g;
    const moves = this.type.moves;
    const m = moves[Math.floor(Math.random() * moves.length)];
    const [kind, from, hit, to] = m;
    this.lookAt(target);
    this.striking = kind;
    const wind = this.type.wind * (this.slowT > 0 ? 1.4 : 1);
    this.swing(kind, target, wind);
    g.fx.bit({ x: this.x + this.face * 0.2, y: this.y + this.tall * 0.8, z: this.z + 0.2, frame: 'twinkle', life: 0.3, s: 0.8, s1: 2.2, col: [1, 0.85, 0.5, 1] });
    g.sound.play(`${this.type.sound}_swing`, { x: this.x, z: this.z, vol: 0.55, rate: 0.8 });
    this.play('attack', {
      from, to, rate: Math.max(0.2, (hit - from) / FPS / wind),
      marks: {
        [hit]: () => {
          if (this.clip) this.clip.rate = 1.7;
          this.land(kind, target);
        },
      },
      done: () => this.finish(),
    });
  }

  finish() {
    this.striking = null;
    this.leapT = 0;
    this.rest = this.type.rest * rand(0.8, 1.3) * DIFFICULTY[this.g.settings.difficulty].rest;
  }

  // paints the warning on the ground
  swing(kind, target, wind) {
    const g = this.g;
    const reach = this.type.reach + 0.45;
    const at = { x: this.x, y: this.y, z: this.z, dx: this.dir.x, dz: this.dir.z, life: wind };
    if (kind === 'cut' || kind === 'snap') this.sign = g.fx.sign({ ...at, shape: 'cone', reach });
    else if (kind === 'burst') this.sign = g.fx.sign({ ...at, shape: 'ring', reach: 2.4 });
    else if (kind === 'leap') this.sign = g.fx.sign({ ...at, shape: 'line', reach: 3.4, wide: 0.8 });
    else if (kind === 'shoot') this.sign = g.fx.sign({ ...at, shape: 'line', reach: Math.min(8, dist(this, target)), wide: 0.22 });
    else if (kind === 'stars') this.sign = g.fx.sign({ ...at, shape: 'cone', reach: Math.min(6.5, dist(this, target)) });
    else if (kind === 'wave') this.sign = g.fx.sign({ ...at, shape: 'line', reach: 7, wide: 1.4 });
    else if (kind === 'spit') this.sign = g.fx.sign({ ...at, shape: 'line', reach: Math.min(5.5, dist(this, target)), wide: 0.4, col: [0.3, 0.9, 0.9] });
    else if (kind === 'blink') this.sign = g.fx.sign({ ...at, shape: 'ring', reach: 1.5, x: target.x, z: target.z, follow: target, life: wind + 0.25 });
  }

  // the moment it lands
  land(kind, target) {
    const g = this.g;
    const t = this.type;
    const snd = { x: this.x, z: this.z };
    const cone = (reach, arc) => (h) => {
      const d = dist(this, h) - h.r;
      if (d > reach) return false;
      const off = Math.abs(turn(Math.atan2(this.dir.z, this.dir.x), Math.atan2(h.z - this.z, h.x - this.x)));
      return off < arc / 2 || d < 0.25;
    };
    if (kind === 'cut') {
      g.sound.play(`${t.sound}_swing`, snd);
      g.combat.foeHit(this, cone(t.reach + 0.45, 1.5), t.dmg);
    } else if (kind === 'burst') {
      g.sound.play(`${t.sound}_swing`, snd);
      g.shake(0.2);
      g.fx.ringAt(this.x, this.y, this.z, [0.7, 0.5, 1], 0.5, 2.4, 0.35);
      g.combat.foeHit(this, (h) => dist(this, h) < 2.6, t.dmg, { push: 9 });
    } else if (kind === 'leap') {
      g.sound.play(`${t.sound}_swing`, snd);
      this.leapT = 0.28;
      const bite = () => g.combat.foeHit(this, cone(1.1, 2.4), t.dmg);
      if (!bite()) g.later(0.13, () => !this.dead && !bite() && g.later(0.12, () => !this.dead && bite()));
    } else if (kind === 'shoot') {
      g.sound.play('archer_shot', snd);
      g.combat.shotFrom(this, target, { dmg: t.dmg, v: 11.5, dx: this.dir.x, dz: this.dir.z, frame: this.faction === 'order' ? 'bolt' : 'arrowshot', col: this.faction === 'order' ? [1, 0.85, 0.4] : [1, 0.9, 0.8] });
    } else if (kind === 'stars') {
      g.sound.play('archer_shot', { ...snd, rate: 1.3 });
      const a = Math.atan2(this.dir.z, this.dir.x);
      for (const off of [-0.2, 0, 0.2]) {
        g.combat.shotFrom(this, target, { dmg: t.dmg, v: 10.5, dx: Math.cos(a + off), dz: Math.sin(a + off), frame: 'twinkle', col: [0.45, 1, 0.85], spin: 14 });
      }
    } else if (kind === 'spit') {
      g.sound.play(`${t.sound}_swing`, snd);
      g.combat.shotFrom(this, target, { dmg: t.dmg, v: 5.6, ball: true, r: 0.26, col: [0.35, 0.95, 0.95], dx: this.dir.x, dz: this.dir.z });
    } else if (kind === 'wave') {
      g.sound.play('blast', snd);
      g.shake(0.3);
      const fire = this.kind === 'captain';
      g.combat.shotFrom(this, target, {
        dmg: t.dmg * 1.15, v: 8, wave: true, r: 0.62, life: 0.85, dx: this.dir.x, dz: this.dir.z,
        col: fire ? [1, 0.6, 0.3] : [0.4, 1, 0.75], tone: fire ? [1, 0.55, 0.35, 1] : [0.6, 1, 0.8, 1],
      });
      g.combat.foeHit(this, cone(t.reach + 0.3, 1.6), t.dmg);
    } else if (kind === 'blink') {
      g.sound.play('blink', snd);
      g.fx.burst('blink', this.x, this.y + 0.9, this.z, { s: 1, rate: 2 });
      const a = Math.atan2(target.z - this.z, target.x - this.x) + rand(-0.7, 0.7);
      const p = this.foothold(target) || g.world.findFree(target.x + Math.cos(a) * 1.1, target.z + Math.sin(a) * 1.1, this.r);
      this.x = p.x;
      this.z = p.z;
      this.y = p.y ?? g.world.at(p.x, p.z);
      this.lookAt(target);
      g.later(0.12, () => {
        if (this.dead) return;
        g.sound.play(`${t.sound}_swing`, { x: this.x, z: this.z });
        g.combat.foeHit(this, cone(1.5, 2.2), t.dmg);
      });
    } else if (kind === 'snap') {
      for (let i = 0; i < 4; i++) {
        g.later(i * 0.17, () => {
          if (this.dead || this.stunT > 0) return;
          g.sound.play(`${t.sound}_swing`, { x: this.x, z: this.z, vol: 0.7 });
          g.world.move(this, this.dir.x * 0.22, this.dir.z * 0.22);
          g.combat.foeHit(this, cone(t.reach + 0.35, 1.5), t.dmg, { push: 3 });
        });
      }
    }
  }

  // ------------------------------------------------------------- taking damage
  hurt(dmg, from, o = {}) {
    const g = this.g;
    this.hp -= dmg;
    this.flash = 1;
    this.hurtT = 2.5;
    if (this.mood !== 'fight' && !this.type.still && this.hp > 0) {
      g.provoke(this, from);
      this.alarm();
    }
    if (from && o.push) this.push(this.x - from.x, this.z - from.z, o.push * (this.type.heavy ? 0.45 : 1) * (this.type.boss ? 0.3 : 1));
    if (this.hp <= 0) {
      this.die(from);
      return;
    }
    if (!o.quiet) g.sound.play(`${this.type.hurtSound || this.type.sound}_hit`, { x: this.x, z: this.z, gap: 0.09 });
    // once a blow is on its way, only a heavy hit or a stun stops it: dodge, or finish your combo
    const breaks = o.heavy || (!this.type.heavy && !this.striking);
    if (breaks && !o.quiet && !this.type.boss && !this.type.still) {
      this.stop();
      this.rest = Math.max(this.rest, 0.3);
      this.play('hit', { rate: 1.5 });
    }
  }

  // a blow interrupted
  stop() {
    if (this.sign) this.sign.off = true;
    this.striking = null;
    this.leapT = 0;
    this.clip = null;
  }

  // what a shot at one body part does
  cripple(does) {
    if (does === 'stun') {
      this.stop();
      this.stunT = this.type.boss ? 1.1 : 2.6;
    } else if (does === 'slow') this.slowT = this.type.boss ? 4 : 8;
    else if (does === 'weaken') {
      this.weakT = this.type.boss ? 5 : 9;
      this.stop();
    }
  }

  die(from) {
    const g = this.g;
    this.stop();
    this.hp = 0;
    this.dead = true;
    this.deadT = 0;
    this.mood = 'dead';
    g.sound.play(`${this.type.sound}_death`, { x: this.x, z: this.z });
    if (this.type.kind === 'machine') {
      g.fx.burst('zap', this.x, this.y + this.tall * 0.5, this.z + 0.2, { s: 1.4, rate: 1.6 });
      g.fx.smoke(this.x, this.y + 0.5, this.z, 4);
      g.sound.play('zap', { x: this.x, z: this.z, vol: 0.6 });
    }
    if (this.art) this.play('death', { keep: true, rate: 1.15 });
    g.foeFell(this, from);
  }

  // ------------------------------------------------------------- drawing
  draw(R) {
    if (this.kind === 'eye') {
      const f = props.eye;
      if (this.mark) R.cut.push(f, this.x, this.y + 1.5, this.z - 0.02, { s: 1.4, flash: 2, col: this.mark });
      const c = this.dead ? [0.4, 0.4, 0.5, 1] : undefined;
      R.cut.push(f, this.x, this.y + 1.5, this.z, { s: 1.25, em: this.dead ? 0 : 0.7, flash: this.flash, col: c });
      return;
    }
    this.alpha = this.fade;
    if (this.fade <= 0) return;
    const ice = this.frozenT > 0 && !this.dead;
    this.tint = ice ? [0.62, 0.82, 1.15, 1] : null;
    super.draw(R);
    if (this.dead) return;
    if (ice) {
      const s = Math.max(this.tall * 0.42, 0.62);
      R.mist.push(props.iceblock, this.x, this.y - 0.08, this.z + 0.12, { s, col: [1, 1, 1, Math.min(1, this.frozenT * 2)] });
      return;
    }
    this.drawEye(R);
  }

  // the little eye that fills as it notices you
  drawEye(R) {
    if (this.mood === 'fight' || this.aware < 0.04 || this.asleep) return;
    const y = this.y + this.lift + this.tall + 0.35;
    const c = this.aware > 0.6 ? [1, 0.45, 0.3, 1] : [1, 0.9, 0.55, 1];
    R.cut.push(props.bar, this.x, y, this.z, { w: 0.74, h: 0.16, em: 1, col: [0.08, 0.06, 0.16, 1], noShadow: true });
    R.cut.push(props.bar, this.x - 0.33 * (1 - this.aware), y, this.z + 0.03, { w: 0.66 * this.aware, h: 0.09, em: 1, col: c, noShadow: true });
  }
}
