// Painted slides with a few words under each: the prologue, the reveal and the endings.
import { $, el, safe, tap } from './dom.js';

export class Slides {
  constructor(g) {
    this.g = g;
    this.root = $('#slides');
  }

  // list: [{ art, text }]
  play(list, done, skip = false) {
    this.list = list;
    this.done = done;
    this.i = -1;
    this.root.innerHTML = `<div class="slidetext"><p></p></div><div class="tapon">Tap to go on</div>${skip ? '<button class="skip">Skip</button>' : ''}`;
    this.root.classList.remove('hidden');
    if (skip) tap($('.skip', this.root), () => this.end());
    this.root.onclick = () => this.next();
    for (const a of new Set(list.map((s) => s.art))) new Image().src = `./assets/scenes/${a}.webp`;
    this.next();
  }

  next() {
    const now = performance.now();
    if (now - (this.last || 0) < 350) return;
    this.last = now;
    this.i++;
    if (this.i >= this.list.length) {
      this.end();
      return;
    }
    const s = this.list[this.i];
    this.g.sound.play('ui_page', { vol: 0.6 });
    const same = this.i && this.list[this.i - 1].art === s.art;
    if (!same) {
      const old = this.root.querySelectorAll('.slide');
      const d = el(`<div class="slide" style="background-image:url(./assets/scenes/${s.art}.webp)"></div>`);
      this.root.prepend(d);
      const way = this.i % 2 ? 1 : -1;
      // a slow drift across the painting
      d.animate(
        [{ backgroundPosition: `${50 - way * 16}% 50%`, transform: 'scale(1.03)' }, { backgroundPosition: `${50 + way * 16}% 50%`, transform: 'scale(1.12)' }],
        { duration: 26000, fill: 'forwards', easing: 'ease-out' },
      );
      requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on')));
      old.forEach((o) => {
        o.classList.remove('on');
        setTimeout(() => o.remove(), 1200);
      });
    }
    const p = $('.slidetext p', this.root);
    p.innerHTML = safe(s.text);
    p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'ease-out' });
  }

  end() {
    if (!this.done) return;
    const fn = this.done;
    this.done = null;
    this.root.onclick = null;
    fn();
    setTimeout(() => {
      if (this.done) return;
      this.root.classList.add('hidden');
      this.root.innerHTML = '';
    }, 30);
  }

  // stepping out under the sky for the first time
  reveal(done, o = {}) {
    const g = this.g;
    g.sound.music('intro');
    g.sound.play('reveal');
    this.root.innerHTML = `<div class="slide" style="background-image:url(./assets/scenes/${o.art || 'tower'}.webp)"></div><div class="bigname">${o.big || 'Afterbloom'}</div><div class="tapon">${o.small || 'Chapter One'}</div>`;
    this.root.classList.remove('hidden');
    const d = $('.slide', this.root);
    d.animate([{ backgroundPosition: '20% 50%', transform: 'scale(1.25)' }, { backgroundPosition: '72% 50%', transform: 'scale(1.02)' }], { duration: 9000, fill: 'forwards', easing: 'ease-in-out' });
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on')));
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      this.finish = null;
      this.root.onclick = null;
      this.root.classList.add('hidden');
      this.root.innerHTML = '';
      done();
    };
    this.finish = end;
    setTimeout(() => (this.root.onclick = end), 2200);
    setTimeout(end, 9000);
  }
}
