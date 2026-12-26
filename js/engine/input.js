// Thumbs, keyboard and gamepad. The left side of the screen moves you, the
// buttons sit on the right. In the left-handed layout the two swap.
const KEYS = {
  Space: 'jump', KeyJ: 'attack',
  KeyK: 'shoot', KeyL: 'dodge', ShiftLeft: 'dodge',
  KeyF: 'focus', KeyE: 'use', KeyC: 'sneak', KeyH: 'tonic',
  KeyR: 'word', Digit1: 'word1', Digit2: 'word2', Digit3: 'word3', Digit4: 'word4', Digit5: 'word5',
  Tab: 'ring', KeyQ: 'ring', Escape: 'menu', KeyM: 'map',
};
const PAD = { 0: 'jump', 1: 'dodge', 2: 'attack', 3: 'use', 4: 'word', 5: 'focus', 12: 'tonic', 13: 'sneak', 7: 'shoot', 10: 'sneak', 8: 'ring', 9: 'menu' };
const HOLD = 0.2; // a press still counts this long after the tap, in seconds

export class Input {
  constructor() {
    this.x = 0;
    this.z = 0;
    this.push = 0; // how far the stick is pushed, 0 to 1
    this.rawX = 0; // the same before anyone asks whether you're allowed to walk. menus read these
    this.rawZ = 0;
    this.on = false; // true while you control the hero
    this.lefty = false;
    this.waiting = {};
    this.held = new Set();
    this.keys = new Set();
    this.stick = null;
    this.base = document.getElementById('stick');
    this.knob = document.getElementById('knob');
    this.pad = document.getElementById('touch');
    this.fingers = new Map();
    this.padWas = {};
    this.bind();
  }

  bind() {
    const opt = { passive: false };
    this.pad.addEventListener('pointerdown', (e) => this.down(e), opt);
    window.addEventListener('pointermove', (e) => this.moved(e), opt);
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    window.addEventListener('blur', () => this.clear());
    document.querySelectorAll('[data-btn]').forEach((el) => this.button(el));
    window.addEventListener('keydown', (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.repeat) return;
      this.keys.add(e.code);
      const b = KEYS[e.code];
      if (b) {
        e.preventDefault();
        this.press(b);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (KEYS[e.code]) this.held.delete(KEYS[e.code]);
    });
    this.twoThumbs();
  }

  button(el) {
    const name = el.dataset.btn;
    if (name === 'word') return; // js/ui/wheel.js looks after that one
    if (name === 'ring') {
      // opens a panel, so it waits for the finger to lift. otherwise the same
      // tap would land on the panel and close it again
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      el.addEventListener('click', () => {
        this.press(name);
        this.held.delete(name);
      });
      return;
    }
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('down');
      this.press(name);
    });
    const off = () => {
      el.classList.remove('down');
      this.held.delete(name);
    };
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }

  press(name) {
    this.held.add(name);
    this.waiting[name] = performance.now();
    this.onPress?.(name);
  }

  // true once per tap
  hit(name) {
    const t = this.waiting[name];
    if (!t) return false;
    if (performance.now() - t > HOLD * 1000) {
      delete this.waiting[name];
      return false;
    }
    delete this.waiting[name];
    return true;
  }

  isHeld(name) {
    return this.held.has(name);
  }

  // the stick appears where the thumb lands, on its own part of the screen
  down(e) {
    if (!this.on || this.stick || this.two) return;
    const w = window.innerWidth;
    const mine = this.lefty ? e.clientX > w * 0.54 : e.clientX < w * 0.46;
    if (!mine) return;
    e.preventDefault();
    this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
    this.base.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    this.base.classList.add('on');
    this.onPress?.('stick');
    this.knob.style.transform = '';
  }

  moved(e) {
    const s = this.stick;
    if (!s || e.pointerId !== s.id) return;
    e.preventDefault();
    const R = 50;
    let dx = e.clientX - s.ox;
    let dy = e.clientY - s.oy;
    const l = Math.hypot(dx, dy);
    if (l > R) {
      // the base follows, so your thumb never runs out of room
      s.ox += (dx / l) * (l - R);
      s.oy += (dy / l) * (l - R);
      this.base.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
      dx *= R / l;
      dy *= R / l;
    }
    s.x = dx / R;
    s.y = dy / R;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  up(e) {
    if (this.stick && e.pointerId === this.stick.id) this.dropStick();
  }

  dropStick() {
    this.stick = null;
    this.base.classList.remove('on');
  }

  clear() {
    this.keys.clear();
    this.held.clear();
    this.waiting = {};
    this.dropStick();
  }

  // two thumbs landing together and sliding the same way open the ring menu.
  // a thumb already steering never counts
  twoThumbs() {
    const cap = { capture: true };
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      const now = e.timeStamp; // when it really landed, even if the phone was busy
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: now });
      this.two = null;
      if (this.fingers.size !== 2) return;
      const [a, b] = [...this.fingers.values()];
      const still = Math.hypot(a.x - a.sx, a.y - a.sy) < 14;
      if (Math.abs(a.t - b.t) < 160 && still) this.two = { t: now };
    }, cap);
    window.addEventListener('pointermove', (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      f.x = e.clientX;
      f.y = e.clientY;
      if (!this.two || this.two.done || this.fingers.size !== 2) return;
      if (e.timeStamp - this.two.t > 500) {
        this.two = null;
        return;
      }
      const [a, b] = [...this.fingers.values()];
      const ax = a.x - a.sx;
      const ay = a.y - a.sy;
      const bx = b.x - b.sx;
      const by = b.y - b.sy;
      const la = Math.hypot(ax, ay);
      const lb = Math.hypot(bx, by);
      if (la > 30 && lb > 30 && (ax * bx + ay * by) / (la * lb) > 0.72) {
        this.two.done = true;
        this.clear();
        this.onTwoThumbs?.();
      }
    }, cap);
    const gone = (e) => {
      this.fingers.delete(e.pointerId);
      if (!this.fingers.size) this.two = null;
    };
    window.addEventListener('pointerup', gone, cap);
    window.addEventListener('pointercancel', gone, cap);
  }

  update() {
    let x = 0;
    let z = 0;
    if (this.stick) {
      x = this.stick.x;
      z = this.stick.y;
    }
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) z -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) z += 1;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const g = [...pads].find((p) => p);
    if (g) {
      const ax = g.axes[0] || 0;
      const az = g.axes[1] || 0;
      if (Math.hypot(ax, az) > 0.2) {
        x += ax;
        z += az;
      }
      for (const [i, name] of Object.entries(PAD)) {
        const p = !!(g.buttons[i] && g.buttons[i].pressed);
        if (p && !this.padWas[i]) this.press(name);
        if (!p && this.padWas[i]) this.held.delete(name);
        this.padWas[i] = p;
      }
    }
    this.rawX = x;
    this.rawZ = z;
    const l = Math.hypot(x, z);
    const dead = 0.16;
    if (!this.on || l < dead) {
      this.x = this.z = this.push = 0;
      return;
    }
    this.push = Math.min(1, (l - dead) / (1 - dead) + 0.12);
    this.x = x / l;
    this.z = z / l;
  }
}
