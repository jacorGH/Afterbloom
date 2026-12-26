// The ring menu: two thumbs sliding together, or the star under the map.
import { $, el, img, tap } from './dom.js';
import { icon } from './icons.js';
import { Sky } from '../game/sky.js';

export class Ring {
  constructor(g) {
    this.g = g;
    this.root = $('#ring');
    this.root.addEventListener('click', () => performance.now() - this.since > 250 && this.close());
  }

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
    this.since = performance.now();
    g.state.tips.ring = true;
    const s = g.state;
    const sheet = (tab) => () => {
      this.close(true);
      g.ui.sheet.open(tab);
    };
    const yard = g.place === 'range';
    const list = yard
      ? [
          ['Outfits', icon('coat'), sheet('outfits')],
          ['Firepot', img('i_bomb', 4), () => this.throwIt('bomb'), g.count('bomb')],
          ['Clatterbox', img('i_lure', 4), () => this.throwIt('lure'), g.count('lure')],
          ['Menu', icon('gear'), () => this.menu()],
        ]
      : [
          ['Pack', icon('pack'), sheet('pack')],
          ['Outfits', icon('coat'), sheet('outfits')],
          ['Skills', icon('star'), sheet('skills'), s.picks || ''],
          ['Firepot', img('i_bomb', 4), () => this.throwIt('bomb'), g.count('bomb')],
          ['Menu', icon('gear'), () => this.menu()],
          ['Clatterbox', img('i_lure', 4), () => this.throwIt('lure'), g.count('lure')],
          ['Map', icon('map'), sheet('map')],
          ['Journal', icon('quill'), sheet('journal')],
        ];
    this.root.innerHTML = `
      <div class="ringmid"><strong>${yard ? 'Yard' : s.name}</strong>
      <span>Level ${s.level}</span><span>${s.chips} chips</span><span>${g.world.outdoors ? Sky.words(s.clock) : g.world.def.name}</span></div>`;
    const r = Math.min(window.innerWidth * 0.37, window.innerHeight * 0.36, 150);
    list.forEach(([name, art, fn, n], i) => {
      const a = (i / list.length) * Math.PI * 2 - Math.PI / 2;
      const b = el(`<button class="petal ${n === 0 ? 'off' : ''}" style="left:calc(50% + ${(Math.cos(a) * r).toFixed(1)}px);top:calc(50% + ${(Math.sin(a) * r).toFixed(1)}px);animation-delay:${i * 14}ms"><i>${art}${n ? `<u>${n}</u>` : ''}</i>${name}</button>`);
      tap(b, fn);
      this.root.append(b);
    });
    this.root.classList.remove('hidden');
  }

  close(quiet = false) {
    const g = this.g;
    if (!this.on) return;
    this.root.classList.add('hidden');
    if (g.mode === 'menu') {
      g.mode = 'play';
      g.input.on = true;
    }
    if (!quiet) g.sound.play('ui_close');
  }

  menu() {
    this.close(true);
    this.g.ui.pause();
  }

  throwIt(id) {
    this.close(true);
    this.toss(id);
  }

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
