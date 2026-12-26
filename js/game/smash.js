// Breaking things: what gives way, what flies out of it, and who minds.
// What can be broken, and how hard it is, stands in js/world/brittle.js.
import { props, meanColor } from '../engine/atlas.js';
import { clamp, dist, pickOne, rand, turn, TAU } from '../engine/math.js';
import { ITEMS } from './data.js';

const HUGE = 3; // a blow this strong breaks the tough things too
const FUSE = 0.55; // seconds before a barrel you cut goes off. time to be elsewhere
const TIDY = 100; // after so many seconds, out of sight, somebody clears up behind you
const AWAY = 27; // how far off that has to be
const LUCK = 22; // the more you find, the less there is to find, until you rest

const MINDS = {
  town: [
    'Somebody has to sweep that up. It’s me. It’s always me.', 'Do you feel better now?', 'We LIVE here, you know.',
    'That took my father a week to make.', 'Is that a sleeper custom?', 'There was nothing in it! There’s never anything in it!',
    'I’d ask you to pay for that, but look at you.', 'What did it ever do to you?',
  ],
  stair: [
    'You break it, you’ve broken it.', 'That was holding my roof up. In spirit.', 'Oh good. A critic.',
    'My cousin made that. I’ll tell him he was right about you.', 'I’m putting that on your bill. You have a bill now.',
  ],
  kid: ['Do another one!', 'Can I do one? CAN I DO ONE?', 'WOW.'],
  order: ['That is property of the Sunward Order!', 'Is there something the matter with your arms?'],
  hand: ['Sir. The FURNITURE.', 'That was two hundred years old. So was the last guest who broke one.'],
  bang: [
    'My EARS.', 'Is it the Crown? Is it happening again?', 'Everybody all right? …Somebody say something, so I know I’m not deaf.',
    'I can still see it when I close my eyes.', 'We kept that there so NOBODY would touch it.',
  ],
};
const TOGGLE = {
  1: 'Was that in the way? …Can I do one?',
  25: 'That is twenty-five things. I am keeping a list.',
  100: 'One hundred. The list is a book now.',
  250: 'Two hundred and fifty. I have run out of numbers I like.',
};

// the point of p that's closest to (x, z)
function closest(p, x, z) {
  if (p.ends) {
    const [ax, az, bx, bz] = p.ends;
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return { x: ax + dx * t, z: az + dz * t };
  }
  const a = (p.W || 0) / 2;
  const c = (p.D || 0) / 2;
  return { x: clamp(x, p.x - a, p.x + a), z: clamp(z, p.z - c, p.z + c) };
}
const thick = (p) => (p.W || p.ends ? 0.1 : p.r);

export class Smash {
  constructor(g) {
    this.g = g;
    this.clear();
  }

  // a new place: everything in it is whole
  clear() {
    this.broken = []; // pieces that are gone
    this.mown = []; // grass that is
    this.lit = []; // red barrels about to go off
    this.falling = []; // lanterns on their way down
    this.tidyT = 6;
    this.lessonT = 1;
    this.rude = 0; // things you've broken in front of your hosts
    this.saidT = 0; // nobody complains again before this
    this.toldT = 0;
  }

  // everything breakable with its edge within reach of a point
  around(x, z, reach) {
    return this.g.world.pieces.filter((p) => {
      if (p.gone || Math.abs(p.x - x) > reach + p.r + 0.2 || Math.abs(p.z - z) > reach + p.r + 0.2) return false;
      return dist(closest(p, x, z), { x, z }) - thick(p) < reach;
    });
  }

  // ------------------------------------------------------------- the ways to hit things
  // a blade going round. power: 1 for a blow, 2 for a heavy one
  sweep(who, o) {
    const aim = Math.atan2(who.dir.z, who.dir.x);
    const power = o.heavy ? 2 : 1;
    let hits = 0;
    for (const p of this.around(who.x, who.z, o.reach)) {
      // whatever you're standing on stays in one piece
      if (!this.level(p, who.y, o.high ?? 1.6) || (!p.rule.hang && who.y > p.y + p.h - 0.25)) continue;
      const c = closest(p, who.x, who.z);
      const d = dist(c, who);
      const off = Math.abs(turn(aim, Math.atan2(c.z - who.z, c.x - who.x)));
      if (off > o.arc / 2 && d > thick(p) + 0.5) continue;
      if (this.hit(p, power, who)) hits++;
    }
    this.mow(who.x, who.y, who.z, o.reach + 0.15, aim, o.arc);
    this.rustle(who.x, who.z, o.reach);
    return hits;
  }

  // all around a spot: a hard landing, a blast, the word RISE
  area(x, y, z, reach, power, from, o = {}) {
    let hits = 0;
    for (const p of this.around(x, z, reach)) {
      if (this.level(p, y, o.high ?? 1.8) && this.hit(p, power, from, o)) hits++;
    }
    this.mow(x, y, z, reach);
    return hits;
  }

  blast(x, y, z, reach) {
    this.area(x, y, z, reach + 0.2, 9, { x, z }, { blast: true, high: reach + 0.4 });
    this.g.fx.bit({ x, y: y + 0.03, z, frame: 'scorch', flat: true, kind: 'mist', em: 0, s: reach * 0.5, col: [1, 1, 1, 0.8], life: 26 });
  }

  // the word BREAK: whatever inside() says is in front of you
  shout(h, inside) {
    for (const p of this.g.world.pieces) {
      if (p.gone || !this.level(p, h.y, 3)) continue;
      const c = closest(p, h.x, h.z);
      if (inside({ x: c.x, z: c.z, y: h.y }, thick(p))) this.g.later(dist(c, h) * 0.022, () => this.hit(p, 9, h));
    }
    for (let d = 1; d < 8; d += 1.6) this.mow(h.x + h.dir.x * d, h.y, h.z + h.dir.z * d, 0.8 + d * 0.3);
  }

  // a foe's swing goes through whatever stands in the way
  blow(f, test) {
    const power = f.type.boss ? HUGE : f.type.heavy ? 2 : 1;
    for (const p of this.around(f.x, f.z, 7)) {
      if (!this.level(p, f.y, 1.6)) continue;
      const c = closest(p, f.x, f.z);
      if (test({ x: c.x, z: c.z, y: f.y, r: thick(p) })) this.hit(p, power, f);
    }
  }

  // rolling into something light. true: it gave way
  barge(who, dir) {
    let gave = false;
    for (const p of this.around(who.x, who.z, who.r + 0.28)) {
      if (!p.rule.light || !this.level(p, who.y, 0.9)) continue;
      const c = closest(p, who.x, who.z);
      const ahead = (p.x - who.x) * dir.x + (p.z - who.z) * dir.z;
      if (ahead < 0.05 && dist(c, who) > 0.05) continue;
      if (this.hit(p, 1, who, { barged: true })) gave = true;
    }
    return gave;
  }

  // someone was knocked into the furniture. it hurts both of them
  thrown(who) {
    const g = this.g;
    const speed = Math.hypot(who.kx, who.kz);
    if (speed < 5 || who.bruisedT > g.time) return;
    const at = { x: who.x + (who.kx / speed) * 0.25, z: who.z + (who.kz / speed) * 0.25 };
    for (const p of this.around(at.x, at.z, who.r + 0.15)) {
      if (p.rule.tough || p.rule.quiet || !this.level(p, who.y, 1.2)) continue;
      if (!this.hit(p, 2, who, { thrown: true })) continue;
      who.bruisedT = g.time + 0.6;
      if (who !== g.hero && who.type && !who.dead) {
        who.hurt(9, g.hero, { quiet: true });
        g.fx.word('Crash! 9', who.x, who.y + who.tall, who.z, 'big');
        if (!who.dead && !who.type.boss) who.stunT = Math.max(who.stunT, 0.9);
      }
    }
  }

  // does a shot run into something it can break
  stops(s) {
    const g = this.g;
    if (s.aim && !s.aim.gone) {
      const p = s.aim;
      const c = closest(p, s.x, s.z);
      if (dist(c, s) < thick(p) + 0.35 && s.y > p.y - 0.4 && s.y < p.y + p.h + 0.4) return this.shot(p, s);
    }
    for (const b of g.world.near(s.x, s.z)) {
      const p = b.piece;
      if (!p || p.gone || b.gone || p.rule.quiet || b.top < s.y || s.y < p.y) continue;
      if (Math.hypot(b.x - s.x, b.z - s.z) < b.r + 0.06) return this.shot(p, s);
    }
    return false;
  }

  shot(p, s) {
    this.hit(p, s.mine ? 1 : 0.5, s.from, { shot: true });
    return true;
  }

  // is it on the same floor
  level(p, y, high) {
    if (p.rule.hang) return Math.abs(p.y + 0.6 - y - 1) < 1.1;
    return p.y - y < high && y - (p.y + p.h) < 0.5;
  }

  // ------------------------------------------------------------- a blow lands
  hit(p, power, from, o = {}) {
    const g = this.g;
    if (p.gone || p.lit) return false;
    const rule = p.rule;
    const mine = from === g.hero;
    if (rule.tough && power < HUGE) {
      if (!mine || o.barged) return false;
      const c = closest(p, from.x, from.z);
      g.sound.play('shield', { x: c.x, z: c.z, gap: 0.12, rate: 0.7, vol: 0.6 });
      g.fx.sparks(c.x, from.y + 0.9, c.z, [1, 0.9, 0.7], 5, 2.4);
      if (this.toldT < g.time) g.fx.word('Too solid', c.x, from.y + 1.9, c.z, 'dim');
      this.toldT = g.time + 5;
      return false;
    }
    if (rule.fire) {
      p.by = from;
      this.light(p, o.blast ? rand(0.12, 0.24) : o.shot ? 0.05 : FUSE);
      return true;
    }
    p.hurt += power;
    if (p.hurt < (rule.hits || 1)) this.dent(p, from);
    else this.shatter(p, from, o);
    return true;
  }

  // not yet, but it felt that
  dent(p, from) {
    const g = this.g;
    const c = closest(p, from.x, from.z);
    g.sound.play('knock', { x: c.x, z: c.z, rate: rand(0.88, 1.1) });
    g.fx.dust(c.x, p.y + 0.5, c.z, 2, p.rule.dust || undefined);
    this.chips(p, 0.3, c, from);
  }

  // ------------------------------------------------------------- it breaks
  shatter(p, from, o = {}) {
    const g = this.g;
    const rule = p.rule;
    const mine = from === g.hero;
    g.world.takeAway(p);
    g.R.showPiece(p, false);
    p.t = g.time;
    this.broken.push(p);
    this.chips(p, 1, p, from, o);
    g.sound.play(pickOne(rule.sound), { x: p.x, z: p.z, rate: rand(0.9, 1.12), gap: 0.03 });
    if (!rule.quiet) {
      g.noise(p.x, p.z, 7.5, 0.75, !mine);
      g.shake(rule.tough ? 0.3 : 0.07 + p.r * 0.05);
      if (mine) g.buzz(rule.tough ? 30 : 12);
    }
    this.comeDown(p);
    this.unread(p, true);
    if (rule.hang) this.drop(p, from);
    if (p.thing) this.spill(p, from);
    else if (mine) this.find(rule.loot, p);
    // whatever was standing on it follows
    for (const q of g.world.pieces) if (q.on === p && !q.gone) g.later(0.12, () => !q.gone && this.shatter(q, from, o));
    if (!mine || rule.quiet) return;
    this.count();
    this.minded(p);
  }

  // the bits of it, flying. k: how much of it
  chips(p, k, at, from, o = {}) {
    const g = this.g;
    const rule = p.rule;
    const floor = g.world.floor(p.x, p.z, p.y + 0.3) + 0.05;
    const dx = from ? p.x - from.x : 0;
    const dz = from ? p.z - from.z : 0;
    const l = Math.hypot(dx, dz) || 1;
    const shove = o.blast ? 4 : o.thrown ? 2.6 : 1.7;
    const tint = p.tint || rule.tint || (p.frame && /^(bush|pinkbush|rock)/.test(p.frame) ? meanColor(p.frame) : null);
    const size = (rule.few || 1) * clamp(0.8 + p.r * 0.35, 0.8, 1.7) * k;
    const W = k < 1 ? 0.3 : p.W || (p.ends ? p.r * 1.4 : p.r * 1.3);
    const D = k < 1 ? 0.2 : p.D || p.r;
    for (const [frame, n, s = 1] of rule.bits) {
      for (let i = 0; i < Math.max(1, Math.round(n * size)); i++) {
        const a = rand(0, TAU);
        const v = rand(0.5, 3);
        const leaf = rule.quiet;
        g.fx.bit({
          x: at.x + rand(-0.5, 0.5) * W, y: p.y + rand(0.15, 1) * (k < 1 ? 0.8 : p.h), z: at.z + rand(-0.5, 0.5) * D,
          vx: Math.cos(a) * v + (dx / l) * shove, vz: Math.sin(a) * v * 0.7 + (dz / l) * shove * 0.8, vy: rand(1.2, 4.6) * (o.up || 1) + (o.blast ? 2 : 0),
          fall: leaf ? 5 : 15, drag: leaf ? 1.6 : 0, spin: rand(-13, 13), rot: rand(0, TAU), life: rand(1.5, 3), late: true, floor,
          frame, s: s * rand(0.8, 1.15), kind: 'cut', em: 0, col: tinted(frame, tint),
        });
      }
    }
    if (rule.dust) g.fx.dust(at.x, p.y + 0.2, at.z, Math.round((3 + (rule.puff || p.r * 4)) * k), rule.dust);
  }

  // who and what stood on it, comes down with it
  comeDown(p) {
    const g = this.g;
    const w = g.world;
    const over = (e) => dist(closest(p, e.x, e.z), e) < thick(p) + 0.6 && e.y > p.y + 0.25;
    for (const e of [g.hero, ...g.friends, ...g.foes]) {
      if (e.dead || e.air || e.arc || !over(e)) continue;
      if (e.y - w.floor(e.x, e.z, e.y) > 0.25) Object.assign(e, { air: true, vy: 0, fellFrom: e.y });
    }
    for (const t of w.things) {
      if (t.gone || !/^(splinter|item|bag|book|letter)$/.test(t.kind) || !over(t) || t.y > p.y + p.h + 2.4) continue;
      const lift = t.kind === 'splinter' ? 1 : 0;
      t.y = w.floor(t.x, t.z, t.y - lift + 0.1) + lift;
    }
  }

  // nobody can read a sign in this state
  unread(p, gone) {
    if (p.kind !== 'sign' && p.kind !== 'stool') return;
    for (const t of this.g.world.things) if (/^(sign|look)$/.test(t.kind) && dist(t, p) < 0.35) t.gone = gone;
  }

  // ------------------------------------------------------------- red barrels
  light(p, wait) {
    if (p.lit || p.gone) return;
    p.lit = this.g.time + wait;
    this.lit.push(p);
    if (wait > 0.3) this.g.sound.play('fuse', { x: p.x, z: p.z });
  }

  goOff(p) {
    const g = this.g;
    g.world.takeAway(p);
    g.R.showPiece(p, false);
    p.t = g.time;
    this.broken.push(p);
    this.chips(p, 1, p, null, { blast: true });
    this.comeDown(p);
    g.combat.explode(p.x, p.z, 2.9, 58, true, p.y);
    this.count();
    if (p.by === g.hero) g.later(0.8, () => this.minded(p, MINDS.bang));
  }

  // ------------------------------------------------------------- lanterns
  drop(p, from) {
    this.falling.push({ x: p.x, y: p.y, z: p.z, vy: 0, frame: p.frame, from });
  }

  // it bursts, and whoever is under it knows about it
  flare(q) {
    const g = this.g;
    g.fx.burst('boom', q.x, q.y + 0.6, q.z + 0.2, { s: 1, rate: 1.7 });
    g.fx.light(q.x, q.y + 0.6, q.z, [1, 0.55, 0.3], 6, 0.9, 2.2);
    g.fx.sparks(q.x, q.y + 0.3, q.z, [1, 0.65, 0.3], 14, 4);
    g.fx.ringAt(q.x, q.y, q.z, [1, 0.6, 0.35], 0.3, 1.9, 0.35);
    g.sound.play('blast', { x: q.x, z: q.z, vol: 0.7, rate: 1.25 });
    g.noise(q.x, q.z, 9, 1, true);
    for (const f of g.targets()) {
      if (dist(f, q) - f.r > 1.5 || Math.abs(f.y - q.y) > 1.6) continue;
      g.combat.strike(f, 34, g.hero, { kind: 'blast', push: 6, heavy: true, pierce: true });
    }
    this.area(q.x, q.y, q.z, 1.3, 2, g.hero, { blast: true });
  }

  // ------------------------------------------------------------- grass
  mow(x, y, z, reach, aim = 0, arc = 7) {
    const g = this.g;
    const w = g.world;
    let n = 0;
    for (let bz = (Math.floor(z - reach) >> 2); bz <= (Math.floor(z + reach) >> 2); bz++) {
      for (let bx = (Math.floor(x - reach) >> 2); bx <= (Math.floor(x + reach) >> 2); bx++) {
        for (const d of w.grass.get(bz * 512 + bx) || []) {
          if (d.gone || Math.hypot(d.x - x, d.z - z) > reach) continue;
          if (arc < 6 && Math.abs(turn(aim, Math.atan2(d.z - z, d.x - x))) > arc / 2) continue;
          const at = w.at(d.x, d.z);
          if (Math.abs(at - y) > 0.9) continue;
          d.gone = true;
          d.t = g.time;
          this.mown.push(d);
          g.R.showSprite(d, false);
          if (++n < 14) this.clippings(d, at);
          if (Math.random() < 0.025) this.find('b_grass', { x: d.x, y: at, z: d.z, h: 0.4 });
        }
      }
    }
    if (n) g.sound.any(['snip1', 'snip2'], { x, z, gap: 0.05, rate: rand(0.9, 1.15) });
  }

  clippings(d, y) {
    const col = [...meanColor(d.frame).map((v) => Math.min(1, v * 1.25)), 1];
    for (let i = 0; i < 3; i++) {
      this.g.fx.bit({
        x: d.x + rand(-0.15, 0.15), y: y + rand(0.1, 0.5), z: d.z, vx: rand(-1.8, 1.8), vy: rand(0.8, 2.6), vz: rand(-1, 1),
        fall: 5, drag: 1.6, spin: rand(-9, 9), life: rand(0.6, 1.2), late: true, floor: y + 0.03,
        frame: `leaf${Math.floor(rand(0, 4))}`, s: rand(0.7, 1.1), kind: 'cut', em: 0, col,
      });
    }
  }

  // a blow against a tree brings leaves down
  rustle(x, z, reach) {
    const g = this.g;
    const o = g.world.near(x, z).find((b) => b.leaves && Math.hypot(b.x - x, b.z - z) - b.r < reach);
    if (!o || o.shookT > g.time) return;
    o.shookT = g.time + 0.4;
    for (let i = 0; i < 9; i++) {
      g.fx.bit({
        x: o.x + rand(-1.3, 1.3), y: o.top + rand(-1.4, 0.4), z: o.z + 0.3, vx: rand(-0.6, 0.6), vy: rand(-0.4, 0.6), fall: 1.6, drag: 0.8, spin: rand(-4, 4),
        life: rand(1.4, 2.6), frame: `leaf${i % 4}`, s: rand(0.9, 1.3), kind: 'cut', em: 0, col: [...o.leaves, 1], floor: o.top - o.h + 0.03,
      });
    }
    g.sound.play('knock', { x: o.x, z: o.z, vol: 0.5, rate: 0.8 });
  }

  // ------------------------------------------------------------- what was in it
  find(table, at) {
    const g = this.g;
    const s = g.state;
    if (!table || g.place === 'range') return;
    if (Math.random() < (s.finds || 0) / LUCK) return;
    const loot = g.roll(table);
    if (!loot.length) return;
    s.finds = (s.finds || 0) + 1;
    this.pop(loot[0][0], at);
    g.collect(loot);
  }

  // a crate you could have searched
  spill(p, from) {
    const g = this.g;
    const t = p.thing;
    t.gone = true;
    g.redraw();
    if (t.empty || from !== g.hero) return;
    // if somebody saw you do it, they'll put it back together, and the lid on tighter
    if (t.owner && !g.uses.steal(t)) {
      this.saidT = g.time + 6; // one telling-off at a time
      return;
    }
    t.empty = true;
    g.state.opened[t.id] = true;
    const loot = g.roll(t.loot);
    if (loot.length) this.pop(loot[0][0], p);
    g.collect(loot);
    if (g.place !== 'range') g.save();
  }

  // a glimpse of it, on its way to your pocket
  pop(item, at) {
    const h = this.g.hero;
    const frame = item === 'chips' ? 'i_chips' : `i_${ITEMS[item]?.icon}`;
    if (!props[frame]) return;
    const time = 0.55;
    this.g.fx.bit({
      x: at.x, y: at.y + 0.5, z: at.z + 0.1, vx: (h.x - at.x) / time, vz: (h.z - at.z) / time, vy: 4.4 + (h.y - at.y), fall: 13,
      life: time, frame, s: 0.7, kind: 'cut', em: 0.4, col: [1, 1, 1, 1],
    });
  }

  // ------------------------------------------------------------- who minds
  count() {
    const g = this.g;
    const s = g.state.stats;
    s.smashed = (s.smashed || 0) + 1;
    const line = TOGGLE[s.smashed];
    if (line && g.place !== 'range' && g.state.friends.includes('toggle') && !g.fighting) g.later(0.9, () => g.mode === 'play' && g.ui.say('Toggle', line, 3.4));
  }

  minded(p, words) {
    const g = this.g;
    if (g.fighting || g.place === 'range' || this.saidT > g.time) return;
    // guards of a place that isn't yours
    const eyes = (e, far) => !e.dead && dist(e, p) < far && g.sees(e, g.hero);
    const guard = g.foes.find((f) => (f.faction === 'order' || f.faction === 'hand') && !f.asleep && f.stunT <= 0 && !(f.frozenT > 0) && f.mood !== 'fight' && !g.hostile(f) && eyes(f, 9));
    if (guard) {
      this.saidT = g.time + 5;
      guard.lookAt(g.hero);
      const lines = MINDS[guard.faction];
      g.ui.say(guard.name, lines[Math.min(this.rude, lines.length - 1)], 2.8);
      this.rude++;
      // at a party, once is an accident. twice is an opinion
      if (guard.faction === 'hand' && g.guest() && this.rude > 1) {
        g.blown = true;
        g.ui.toast('So much for your manners. You’re not a guest any more.', 'i_mask');
      }
      return;
    }
    // everybody else only has to hear it
    const who = g.people.filter((q) => dist(q, p) < 9 && Math.abs(q.y - p.y) < 3).sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (!who) return;
    this.saidT = g.time + 9;
    who.lookAt(g.hero);
    const lines = who.thing.unit === 'kid' ? MINDS.kid : words || MINDS[g.place === 'reach' ? 'town' : 'stair'];
    g.ui.say(g.story.nameOf(who.id), pickOne(lines), 2.8);
  }

  // ------------------------------------------------------------- putting things back
  // all: everything, wherever you are
  tidy(all = false) {
    const g = this.g;
    const h = g.hero;
    const w = g.world;
    const old = (o) => all || (g.time - o.t > TIDY && Math.hypot(o.x - h.x, o.z - h.z) > AWAY);
    const inTheWay = (p) => [h, ...g.friends, ...g.foes, ...g.people].some((e) => !e.dead && dist(closest(p, e.x, e.z), e) < thick(p) + e.r + 0.1 && Math.abs(e.y - p.y) < 2.2);
    const back = this.broken.filter((p) => old(p) && !(p.on && p.on.gone) && !inTheWay(p));
    for (const p of back) {
      w.putBack(p);
      this.unread(p, false);
      g.R.showPiece(p, true);
      if (p.thing) {
        p.thing.gone = false;
        g.redraw();
      }
    }
    if (back.length) this.broken = this.broken.filter((p) => p.gone);
    for (const d of this.mown) {
      if (!old(d)) continue;
      d.gone = false;
      g.R.showSprite(d, true);
    }
    this.mown = this.mown.filter((d) => d.gone);
    // the crate on top can go back once the one below has
    if (all && back.length) this.tidy(true);
  }

  // ------------------------------------------------------------- finding something to aim at
  // the best thing to hit when there's nobody to hit: red barrels first, and what's ahead of you
  pick(who, range, input, wide, high = 1.6) {
    const steer = input && input.push > 0.25;
    const want = steer ? Math.atan2(input.z, input.x) : Math.atan2(who.dir.z, who.dir.x);
    let best = null;
    let score = 1e9;
    for (const p of this.around(who.x, who.z, range)) {
      if (p.rule.quiet || p.rule.tough || p.lit) continue;
      const up = p.y + p.h / 2 - who.y - 1;
      if (Math.abs(up) > high) continue;
      const c = closest(p, who.x, who.z);
      const d = dist(c, who);
      const off = Math.abs(turn(want, Math.atan2(c.z - who.z, c.x - who.x)));
      if (off > wide) continue;
      const v = d * 0.5 + off * 4 - (p.rule.fire ? 2.5 : 0) + (p.rule.hang ? 1 : 0);
      if (v < score && this.inSight(who, p, c, d)) {
        score = v;
        best = p;
      }
    }
    return best;
  }

  inSight(who, p, c = closest(p, who.x, who.z), d = dist(c, who)) {
    const k = clamp((d - thick(p) - 0.3) / (d || 1), 0, 1);
    return this.g.world.sees(who.x, who.z, who.x + (c.x - who.x) * k, who.z + (c.z - who.z) * k, who.y, p.y + p.h / 2 - 1);
  }

  // what a shot needs to know to fly there
  target(p, from) {
    const c = closest(p, from.x, from.z);
    return { x: c.x, z: c.z, y: p.y, tall: p.h * 0.95, dead: false, piece: p };
  }

  // red barrels and lanterns you could pick out with time standing still. next to a foe first
  marks(range) {
    const g = this.g;
    const h = g.hero;
    const foes = g.foes.filter((f) => !f.dead);
    const near = (p) => Math.min(9, ...foes.map((f) => dist(f, p)));
    return this.around(h.x, h.z, range)
      .filter((p) => (p.rule.fire || p.rule.hang) && !p.lit && this.inSight(h, p) && (p.rule.fire || near(p) < 2.6))
      .sort((a, b) => near(a) + dist(a, h) * 0.2 - near(b) - dist(b, h) * 0.2)
      .slice(0, 4)
      .map((p) => new Mark(p));
  }

  // the first crate you come near, and the first red barrel
  lesson() {
    const g = this.g;
    const seen = g.state.tips;
    if ((seen.smash && seen.keg) || g.place === 'range') return;
    for (const p of this.around(g.hero.x, g.hero.z, 4.2)) {
      if (p.rule.fire) g.tips.show('keg');
      else if (!g.fighting && g.state.time > 45 && dist(p, g.hero) < 2.4 && /^(crate|barrel|pot|vase)$/.test(p.kind)) g.tips.show('smash');
    }
  }

  // ------------------------------------------------------------- every frame
  update(dt) {
    const g = this.g;
    this.lessonT -= dt;
    if (this.lessonT < 0) {
      this.lessonT = 0.5;
      this.lesson();
    }
    const now = this.lit.filter((p) => p.lit <= g.time);
    if (now.length) {
      this.lit = this.lit.filter((p) => p.lit > g.time);
      for (const p of now) if (!p.gone) this.goOff(p);
    }
    for (const p of this.lit) {
      if (Math.random() < dt * 40) g.fx.sparks(p.x, p.y + p.h + 0.05, p.z, [1, 0.75, 0.35], 1, 2.2);
    }
    for (const q of this.falling) {
      q.vy -= 22 * dt;
      q.y += q.vy * dt;
      const f = g.world.floor(q.x, q.z, q.y + 1);
      const on = g.foes.find((e) => !e.dead && dist(e, q) < e.r + 0.35 && q.y < e.y + e.tall && q.y > e.y);
      if (q.y > f && !on) continue;
      q.y = f;
      q.down = true;
      this.flare(q);
    }
    this.falling = this.falling.filter((q) => !q.down);
    this.tidyT -= dt;
    if (this.tidyT < 0) {
      this.tidyT = 6;
      if (!g.fighting) this.tidy();
    }
  }

  draw(R) {
    const t = this.g.time;
    const aimed = this.g.aim.on && this.g.aim.target?.piece;
    if (aimed) R.mist.push(props.ring, aimed.x, aimed.y + aimed.h / 2, aimed.z + 0.5, { s: 0.92 + Math.sin(t * 6) * 0.05, em: 1, col: [0.5, 1, 0.95, 0.9] });
    for (const p of this.lit) {
      const k = clamp(1 - (p.lit - t) / FUSE, 0, 1);
      const on = Math.sin(t * (18 + k * 40)) > 0 ? 1 : 0.35;
      R.glow.push(props.glow, p.x, p.y + 0.5, p.z + 0.45, { s: 1.8 + k * 1.2, col: [1, 0.4, 0.2, 0.75 * on] });
    }
    for (const q of this.falling) R.cut.push(props[q.frame], q.x, q.y, q.z, { s: 0.9, em: 0.7 });
  }
}

// leaves are white and take any color. wood, straw and iron keep their own
function tinted(frame, tint) {
  if (!tint || /^(wood|straw|hoop|page)/.test(frame)) return [1, 1, 1, 1];
  const k = rand(0.85, 1.12);
  // cloth has a pale side
  const pale = frame === 'rag1' ? 0.6 : 0;
  return [...tint.map((v) => (v + (1 - v) * pale) * k), 1];
}

// a barrel or a lantern, dressed up so that Focus can take aim at it
class Mark {
  constructor(p) {
    this.piece = p;
    this.kind = 'piece';
    this.name = p.rule.fire ? 'Red barrel' : 'Lantern';
    this.type = { still: true, kind: 'thing', r: p.r };
    Object.assign(this, { x: p.x, y: p.y, z: p.z, r: p.r, tall: p.h, hp: 1, maxHp: 1, mood: 'calm', stunT: 0 });
  }

  get dead() {
    return this.piece.gone || !!this.piece.lit;
  }

  hears() {}
}
