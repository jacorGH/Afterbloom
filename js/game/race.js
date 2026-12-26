// Ring runs: through every ring in order, as fast as you can.
// Rings hang over roofs, walls and thin air, so the quick way is rarely along the ground.
import { props } from '../engine/atlas.js';
import { $ } from '../ui/dom.js';

// rings: [x, z, how far above whatever is there]. a ring with a 4th number hangs at that height
export const RUNS = {
  roofs: {
    name: 'Pocket’s Roof Run',
    place: 'reach',
    gold: 27,
    silver: 38,
    rings: [
      [17.5, 78.5, 1], [28, 72.6, 1.2], [37.5, 81, 1], [44, 71, 1.1], [36.4, 67.4, 1.2],
      [39, 60, 1.1], [29, 59, 1.1], [17.5, 59.5, 1.1], [22.4, 72.2, 0.9],
    ],
  },
  lunch: {
    name: 'The Lunch Run',
    place: 'stair',
    gold: 50,
    silver: 66,
    rings: [
      [38, 103.8, 1.2], [34.6, 91.4, 1.1], [22.4, 90, 1.1], [29.4, 70, 1.1], [39.4, 71, 1.1],
      [61, 71, 1.1], [86, 70.6, 1.1], [82.8, 101.6, 1.1], [64.6, 91.4, 1.1], [50, 110.8, 0.9],
    ],
  },
  yard: {
    name: 'Yard Run',
    place: 'range',
    gold: 21,
    silver: 30,
    rings: [
      [9.8, 27, 1.1], [9.4, 20.4, 1.1], [11.8, 13, 1.8], [20, 9.4, 1.1], [27.8, 12, 1.1],
      [31, 19.4, 1.1], [27, 33.2, 1], [20, 24.4, 0, 8.2], [20, 28.6, 0.9],
    ],
  },
};

export class Race {
  constructor(g) {
    this.g = g;
    this.on = null;
  }

  begin(id) {
    const g = this.g;
    const run = RUNS[id];
    const w = g.world;
    g.smash.tidy(true); // the way is always the same
    this.on = { id, run, i: 0, t: 0, wait: 3, rings: run.rings.map(([x, z, up, y]) => ({ x, z, y: y ?? w.floor(x, z) + up })) };
    this.box = $('#race');
    this.box.classList.remove('hidden');
    this.show('3');
    g.sound.play('ui_tab', { rate: 0.8 });
  }

  // o: how it ended. nothing means it just stops
  stop(text) {
    if (!this.on) return;
    this.on = null;
    this.box.classList.add('hidden');
    if (text) this.g.ui.toast(text);
  }

  show(big, small = '') {
    const html = `<b>${big}</b>${small ? `<span>${small}</span>` : ''}`;
    if (this.last === html) return;
    this.last = html;
    this.box.innerHTML = html;
  }

  update(dt) {
    const r = this.on;
    if (!r) return;
    const g = this.g;
    if (g.place !== r.run.place || g.hero.dead) {
      this.stop();
      return;
    }
    if (g.mode !== 'play') return;
    if (r.wait > 0) {
      const was = Math.ceil(r.wait);
      r.wait -= dt;
      const now = Math.ceil(r.wait);
      if (now !== was) g.sound.play(now > 0 ? 'ui_tab' : 'questdone', { rate: now > 0 ? 0.8 : 1.4, vol: now > 0 ? 1 : 0.6 });
      this.show(now > 0 ? now : 'Go!');
      return;
    }
    r.t += dt;
    if (r.t > 90) {
      this.stop('Ninety seconds. That’s a walk, not a run.');
      return;
    }
    this.show(r.t.toFixed(1), `Ring ${r.i + 1} of ${r.rings.length}`);
    const q = r.rings[r.i];
    const h = g.hero;
    if (Math.hypot(q.x - h.x, q.y - h.y - 0.8, q.z - h.z) > 1.55) return;
    r.i++;
    g.sound.play('splinter', { rate: 0.8 + r.i * 0.05, exact: true });
    g.fx.light(q.x, q.y, q.z, [1, 0.85, 0.5], 6, 0.4, 2);
    for (let i = 0; i < 10; i++) g.fx.bit({ x: q.x, y: q.y, z: q.z, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.3) * 4, fall: 4, life: 0.6, frame: 'twinkle', s: 1, col: [1, 0.85, 0.5, 1] });
    if (r.i >= r.rings.length) this.finish(r);
  }

  finish(r) {
    const g = this.g;
    const s = g.state;
    const t = +r.t.toFixed(1);
    const best = s.best[r.id];
    s.best[r.id] = best ? Math.min(best, t) : t;
    const medal = t <= r.run.gold ? 'Gold' : t <= r.run.silver ? 'Silver' : 'Done';
    this.stop();
    g.sound.play('questdone');
    g.ui.toast(`${medal}: ${t} seconds${best && t < best ? '. Your best yet!' : ''}`, 'i_boot', 'skill');
    g.practice('legs', 8);
    g.story.raced(r.id, medal, s.best[r.id]);
    if (r.run.place !== 'range') g.save();
  }

  // the next ring is bright, the one after it faint
  draw(R) {
    const r = this.on;
    if (!r) return;
    const t = this.g.time;
    for (const k of [1, 0]) {
      const q = r.rings[r.i + k];
      if (!q) continue;
      const beat = 1 + Math.sin(t * 6) * 0.06 * (1 - k);
      R.glow.push(props.ringthick, q.x, q.y, q.z, { s: 1.15 * beat, col: k ? [0.4, 0.4, 0.55, 0.5] : [1, 0.8, 0.4, 1] });
      if (!k) R.glow.push(props.glow, q.x, q.y, q.z, { s: 2.4, col: [1, 0.75, 0.4, 0.3] });
    }
  }

  // where the marker points while you run
  target() {
    const r = this.on;
    return r ? r.rings[Math.min(r.i, r.rings.length - 1)] : null;
  }
}
