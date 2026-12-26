// Who hits whom: blade sweeps, shots, blasts and what they do.
import { props } from '../engine/atlas.js';
import { clamp, dist, turn } from '../engine/math.js';
import { DIFFICULTY, STEALTH, FOCUS } from '../config.js';

export class Combat {
  constructor(g) {
    this.g = g;
    this.shots = [];
    this.blasts = []; // thrown things on their way down
  }

  clear() {
    this.shots.length = 0;
    this.blasts.length = 0;
  }

  // ------------------------------------------------------------- your blade
  sweep(who, o) {
    const g = this.g;
    const aim = Math.atan2(who.dir.z, who.dir.x);
    let hits = 0;
    for (const f of g.targets()) {
      const d = dist(who, f);
      if (d - f.r > o.reach || Math.abs(f.y - who.y) > (o.high ?? 1.6)) continue;
      const off = Math.abs(turn(aim, Math.atan2(f.z - who.z, f.x - who.x)));
      if (off > o.arc / 2 && d > f.r + 0.55) continue;
      if (this.strike(f, o.dmg, who, { ...o, kind: 'blade' })) hits++;
    }
    for (const k of g.world.things) {
      if (k.kind === 'keg' && !k.gone && dist(who, k) < o.reach && Math.abs(k.y - who.y) < 1.6) this.keg(k);
    }
    if (hits && who === g.hero) {
      g.hitstop(o.heavy ? 0.085 : 0.045);
      g.buzz(o.heavy ? 22 : 10);
      g.hero.focus = Math.min(g.hero.maxFocus, g.hero.focus + FOCUS.perHit * hits);
    }
    return hits;
  }

  // landing on them from above
  slam(who, reach, dmg) {
    const g = this.g;
    let hits = 0;
    for (const f of g.targets()) {
      const d = dist(who, f) - f.r;
      if (d > reach || Math.abs(f.y - who.y) > 1.6) continue;
      if (this.strike(f, dmg * (d < 0.7 ? 1.15 : 0.8), who, { kind: 'blade', heavy: true, push: 10, air: true })) hits++;
    }
    for (const k of g.world.things) {
      if (k.kind === 'keg' && !k.gone && dist(who, k) < reach && Math.abs(k.y - who.y) < 1.6) this.keg(k, 0.1);
    }
    if (!hits) return 0;
    g.hitstop(0.1);
    g.hero.focus = Math.min(g.hero.maxFocus, g.hero.focus + FOCUS.perHit * hits);
    return hits;
  }

  // every blow on a foe goes through here
  strike(f, dmg, from, o = {}) {
    const g = this.g;
    if (f.dead) return false;
    // a door's lens is too small and too high to hit by hand, unless you jump at it
    if (f.type.still && !o.focus && !o.air) {
      g.fx.sparks(f.x, f.y + 1.5, f.z + 0.2, [0.5, 0.95, 0.95], 5, 2);
      g.fx.word('Too small', f.x, f.y + 2.1, f.z, 'dim');
      g.sound.play('shield', { x: f.x, z: f.z, gap: 0.2 });
      return false;
    }
    const mine = from === g.hero;
    const rules = DIFFICULTY[g.settings.difficulty];
    let power = dmg;
    let word = '';
    if (mine) {
      const unseen = f.mood !== 'fight' && !f.awake && !f.type.still;
      if (unseen && o.kind === 'blade') {
        power *= (STEALTH.backstab + STEALTH.backstabSkill * g.skill('sneak')) * (g.has('nightfall') ? 1.45 : 1);
        word = 'Unseen!';
        o.heavy = true;
        g.practice('sneak', 12);
        g.fx.burst('cross', f.x, f.y + f.tall * 0.55, f.z + 0.3, { s: 1.1, rate: 2.6 });
      } else if (unseen) {
        power *= 1.6;
        word = 'Unseen!';
      }
      power *= rules.deal;
      // whoever is frozen can't roll with it, and a hard blow shatters the ice
      if (f.frozenT > 0) {
        power *= 1.5;
        if (o.heavy) {
          power += 24;
          word = word || 'Shattered!';
          f.thaw();
        }
      }
    }
    // shields stop blows from the front, unless you get round them or hit hard
    if (f.type.shield && !o.pierce && !o.heavy && !word && !f.striking && f.stunT <= 0) {
      const facing = f.dir.x * (from.x - f.x) + f.dir.z * (from.z - f.z);
      if (facing > 0) {
        power *= 0.25;
        g.sound.play('shield', { x: f.x, z: f.z });
        g.fx.sparks(f.x + f.face * 0.5, f.y + 0.9, f.z + 0.2, [1, 0.9, 0.6], 6, 2.4);
        g.fx.word('Blocked', f.x, f.y + f.tall, f.z, 'dim');
        g.tips.show('shield');
        f.hurt(power, from, { ...o, quiet: true });
        return true;
      }
    }
    const real = Math.max(1, Math.round(power));
    f.hurt(real, from, o);
    const y = f.y + f.tall * 0.55;
    if (!o.noFx) {
      const look = f.type.kind === 'machine' ? 'hitblue' : 'hit';
      g.fx.burst(o.kind === 'shot' ? 'hitblue' : look, f.x, y, f.z + 0.25, { s: o.heavy ? 1.15 : 0.8, rate: 2.5 });
      if (g.state.built.blade2 && o.kind === 'blade' && mine) g.fx.sparks(f.x, y, f.z, [1, 0.55, 0.2], 6, 3);
    }
    if (o.kind === 'blade') g.sound.any(o.heavy ? ['cut3'] : ['cut1', 'cut2'], { x: f.x, z: f.z });
    g.fx.word(word ? `${word} ${real}` : `${real}`, f.x, f.y + f.tall, f.z, word || o.heavy ? 'big' : '');
    if (mine) {
      g.lastFight = 0;
      if (o.kind === 'blade') g.practice('blade', 2.2);
      if (o.kind === 'shot') g.practice('pistol', 2.6);
      if (f.dead) {
        if (o.kind === 'blade' && g.has('thirsty')) g.hero.healing += 10;
        if (o.kind === 'blade') g.practice('blade', 4);
        else g.practice('pistol', 4);
      }
    }
    return true;
  }

  // ------------------------------------------------------------- your pistol
  fire(who, foe, o) {
    const g = this.g;
    const x = who.x + who.face * 0.75;
    const y = who.y + 1.05;
    let dx = who.dir.x;
    let dz = who.dir.z;
    let dy = 0;
    if (foe && !foe.dead) {
      const l = dist({ x, z: who.z }, foe) || 1;
      dx = (foe.x - x) / l;
      dz = (foe.z - who.z) / l;
      dy = (foe.y + foe.tall * 0.55 - y) / l;
    }
    this.shots.push({
      x, y, z: who.z, dx, dy, dz, v: 19, life: 0.75, r: 0.2, mine: true, frame: 'bolt', col: [0.55, 1, 0.95],
      kind: 'shot', pierce: !!g.state.built.coil2, seen: new Set(), from: who, ...o,
    });
    g.sound.play('shot', { rate: 1 });
    g.fx.light(x, y, who.z, [0.5, 1, 0.95], 5, 0.14, 1.8);
    g.fx.sparks(x, y, who.z, [0.6, 1, 0.95], 5, 2);
    who.push(-dx, -dz, 1.6);
    g.noise(who.x, who.z, 9, 1);
    g.shake(0.06);
    g.buzz(8);
  }

  // ------------------------------------------------------------- a foe's blow lands
  // test: does it reach this target
  foeHit(f, test, dmg, o = {}) {
    const g = this.g;
    let any = false;
    for (const t of [g.hero, ...g.friends]) {
      if (t.dead || t.down || !test(t)) continue;
      // most blows are low: jump, or be somewhere higher. any: light from the sky, and the like
      const up = t.y - f.y;
      if (!o.any && (up > (t.air ? 0.95 : 1.5) || up < -1.8)) {
        if (t === g.hero && t.air && up < 3) t.overIt();
        continue;
      }
      const weak = f.weakT > 0 ? 0.5 : 1;
      if (t.hurt(dmg * weak, f, o)) any = true;
    }
    return any;
  }

  shotFrom(f, target, o) {
    const x = f.x + f.face * 0.5;
    const y = f.y + f.tall * 0.55;
    let { dx, dz } = o;
    const l = dist({ x, z: f.z }, target) || 1;
    if (dx === undefined) {
      dx = (target.x - x) / l;
      dz = (target.z - f.z) / l;
    }
    // up at a roof, or down from one
    const dy = o.wave ? 0 : clamp((this.g.footing(target) + 0.8 - y) / Math.max(l, 1.5), -1.4, 1.4);
    this.shots.push({ x, y, z: f.z, v: 10, life: 1.4, r: 0.22, frame: 'arrowshot', col: [1, 1, 1], kind: 'arrow', from: f, ...o, dx, dy, dz });
  }

  // ------------------------------------------------------------- thrown at the ground
  toss(who, x, z, kind, y, o = {}) {
    const l = Math.hypot(x - who.x, z - who.z);
    const y1 = y ?? this.g.world.floor(x, z, who.y + 1);
    this.blasts.push({ x0: who.x, z0: who.z, y0: who.y + 1.2, x, y: y1, z, t: 0, time: 0.3 + l * 0.05, kind, from: who, ...o });
    this.g.sound.play('dodge', { rate: 1.3 });
  }

  // a stone thrown at someone out of reach
  rock(b) {
    const g = this.g;
    g.fx.sparks(b.x, b.y + 0.2, b.z, [0.8, 0.75, 0.85], 9, 3);
    g.fx.dust(b.x, b.y, b.z, 5);
    g.sound.play('thud', { x: b.x, z: b.z, vol: 0.7, rate: 1.3 });
    const at = { x: b.x, z: b.z };
    for (const t of [g.hero, ...g.friends]) {
      if (t.dead || t.down || dist(t, at) - t.r > 0.75 || Math.abs(t.y - b.y) > 1) continue;
      t.hurt(b.dmg, at, { push: 7 });
    }
  }

  explode(x, z, r, dmg, mine = true, y = this.g.world.at(x, z)) {
    const g = this.g;
    g.fx.boom(x, z, r / 2.4, y);
    g.sound.play('boom', { x, z, gap: 0.1 });
    g.noise(x, z, 13, 1);
    g.buzz(40);
    const at = { x, z };
    for (const f of g.targets()) {
      const d = dist(at, f) - f.r;
      if (d < r && Math.abs(f.y - y) < r) this.strike(f, dmg * (1 - (d / r) * 0.45), mine ? g.hero : at, { kind: 'blast', push: 10, heavy: true, pierce: true, noFx: true });
    }
    const near = dist(at, g.hero) - 0.3;
    if (near < r * 0.8 && Math.abs(g.hero.y - y) < r * 0.8) g.hero.hurt(dmg * (mine ? 0.3 : 0.7) * (1 - (near / r) * 0.6), at, { push: 8 });
    for (const k of g.world.things) {
      if (k.kind === 'keg' && !k.gone && dist(at, k) < r + 0.3) this.keg(k, 0.16);
      if (k.kind === 'crack' && !k.gone && dist(at, k) < r + 0.6) g.uses.crumble(k);
      // the third way through a locked door
      if (k.kind === 'door' && k.locked && k.lock === 'tinker' && dist(at, k) < r) {
        g.unlock(k.id);
        g.ui.toast('That lock won’t be a problem any more.', 'i_bomb');
      }
    }
  }

  keg(k, wait = 0) {
    if (k.gone || k.lit) return;
    k.lit = true;
    this.g.later(wait, () => {
      k.gone = true;
      if (k.blockRef) k.blockRef.gone = true;
      this.g.redraw();
      this.explode(k.x, k.z, 2.8, 58, true, k.y);
    });
  }

  // ------------------------------------------------------------- every frame
  update(dt) {
    const g = this.g;
    for (const s of this.shots) this.fly(s, dt);
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const b of this.blasts) {
      b.t += dt / b.time;
      if (b.t < 1) continue;
      if (b.kind === 'bomb') this.explode(b.x, b.z, 2.9, 62, true, b.y);
      else if (b.kind === 'rock') this.rock(b);
      else {
        g.sound.play('lure', { x: b.x, z: b.z });
        g.fx.ring(b.x, b.z, [1, 0.85, 0.5], 0.3, 2.6, 0.7);
        g.noise(b.x, b.z, 11, 2, true);
      }
    }
    this.blasts = this.blasts.filter((b) => b.t < 1);
  }

  fly(s, dt) {
    const g = this.g;
    s.life -= dt;
    const n = Math.max(1, Math.ceil((s.v * dt) / 0.25));
    for (let i = 0; i < n && s.life > 0; i++) {
      s.x += (s.dx * s.v * dt) / n;
      s.y += ((s.dy || 0) * s.v * dt) / n;
      s.z += (s.dz * s.v * dt) / n;
      if (this.stopped(s)) {
        this.end(s, true);
        return;
      }
      if (s.mine) {
        for (const f of g.targets()) {
          if (s.seen.has(f) || Math.hypot(f.x - s.x, f.z - s.z) > f.r + s.r + 0.12) continue;
          if (s.y < f.y - 0.5 || s.y > f.y + f.tall + 0.5) continue;
          s.seen.add(f);
          this.strike(f, s.dmg, s.from, { kind: 'shot', push: 3, pierce: s.sure, ...(s.extra || {}) });
          if (!s.pierce) {
            this.end(s);
            return;
          }
        }
        for (const k of g.world.things) {
          if (k.kind === 'keg' && !k.gone && Math.hypot(k.x - s.x, k.z - s.z) < 0.55) {
            this.keg(k);
            this.end(s);
            return;
          }
        }
      } else {
        for (const t of [g.hero, ...g.friends]) {
          if (t.dead || t.down || Math.hypot(t.x - s.x, t.z - s.z) > t.r + s.r) continue;
          if (s.hit === t) continue;
          // jump over a wave, or over an arrow if you must
          if (s.wave ? t.y > s.y + 0.65 : s.y < t.y - 0.1 || s.y > t.y + 1.9) {
            if (t === g.hero && t.air) t.overIt();
            continue;
          }
          s.hit = t;
          if (t.hurt(s.dmg * (s.from.weakT > 0 ? 0.5 : 1), s, { push: s.wave ? 9 : 4 }) && !s.wave) {
            this.end(s);
            return;
          }
        }
      }
    }
    if (s.wave) {
      s.puff = (s.puff || 0) - dt;
      if (s.puff <= 0) {
        s.puff = 0.055;
        g.fx.burst('plasma', s.x, s.y + 0.55, s.z, { s: 1.5, rate: 1.7, col: s.tone, light: true });
        g.fx.sparks(s.x, s.y + 0.2, s.z, s.col, 3, 2.5);
      }
    } else if (Math.random() < 0.5) {
      g.fx.bit({ x: s.x, y: s.y, z: s.z, life: 0.2, frame: 'mote', s: 1.2, col: [...s.col, 0.7] });
    }
  }

  // has a shot run into something
  stopped(s) {
    const w = this.g.world;
    const cx = Math.floor(s.x);
    const cz = Math.floor(s.z);
    if (!w.in(cx, cz)) return true;
    const ground = w.at(s.x, s.z);
    if (s.wave) {
      // it rolls along whatever it was cast on
      const f = w.floor(s.x, s.z, s.y + 0.5);
      if (f - s.y > 0.9 || (w.tall[w.i(cx, cz)] && w.tops[w.i(cx, cz)] > s.y + 0.6)) return true;
      s.y = f + 0.1;
      return false;
    }
    if (ground > s.y + 0.25) return true;
    if (w.tall[w.i(cx, cz)] && w.tops[w.i(cx, cz)] > s.y) return true;
    const side = w.roofSide(s.x, s.z, s.y);
    if (side === -2 || (side && s.side && side !== s.side)) return true;
    s.side = side;
    return w.near(s.x, s.z).some((o) => o.tall && !o.gone && o.top > s.y && Math.hypot(o.x - s.x, o.z - s.z) < o.r * 0.8);
  }

  end(s, wall = false) {
    s.life = 0;
    if (s.wave) return;
    this.g.fx.sparks(s.x, s.y, s.z, s.col, wall ? 6 : 3, 2);
    if (s.mine && wall) this.g.noise(s.x, s.z, 5, 0.7, true);
  }

  draw(R) {
    for (const s of this.shots) {
      if (s.wave) continue;
      const rot = Math.atan2(-s.dz * 0.75, s.dx);
      if (s.ball) {
        R.glow.push(props.glow, s.x, s.y, s.z, { s: 0.95, col: [...s.col, 0.8] });
        R.cut.push(props.mote, s.x, s.y, s.z + 0.02, { s: 3.4, col: [0.9, 1, 1, 1], em: 1, noShadow: true });
      } else {
        const f = props[s.frame];
        if (s.spin) {
          R.cut.push(f, s.x, s.y, s.z, { s: 2, rot: s.life * s.spin * 3, em: 1, col: [...s.col, 1], noShadow: true });
          R.glow.push(props.glow, s.x, s.y, s.z, { s: 0.6, col: [...s.col, 0.5] });
        } else (s.mine ? R.glow : R.cut).push(f, s.x, s.y, s.z, { s: s.mine ? 1.25 : 1.4, rot, em: 1, noShadow: true });
        if (s.mine) R.glow.push(props.glow, s.x, s.y, s.z, { s: 0.8, col: [...s.col, 0.55] });
      }
    }
    for (const b of this.blasts) {
      const t = clamp(b.t, 0, 1);
      const x = b.x0 + (b.x - b.x0) * t;
      const z = b.z0 + (b.z - b.z0) * t;
      const y = b.y0 + (b.y - b.y0) * t + Math.sin(t * Math.PI) * 1.9;
      R.cut.push(props[{ bomb: 'i_bomb', rock: 'rock3' }[b.kind] || 'i_lure'], x, y, z, { s: 0.9, rot: t * 9 });
    }
  }
}
