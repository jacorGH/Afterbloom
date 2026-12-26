// Freeze-aim. Time stops, you pick where each shot goes, then watch them fly.
import { PARTS } from './data.js';
import { FOCUS } from '../config.js';
import { clamp, dist, lerp } from '../engine/math.js';

export class Aim {
  constructor(g) {
    this.g = g;
    this.on = false;
    this.firing = false;
    this.queue = [];
    this.list = [];
    this.i = 0;
    this.look = 0; // 0 normal, 1 fully in focus: fades the colors
  }

  get target() {
    return this.list[this.i];
  }

  get cost() {
    return FOCUS.shot * (this.g.has('coldeye') ? 0.75 : 1);
  }

  get left() {
    return Math.floor((this.g.hero.focus - this.queue.length * this.cost) / this.cost + 0.001);
  }

  partsOf(f) {
    if (f.piece) return { head: { name: 'Shoot it', odds: 0.98, dmg: 1, at: 0.5, side: 0, does: null, say: f.piece.rule.fire ? 'It takes the neighbors along' : 'It comes down burning' } };
    if (f.type.still) return { head: { name: 'Lens', odds: 0.98, dmg: 3, at: 0.5, side: 0, does: null, say: 'It’s not going anywhere' } };
    return PARTS[f.type.kind];
  }

  enter() {
    const g = this.g;
    if (this.on || this.firing || g.hero.dead || g.mode !== 'play') return;
    if (!g.state.built.pistol) {
      g.ui.toast('You need a pistol to use Focus.', 'i_pistol');
      return;
    }
    const h = g.hero;
    this.list = g.foes
      .filter((f) => !f.dead && dist(h, f) < FOCUS.range + (f.type.still ? 3 : 0) && g.sees(h, f))
      .sort((a, b) => (b.mood === 'fight') - (a.mood === 'fight') || dist(h, a) - dist(h, b));
    // red barrels, and lanterns over somebody's head
    this.list.push(...g.smash.marks(FOCUS.range));
    if (!this.list.length) {
      g.ui.toast('Nobody in sight.', 'i_pistol');
      g.sound.play('ui_error');
      return;
    }
    if (h.focus < this.cost) {
      g.ui.toast('Your focus needs a moment. Blade hits fill it faster.', 'i_pistol');
      g.sound.play('ui_error');
      return;
    }
    this.on = true;
    this.i = 0;
    this.queue = [];
    g.mode = 'focus';
    g.input.on = false;
    g.input.dropStick();
    g.sound.play('focusin');
    g.sound.hush(0.3);
    g.buzz(18);
    this.aimAt();
    g.ui.focus.open();
  }

  aimAt() {
    for (const f of this.list) f.mark = null;
    if (!this.target) return;
    this.target.mark = [0.5, 1, 0.95];
    this.g.hero.lookAt(this.target);
  }

  next(step) {
    this.i = (this.i + step + this.list.length) % this.list.length;
    this.aimAt();
    this.g.sound.play('ui_tab');
  }

  // how likely a shot at this part is to land, 0 to 1
  odds(f, part) {
    const g = this.g;
    const d = dist(g.hero, f);
    let p = part.odds * (1.08 - (d / FOCUS.range) * 0.42);
    p += g.skill('pistol') * 0.018 + (g.has('steady') ? 0.12 : 0);
    if (f.mood !== 'fight') p += 0.08;
    if (f.stunT > 0) p += 0.12;
    return clamp(p, 0.05, 0.97);
  }

  damage(part) {
    return this.g.hero.pistolPower * part.dmg * 1.25;
  }

  add(id) {
    if (this.left < 1) {
      this.g.sound.play('ui_error');
      return;
    }
    this.queue.push({ foe: this.target, id });
    this.g.sound.play('lock');
    this.g.buzz(8);
  }

  undo() {
    this.queue.pop();
    this.g.sound.play('ui_close');
  }

  leave(quiet = false) {
    const g = this.g;
    this.on = false;
    for (const f of this.list) f.mark = null;
    g.ui.focus.close();
    g.sound.hush(1);
    if (!quiet) g.sound.play('focusout');
    if (!this.firing) {
      g.mode = 'play';
      g.input.on = true;
    }
  }

  // let them go
  async fire() {
    const g = this.g;
    if (!this.queue.length || this.firing) return;
    this.firing = true;
    const shots = this.queue;
    this.queue = [];
    g.hero.focus -= shots.length * this.cost;
    this.leave(true);
    g.mode = 'play';
    g.input.on = false;
    this.shotsLeft = shots.length;
    this.next1(shots, 0);
  }

  next1(shots, n) {
    const g = this.g;
    const h = g.hero;
    this.wait = 0;
    while (n < shots.length && shots[n].foe.dead) n++;
    if (n >= shots.length || h.dead) {
      this.done();
      return;
    }
    const { foe, id } = shots[n];
    const part = this.partsOf(foe)[id];
    this.seen = foe;
    g.timeScale = 0.4;
    h.acting = null;
    h.dodgeT = 0;
    h.lookAt(foe);
    h.reveal();
    const [from, to, hit] = h.outfit.shot;
    h.acting = 'shoot';
    const roll = Math.random() < (g.sureShots ? 1 : this.odds(foe, part));
    let moved = false;
    const go = () => {
      if (moved) return;
      moved = true;
      h.acting = null;
      h.clip = null;
      this.next1(shots, n + 1);
    };
    h.play('attack', {
      from, to, rate: 2.7,
      marks: {
        [hit]: () => this.release(foe, part, roll, go),
      },
      done: () => {
        h.acting = null;
        g.later(0.35, go);
      },
    });
  }

  done() {
    const g = this.g;
    this.firing = false;
    this.seen = null;
    g.timeScale = 1;
    g.input.on = g.mode === 'play';
  }

  release(foe, part, roll, go) {
    const g = this.g;
    const h = g.hero;
    g.combat.fire(h, foe, { dmg: 0, v: 24, life: 0 });
    const aimY = foe.kind === 'eye' ? 1.5 : foe.tall * part.at;
    const from = { x: h.x + h.face * 0.75, y: h.y + 1.05, z: h.z };
    const miss = roll ? 0 : (Math.random() < 0.5 ? 1 : -1) * 0.9;
    const to = { x: foe.x + miss, y: foe.y + aimY + (roll ? 0 : 0.5), z: foe.z + 0.1 };
    const l = dist(from, to);
    // the bolt itself, drawn as it crosses
    g.tracers.push({ from, to, t: 0, time: Math.max(0.08, l / 26), land: () => {
      if (!roll) {
        g.fx.word('Missed', foe.x, foe.y + foe.tall, foe.z, 'dim');
        g.fx.sparks(to.x, to.y, to.z, [0.5, 0.9, 0.9], 4, 2);
        g.noise(foe.x, foe.z, 6, 0.8);
        if (foe.mood !== 'fight') foe.hears(h.x, h.z, 1);
      } else if (foe.piece) g.smash.hit(foe.piece, 2, h, { shot: true });
      else {
        const sure = foe.mood !== 'fight' && !foe.type.still;
        g.combat.strike(foe, this.damage(part) * (sure ? 1.25 : 1), h, { kind: 'shot', focus: true, pierce: true, heavy: part.does === 'stun', push: 4 });
        if (part.does && !foe.dead) {
          foe.cripple(part.does);
          const note = { stun: 'Dazed', slow: 'Slowed', weaken: 'Weakened' }[part.does];
          g.fx.word(note, foe.x, foe.y + foe.tall + 0.35, foe.z, 'good');
        }
        g.practice('pistol', 4);
        g.shake(0.22);
        g.buzz(20);
        if (foe.dead) {
          g.timeScale = 0.18;
          g.later(0.12, () => this.firing && (g.timeScale = 0.4));
        }
      }
      g.later(0.16, go);
    } });
  }

  update(dt) {
    if (this.firing) {
      // if a shot ever gets lost, you still get your hands back
      this.wait += dt;
      if (this.wait > 3) this.done();
    }
    this.look = lerp(this.look, this.on ? 1 : this.firing ? 0.35 : 0, 1 - Math.exp(-9 * dt));
  }
}
