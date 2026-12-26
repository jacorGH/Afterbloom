// The Words of the Crown. Four words held a city up in the sky. Each fallen piece still knows one.
// One breath does for all of them: say a word, then wait until it comes back.
import { MOVE } from '../config.js';
import { WORDS, WORD_COST } from './data.js';
import { props } from '../engine/atlas.js';
import { clamp, dist, lerp, turn } from '../engine/math.js';
import { WATER } from '../world/world.js';

export class Words {
  constructor(g) {
    this.g = g;
    this.rest = 0; // seconds until you have breath for another
    this.total = 1;
    this.quiet = 0; // seconds of silence left
    this.floes = [];
    this.flying = []; // things on their way to your hand
    this.warm = []; // air you've warmed
    this.said = null; // the word hanging in the air
    this.lookT = 0;
  }

  clear() {
    this.floes = [];
    this.flying = [];
    this.warm = [];
    this.said = null;
    this.target = null;
    this.endQuiet(true);
  }

  // ------------------------------------------------------------- what you know
  get known() {
    return Object.keys(WORDS).filter((w) => this.level(w));
  }

  level(id) {
    return this.g.state.words[id] || 0;
  }

  get current() {
    const s = this.g.state;
    return s.words[s.word] ? s.word : this.known[0];
  }

  learn(id) {
    const s = this.g.state;
    if (s.words[id]) return;
    s.words[id] = 1;
    s.word = id;
    this.rest = 0;
    this.g.practice('talk', 10);
    this.g.save();
  }

  // splinters make a word carry further
  cost(id) {
    return WORD_COST[this.level(id)] || 0;
  }

  deepen(id) {
    const s = this.g.state;
    const c = this.cost(id);
    if (!c || s.splinters < c) return false;
    s.splinters -= c;
    s.words[id]++;
    this.g.sound.play('levelup');
    this.g.save();
    return true;
  }

  // ------------------------------------------------------------- saying one
  speak(id = this.current, free = false) {
    const g = this.g;
    const h = g.hero;
    if (!id || !this.level(id) || g.mode !== 'play' || h.dead || g.aim.firing || h.arc) return false;
    // in the ice there's only one word that helps, and it always comes
    if (h.frozenT > 0) {
      if (!this.level('break')) return false;
      id = 'break';
      free = true;
      h.thaw();
    }
    if (this.rest > 0 && !free) {
      g.sound.play('empty', { gap: 0.3 });
      return false;
    }
    const n = this.level(id);
    g.state.word = id;
    const cost = this[id](n);
    if (cost === false) return false;
    this.rest = this.total = (cost ?? WORDS[id].rest[n - 1]) * (g.cheat ? 0.2 : 1);
    this.cry(id);
    if (id !== 'hush') {
      this.endQuiet();
      g.noise(h.x, h.z, 9, 0.9);
    }
    g.buzz(35);
    g.practice('talk', 1.5);
    return true;
  }

  // the word itself, written on the air
  cry(id, who = this.g.hero, col = WORDS[id].col) {
    const g = this.g;
    this.said = { text: WORDS[id].name.toUpperCase(), who, t: 0, life: 1.25, col, x: who.x, y: who.y, z: who.z };
    g.sound.play(`word_${id}`);
    g.fx.light(who.x, who.y + 1.4, who.z, col, 8, 0.5, 2.2);
  }

  // ------------------------------------------------------------- RISE
  rise(n) {
    const g = this.g;
    const h = g.hero;
    const legs = h.legs;
    const high = [7, 9, 11.5][n - 1];
    const reach = [2.4, 3, 4.4][n - 1];
    this.lift(h, reach, 8.5 + n * 1.2, 5 * n);
    g.smash.area(h.x, h.y, h.z, reach * 0.8, 2, h, { up: 2.2 });
    if (n > 1) this.air(h.x, h.z, h.y + high + 2.5, n > 2 ? 10 : 7);
    legs.reset();
    h.acting = h.clip = null;
    h.dodgeT = 0;
    legs.leave(Math.sqrt(2 * MOVE.gravity * high));
    g.fx.burst('tornado', h.x, h.y + 1.6, h.z + 0.1, { s: 1.5 + n * 0.2, rate: 2.4 });
    g.fx.ringAt(h.x, h.y, h.z, [0.7, 1, 0.95], 0.4, reach, 0.4);
    g.fx.dust(h.x, h.y, h.z, 12);
    g.shake(0.25);
    g.tips.show('glide');
    return undefined;
  }

  // tosses everyone near a spot
  lift(at, reach, vy, dmg) {
    const g = this.g;
    for (const f of g.targets()) {
      if (f.type.still || dist(at, f) - f.r > reach || Math.abs(f.y - at.y) > 1.8) continue;
      f.hurt(dmg, at, { quiet: true });
      if (f.dead) continue;
      f.stop();
      if (f.type.boss) {
        f.stunT = Math.max(f.stunT, 0.7);
        continue;
      }
      Object.assign(f, { air: true, vy: vy * (f.type.heavy ? 0.75 : 1), fellFrom: f.y, stunT: 1.7 });
    }
  }

  air(x, z, top, sec) {
    const d = { x, z, r: 1.8, top };
    this.g.world.drafts.push(d);
    this.warm.push({ d, t: sec });
  }

  // ------------------------------------------------------------- HOLD
  hold(n) {
    const g = this.g;
    const h = g.hero;
    const reach = [5.5, 7, 8.5][n - 1];
    const time = [3.6, 5, 6.5][n - 1];
    for (const f of g.targets()) {
      if (f.type.still || dist(h, f) - f.r > reach || Math.abs(f.y - h.y) > 5) continue;
      if (f.mood !== 'fight') f.alarm();
      f.freeze(f.type.boss ? time * 0.4 : time);
    }
    for (const s of g.combat.shots) {
      if (s.mine || Math.hypot(s.x - h.x, s.z - h.z) > reach) continue;
      g.fx.sparks(s.x, s.y, s.z, [0.75, 0.92, 1], 6, 2);
      s.life = 0;
    }
    this.freezeWater(h, 4 + n * 2);
    const side = h.dir.x < -0.2 ? -1 : 1;
    g.fx.burst('dragonseal', h.x + h.dir.x * 1.5, h.y + 1.9, h.z + h.dir.z * 0.8 + 0.2, { s: 0.95, rate: 2.3, flip: side < 0, em: 0.8 });
    g.fx.ringAt(h.x, h.y, h.z, [0.6, 0.85, 1], 0.5, reach, 0.5);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      g.fx.bit({ x: h.x, y: h.y + 0.6, z: h.z, vx: Math.cos(a) * reach * 1.7, vz: Math.sin(a) * reach * 1.5, vy: 0.6, drag: 2.4, life: 0.8, frame: 'twinkle', s: 1, col: [0.8, 0.94, 1, 1] });
    }
    g.shake(0.3);
    return undefined;
  }

  // deep water ahead of you turns into something to stand on
  freezeWater(h, far) {
    const g = this.g;
    const w = g.world;
    if (!w.def.water) return;
    for (let k = 0; k * 2.3 < far; k++) {
      const x = h.x + h.dir.x * k * 2.3;
      const z = h.z + h.dir.z * k * 2.3;
      if (!w.deepAt(x, z) || this.floes.some((f) => Math.hypot(f.x - x, f.z - z) < 0.9)) continue;
      const r = 1.9;
      const deck = w.deck(x, WATER + 0.03, z, r * 2, r * 2, { round: true });
      this.floes.push({ x, z, r, deck, t: 0, life: 16 });
      g.fx.ringAt(x, WATER, z, [0.8, 0.95, 1], 0.4, r, 0.4);
    }
    if (w.deepAt(h.x, h.z) && h.y < WATER) {
      h.y = WATER + 0.05;
      h.legs.wet = false;
    }
  }

  // ------------------------------------------------------------- COME
  // light things come to you. you go to heavy ones
  come(n) {
    const g = this.g;
    const h = g.hero;
    const t = this.find(n);
    if (!t) {
      g.ui.toast('Nothing near enough to call.', 'pk_come');
      g.sound.play('ui_error', { gap: 0.4 });
      return false;
    }
    this.line = { t: 0, life: 0.35, to: t };
    if (t.foe) return this.callFoe(t.foe, n);
    if (t.thing) {
      this.flying.push({ thing: t.thing, x: t.thing.x, y: t.thing.y, z: t.thing.z, t: 0 });
      t.thing.called = true;
      return 0.8;
    }
    this.flyTo(t.x, t.y, t.z, () => {
      if (!t.hang) {
        g.fx.dust(h.x, h.y, h.z, 4);
        return;
      }
      // off a hanging lantern you swing up and on
      h.legs.leave(8.8);
      h.legs.vx = h.dir.x * 6;
      h.legs.vz = h.dir.z * 6;
      t.hook.sway = 1;
    });
    // a lantern gives you your breath back before you've finished swinging
    return (t.hang ? [0.9, 0.7, 0.45] : [1.8, 1.2, 0.7])[n - 1];
  }

  flyTo(x, y, z, then) {
    const h = this.g.hero;
    h.legs.reset();
    h.acting = h.clip = null;
    h.dodgeT = 0;
    h.safe = Math.max(h.safe, 0.4);
    const d = Math.hypot(x - h.x, y - h.y, z - h.z);
    h.leapTo(x, y, z, { time: clamp(d / 26, 0.16, 0.6), high: 0.35 + d * 0.03, then });
  }

  callFoe(f, n) {
    const g = this.g;
    const h = g.hero;
    if (f.mood !== 'fight') f.alarm();
    f.stop();
    if (!f.type.heavy && !f.type.boss) {
      const l = dist(h, f) || 1;
      const x = h.x + ((f.x - h.x) / l) * 1.25;
      const z = h.z + ((f.z - h.z) / l) * 1.25;
      const y = g.world.floor(x, z, g.footing(h) + 0.4);
      f.leapTo(x, y, z, { time: 0.28, high: 0.7, then: () => {
        f.stunT = Math.max(f.stunT, 1 + n * 0.25);
        g.fx.dust(f.x, f.y, f.z, 3);
      } });
      return undefined;
    }
    const l = dist(h, f) || 1;
    const x = f.x + ((h.x - f.x) / l) * (f.r + 0.9);
    const z = f.z + ((h.z - f.z) / l) * (f.r + 0.9);
    this.flyTo(x, g.world.floor(x, z, f.y + 0.4), z, () => {
      h.lookAt(f);
      g.combat.sweep(h, { reach: 2, arc: 2.6, dmg: h.bladePower * (0.9 + n * 0.3), push: 5, heavy: true });
      g.sound.any(['cut3']);
    });
    return undefined;
  }

  // the best thing to call: ahead of you first, then close by
  find(n = this.level('come')) {
    const g = this.g;
    const h = g.hero;
    const w = g.world;
    const far = [10, 13, 16][n - 1];
    const steer = g.input.push > 0.25;
    const want = steer ? Math.atan2(g.input.z, g.input.x) : Math.atan2(h.dir.z, h.dir.x);
    let best = null;
    let score = 1e9;
    const look = (x, y, z, bias, make) => {
      const d = Math.hypot(x - h.x, z - h.z);
      if (d > far || d < 1.1 || Math.abs(y - h.y) > 9) return;
      const off = Math.abs(turn(want, Math.atan2(z - h.z, x - h.x)));
      if (off > 1.25) return;
      const v = off * 6 + d * 0.32 + bias;
      if (v >= score || !w.sees(h.x, h.z, x, z, h.y, y)) return;
      score = v;
      best = make();
    };
    for (const f of g.targets()) if (!f.type.still) look(f.x, f.y, f.z, f.mood === 'fight' ? -1.2 : 0.5, () => ({ foe: f, x: f.x, y: f.y, z: f.z }));
    for (const k of w.hooks) if (!k.gone) look(k.x, k.hang ? k.y - 1.1 : k.y, k.z, -0.3, () => ({ hook: k, hang: k.hang, x: k.x, y: k.hang ? k.y - 1.3 : k.y, z: k.z }));
    for (const t of w.things) {
      if (t.gone || t.called || !(t.kind === 'splinter' || t.kind === 'bag' || (t.kind === 'item' && !t.owner))) continue;
      look(t.x, t.y - 0.8, t.z, -0.8, () => ({ thing: t, x: t.x, y: t.y, z: t.z }));
    }
    return best;
  }

  // ------------------------------------------------------------- HUSH
  hush(n) {
    const g = this.g;
    const h = g.hero;
    this.quiet = [7, 10, 14][n - 1];
    g.sound.hush(0.22);
    g.fx.burst('eclipse', h.x, h.y + 2.6, h.z + 0.1, { s: 1.1, rate: 2 });
    g.fx.ringAt(h.x, h.y, h.z, [0.55, 0.45, 0.9], 0.5, 6, 0.7);
    for (const f of g.foes) {
      if (f.dead || f.type.boss || f.mood === 'calm') continue;
      if (dist(f, h) > 2.6) f.forget();
    }
    return undefined;
  }

  endQuiet(now = false) {
    if (!this.quiet) return;
    this.quiet = 0;
    if (!now) this.g.sound.hush(1);
  }

  // ------------------------------------------------------------- BREAK
  break(n) {
    const g = this.g;
    const h = g.hero;
    const far = [7, 8.5, 10][n - 1];
    const aim = Math.atan2(h.dir.z, h.dir.x);
    const inside = (o, r = 0.4) => {
      const d = dist(h, o) - r;
      if (d > far || Math.abs((o.y ?? h.y) - h.y) > 3) return false;
      return d < 1.2 || Math.abs(turn(aim, Math.atan2(o.z - h.z, o.x - h.x))) < 0.62;
    };
    for (const f of g.targets()) {
      if (!inside(f, f.r)) continue;
      g.combat.strike(f, [48, 70, 95][n - 1], h, { kind: 'word', heavy: true, pierce: true, push: 17, focus: true });
      if (!f.dead && f.type.shield) f.stunT = Math.max(f.stunT, 1.8);
    }
    for (const s of g.combat.shots) if (!s.mine && inside(s)) s.life = 0;
    g.smash.shout(h, inside);
    for (const t of g.world.things) {
      if (t.gone) continue;
      if (t.kind === 'crack' && inside(t, 1.4)) g.uses.crumble(t);
      if (t.kind === 'door' && t.locked && t.lock === 'tinker' && inside(t, 1)) g.unlock(t.id);
    }
    for (let k = 1; k <= 4; k++) {
      const d = (k / 4) * far * 0.85;
      const x = h.x + h.dir.x * d;
      const z = h.z + h.dir.z * d;
      const y = g.world.floor(x, z, h.y + 0.5);
      g.later(k * 0.05, () => {
        g.fx.burst(k === 1 ? 'whiteboom' : 'tremor', x, y + 0.8, z, { s: 0.9 + k * 0.22, rate: k === 1 ? 1.7 : 2.6 });
        g.fx.sparks(x, y + 0.4, z, [1, 0.8, 0.5], 9, 5);
        g.fx.dust(x, y, z, 5);
      });
    }
    g.fx.ringAt(h.x, h.y, h.z, [1, 0.8, 0.5], 0.4, 4, 0.35);
    h.push(-h.dir.x, -h.dir.z, 5);
    g.shake(0.7);
    g.hitstop(0.09);
    return undefined;
  }

  // ------------------------------------------------------------- every frame
  update(dt) {
    const g = this.g;
    const h = g.hero;
    this.rest = Math.max(0, this.rest - dt);
    if (this.quiet > 0) {
      this.quiet -= dt;
      if (this.quiet <= 0) {
        this.quiet = 0.01;
        this.endQuiet();
      }
    }
    if (this.said && (this.said.t += dt) > this.said.life) this.said = null;
    if (this.line && (this.line.t += dt) > this.line.life) this.line = null;
    for (const q of this.warm) q.t -= dt;
    if (this.warm.some((q) => q.t <= 0)) {
      const gone = this.warm.filter((q) => q.t <= 0).map((q) => q.d);
      g.world.drafts = g.world.drafts.filter((d) => !gone.includes(d));
      this.warm = this.warm.filter((q) => q.t > 0);
    }
    for (const f of this.floes) {
      f.t += dt;
      if (f.t > f.life) g.world.dropDeck(f.deck);
    }
    this.floes = this.floes.filter((f) => f.t <= f.life);
    for (const q of this.flying) {
      q.t += dt * 3.4;
      const k = Math.min(1, q.t);
      Object.assign(q.thing, { x: lerp(q.x, h.x, k), y: lerp(q.y, h.y + 0.8, k) + Math.sin(k * Math.PI) * 0.8, z: lerp(q.z, h.z, k) });
      if (k < 1) continue;
      const t = q.thing;
      if (t.kind === 'splinter') g.uses.takeSplinter(t);
      else if (t.kind === 'bag') g.uses.takeBag(t);
      else g.uses.use_item(t);
    }
    this.flying = this.flying.filter((q) => q.t < 1);
    // what COME would call right now
    this.lookT -= dt;
    if (this.lookT > 0) return;
    this.lookT = 0.1;
    this.target = this.current === 'come' && this.rest < 0.4 && !g.race.on && g.mode === 'play' ? this.find() : null;
  }

  // ------------------------------------------------------------- pictures
  draw(R) {
    const g = this.g;
    const h = g.hero;
    const t = g.time;
    for (const f of this.floes) {
      const k = Math.min(1, f.t * 4) * clamp((f.life - f.t) * 0.8, 0, 1);
      R.mist.push(props.icefloe, f.x, WATER + 0.05, f.z, { flat: 1, s: ((f.r * 48) / 108) * (0.6 + 0.4 * k), col: [0.8, 0.86, 0.95, 0.94 * k] });
    }
    if (this.line) {
      const q = this.line.to;
      const to = q.foe || q.thing || q;
      const a = 1 - this.line.t / this.line.life;
      const y0 = h.y + 1;
      const y1 = to.y + (q.foe ? 0.9 : 0.5);
      for (let i = 1; i < 12; i++) {
        const k = i / 12;
        R.glow.push(props.mote, lerp(h.x, to.x, k), lerp(y0, y1, k) + Math.sin(k * 9 + t * 30) * 0.12, lerp(h.z, to.z, k), { s: 2.4, col: [1, 0.72, 0.4, a] });
      }
    }
    const q = this.target;
    if (q) {
      const to = q.foe || q.thing || q;
      const y = to.y + (q.foe ? q.foe.tall * 0.5 : q.hang ? 1.3 : 0.4);
      R.glow.push(props.ringthick, to.x, y, to.z + 0.2, { s: 0.46 + Math.sin(t * 7) * 0.04, rot: t * 2, col: [1, 0.74, 0.42, 0.95] });
    }
  }

  // the word, in letters as tall as you are
  ink(c, at) {
    const q = this.said;
    if (!q) return;
    const [x, y] = at(q.x, q.y + 3.1 + q.t * 0.5, q.z);
    const n = q.text.length;
    const size = Math.min(76, (window.innerWidth * 0.86) / (n * 0.78));
    const step = size * 0.8;
    const fade = clamp((q.life - q.t) * 3, 0, 1);
    const rgb = q.col.map((v) => Math.round(120 + v * 135)).join(',');
    c.font = `600 ${size}px "Grenze Gotisch", Grenze, serif`;
    for (let i = 0; i < n; i++) {
      const k = clamp((q.t - i * 0.035) * 9, 0, 1);
      if (!k) continue;
      const px = clamp(x, step * n * 0.5 + 8, window.innerWidth - step * n * 0.5 - 8) + (i - (n - 1) / 2) * step;
      c.save();
      c.translate(px, y);
      c.scale(1.9 - k * 0.9, 1.9 - k * 0.9);
      c.globalAlpha = k * fade;
      c.lineWidth = 16;
      c.strokeStyle = `rgba(${rgb},0.28)`;
      c.strokeText(q.text[i], 0, 0);
      c.lineWidth = 6;
      c.strokeStyle = 'rgba(20,12,40,0.85)';
      c.strokeText(q.text[i], 0, 0);
      c.fillStyle = `rgb(${rgb})`;
      c.fillText(q.text[i], 0, 0);
      c.restore();
    }
    c.globalAlpha = 1;
  }
}
