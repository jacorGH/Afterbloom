// The front door: continue, start again, practice, settings.
import { $, el, img, isApple, tap } from './dom.js';
import { VERSION, DIFFICULTY } from '../config.js';
import { PROLOGUE } from '../story/story.js';
import { Sound } from '../engine/sound.js';
import * as Save from '../game/state.js';

const ABOUT = {
  gentle: 'You’re here for the story. Foes hit softly and take turns.',
  normal: 'Dodge, or be sorry.',
  fierce: 'They hit hard, they see far, and they don’t wait in line.',
};

export class Title {
  constructor(g) {
    this.g = g;
    this.root = $('#title');
  }

  get on() {
    return !this.root.classList.contains('hidden');
  }

  open() {
    const g = this.g;
    const saved = Save.hasSave();
    g.ui.hud.show(false);
    g.ui.quiet();
    this.root.innerHTML = `
      <div class="logo"><h1>Afterbloom</h1><p>${Save.loadState()?.flags.letter ? 'Chapter Two' : 'Chapter One'}</p></div>
      <div>
        <div class="menu"></div>
        <p class="credit">© Jacob Cooper · JustForFunGames · ${VERSION}</p>
      </div>`;
    const menu = $('.menu', this.root);
    const add = (text, style, fn) => {
      const b = el(`<button class="btn ${style}">${text}</button>`);
      tap(b, () => {
        g.sound.start();
        g.sound.play('ui_select');
        fn(b);
      });
      menu.append(b);
    };
    if (g.ui.restart) {
      add('Update ready<small>Tap to restart</small>', '', (b) => {
        b.textContent = 'Restarting…';
        g.ui.restart();
      });
    }
    if (saved) {
      const s = Save.loadState();
      add(`Continue${s ? `<small>${s.name}, level ${s.level}</small>` : ''}`, 'hot', () => this.start(() => g.resume()));
    }
    add('New Game', saved ? '' : 'hot', () => this.fresh(saved));
    add('Practice Yard', '', () => this.start(() => g.ui.range.begin()));
    add('How to Play', '', () => g.ui.sheet.open('howto'));
    add('Settings', '', () => g.ui.sheet.open('settings'));
    this.root.classList.remove('hidden');
    this.offerSound();
  }

  // most iPhones are on silent, and nobody would guess there's music
  offerSound() {
    const g = this.g;
    if (!isApple() || !Sound.canBeLoud || g.settings.loud) return;
    const b = el('<button class="nosound">No sound? Tap here</button>');
    tap(b, () => {
      g.sound.start();
      g.set('loud', true);
      g.sound.play('ui_select');
      b.disabled = true;
      b.textContent = 'It plays even on silent now';
      setTimeout(() => b.remove(), 3500);
    });
    $('.logo', this.root).append(b);
  }

  fresh(saved) {
    const pick = () => {
      const g = this.g;
      g.ui.ask('How hard?', 'You can change this at any time.', Object.entries(DIFFICULTY).map(([k, d]) => [
        `${d.name}<small>${ABOUT[k]}</small>`, k === 'normal' ? 'hot' : '', () => {
          g.set('difficulty', k);
          this.prologue();
        },
      ]));
    };
    if (!saved) {
      pick();
      return;
    }
    this.g.ui.confirm('Start again?', 'Your saved game will be replaced. You can keep a copy of it first, under Settings.', 'Start again', pick, true);
  }

  prologue() {
    const g = this.g;
    this.root.classList.add('hidden');
    g.mode = 'scene';
    g.sound.music('intro');
    Save.keepSaves();
    g.ui.slides.play(PROLOGUE, () => this.start(() => g.newGame(), true), true);
  }

  // leaves the title with a short fade, then runs fn
  start(fn, now = false) {
    const g = this.g;
    const go = () => {
      this.root.classList.add('hidden');
      g.showroom = null;
      fn();
      g.input.on = g.mode === 'play';
      g.ui.hud.show(g.mode === 'play');
      g.ui.hud.refresh();
      g.fadeIn();
    };
    if (now) {
      g.fade = 0;
      go();
    } else g.fadeOut(go);
  }

  // back here from the game
  leave() {
    const g = this.g;
    g.input.on = false;
    g.fadeOut(() => {
      g.ui.boss(null);
      g.ui.range.close();
      g.openShowroom();
      this.open();
      g.fadeIn();
    });
  }
}

// ------------------------------------------------------------- once, on iPhone Safari
export function homeHint(g) {
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!isApple() || installed) return;
  try {
    if (localStorage.getItem('afterbloom.homehint')) return;
    localStorage.setItem('afterbloom.homehint', '1');
  } catch {
    return;
  }
  const pic = el(`<div class="boxpic">${img('sleeper', 4)}</div>`);
  g.ui.ask('Play it full screen', 'Tap Safari’s Share button, then “Add to Home Screen”. If you can’t see Share, tap the three dots first. The game then opens like an app and works offline, and your saves are safer there. It keeps its own save, so do this before you start.', [['Got it', 'hot', null]], pic);
}
