// The ring menu, turning around you: the star under the map, or two thumbs sliding together.
// Swipe left or right to go around a ring, up or down to go through the rings.
// Take hold of a piece and the ring follows your finger. js/ui/rings.js says what's on them.
import { $, el, tap } from './dom.js';
import { icon } from './icons.js';
import { clamp } from '../engine/math.js';
import { ringsFor } from './rings.js';

const START = 10; // a finger has to move this far before it counts as a swipe, in pixels
const NEXT = 34; // a swipe this long always goes on by one
const PULL = 44; // how far up or down for another ring
const SETTLE = 14; // how quickly a ring comes to rest
const MOST = 8; // how many pieces fit around a ring at once
const TAU = Math.PI * 2;

const wrap = (v, n) => v - Math.round(v / n) * n; // the short way round
const mod = (v, n) => ((v % n) + n) % n;
const mid = (v, a, b) => (a > b ? (a + b) / 2 : clamp(v, a, b)); // no room for either: halfway

export class Ring {
  constructor(g) {
    this.g = g;
    this.root = $('#ring');
    this.at = 'satchel'; // the ring you had open last
    this.last = {}; // and the piece you used last on each
    this.rot = 0; // how far it's turned, in pieces
    this.goal = 0; // where it wants to come to rest
    this.pull = 0; // how far a finger has dragged it up or down
    this.grown = 0; // 0 to 1 while it opens
    this.ended = 0;
    this.build();
    const opt = { passive: false };
    this.root.addEventListener('pointerdown', (e) => this.down(e));
    this.root.addEventListener('pointermove', (e) => this.move(e), opt);
    this.root.addEventListener('pointerup', (e) => this.up(e));
    this.root.addEventListener('pointercancel', () => this.drop());
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root && !this.swiped && performance.now() - this.since > 250) this.close();
    });
    window.addEventListener('resize', () => this.on && this.measure());
  }

  // true for a moment after a swipe, so its end isn't taken for a tap
  get swiped() {
    return !!this.drag?.how || performance.now() - this.ended < 120;
  }

  build() {
    this.root.append(
      el('<div class="hoop"></div>'),
      el('<div class="beads"></div>'),
      el('<b class="beadname"></b>'),
      el(`<button class="spin prev" aria-label="Turn left">${icon('left')}</button>`),
      el(`<button class="spin next" aria-label="Turn right">${icon('right')}</button>`),
      el(`<div class="which"><button aria-label="Ring before">${icon('down')}</button><span><b></b><i></i></span><button aria-label="Next ring">${icon('down')}</button></div>`),
      el('<div class="ringinfo panel"><p class="say"></p><p class="extra"></p><div class="acts"><button class="btn hot"></button><button class="btn"></button></div></div>'),
      el(`<button class="corner gear" aria-label="Menu">${icon('gear')}</button>`),
      el(`<button class="corner shut" aria-label="Close">${icon('close')}</button>`),
    );
    const at = (s) => $(s, this.root);
    this.hoop = at('.hoop');
    this.box = at('.beads');
    this.name = at('.beadname');
    this.prev = at('.prev');
    this.next = at('.next');
    this.which = at('.which');
    this.info = at('.ringinfo');
    [this.main, this.more] = this.info.querySelectorAll('.btn');
    const [before, after] = this.which.querySelectorAll('button');
    const press = (node, fn) => tap(node, () => !this.swiped && fn());
    press(before, () => this.change(-1));
    press(after, () => this.change(1));
    press(this.prev, () => this.turn(-1));
    press(this.next, () => this.turn(1));
    press(this.main, () => this.act());
    press(this.more, () => this.act('more'));
    press(at('.gear'), () => {
      this.close(true);
      this.g.ui.pause();
    });
    press(at('.shut'), () => this.close());
  }

  // ------------------------------------------------------------- open and shut
  get on() {
    return !this.root.classList.contains('hidden');
  }

  toggle() {
    if (this.on) this.close();
    else this.open();
  }

  open() {
    const g = this.g;
    if (g.mode !== 'play' || g.aim.firing || g.hero.dead) return;
    g.mode = 'menu';
    g.input.on = false;
    g.input.clear();
    g.sound.play('ui_open');
    g.state.tips.ring = true;
    this.since = performance.now();
    this.drag = null;
    this.pull = 0;
    this.stickT = 0.3; // whoever is still pushing the stick doesn't turn it at once
    this.rings = ringsFor(g);
    this.k = Math.max(0, this.rings.findIndex((r) => r.id === this.at));
    document.body.classList.add('ringing');
    this.root.classList.remove('hidden');
    this.fill(1);
  }

  close(quiet = false) {
    const g = this.g;
    if (!this.on) return;
    this.drop();
    this.root.classList.add('hidden');
    document.body.classList.remove('ringing');
    if (g.mode === 'menu') {
      g.mode = 'play';
      g.input.on = true;
    }
    if (!quiet) g.sound.play('ui_close');
  }

  // ------------------------------------------------------------- what's on it
  // from: which way it comes spinning in. 0: it stays as it is, only the pictures change
  fill(from) {
    const ring = this.rings[this.k];
    this.at = ring.id;
    const list = (this.items = ring.items());
    const n = list.length;
    if (from) {
      const used = list.findIndex((i) => i.on);
      const last = list.findIndex((i) => i.id === this.last[ring.id]);
      this.goal = Math.max(0, last >= 0 && used < 0 ? last : used);
      this.rot = this.goal - 1.2 * from;
      this.grown = 0;
      this.slide = from * 46;
    }
    this.box.innerHTML = '';
    this.beads = list.map((it, i) => {
      const b = el(`<button class="bead ${it.on ? 'used' : ''} ${it.none || it.lock ? 'off' : ''}" aria-label="${it.name}"><i>${it.art}</i>${it.badge ? `<u>${it.badge}</u>` : ''}</button>`);
      tap(b, () => {
        if (this.swiped) return;
        if (i === this.sel) this.act();
        else this.turn(wrap(i - this.goal, n));
      });
      this.box.append(b);
      return b;
    });
    $('b', this.which).textContent = ring.name;
    $('i', this.which).innerHTML = this.rings.map((r, i) => `<u class="${i === this.k ? 'on' : r.news ? 'news' : ''}"></u>`).join('');
    this.sel = -1;
    this.settle();
    this.place();
  }

  // whichever piece is at the top is the one you get
  settle() {
    const n = this.items.length;
    const top = n ? mod(this.drag?.how && this.drag.how !== 'pull' ? Math.round(this.rot) : this.goal, n) : 0;
    if (top === this.sel) return;
    const first = this.sel === -1;
    this.sel = top;
    this.tell();
    if (first) return;
    this.g.sound.play('ui_tab', { gap: 0.02 });
    this.g.buzz(6);
  }

  tell() {
    const it = this.items[this.sel];
    this.beads.forEach((b, i) => b.classList.toggle('top', i === this.sel));
    this.name.textContent = it ? it.name : 'Nothing';
    $('.say', this.info).textContent = it ? it.say : 'Nothing here yet.';
    $('.extra', this.info).innerHTML = it?.extra || '';
    this.dress(this.main, it?.act);
    this.dress(this.more, it?.more);
    this.measure();
  }

  dress(b, a) {
    b.classList.toggle('hidden', !a);
    if (!a) return;
    b.textContent = a.text;
    b.disabled = !!a.off;
  }

  // ------------------------------------------------------------- doing things
  // on by d pieces
  turn(d) {
    if (this.items.length < 2) return;
    this.goal += d;
    this.settle();
  }

  // another ring. 1: the next, -1: the one before
  change(d) {
    this.k = mod(this.k + d, this.rings.length);
    this.pull = 0;
    this.g.sound.play('ui_tab', { rate: 0.8 });
    this.g.buzz(10);
    this.fill(d);
  }

  act(which = 'act') {
    const g = this.g;
    const it = this.items[this.sel];
    const a = it?.[which];
    if (!a || a.off) {
      g.sound.play('ui_error');
      return;
    }
    this.last[this.at] = it.id;
    if (a.stay) {
      a.fn();
      this.fill(0);
      return;
    }
    this.close(true);
    a.fn();
  }

  // ------------------------------------------------------------- fingers
  down(e) {
    if (this.drag || e.button > 0) return;
    this.drag = {
      id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: e.timeStamp,
      rot: 0, v: 0, how: '', bead: !!e.target.closest('.bead'),
    };
  }

  move(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.how) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < START) return;
      d.how = this.meant(d, e.clientX - d.x0, e.clientY - d.y0);
      d.rot = this.rot;
      // from here on every move of this finger comes to the ring, whatever it slides over
      this.root.setPointerCapture?.(e.pointerId);
    }
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.how === 'pull') {
      this.pull = clamp(e.clientY - d.y0, -130, 130);
      return;
    }
    const n = this.items.length;
    const step = TAU / clamp(n, 2, MOST);
    let by;
    if (d.how === 'spin') by = -dx / clamp(this.R * step * 0.7, 52, 84);
    else {
      // around the middle, with the finger
      const rx = d.x - this.cx;
      const ry = d.y - this.cy;
      const l = Math.hypot(rx, ry) || 1;
      by = -((-ry / l) * dx + (rx / l) * dy) / Math.max(l, this.R * 0.6) / step;
    }
    if (n < 2) by *= 0.25;
    const dt = Math.max(1, e.timeStamp - d.t) / 1000;
    d.t = e.timeStamp;
    d.v = d.v * 0.6 + (by / dt) * 0.4;
    this.rot += by;
    this.settle();
  }

  // a piece you take hold of goes around with you. anything else: sideways turns, up and down changes
  meant(d, dx, dy) {
    if (d.bead) {
      const rx = d.x0 - this.cx;
      const ry = d.y0 - this.cy;
      if (Math.abs(rx * dy - ry * dx) > Math.abs(rx * dx + ry * dy)) return 'turn';
    }
    return Math.abs(dx) >= Math.abs(dy) ? 'spin' : 'pull';
  }

  up(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    if (d.how) this.ended = performance.now();
    this.drag = null;
    if (!d.how) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (d.how === 'pull') {
      if (Math.abs(dy) > PULL) this.change(dy < 0 ? 1 : -1);
      return;
    }
    if (this.items.length < 2) {
      this.goal = 0;
      return;
    }
    // a long quick swipe runs on a little. a short one always goes on by one
    const far = Math.hypot(dx, dy);
    const quick = performance.now() - d.t < 60 || e.timeStamp - d.t < 60;
    const run = far > 90 && quick ? clamp(d.v * 0.06, -1, 1) : 0;
    let to = Math.round(this.rot + run);
    if (to === Math.round(d.rot) && far > NEXT && Math.abs(this.rot - d.rot) > 0.12) to += Math.sign(this.rot - d.rot);
    this.goal = to;
    this.settle();
  }

  drop() {
    if (this.drag?.how) {
      this.ended = performance.now();
      this.goal = Math.round(this.rot);
    }
    this.drag = null;
  }

  // ------------------------------------------------------------- every frame
  update(dt) {
    if (!this.on) return;
    this.controls(dt);
    if (!this.on) return;
    const held = this.drag?.how;
    if (held !== 'spin' && held !== 'turn') this.rot += (this.goal - this.rot) * Math.min(1, dt * SETTLE);
    if (held !== 'pull') this.pull *= Math.max(0, 1 - dt * SETTLE);
    this.slide *= Math.max(0, 1 - dt * SETTLE);
    this.grown = Math.min(1, this.grown + dt * 5);
    this.place();
  }

  // stick, arrow keys and gamepad
  controls(dt) {
    const i = this.g.input;
    const x = i.rawX;
    const z = i.rawZ;
    this.stickT -= dt;
    if (Math.abs(x) < 0.35 && Math.abs(z) < 0.35) this.stickT = Math.min(this.stickT, 0);
    else if (this.stickT <= 0 && Math.max(Math.abs(x), Math.abs(z)) > 0.6) {
      if (Math.abs(x) > Math.abs(z)) this.turn(x > 0 ? 1 : -1);
      else this.change(z > 0 ? 1 : -1);
      this.stickT = 0.24;
    }
    if (i.hit('jump') || i.hit('attack') || i.hit('use')) this.act();
    else if (i.hit('word')) this.act('more');
    else if (i.hit('dodge') || i.hit('menu') || i.hit('ring')) this.close();
  }

  // how much room there is
  measure() {
    const css = getComputedStyle(this.root);
    const [top, right, low, left] = ['Top', 'Right', 'Bottom', 'Left'].map((k) => parseFloat(css[`padding${k}`]) || 0);
    const W = this.root.clientWidth;
    const H = this.root.clientHeight;
    const side = W > H && H < 560;
    this.root.classList.toggle('side', side);
    const r = this.info.getBoundingClientRect();
    this.R = clamp(Math.min(W, H) * 0.24, 84, 150);
    this.room = {
      W, H,
      x0: left + this.R + 62,
      x1: (side ? r.left : W - right) - this.R - 62,
      y0: top + (side ? 8 : 62) + this.R + 78,
      y1: (side ? H - low : r.top) - this.R - 76,
    };
  }

  // where the camera should put you, so the ring can go all the way round: pixels on the screen
  middle() {
    const { W, H, x0, x1, y0, y1 } = this.room;
    return { x: mid(W / 2, x0, x1), y: mid(H * 0.5, y0, y1) };
  }

  place() {
    const g = this.g;
    const h = g.hero;
    const { W, H, x0, x1, y0, y1 } = this.room;
    const p = g.R.project(h.x, h.y + 1, h.z);
    const cx = (this.cx = mid(p[0] * W, x0, x1));
    this.cy = mid(p[1] * H, y0, y1);
    const cy = this.cy + this.pull * 0.4 + this.slide;
    const grown = 1 - (1 - this.grown) ** 2;
    const R = this.R * (0.6 + 0.4 * grown);
    const clear = grown * (1 - Math.min(0.6, Math.abs(this.pull) / 160));
    const to = (node, x, y, more = '') => (node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${more}`);
    this.root.style.setProperty('--cx', `${cx}px`);
    this.root.style.setProperty('--cy', `${this.cy}px`);
    to(this.hoop, cx, cy, ` scale(${(R / 100).toFixed(3)})`);
    this.hoop.style.opacity = clear;
    const n = this.items.length;
    const step = TAU / clamp(n, 2, MOST);
    this.beads.forEach((b, i) => {
      const k = wrap(i - this.rot, n);
      const a = k * step - Math.PI / 2;
      const near = Math.max(0, 1 - Math.abs(k));
      const out = n > MOST ? clamp(MOST / 2 - Math.abs(k), 0, 1) : 1;
      to(b, cx + Math.cos(a) * R, cy + Math.sin(a) * R, ` scale(${(0.94 + near * 0.3).toFixed(3)})`);
      b.style.opacity = (Math.max(0.5, 1 - Math.abs(k) * 0.12) * out * clear).toFixed(3);
      b.style.zIndex = Math.round(near * 10);
      b.style.pointerEvents = out < 0.5 ? 'none' : '';
    });
    to(this.name, cx, cy - this.R - 56);
    this.name.style.opacity = clear;
    to(this.prev, cx - this.R - 38, this.cy);
    to(this.next, cx + this.R + 38, this.cy);
    to(this.which, cx, this.cy + this.R + 50);
  }

  // ------------------------------------------------------------- throwing
  // at the nearest foe you can see, or well ahead of you
  toss(id) {
    const g = this.g;
    if (!g.count(id)) {
      g.ui.toast(id === 'bomb' ? 'No firepots. A workbench can make them.' : 'No clatterboxes. A workbench can make them.', `i_${id}`);
      g.sound.play('ui_error');
      return;
    }
    const h = g.hero;
    const foe = id === 'bomb' ? h.pick(8, null) : null;
    let x = foe ? foe.x : h.x + h.dir.x * 5;
    let z = foe ? foe.z : h.z + h.dir.z * 5;
    if (!foe && !g.world.sees(h.x, h.z, x, z, h.y, h.y)) {
      x = h.x + h.dir.x * 2.4;
      z = h.z + h.dir.z * 2.4;
    }
    if (foe) h.lookAt(foe);
    g.take(id);
    g.combat.toss(h, x, z, id, foe ? foe.y : undefined);
  }
}
