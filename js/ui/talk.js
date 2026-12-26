// The talking box: what people say, and what you can answer.
import { $, el, safe, tap } from './dom.js';
import { icon } from './icons.js';
import { paintUnit } from './hud.js';
import { units } from '../engine/atlas.js';
import { SKILLS } from '../game/data.js';

const SPEED = 52; // letters each second

export class Talk {
  constructor(g) {
    this.g = g;
    this.root = $('#talk');
    this.root.addEventListener('click', () => this.next());
  }

  get on() {
    return !this.root.classList.contains('hidden');
  }

  open(t, who, id) {
    this.t = t;
    this.id = id;
    this.unit = units[t.unit || (who && who.unit) || 'toggle'];
    this.root.innerHTML = `
      <div class="talkbox">
        <div class="face"><canvas width="128" height="128" style="width:64px;height:64px"></canvas></div>
        <div class="talkname">${safe(t.name)}</div>
        <div class="talktext"></div>
        <div class="talkmore hidden">${icon('down')}</div>
      </div>
      <div class="answers"></div>`;
    this.root.classList.remove('hidden');
    this.text = $('.talktext', this.root);
    this.more = $('.talkmore', this.root);
    this.answers = $('.answers', this.root);
    this.canvas = $('canvas', this.root);
    this.g.ui.hud.show(false);
    this.go(t.start(this.g));
  }

  close() {
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    this.t = null;
    this.g.ui.hud.show(true);
    this.g.endTalk();
  }

  go(name) {
    const g = this.g;
    const node = this.t.nodes[name];
    if (!node) {
      this.close();
      return;
    }
    this.node = node;
    const key = `${this.id}:${name}`;
    const first = !g.state.tips[`said_${key}`];
    if (first) {
      g.state.tips[`said_${key}`] = true;
      g.practice('talk', 2.5);
      g.state.stats.talked++;
    }
    node.do?.(g);
    this.lines = node.say.map((l) => (typeof l === 'function' ? l(g) : l));
    this.answers.innerHTML = '';
    this.at = -1;
    this.line();
  }

  line() {
    this.at++;
    this.full = this.lines[this.at];
    this.shown = 0;
    this.done = false;
    this.more.classList.add('hidden');
    this.text.textContent = '';
  }

  // a tap finishes the line, then moves on
  next() {
    if (!this.t) return;
    if (!this.done) {
      this.shown = this.full.length;
      this.type();
      return;
    }
    if (this.at < this.lines.length - 1) {
      this.g.sound.play('ui_select', { vol: 0.5 });
      this.line();
      return;
    }
    if (this.answers.children.length) return;
    if (this.node.go) this.go(this.node.go);
    else if (!this.node.opts && !this.node.ask) this.close();
  }

  type() {
    const n = Math.min(this.full.length, Math.floor(this.shown));
    // the rest of the line is there but unseen, so words never jump
    this.text.innerHTML = `${safe(this.full.slice(0, n))}<span style="opacity:0">${safe(this.full.slice(n))}</span>`;
    if (n < this.full.length) return;
    this.done = true;
    const last = this.at === this.lines.length - 1;
    if (last && this.node.ask) this.ask(this.node.ask);
    else if (last && this.node.opts) this.offer(this.node.opts);
    else this.more.classList.remove('hidden');
  }

  update(dt) {
    if (!this.t) return;
    this.time = (this.time || 0) + dt;
    paintUnit(this.canvas, this.unit, this.time, 4);
    if (this.done) return;
    const before = Math.floor(this.shown);
    this.shown += dt * SPEED;
    if (Math.floor(this.shown) === before) return;
    this.type();
    const c = this.full[Math.floor(this.shown)];
    if (Math.floor(this.shown) % 3 === 0 && c && /\w/.test(c)) {
      const v = this.t.voice || 1;
      this.g.sound.play('blip', { rate: v * (0.92 + (c.charCodeAt(0) % 7) * 0.03), exact: true, vol: 0.8 });
    }
  }

  offer(opts) {
    const g = this.g;
    this.answers.innerHTML = '';
    for (const o of opts) {
      if (o.if && !o.if(g)) continue;
      let tag = o.tag ? `<em>${safe(o.tag)}</em>` : '';
      let ok = true;
      if (o.need) {
        const [skill, n] = o.need;
        ok = g.skill(skill) >= n;
        tag = `<em class="${ok ? 'yes' : 'no'}">${SKILLS[skill].name} ${ok ? n : `${g.skill(skill)} of ${n}`}</em>`;
      }
      const b = el(`<button>${tag}${safe(o.t)}</button>`);
      tap(b, () => this.choose(o, ok));
      this.answers.append(b);
    }
  }

  choose(o, ok) {
    const g = this.g;
    g.sound.play('ui_select');
    if (o.need && !ok) {
      g.practice(o.need[0], 5);
      this.go(o.fail);
      return;
    }
    if (o.need) {
      g.practice(o.need[0], 16);
      g.sound.play('mana');
    }
    const stay = this.t;
    if (o.end) this.close();
    o.do?.(g);
    if (!o.end && this.t === stay) this.go(o.go);
  }

  ask(a) {
    this.answers.innerHTML = '';
    const box = el(`<div class="asking"><input maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="${a.hint}" value="${a.value}"><button class="btn hot">That’s me</button></div>`);
    const input = $('input', box);
    box.addEventListener('click', (e) => e.stopPropagation());
    const ok = () => {
      a.save(this.g, input.value);
      input.blur();
      this.g.sound.play('ui_select');
      this.answers.innerHTML = '';
      this.go(this.node.go);
    };
    tap($('button', box), ok);
    input.addEventListener('keydown', (e) => e.key === 'Enter' && ok());
    this.answers.append(box);
  }
}
