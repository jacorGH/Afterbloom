// The button for the Words of the Crown, and the moment you learn one.
// A tap says the word on the button. Hold it, slide to another, let go: that one is said instead.
import { $, el, img, tap } from './dom.js';
import { WORDS } from '../game/data.js';

const HOLD = 200; // milliseconds before the list opens

export class Wheel {
  constructor(g) {
    this.g = g;
    this.btn = $('#btnWord');
    this.root = $('#wheel');
    this.scene = $('#learn');
    this.on = false;
    const opt = { passive: false };
    this.btn.addEventListener('pointerdown', (e) => this.down(e), opt);
    this.btn.addEventListener('pointermove', (e) => this.move(e), opt);
    this.btn.addEventListener('pointerup', (e) => this.up(e));
    this.btn.addEventListener('pointercancel', () => this.close());
  }

  // the picture on the button. no word yet: no button
  show(id) {
    this.btn.classList.toggle('hidden', !id);
    if (id) this.btn.innerHTML = img(WORDS[id].icon, 3);
  }

  down(e) {
    e.preventDefault();
    e.stopPropagation();
    this.btn.setPointerCapture?.(e.pointerId);
    this.btn.classList.add('down');
    this.pressed = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.pressed && this.open(), HOLD);
  }

  move(e) {
    if (!this.on) return;
    e.preventDefault();
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-word]');
    this.pick(under ? under.dataset.word : null);
  }

  up() {
    clearTimeout(this.timer);
    this.btn.classList.remove('down');
    const was = this.pressed;
    this.pressed = false;
    if (!was) return;
    if (!this.on) {
      this.g.input.press('word');
      this.g.input.held.delete('word');
      return;
    }
    const id = this.chosen;
    this.close();
    if (id) this.g.words.speak(id);
  }

  open() {
    const g = this.g;
    const list = g.words.known;
    if (list.length < 2 || g.mode !== 'play') return;
    this.on = true;
    this.chosen = null;
    this.root.innerHTML = '';
    for (const id of list) this.root.append(el(`<div class="word" data-word="${id}">${img(WORDS[id].icon, 2)}<b>${WORDS[id].name}</b></div>`));
    this.root.classList.remove('hidden');
    g.sound.play('ui_open');
    g.buzz(10);
    g.tips.show('wheel');
  }

  pick(id) {
    if (this.chosen === id) return;
    this.chosen = id;
    this.root.querySelectorAll('.word').forEach((w) => w.classList.toggle('on', w.dataset.word === id));
    if (id) this.g.sound.play('ui_tab', { gap: 0.02 });
  }

  close() {
    clearTimeout(this.timer);
    this.pressed = false;
    this.btn.classList.remove('down');
    this.on = false;
    this.root.classList.add('hidden');
  }

  // ------------------------------------------------------------- a piece of the Crown speaks to you
  learn(id, done, over = 'A word of the Crown') {
    const g = this.g;
    const w = WORDS[id];
    const rgb = w.col.map((v) => Math.round(110 + v * 145)).join(',');
    g.mode = 'scene';
    g.input.on = false;
    g.input.clear();
    g.sound.hush(0.3);
    g.sound.play(`word_${id}`);
    g.shake(0.4);
    this.scene.innerHTML = `
      <div class="learnt" style="--word:${rgb}">
        <small>${over}</small>
        <h1>${[...w.name.toUpperCase()].map((c, i) => `<i style="animation-delay:${0.15 + i * 0.09}s">${c}</i>`).join('')}</h1>
        <p>${w.say}</p>
      </div>`;
    const b = el('<button class="btn hot">Say it</button>');
    tap(b, () => {
      this.scene.classList.add('hidden');
      this.scene.innerHTML = '';
      g.sound.hush(1);
      g.mode = 'play';
      g.input.on = true;
      g.words.learn(id);
      g.words.speak(id, true);
      g.ui.hud.refresh();
      done?.();
    });
    $('.learnt', this.scene).append(b);
    this.scene.classList.remove('hidden');
  }
}
