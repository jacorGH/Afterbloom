// Starts everything: loads the art, opens the title, and keeps the pictures coming.
import { loadArt } from './engine/atlas.js';
import { Game } from './game/game.js';
import { homeHint } from './ui/title.js';
import { APP } from './config.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

// ------------------------------------------------------------- a phone game, not a web page
for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) {
  document.addEventListener(type, (e) => {
    if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault();
  }, { passive: false });
}
document.addEventListener('touchmove', (e) => {
  const list = e.target.closest?.('.scroll');
  const box = e.target.closest?.('input[type=range], textarea');
  if (e.touches.length > 1 || (!list && !box)) e.preventDefault();
}, { passive: false });
// swiping in from the edge of the screen must not leave the game
document.addEventListener('touchstart', (e) => {
  const x = e.touches[0].clientX;
  const edge = x < 26 || x > window.innerWidth - 26;
  if (edge && !e.target.closest?.('button, input, textarea, label, .scroll')) e.preventDefault();
}, { passive: false });
// the keyboard can leave the page pushed up when it closes
document.addEventListener('focusout', () => setTimeout(() => window.scrollTo(0, 0), 60));
let lastTouch = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now();
  // a second tap in quick succession must not zoom the page
  if (now - lastTouch < 320 && !e.target.closest?.('button, input, textarea, .scroll, #talk, #slides, label')) e.preventDefault();
  lastTouch = now;
}, { passive: false });

// ------------------------------------------------------------- keep the screen on
let lock = null;
async function stayAwake() {
  try {
    if (!lock && navigator.wakeLock && !document.hidden) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => (lock = null));
    }
  } catch {
    lock = null;
  }
}

function sorry(e) {
  console.error(e);
  $('#loadText').textContent = `This phone couldn’t start the game. ${e.message}`;
}

async function boot() {
  let n = 0;
  const step = () => {
    n++;
    $('.loadbar i').style.width = `${Math.min(92, n * 21)}%`;
  };
  await Promise.all([loadArt(step), document.fonts ? Promise.race([document.fonts.load('500 40px "Grenze Gotisch"'), new Promise((r) => setTimeout(r, 2500))]) : null]);
  $('#loadText').textContent = 'Building the wasteland…';
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 20)));
  const g = new Game($('#game'));
  window.afterbloom = g; // handy in a browser's console
  g.openShowroom();
  g.fade = 0;
  g.fadeIn();
  g.ui.title.open();
  $('.loadbar i').style.width = '100%';
  $('#load').classList.add('gone');
  setTimeout(() => $('#load').remove(), 700);
  homeHint(g);
  if (sessionStorage.getItem(`${APP}.back`)) {
    // the phone dropped our graphics a moment ago: carry straight on
    sessionStorage.removeItem(`${APP}.back`);
    g.ui.title.start(() => g.resume());
  }
  wire(g);
  run(g);
  return g;
}

function wire(g) {
  const first = () => {
    g.sound.start();
    stayAwake();
  };
  for (const type of ['pointerup', 'touchend', 'keydown']) window.addEventListener(type, first, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      g.save();
      g.sound.sleep();
      g.input.clear();
      if (g.mode === 'play' && g.fighting) g.ui.pause();
    } else {
      g.sound.wake();
      stayAwake();
    }
  });
  window.addEventListener('pagehide', () => g.save());
  window.addEventListener('resize', () => g.apply());
  $('#game').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    const playing = !g.showroom && g.place !== 'range';
    g.save();
    if (playing) sessionStorage.setItem(`${APP}.back`, '1');
    setTimeout(() => location.reload(), 400);
  });
}

function run(g) {
  let last = performance.now();
  let bad = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (g.frozen) return; // tests step the game by hand
    const ms = now - last;
    last = now;
    if (document.hidden) return;
    try {
      g.update(ms / 1000);
      g.draw();
      g.measure(ms);
      bad = 0;
    } catch (e) {
      // one bad picture never stops the game
      if (bad++ < 3) console.error(e);
    }
  };
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------- offline play and updates
function offline() {
  if (!('serviceWorker' in navigator) || params.has('nosw')) return;
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!secure) return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (w) => {
      if (!w || !navigator.serviceWorker.controller) return;
      const g = window.afterbloom;
      g.ui.newVersion(() => {
        g.save();
        w.postMessage('use-new-version');
      });
    };
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => w.state === 'installed' && offer(w));
    });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => !document.hidden && reg.update().catch(() => {}));
  }).catch(() => {});
  let once = false;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (once || !had) return;
    once = true;
    location.reload();
  });
}

boot().then(offline, sorry);
