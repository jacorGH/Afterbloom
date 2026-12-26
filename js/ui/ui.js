// Everything on top of the game picture, and the notices that take turns.
import { $, el, img, safe, tap } from './dom.js';
import { icon } from './icons.js';
import { units, props } from '../engine/atlas.js';
import { Hud } from './hud.js';
import { Talk } from './talk.js';
import { Sheet } from './sheet.js';
import { MapView } from './map.js';
import { Ring } from './ring.js';
import { FocusView } from './focusview.js';
import { Slides } from './slides.js';
import { Title } from './title.js';
import { Range } from './rangeview.js';
import { Wheel } from './wheel.js';
import { Sky } from '../game/sky.js';

const FACES = { Toggle: 'toggle', 'The Warden': 'warden' };
const TIP_ICONS = { jump: 'jump', word: 'ring', stick: 'stick', use: 'hand', attack: 'sword', dodge: 'dodge', shoot: 'pistol', focus: 'focus', sneak: 'sneak', tonic: 'tonic', ring: 'ring' };

export class UI {
  constructor(g) {
    this.g = g;
    // these two stand off-center in their pictures: move their portraits over
    units.captain.nudge = 9;
    units.sleeper.nudge = -13;
    // and these have things floating over their heads
    for (const [k, over] of [['ochre', 19], ['seven', 30], ['cinnabar', 14], ['cinnabar2', 19], ['juggler', 14]]) units[k].over = over;
    this.stack = $('#stack'); // speech, tips and quests, one at a time
    this.loot = $('#loot'); // small notices at the side
    this.fades = []; // notices on their way out: { node, t }
    this.notes = [];
    this.map = new MapView(g);
    this.wheel = new Wheel(g);
    this.hud = new Hud(g);
    this.talk = new Talk(g);
    this.sheet = new Sheet(g);
    this.ring = new Ring(g);
    this.focus = new FocusView(g);
    this.slides = new Slides(g);
    this.title = new Title(g);
    this.range = new Range(g);
    this.reader = new Reader(g);
    this.menu = { open: () => this.pause() };
    this.saying = []; // speech and tips wait their turn
    this.now = null;
    this.modal = $('#modal');
    this.asks = [];
  }

  update(dt) {
    const mode = this.g.mode;
    const quiet = mode === 'talk' || mode === 'scene' || mode === 'title';
    if (quiet !== this.hushed) {
      this.hushed = quiet;
      $('#notices').classList.toggle('hidden', quiet);
    }
    this.hud.update(dt);
    this.talk.update(dt);
    this.sheet.update(dt);
    this.ring.update(dt);
    this.focus.update();
    this.range.update(dt);
    const running = mode === 'play' || mode === 'dead';
    for (const f of this.fades) {
      if (running) f.t -= dt;
      if (f.t < 0.25) f.node.classList.add('out');
      if (f.t <= 0) f.node.remove();
    }
    this.fades = this.fades.filter((f) => f.t > 0);
    if (!running) return;
    if (this.noteT > 0) this.noteT -= dt;
    else if (this.notes.length) this.showNote(this.notes.shift());
    if (this.now) {
      this.now.t -= dt;
      if (this.now.t <= 0) this.endSay();
    } else if (this.saying.length) this.startSay(this.saying.shift());
  }

  ink() {
    this.hud.drawInk();
  }

  // ------------------------------------------------------------- short notices
  toast(text, art = null, kind = '') {
    const has = art && (props[art] || units[art]);
    const node = el(`<div class="toast ${kind}">${has ? img(art, 2) : ''}<span>${safe(text)}</span></div>`);
    this.loot.append(node);
    if (this.loot.children.length > 6) this.loot.firstChild.remove();
    this.fades.push({ node, t: kind === 'item' ? 2.6 : 3.4 });
  }

  // quests: one after the other, at the top
  questNote(small, big) {
    this.notes.push([small, big]);
    if (this.notes.length > 3) this.notes.shift();
  }

  showNote([small, big]) {
    const node = el(`<div class="note"><small>${safe(small)}</small><strong>${safe(big)}</strong></div>`);
    this.stack.prepend(node);
    this.noteT = 3;
    this.fades.push({ node, t: 3 });
  }

  levelUp() {
    this.questNote('Level up', `You are level ${this.g.state.level}`);
  }

  // the name of the place you've just walked into
  banner(name, small) {
    this.place?.remove();
    this.place = el(`<div class="place"><strong>${safe(name)}</strong><small>${safe(small)}</small></div>`);
    this.stack.prepend(this.place);
    this.fades.push({ node: this.place, t: 3.4 });
  }

  // ------------------------------------------------------------- somebody speaks as you walk
  // passing: a remark about this very spot. it is dropped if it can't be said soon
  say(name, text, sec, passing = false) {
    if (passing) this.saying = this.saying.filter((s) => !s.passing);
    this.saying.push({ name, text, passing, born: this.g.time, t: sec || Math.max(3, text.length * 0.055 + 1.4) });
    if (this.saying.length > 5) this.saying.shift();
  }

  // urgent tips push in front of whatever is showing.
  // missed: called instead when a tip has waited so long that its moment has passed
  tip(text, button, urgent = false, missed = null) {
    const tip = { tip: true, text, button, urgent, missed, born: this.g.time, t: Math.max(6, text.length * 0.07 + 2) };
    if (!urgent) {
      this.saying.push(tip);
      return;
    }
    const after = this.saying.findIndex((s) => !s.urgent);
    this.saying.splice(after < 0 ? this.saying.length : after, 0, tip);
    if (this.now && !this.now.urgent) this.endSay();
  }

  // the player just did what the tip asks for
  learned(button) {
    if (this.now?.tip && this.now.button === button) this.now.t = Math.min(this.now.t, 0.7);
  }

  startSay(s) {
    if ((s.tip || s.passing) && this.g.time - s.born > 9) {
      s.missed?.();
      return;
    }
    this.now = s;
    if (s.tip) {
      s.node = el(`<button class="tip">${button(s.button)}<span>${safe(s.text)}</span></button>`);
      tap(s.node, () => this.endSay());
    } else {
      const face = FACES[s.name];
      s.node = el(`<div class="says">${face ? img(face, 2) : ''}<span><b>${safe(s.name)}</b> ${safe(s.text)}</span></div>`);
    }
    this.stack.append(s.node);
    this.g.sound.play(s.tip ? 'ui_tab' : 'blip', { vol: 0.7 });
  }

  endSay() {
    const n = this.now?.node;
    this.now = null;
    if (!n) return;
    this.fades.push({ node: n, t: 0.25 });
  }

  quiet() {
    if (this.talk.t) this.talk.close(true);
    this.saying = [];
    this.notes = [];
    this.fades = [];
    this.endSay();
    this.stack.innerHTML = '';
    this.loot.innerHTML = '';
  }

  boss(w) {
    this.hud.boss(w);
  }

  // a new place: whatever was about the old one no longer matters
  moved() {
    this.saying = this.saying.filter((s) => !s.passing);
  }

  shop(id) {
    this.g.later(0.05, () => {
      this.sheet.side = 'buy';
      this.sheet.open('shop', id);
    });
  }

  // ------------------------------------------------------------- questions. one at a time
  // buttons: [text, style, what it does]
  ask(title, text, buttons, extra) {
    this.asks.push({ title, text, buttons, extra });
    if (this.asks.length === 1) this.showAsk();
  }

  showAsk() {
    const a = this.asks[0];
    const g = this.g;
    if (!a) return;
    if (!this.held) this.held = { mode: g.mode, on: g.input.on };
    if (g.mode === 'play') g.mode = 'menu';
    g.input.on = false;
    g.input.clear();
    // a long text scrolls, so the buttons under it are always on the screen
    const box = el(`
      <div class="panel box">
        <h2>${a.title}</h2>
        <div class="boxbody scroll">${a.text ? `<p>${a.text}</p>` : ''}</div>
        <div class="boxfoot" data-n="${a.buttons.length}"></div>
      </div>`);
    if (a.extra) $('.boxbody', box).append(a.extra);
    for (const [text, style, fn] of a.buttons) {
      const b = el(`<button class="btn ${style}">${text}</button>`);
      tap(b, () => this.answer(fn));
      $('.boxfoot', box).append(b);
    }
    this.modal.innerHTML = '';
    this.modal.append(box);
    this.modal.classList.remove('hidden');
  }

  // closes the question, does what was chosen, then asks the next one
  answer(fn) {
    const g = this.g;
    g.sound.play('ui_select');
    this.asks.shift();
    this.modal.classList.add('hidden');
    this.modal.innerHTML = '';
    const held = this.held;
    this.held = null;
    if (held) {
      if (g.mode === 'menu') g.mode = held.mode;
      g.input.on = held.on && g.mode === 'play';
    }
    fn?.();
    if (this.asks.length) this.showAsk();
  }

  confirm(title, text, yes, fn, bad = false) {
    this.ask(title, text, [[yes, bad ? 'bad' : 'hot', fn], ['Never mind', '', null]]);
  }

  rest(spot) {
    const g = this.g;
    const dark = g.sky.dark > 0.5;
    const hour = Sky.words(g.state.clock);
    this.ask(spot.name || 'Rest', g.world.outdoors ? `It’s ${hour.toLowerCase()}. Resting heals you and saves your game. The wildlife comes back.` : 'Resting heals you and saves your game.', [
      ['Rest until morning', dark ? 'hot' : '', () => g.rest('day', spot)],
      ['Rest until dark', dark ? '' : 'hot', () => g.rest('night', spot)],
      ['Not now', '', null],
    ]);
  }

  fallen() {
    this.quiet();
    this.ask('You fell', 'Toggle drags you somewhere safe. It takes him all night, and he won’t stop talking about it. You still have everything you had.', [['Get up', 'hot', () => this.g.getUp()]]);
  }

  // a new version has been downloaded. It waits in the menus, never on top of the game
  newVersion(restart) {
    this.restart = restart;
    if (this.title.on) this.title.open();
    else this.toast('A new version is ready. It’s waiting in the menu.');
  }

  // the menu behind the ring's cog, and the pause button
  pause() {
    const g = this.g;
    if (g.mode !== 'play') return;
    const yard = g.place === 'range';
    g.sound.play('ui_open');
    const update = this.restart ? [['Update ready: restart', '', this.restart]] : [];
    this.ask('Afterbloom', yard ? 'Practice Yard' : `${safe(g.state.name)}, level ${g.state.level}`, [
      ['Resume', 'hot', null],
      ...update,
      ['How to Play', '', () => this.sheet.open('howto')],
      ['Settings', '', () => this.sheet.open('settings')],
      [yard ? 'Leave the yard' : 'Save and leave', '', () => {
        if (!yard && g.fighting) {
          this.toast('Not in the middle of a fight.');
          return;
        }
        g.save();
        this.title.leave();
      }],
    ]);
  }

  // ------------------------------------------------------------- after the last slide
  chapterEnd(way, then) {
    const g = this.g;
    const s = g.state;
    const mins = Math.max(1, Math.round(s.time / 60));
    const how = { talk: 'by talking to it', drum: 'by showing it your record', tinker: 'by opening its panel', fight: 'with a sword' }[s.flags.wardenWay] || 'somehow';
    const core = { town: 'Lowlight', order: 'the Sunward Order', hand: 'the Lacquer Hand' }[way];
    const rows = [
      ['The core went to', core],
      ['The Warden was dealt with', how],
      ['Foes beaten', s.stats.kills],
      ['Friends found', s.friends.length],
      ['Things broken', s.stats.smashed || 0],
      ['Time', mins === 1 ? '1 minute' : `${mins} minutes`],
    ];
    const list = el(`<div style="margin:2px 0 8px">${rows.map(([a, b]) => `<div class="set" style="min-height:38px;text-align:left"><label>${a}</label><b style="color:var(--gold)">${b}</b></div>`).join('')}</div>`);
    this.ask('End of Chapter One', 'Chapter Two, “Ask Me When It’s Quiet”, starts as soon as you’re back outside. Watch the sky.', [['Go on', 'hot', then]], list);
  }

  stairEnd(way, then) {
    const g = this.g;
    const s = g.state;
    const f = s.flags;
    const mins = Math.max(1, Math.round(s.time / 60));
    const up = { palacedoor: 'through the front door', kitchen: 'through the kitchens', channel: 'up the drain', balcony: 'over the roofs' }[f.wayUp] || 'somehow';
    const rows = [
      ['The Ledger', { burn: 'burned', open: 'read out loud', keep: 'in your coat' }[way]],
      ['Into the High House', up],
      ['Words you know', `${g.words.known.length} of 5`],
      ['Friends found', s.friends.length],
      ['Things broken', s.stats.smashed || 0],
      ['Time so far', mins === 1 ? '1 minute' : `${mins} minutes`],
    ];
    const list = el(`<div style="margin:2px 0 8px">${rows.map(([a, b]) => `<div class="set" style="min-height:38px;text-align:left"><label>${a}</label><b style="color:var(--gold)">${b}</b></div>`).join('')}</div>`);
    this.ask('End of Chapter Two', 'Chapter Three: Under the Ice. Until then the Stair and the Reach are both open, and Seven’s awake if you want to talk.', [['Keep exploring', 'hot', then]], list);
  }
}

const button = (name) => (TIP_ICONS[name] ? icon(TIP_ICONS[name]) : icon('star'));

// ------------------------------------------------------------- books, notes and old screens
class Reader {
  constructor(g) {
    this.g = g;
    this.root = $('#reader');
  }

  open(title, pages, look, done) {
    const g = this.g;
    this.back = g.mode;
    g.mode = 'menu';
    g.input.on = false;
    g.input.clear();
    this.pages = pages;
    this.done = done;
    this.i = 0;
    this.root.innerHTML = `
      <div class="page ${look}">
        ${title ? `<h2>${safe(title)}</h2>` : ''}
        <div class="scroll"><p></p></div>
        <div class="pagefoot"><span></span><button class="btn hot"></button></div>
      </div>`;
    this.root.classList.remove('hidden');
    tap($('button', this.root), () => this.turn());
    this.draw();
    g.sound.play(look === 'screen' ? 'terminal' : 'ui_page');
  }

  draw() {
    $('p', this.root).textContent = this.pages[this.i];
    const n = this.pages.length;
    $('.pagefoot span', this.root).textContent = n > 1 ? `${this.i + 1} of ${n}` : '';
    $('button', this.root).textContent = this.i < n - 1 ? 'Next page' : 'Close';
  }

  turn() {
    const g = this.g;
    if (this.i < this.pages.length - 1) {
      this.i++;
      g.sound.play('ui_page');
      this.draw();
      return;
    }
    this.root.classList.add('hidden');
    g.mode = this.back;
    g.input.on = g.mode === 'play';
    g.sound.play('ui_close');
    this.done?.();
  }
}
