// The practice yard's controls: who to fight, what to wear, endless Focus.
import { $, el, tap } from './dom.js';
import { OUTFITS } from '../game/data.js';
import { freshState, loadState } from '../game/state.js';
import { rand } from '../engine/math.js';

const SETS = [
  ['Rustjacks', ['rust1', 'rust2', 'rustbow']],
  ['Order patrol', ['knight', 'squire', 'archer']],
  ['Court machines', ['sentry', 'sentinel', 'cutter']],
  ['The Bloom', ['hound', 'hound', 'hollow']],
  ['Old Saw', ['oldsaw']],
  ['Captain Vance', ['captain']],
  ['Roof crew', ['footpad', 'stars', 'footpad']],
  ['House guards', ['naginata', 'handblade', 'shade']],
  ['Garden cats', ['cat', 'cat']],
  ['Doorman and friend', ['oni', 'palaceguard']],
  ['The Last Warden', ['warden'], 'ended', 'Finish chapter one first'],
  ['Lord Cinnabar', ['cinnabar'], 'cinnabarDone', 'Finish chapter two first'],
];

export class Range {
  constructor(g) {
    this.g = g;
    this.root = $('#range');
    this.endless = true;
    this.done = {}; // what your own game has seen
  }

  // a separate copy of you, so nothing here touches your game
  begin() {
    const g = this.g;
    const mine = loadState();
    this.done = mine?.flags || {};
    const s = freshState();
    s.skills = { blade: 4, pistol: 4, sneak: 4, talk: 1, tinker: 1, legs: 3 };
    s.level = 3;
    s.built = { sword: true, pistol: true };
    s.inv = { tonic: 9, bomb: 9, lure: 9 };
    s.outfits = Object.keys(OUTFITS);
    s.friends = ['toggle'];
    s.words = { rise: 1, hold: 1, ...(mine?.words || {}) };
    s.word = 'rise';
    s.tips = Object.fromEntries(['use', 'ring', 'steal', 'bench', 'outfit', 'perk', 'trespass', 'warden'].map((k) => [k, true]));
    g.state = s;
    g.enter('range', 'start');
    g.hero.hp = g.hero.maxHp;
    g.mode = 'play';
    this.wave(SETS[0], true);
    this.root.classList.remove('hidden');
    this.draw();
    g.tips.show('focus');
  }

  close() {
    this.root.classList.add('hidden');
  }

  draw() {
    const g = this.g;
    this.root.innerHTML = '';
    const bar = el('<div class="rangebar"></div>');
    const pick = el('<button class="btn">Choose foes</button>');
    tap(pick, () => this.open());
    const focus = el(`<button class="btn ${this.endless ? 'hot' : ''}">Never tire</button>`);
    tap(focus, () => {
      this.endless = !this.endless;
      this.draw();
    });
    const run = el(`<button class="btn">${g.race.on ? 'Stop the run' : 'Ring run'}</button>`);
    tap(run, () => {
      if (g.race.on) g.race.stop();
      else if (g.mode === 'play') {
        // nobody in the way, and always from the same spot
        g.foes = [];
        g.ui.boss(null);
        g.trial = false;
        this.again = 0;
        Object.assign(g.hero, { x: 20, z: 27, y: g.world.at(20, 27), air: false, vy: 0 });
        g.hero.legs.reset();
        g.race.begin('yard');
        g.tips.show('climb');
      }
      this.draw();
    });
    bar.append(pick, run, focus);
    this.root.append(bar);
  }

  open() {
    const g = this.g;
    const list = el('<div class="picks"></div>');
    for (const set of SETS) {
      const locked = !!set[2] && !this.done[set[2]];
      const b = el(`<button class="btn">${set[0]}${locked ? `<small>${set[3]}</small>` : ''}</button>`);
      b.disabled = locked;
      tap(b, () => g.ui.answer(() => this.wave(set)));
      list.append(b);
    }
    g.ui.ask('Who’s it going to be?', '', [['Back', 'hot', null]], list);
  }

  wave(set, quiet = false) {
    const g = this.g;
    g.foes = [];
    g.trial = false;
    g.ui.boss(null);
    g.smash.tidy(true);
    this.set = set;
    set[1].forEach((type, i) => {
      const n = set[1].length;
      const x = 20 + (i - (n - 1) / 2) * 4.4;
      const f = g.spawn({ type, x, z: 14.5 + rand(-1, 1), camp: 'yard', trial: true, face: i % 2 ? -1 : 1 }, `range:${type}${i}${Math.random()}`);
      if (!f) return;
      if (type === 'warden' || type === 'cinnabar') {
        g.trial = true;
        f.begin();
      }
      if (f.type.boss) g.ui.boss(f);
    });
    if (!quiet) g.ui.toast(set[0]);
    this.again = 0;
  }

  fell() {
    const g = this.g;
    if (g.foes.every((f) => f.dead)) this.again = 2.6;
  }

  update(dt) {
    const g = this.g;
    if (!!g.race.on !== this.racing) {
      this.racing = !!g.race.on;
      if (g.place === 'range' && !g.showroom && !this.root.classList.contains('hidden')) this.draw();
    }
    if (g.place !== 'range' || g.showroom || this.root.classList.contains('hidden')) return;
    if (this.endless && g.hero && g.mode === 'play' && !g.aim.firing) {
      g.hero.focus = g.hero.maxFocus;
      g.words.rest = Math.max(0, g.words.rest - dt * 4);
    }
    if (g.mode === 'play' && this.again > 0) {
      this.again -= dt;
      if (this.again <= 0) this.wave(this.set, true);
    }
    for (const k of ['tonic', 'bomb', 'lure']) if (g.count(k) < 9) g.state.inv[k] = 9;
  }
}
