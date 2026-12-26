// People you can talk to, and friends who walk with you.
import { Actor } from './actor.js';
import { clamp, dist, ease, rand, TAU } from '../engine/math.js';

// ------------------------------------------------------------- townsfolk and travelers
const HEADS = [
  'Do you MIND?', 'My hat! …I had a hat.', 'There are stairs. We built stairs.', 'Off. Get off.',
  'Is this a sleeper thing?', 'I was using that head.', 'Everybody saw that. Everybody.', 'Oh, very nice. Very grown up.',
];
const SIZES = { kid: 1.15, folk2: 1.15, folk3: 1.25, folk4: 1.3, sunpriest: 1.15, captain: 1.12, toggle: 1, wolf: 1, pledge: 1.4, pip: 1.25, guest3: 1.2, koi: 1.2 };

export class Person extends Actor {
  constructor(g, thing) {
    super(g, thing.unit, thing.x, thing.z, {
      face: thing.flip ? -1 : 1, scale: thing.scale || SIZES[thing.unit] || 1, r: 0.36,
    });
    this.thing = thing;
    this.id = thing.id;
    this.home = { x: thing.x, z: thing.z };
    this.waitT = rand(1, 5);
    // you can jump on people. they'd rather you didn't
    this.block = g.world.block(thing.x, thing.z, 0.4, false, 1.5, { bounce: 0.62, hit: () => this.stepped() });
    this.block.roams = !!thing.wander;
    if (!thing.wander) g.world.occupy(this.block);
  }

  stepped() {
    const g = this.g;
    this.flash = 0.6;
    this.squash = 0.75;
    g.sound.any(['hurt1', 'hurt2'], { vol: 0.5, rate: 1.3 });
    if (g.time - (Person.said || -9) < 5 || g.mode !== 'play') return;
    Person.said = g.time;
    const name = g.story.nameOf(this.id);
    g.ui.say(name, HEADS[Math.floor(Math.random() * HEADS.length)], 2.4);
  }

  update(dt) {
    this.animate(dt);
    const g = this.g;
    if (this.squash) this.squash = ease(this.squash, 1, 8, dt);
    if (g.talkingTo === this) {
      this.loop('breathing');
      this.lookAt(g.hero);
      return;
    }
    if (this.thing.wander) this.stroll(dt);
    else {
      this.loop('breathing');
      this.waitT -= dt;
      if (this.waitT < 0) {
        this.waitT = rand(4, 11);
        if (this.art.a.idle && !this.clip) this.play('idle', { rate: 0.9 });
      }
      if (dist(this, g.hero) < 3 && !this.clip) this.lookAt(g.hero);
    }
  }

  stroll(dt) {
    if (this.waitT > 0) {
      this.waitT -= dt;
      this.loop('breathing');
      if (dist(this, this.g.hero) < 2.2) this.lookAt(this.g.hero);
      return;
    }
    if (!this.goal) {
      const a = rand(0, TAU);
      const d = rand(1, this.thing.wander);
      this.goal = { x: this.home.x + Math.cos(a) * d, z: this.home.z + Math.sin(a) * d };
      this.goT = 5;
    }
    this.goT -= dt;
    const l = dist(this, this.goal);
    if (l < 0.3 || this.goT < 0) {
      this.goal = null;
      this.waitT = rand(2, 6);
      return;
    }
    this.lookAt(this.goal);
    this.block.gone = true;
    const hit = this.g.world.move(this, this.dir.x * 1.1 * dt, this.dir.z * 1.1 * dt);
    this.block.gone = false;
    this.block.x = this.thing.x = this.x;
    this.block.z = this.thing.z = this.z;
    this.block.top = this.y + 1.5;
    this.thing.y = this.y;
    if (hit) this.goT -= dt * 4;
    this.loop('run', 0.55);
  }
}

// ------------------------------------------------------------- friends who fight beside you
export const FRIENDS = {
  toggle: { name: 'Toggle', unit: 'toggle', hp: 70, dmg: 15, speed: 5.4, every: 4.6, reach: 7.5, kind: 'beam', cut: [27, 31, 41], scale: 0.92, follow: 1.5 },
  bramble: { name: 'Bramble', unit: 'wolf', hp: 90, dmg: 16, speed: 6.2, every: 2.4, reach: 1.9, kind: 'bite', cut: [12, 16, 24], scale: 0.95, follow: 2.3 },
  helm: { name: 'Helm', unit: 'helm', hp: 150, dmg: 22, speed: 4.6, every: 2.6, reach: 1.7, kind: 'bite', cut: [0, 6, 10], scale: 1.15, follow: 2.7 },
  wing: { name: 'Wing', unit: 'wing', hp: 110, dmg: 13, speed: 6.6, every: 2.4, reach: 7, kind: 'beam', cut: [3, 6, 12], scale: 0.95, follow: 2.2, hover: 1.5, col: [0.6, 1, 0.3] },
};

export class Friend extends Actor {
  constructor(g, id, x, z) {
    const f = FRIENDS[id];
    super(g, f.unit, x, z, { scale: f.scale, r: 0.32 });
    this.moveOpt = { swims: true, floats: true };
    this.id = id;
    this.def = f;
    this.name = f.name;
    this.hp = this.maxHp = f.hp;
    this.rest = rand(1, 2);
    this.down = false; // knocked out: gets up again after the fight
    this.slot = g.friends.length;
  }

  hurt(dmg, from, o = {}) {
    if (this.down || this.safe > 0) return false;
    this.hp -= dmg * 0.6;
    this.flash = 1;
    this.safe = 0.4;
    if (from) this.push(this.x - from.x, this.z - from.z, o.push || 4);
    if (this.hp <= 0) {
      this.down = true;
      this.striking = false;
      this.downT = 14;
      this.g.fx.word('Down!', this.x, this.y + this.tall, this.z, 'bad');
      this.play('death', { keep: true });
      if (this.id === 'toggle') this.g.sound.play('chirpsad');
    }
    return true;
  }

  update(dt) {
    this.animate(dt);
    if (this.def.hover) this.lift = this.down ? 0 : this.def.hover + Math.sin(this.g.time * 2.3) * 0.14;
    if (this.leaping(dt)) {
      this.loop('run', 0.7);
      return;
    }
    this.slide(dt);
    this.fall(dt);
    const g = this.g;
    if (this.id === 'wing' && g.hero.legs.lifted > 0) {
      // two flaps, and then you're on your own
      g.hero.legs.lifted -= dt;
      Object.assign(this, { x: g.hero.x, z: g.hero.z, y: g.hero.y, vy: 0, air: true, arc: null, striking: false, clip: null });
      this.loop('run', 2.4);
      return;
    }
    if (this.id === 'toggle') {
      // up there, holding on to you
      this.carrying = g.hero.legs.gliding;
      if (this.carrying) {
        Object.assign(this, { x: g.hero.x, z: g.hero.z, y: g.hero.y, air: false, striking: false, clip: null, aloft: true });
        return;
      }
      if (this.aloft && !this.jumpDown(g.hero)) return;
    }
    if (this.air) return;
    this.safe = (this.safe || 0) - dt;
    if (this.down) {
      this.downT -= dt * (g.fighting ? 1 : 4);
      if (this.downT < 0) {
        this.down = false;
        this.hp = this.maxHp * 0.6;
        this.clip = null;
        if (this.id === 'toggle') g.sound.play('chirp1');
      }
      return;
    }
    this.rest -= dt;
    this.hp = Math.min(this.maxHp, this.hp + dt * (g.fighting ? 1 : 12));
    if (this.striking) return;
    const foe = this.pickFoe();
    if (foe && this.rest <= 0) {
      const d = dist(this, foe) - foe.r;
      const level = Math.abs(foe.y - this.y) < 1.3;
      if (d < this.def.reach && (level || this.def.kind === 'beam') && g.sees(this, foe)) {
        this.attack(foe);
        return;
      }
      if (this.def.kind === 'bite' && !level && d < 5) {
        this.climbTo(foe, dt);
        return;
      }
      if (this.def.kind === 'bite') {
        this.go(foe.x, foe.z, 1, dt);
        return;
      }
    }
    this.keepUp(dt);
  }

  pickFoe() {
    const g = this.g;
    if (g.hero.sneaking && !g.fighting) return null;
    let best = null;
    let near = 9;
    for (const f of g.foes) {
      if (f.dead || f.mood !== 'fight' || f.type.still) continue;
      const d = dist(this, f);
      if (d < near) {
        near = d;
        best = f;
      }
    }
    return best;
  }

  attack(foe) {
    const g = this.g;
    const d = this.def;
    const power = d.dmg * (g.has('pack') ? 1.5 : 1) * (1 + (g.state.level - 1) * 0.08);
    this.striking = true;
    this.lookAt(foe);
    this.rest = d.every * rand(0.85, 1.2);
    if (this.id === 'toggle') g.sound.play('chirp2', { x: this.x, z: this.z });
    const [from, hit, to] = d.cut;
    this.play('attack', {
      from, to, rate: 1.4,
      marks: {
        [hit]: () => {
          if (foe.dead) return;
          if (d.kind === 'beam') {
            g.combat.shots.push({
              x: this.x + this.face * 0.6, y: this.y + 0.9, z: this.z, v: 13, life: 0.8, r: 0.3, mine: true, ball: true, kind: 'shot',
              col: d.col || [0.4, 0.9, 1], seen: new Set(), from: this, dmg: power, ...aim(this, foe),
            });
            g.sound.play('zap', { x: this.x, z: this.z, vol: 0.5, rate: 1.4 });
          } else {
            g.combat.strike(foe, power, this, { kind: 'bite', push: 4 });
            g.fx.burst('claw', foe.x, foe.y + 0.8, foe.z + 0.3, { s: 1.4, rate: 2 });
            g.sound.play(this.id === 'bramble' ? 'wolf_swing' : 'cutter_swing', { x: this.x, z: this.z });
          }
        },
      },
      done: () => (this.striking = false),
    });
  }

  // Toggle lets go once you're down again
  jumpDown(h) {
    if (h.air) {
      Object.assign(this, { x: h.x, z: h.z, y: h.y });
      return false;
    }
    this.aloft = false;
    this.leapBeside(h, 0.35);
    return true;
  }

  // onto the same roof as somebody, a moment after they got there
  climbTo(who, dt) {
    this.highT = (this.highT || 0) + dt;
    if (this.highT < 0.35) return;
    this.highT = 0;
    this.leapBeside(who);
  }

  leapBeside(who, time) {
    const g = this.g;
    const w = g.world;
    const y0 = g.footing(who);
    for (let k = 0; k < 14; k++) {
      const a = Math.atan2(who.dir.z, who.dir.x) + Math.PI + (this.slot - 0.5) * 0.9 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45;
      const r = k < 7 ? 1.25 : 0.7;
      const x = who.x + Math.cos(a) * r;
      const z = who.z + Math.sin(a) * r;
      const y = w.floor(x, z, y0 + 0.4, true);
      if (Math.abs(y - y0) > 0.9 || !w.free(x, z, 0.25, { y, swims: true })) continue;
      this.leapTo(x, y, z, { time, then: () => g.fx.dust(this.x, this.y, this.z, 2) });
      return;
    }
    // nowhere to stand but right behind you
    this.leapTo(who.x - who.dir.x * 0.3, y0, who.z - who.dir.z * 0.3, { time });
  }

  keepUp(dt) {
    const g = this.g;
    const h = g.hero;
    // you've gone up or down in the world: go after you
    const up = Math.abs(g.footing(h) - this.y);
    if (up > 1.1 && dist(this, h) < 11 && !h.air) {
      this.climbTo(h, dt);
      this.loop('breathing');
      return;
    }
    // each friend has a place behind you, so nobody stands on anybody
    const a = Math.atan2(h.dir.z, h.dir.x) + Math.PI + (this.slot - 0.5) * 0.9;
    const spot = { x: h.x + Math.cos(a) * this.def.follow, z: h.z + Math.sin(a) * this.def.follow * 0.8 };
    const d = dist(this, h);
    if (h.air && d < 13) {
      this.loop('breathing');
      return;
    }
    if (d > 13 || (d > 7 && !g.sees(this, h) && this.stuckT > 1.5)) {
      const high = g.footing(h) > g.world.at(h.x, h.z) + 0.8 || g.world.deepAt(h.x, h.z);
      const p = high ? { x: h.x - h.dir.x * 0.5, z: h.z } : g.world.findFree(spot.x, spot.z, this.r);
      this.x = p.x;
      this.z = p.z;
      this.y = high ? g.footing(h) : g.world.at(p.x, p.z);
      this.stuckT = 0;
      g.fx.burst('blink', this.x, this.y + 0.8, this.z, { s: 0.9, rate: 2 });
      return;
    }
    const gap = dist(this, spot);
    if (gap > 0.7 && d > 1.2) this.go(spot.x, spot.z, clamp(gap / 2.2, 0.35, 1), dt);
    else {
      this.loop('breathing');
      this.stuckT = 0;
      if (!this.clip && Math.random() < dt * 0.12) this.play('idle', { rate: 1 });
      if (d < 2.4) this.face = h.x > this.x ? 1 : -1;
    }
  }

  draw(R) {
    if (!this.carrying) super.draw(R);
  }

  go(x, z, share, dt) {
    const w = this.g.world;
    const up = this.y > w.at(this.x, this.z) + 1;
    this.pathT = (this.pathT || 0) - dt;
    let tx = x;
    let tz = z;
    if (this.pathT < 0) {
      this.pathT = 0.6;
      this.way = up || (w.sees(this.x, this.z, x, z) && !(this.stuckT > 0.4)) ? null : w.path(this.x, this.z, x, z, 500);
    }
    if (this.way && this.way.length) {
      while (this.way.length > 1 && Math.hypot(this.way[0].x - this.x, this.way[0].z - this.z) < 0.6) this.way.shift();
      tx = this.way[0].x;
      tz = this.way[0].z;
    }
    this.lookAt({ x: tx, z: tz });
    const v = this.def.speed * share * (this.g.hero.sneaking ? 0.55 : 1);
    const was = { x: this.x, z: this.z };
    w.move(this, this.dir.x * v * dt, this.dir.z * v * dt);
    this.stuckT = dist(was, this) < v * dt * 0.35 ? (this.stuckT || 0) + dt : 0;
    this.loop('run', clamp(v / 4, 0.6, 1.3));
  }
}

function aim(a, b) {
  const l = dist(a, b) || 1;
  return { dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
}
