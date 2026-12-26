// What you see while you play: bars, buttons, the little map, and floating numbers.
import { $, img } from './dom.js';
import { icon } from './icons.js';
import { QUESTS } from '../story/quests.js';
import { clamp, dist } from '../engine/math.js';
import { images } from '../engine/atlas.js';

const COLORS = { '': '#fff1da', big: '#ffd27a', bad: '#ff7a7a', good: '#8ff8ec', dim: '#b9aac6', alert: '#ff6a5a', ask: '#ffe08a' };

export class Hud {
  constructor(g) {
    this.g = g;
    this.root = $('#hud');
    this.hp = $('#barHp i');
    this.hpText = $('#barHp b');
    this.focus = $('#barFocus i');
    this.notch = $('#barFocus u');
    this.goal = $('#goal');
    this.use = $('#btnUse');
    this.mini = $('#mini').getContext('2d');
    this.bossBox = $('#boss');
    this.ink = $('#ink');
    this.pen = this.ink.getContext('2d');
    const art = { btnAttack: 'sword', btnJump: 'jump', btnShoot: 'pistol', btnDodge: 'dodge', btnFocus: 'focus', btnSneak: 'sneak', btnRing: 'ring' };
    for (const [id, name] of Object.entries(art)) $(`#${id}`).innerHTML = icon(name);
    $('#btnTonic').innerHTML = `${img('i_tonic', 3)}<em>0</em>`;
    this.tonics = $('#btnTonic em');
    this.goal.addEventListener('animationend', () => this.goal.classList.remove('new'));
    this.goal.addEventListener('click', () => g.mode === 'play' && g.ui.sheet.open('journal'));
    this.was = {};
    this.miniT = 0;
  }

  show(on) {
    this.root.classList.toggle('hidden', !on);
  }

  sneak(on) {
    $('#btnSneak').classList.toggle('on', on);
  }

  // only touch the page when something really changed
  put(key, value, fn) {
    if (this.was[key] === value) return;
    this.was[key] = value;
    fn(value);
  }

  refresh() {
    this.was = {};
  }

  // the button that comes and goes by your thumb
  offer(o) {
    const key = o ? `${o.label}|${o.name || ''}|${o.icon}|${o.bad ? 1 : 0}` : '';
    this.put('offer', key, () => {
      this.use.classList.toggle('hidden', !o);
      if (!o) return;
      this.use.classList.toggle('bad', !!o.bad);
      this.use.innerHTML = `${icon(o.icon)}<span>${o.label}${o.name ? `<small>${o.name}</small>` : ''}</span>`;
    });
  }

  boss(w) {
    this.bossFoe = w;
    this.bossBox.classList.toggle('hidden', !w);
    document.body.classList.toggle('bossbar', !!w);
    if (w) $('span', this.bossBox).textContent = w.name;
  }

  update(dt) {
    const g = this.g;
    const h = g.hero;
    if (!h || g.showroom) return;
    const s = g.state;
    this.put('hp', `${Math.round(s.hp)}/${h.maxHp}`, () => {
      this.hp.style.transform = `scaleX(${clamp(s.hp / h.maxHp, 0, 1)})`;
      this.hpText.textContent = Math.ceil(s.hp);
    });
    this.put('focus', Math.round(h.focus), () => (this.focus.style.transform = `scaleX(${clamp(h.focus / h.maxFocus, 0, 1)})`));
    this.put('notch', `${h.maxFocus}/${g.aim.cost}`, () => this.notch.style.setProperty('--shot', `${(g.aim.cost / h.maxFocus) * 100}%`));
    this.put('gun', !!s.built.pistol, (on) => {
      $('#btnShoot').classList.toggle('hidden', !on);
      $('#btnFocus').classList.toggle('hidden', !on);
      $('#charges').classList.toggle('hidden', !on);
      $('#barFocus').classList.toggle('hidden', !on);
    });
    this.put('charges', `${h.charges}/${h.maxCharges}`, () => {
      $('#charges').innerHTML = Array.from({ length: h.maxCharges }, (_, i) => `<s class="${i < h.charges ? 'on' : ''}"></s>`).join('');
      $('#btnShoot').classList.toggle('off', h.charges < 1);
    });
    this.put('ready', h.focus >= g.aim.cost, (on) => {
      $('#btnFocus').classList.toggle('off', !on);
      $('#btnFocus').classList.toggle('ready', on && g.fighting);
    });
    this.put('tonic', g.count('tonic'), (n) => {
      this.tonics.textContent = n;
      $('#btnTonic').classList.toggle('off', !n);
    });
    this.put('sneaking', h.sneaking, (on) => this.sneak(on));
    const word = g.words.current || '';
    this.put('word', word, () => g.ui.wheel.show(word));
    this.put('breath', Math.ceil((g.words.rest / g.words.total) * 40), (n) => $('#btnWord').style.setProperty('--wait', n / 40));
    const st = s.quests[s.track];
    // out of the way while you fight
    const busy = g.place === 'range' || g.fighting || g.trial;
    const goal = !busy && st && !st.done ? QUESTS[s.track].steps[st.stage][0] : '';
    this.put('goal', goal, () => {
      this.goal.textContent = goal;
      this.goal.classList.toggle('hidden', !goal);
      if (goal && goal !== this.lastGoal) {
        // a new step lights up for a moment
        this.lastGoal = goal;
        this.goal.classList.remove('new');
        void this.goal.offsetWidth;
        this.goal.classList.add('new');
      }
    });
    if (this.bossFoe) {
      const b = this.bossFoe;
      this.put('boss', Math.ceil(b.hp), () => ($('#boss i').style.transform = `scaleX(${clamp(b.hp / b.maxHp, 0, 1)})`));
      if (b.dead || g.foes.indexOf(b) < 0) this.boss(null);
    }
    this.miniT -= dt;
    if (this.miniT < 0) {
      this.miniT = 0.08;
      this.drawMini();
    }
  }

  // ------------------------------------------------------------- the little map
  drawMini() {
    const g = this.g;
    const c = this.mini;
    const S = 168;
    const R = S / 2;
    const h = g.hero;
    const m = g.ui.map.picture();
    c.clearRect(0, 0, S, S);
    c.save();
    c.beginPath();
    c.arc(R, R, R - 5, 0, 7);
    c.clip();
    c.fillStyle = '#0d0819';
    c.fillRect(0, 0, S, S);
    const k = g.world.outdoors ? 4.2 : 6.4; // pixels for each step
    c.imageSmoothingEnabled = false;
    c.drawImage(m.canvas, R - h.x * k, R - h.z * k, m.canvas.width * (k / m.scale), m.canvas.height * (k / m.scale));
    const dot = (x, z, col, r = 4.5) => {
      c.fillStyle = '#0b0716';
      c.beginPath();
      c.arc(R + (x - h.x) * k, R + (z - h.z) * k, r + 1.8, 0, 7);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.arc(R + (x - h.x) * k, R + (z - h.z) * k, r, 0, 7);
      c.fill();
    };
    for (const p of g.people) dot(p.x, p.z, '#8fd0ff', 3.5);
    for (const f of g.friends) dot(f.x, f.z, '#7ff4ea', 3.5);
    for (const f of g.foes) {
      if (f.dead || f.type.still) continue;
      const d = dist(f, h);
      if (f.mood === 'fight' || (d < 13 && g.sees(h, f))) dot(f.x, f.z, g.hostile(f) ? '#ff5a5a' : '#ffd27a', 4);
    }
    c.restore();
    c.lineWidth = 4;
    c.strokeStyle = '#0b0716';
    c.beginPath();
    c.arc(R, R, R - 3, 0, 7);
    c.stroke();
    c.lineWidth = 2.5;
    c.strokeStyle = '#8d77b4';
    c.beginPath();
    c.arc(R, R, R - 6, 0, 7);
    c.stroke();
    const t = g.marker();
    if (t) {
      const dx = (t.x - h.x) * k;
      const dz = (t.z - h.z) * k;
      const l = Math.hypot(dx, dz);
      const q = Math.min(1, (R - 13) / (l || 1));
      this.diamond(c, R + dx * q, R + dz * q, 10, l > R - 13);
    }
    // you
    c.save();
    c.translate(R, R);
    c.rotate(Math.atan2(h.dir.z, h.dir.x));
    c.fillStyle = '#0b0716';
    c.beginPath();
    c.moveTo(13, 0);
    c.lineTo(-9, 10);
    c.lineTo(-4, 0);
    c.lineTo(-9, -10);
    c.fill();
    c.fillStyle = '#fff6e0';
    c.beginPath();
    c.moveTo(9.5, 0);
    c.lineTo(-6, 6.6);
    c.lineTo(-2.5, 0);
    c.lineTo(-6, -6.6);
    c.fill();
    c.restore();
  }

  diamond(c, x, y, r, far) {
    c.fillStyle = '#0b0716';
    c.beginPath();
    c.moveTo(x, y - r - 3);
    c.lineTo(x + r + 3, y);
    c.lineTo(x, y + r + 3);
    c.lineTo(x - r - 3, y);
    c.fill();
    c.fillStyle = far ? '#ffc05a' : '#ffe9b0';
    c.beginPath();
    c.moveTo(x, y - r);
    c.lineTo(x + r, y);
    c.lineTo(x, y + r);
    c.lineTo(x - r, y);
    c.fill();
  }

  // ------------------------------------------------------------- numbers, names and the quest marker
  drawInk() {
    const g = this.g;
    const sharp = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const hgt = window.innerHeight;
    if (this.ink.width !== Math.round(w * sharp) || this.ink.height !== Math.round(hgt * sharp)) {
      this.ink.width = Math.round(w * sharp);
      this.ink.height = Math.round(hgt * sharp);
    }
    const c = this.pen;
    c.setTransform(sharp, 0, 0, sharp, 0, 0);
    c.clearRect(0, 0, w, hgt);
    if (g.showroom || g.mode === 'scene' || g.mode === 'title') return;
    const at = (x, y, z) => {
      const p = g.R.project(x, y, z);
      return [p[0] * w, p[1] * hgt, p[2]];
    };
    c.textAlign = 'center';
    c.lineJoin = 'round';
    if (g.mode === 'play' && !g.aim.firing) this.marker(c, at, w, hgt);
    for (const q of g.fx.words) {
      const k = q.t / q.life;
      const [x, y] = at(q.x, q.y + 0.2 + (1 - (1 - k) ** 3) * 0.75, q.z);
      const pop = Math.min(1, q.t * 9);
      const size = (q.kind === 'big' ? 27 : q.kind === 'alert' || q.kind === 'ask' ? 34 : 21) * (0.6 + pop * 0.4);
      c.globalAlpha = clamp((1 - k) * 2.6, 0, 1);
      c.font = `600 ${size}px Grenze, serif`;
      c.lineWidth = 5;
      c.strokeStyle = '#150f26';
      c.strokeText(q.text, x, y);
      c.fillStyle = COLORS[q.kind] || COLORS[''];
      c.fillText(q.text, x, y);
    }
    c.globalAlpha = 1;
    g.words.ink(c, at);
    if (g.mode === 'play' || g.mode === 'focus') this.bars(c, at);
  }

  // health over anyone you've hurt
  bars(c, at) {
    const g = this.g;
    for (const f of g.foes) {
      if (f.dead || f.type.boss || f.hp >= f.maxHp || (f.hurtT || 0) < 0) continue;
      const [x, y] = at(f.x, f.y + f.tall + 0.22, f.z);
      c.fillStyle = '#0b0716';
      c.fillRect(x - 23, y - 3, 46, 7);
      c.fillStyle = '#d8405a';
      c.fillRect(x - 22, y - 2, 44 * clamp(f.hp / f.maxHp, 0, 1), 5);
    }
  }

  // a gold diamond over the goal, or at the edge of the screen pointing to it
  marker(c, at, w, hgt) {
    const g = this.g;
    const m = g.marker();
    if (!m || g.fighting) return;
    const h = g.hero;
    const d = dist(m, h);
    if (d < 1.6) return;
    const y = g.world.at(m.x, m.z) + 2.5;
    let [x, sy, depth] = at(m.x, y, m.z);
    const top = 128;
    const low = hgt - (hgt > w ? 330 : 90);
    const side = 30;
    const out = depth < 1 || x < side || x > w - side || sy < top || sy > low;
    if (out) {
      const [cx, cy] = at(h.x, h.y + 1, h.z);
      let dx = m.x - h.x;
      let dy = (m.z - h.z) * 0.8;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const kx = dx > 0 ? (w - side - cx) / dx : dx < 0 ? (side - cx) / dx : 1e9;
      const ky = dy > 0 ? (low - cy) / dy : dy < 0 ? (top - cy) / dy : 1e9;
      const k = Math.min(kx, ky);
      x = cx + dx * k;
      sy = cy + dy * k;
    }
    const bob = Math.sin(g.time * 3.4) * 3;
    c.globalAlpha = 0.92;
    this.diamond(c, x, sy + (out ? 0 : bob), 8, out);
    c.globalAlpha = 1;
    if (d < 9) return;
    c.font = '600 14px Grenze, serif';
    c.lineWidth = 4;
    c.strokeStyle = '#150f26';
    const text = `${Math.round(d)}`;
    c.strokeText(text, x, sy + 27);
    c.fillStyle = '#ffe9b0';
    c.fillText(text, x, sy + 27);
  }
}

// a character's head and shoulders, drawn moving, for the talking box
export function paintUnit(canvas, unit, time, scale) {
  const a = unit.a.breathing || unit.a.idle;
  const f = a[Math.floor(time * 12) % a.length];
  if (!f) return;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingEnabled = false;
  const room = canvas.height - 2 * scale;
  const feet = unit.h * scale < room ? canvas.height : 2 * scale + unit.h * scale;
  const x = canvas.width / 2 + (f.left + (unit.nudge || 0)) * scale;
  const y = feet + (f.top - (unit.over || 0)) * scale;
  c.drawImage(f.sheet ? images.units : images.props, f.x, f.y, f.w, f.h, x, y, f.w * scale, f.h * scale);
}
