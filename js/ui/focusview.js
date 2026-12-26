// The screen you see while time stands still.
import { $, el, tap } from './dom.js';
import { icon } from './icons.js';
import { clamp } from '../engine/math.js';

const GAP = 5; // between two labels

export class FocusView {
  constructor(g) {
    this.g = g;
    this.root = $('#aim');
  }

  open() {
    const g = this.g;
    g.ui.hud.show(false);
    $('#notices').classList.add('hidden');
    this.root.innerHTML = `
      <div class="aimtop"><h2></h2><div class="bar"><i></i></div><small></small></div>
      <div class="parts"></div>
      <div class="aimlow">
        <div class="aimshots"></div>
        <div class="aimrow">
          <button class="btn arrow prev" aria-label="Previous foe">${icon('left')}</button>
          <button class="btn leave">Cancel</button>
          <button class="btn hot fire">Fire</button>
          <button class="btn arrow next" aria-label="Next foe">${icon('right')}</button>
        </div>
      </div>`;
    this.root.classList.remove('hidden');
    tap($('.prev', this.root), () => this.step(-1));
    tap($('.next', this.root), () => this.step(1));
    tap($('.leave', this.root), () => {
      if (g.aim.queue.length) {
        g.aim.undo();
        this.draw();
      } else g.aim.leave();
    });
    tap($('.fire', this.root), () => g.aim.fire());
    this.draw();
  }

  close() {
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    $('#notices').classList.remove('hidden');
    this.g.ui.hud.show(true);
  }

  step(n) {
    this.g.aim.next(n);
    this.draw();
  }

  draw() {
    const g = this.g;
    const aim = g.aim;
    const f = aim.target;
    if (!f) return;
    $('h2', this.root).textContent = f.name;
    $('.aimtop i', this.root).style.transform = `scaleX(${clamp(f.hp / f.maxHp, 0, 1)})`;
    const calm = f.mood !== 'fight' && !f.type.still;
    $('small', this.root).textContent = f.type.still ? '' : calm ? 'Hasn’t noticed you: shots hit harder' : f.type.boss ? 'Tough: effects wear off sooner' : '';
    const box = $('.parts', this.root);
    box.innerHTML = '';
    this.spots = [];
    for (const [id, p] of Object.entries(aim.partsOf(f))) {
      const odds = Math.round(aim.odds(f, p) * 100);
      const n = aim.queue.filter((q) => q.foe === f && q.id === id).length;
      const tone = odds < 40 ? 'low' : odds < 65 ? 'mid' : '';
      const b = el(`<button class="part">${p.name}<b class="${tone}">${odds}%</b><small>${p.say}</small>${n ? `<u>${n}</u>` : ''}</button>`);
      tap(b, () => {
        aim.add(id);
        this.draw();
      });
      box.append(b);
      this.spots.push({ b, p, id, w: b.offsetWidth, h: b.offsetHeight });
    }
    const max = Math.floor(g.hero.focus / aim.cost + 0.001);
    $('.aimshots', this.root).innerHTML = Array.from({ length: max }, (_, i) => `<s class="${i < aim.queue.length ? 'on' : 'free'}"></s>`).join('');
    $('.leave', this.root).textContent = aim.queue.length ? 'Undo' : 'Cancel';
    $('.fire', this.root).disabled = !aim.queue.length;
    $('.fire', this.root).textContent = aim.queue.length ? `Fire ${aim.queue.length}` : 'Fire';
    for (const c of ['.prev', '.next']) $(c, this.root).disabled = aim.list.length < 2;
    this.place();
  }

  update() {
    if (this.g.aim.on) this.place();
  }

  // keeps each label beside the part it names, on screen and off its neighbors
  place() {
    const g = this.g;
    const f = g.aim.target;
    if (!f || !this.spots) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const tall = f.kind === 'eye' ? 1 : f.tall;
    const lift = f.kind === 'eye' ? 1 : 0;
    // where a height on the figure is on the screen
    const at = (up) => g.R.project(f.x, f.y + up + lift, f.z)[1] * h;
    const wide = clamp(w * 0.31, 104, 170);
    const mid = g.R.project(f.x, f.y + tall * 0.5 + lift, f.z);
    const cx = clamp(mid[0] * w, wide * 0.75, w - wide * 0.75);
    const wideScreen = w > h * 1.2;
    // clear of the name at the top and the buttons at the bottom, notch or no notch
    const roof = wideScreen ? 8 : $('.aimtop', this.root).offsetTop + $('.aimtop', this.root).offsetHeight + 4;
    const floor = $('.aimlow', this.root).offsetTop - 4;
    const put = (s, x, y) => {
      s.x = clamp(x, s.w / 2 + 4, w - s.w / 2 - 4);
      s.y = clamp(y, roof + s.h / 2, floor - s.h / 2);
    };
    if (wideScreen) {
      const high = Math.max(...this.spots.map((s) => s.h)) + GAP / 2;
      this.beside(cx, clamp(mid[1] * h, roof + high, floor - high), wide, put);
    } else {
      for (const s of this.spots) put(s, cx + s.p.side * wide, at(tall * s.p.at));
      // the middle ones sit above the head and below the feet, never on the figure
      const center = this.spots.filter((s) => !s.p.side).sort((a, b) => a.y - b.y);
      const [a, b] = center;
      if (b) {
        put(a, cx, Math.min(at(tall) - 40, mid[1] * h - 98));
        put(b, cx, Math.max(at(0) + 44, mid[1] * h + 98));
        // near the edge of the screen they'd end up on top of each other
        const gap = (a.h + b.h) / 2 + GAP - (b.y - a.y);
        if (gap > 0) a.y -= gap;
      } else if (a) put(a, cx, a.y + (f.kind === 'eye' ? 96 : f.piece ? 122 : a.p.at > 0.5 ? -70 : 70));
      for (const s of this.spots) if (s.p.side) this.between(s, center);
    }
    for (const s of this.spots) {
      s.b.style.left = `${s.x}px`;
      s.b.style.top = `${s.y}px`;
    }
  }

  // sideways there's no room above and below: two on each side instead
  beside(cx, y, wide, put) {
    const side = { head: [1, -1], arms: [1, 1], core: [-1, -1], body: [-1, -1], legs: [-1, 1] };
    for (const s of this.spots) {
      const [sx, sy] = this.spots.length === 1 ? [1, 0] : side[s.id];
      put(s, cx + sx * wide, y + (sy * (s.h + GAP)) / 2);
    }
  }

  // a label at the side slips up or down until it's clear of the middle ones
  between(s, center) {
    for (const c of center) {
      const close = Math.abs(s.x - c.x) < (s.w + c.w) / 2 + GAP;
      const need = (s.h + c.h) / 2 + GAP;
      if (!close || Math.abs(s.y - c.y) >= need) continue;
      s.y = c.y + (s.y > c.y ? need : -need);
    }
  }
}
