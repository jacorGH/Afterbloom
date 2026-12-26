// The button by your thumb: what it says next to each thing, and what it does.
import { props } from '../engine/atlas.js';
import { clamp, dist } from '../engine/math.js';
import { ITEMS } from './data.js';
import { books, terminals, notice } from '../story/court.js';

export class Uses {
  constructor(g) {
    this.g = g;
    this.near = null;
    this.offer = null;
  }

  // ------------------------------------------------------------- what's within reach
  look() {
    const g = this.g;
    const h = g.hero;
    let best = null;
    let score = 1e9;
    for (const t of g.world.things) {
      if (t.gone) continue;
      const d = dist(h, t);
      if (d < 3 && Math.abs(t.y - h.y) > 1.7 && t.kind !== 'splinter') continue; // on another floor
      if (t.kind === 'splinter') {
        if (d < 0.95 && Math.abs(t.y - h.y - 0.8) < 1.5) this.takeSplinter(t);
        continue;
      }
      if (t.kind === 'bag') {
        if (d < t.r) this.takeBag(t);
        continue;
      }
      if (t.kind === 'exit' && t.walk && d < t.r && !g.traveling) {
        this.leave(t);
        return;
      }
      if (d > t.r || t.r <= 0) continue;
      const o = this.offerFor(t);
      if (!o) continue;
      const l = d || 1;
      const k = clamp((l - 0.85) / l, 0, 1);
      if (d > 1 && !g.world.sees(h.x, h.z, h.x + (t.x - h.x) * k, h.z + (t.z - h.z) * k, h.y, h.y)) continue;
      const ahead = (h.dir.x * (t.x - h.x) + h.dir.z * (t.z - h.z)) / l;
      const v = d - ahead * 0.6;
      if (v < score) {
        score = v;
        best = { t, o };
      }
    }
    this.near = best ? best.t : null;
    this.offer = best ? best.o : null;
    g.ui.hud.offer(this.offer);
    if (best) {
      g.tips.show('use');
      if (best.t.owner && !best.t.empty) g.tips.show('steal');
      if (best.t.kind === 'bench') g.tips.show('bench');
    }
  }

  // the words on the button, or nothing
  offerFor(t) {
    const g = this.g;
    const f = g.state.flags;
    switch (t.kind) {
      case 'npc': {
        if (g.fighting) return null;
        const talk = g.story.talkFor(t.id);
        return talk ? { label: 'Talk', name: talk.name, icon: 'talk' } : null;
      }
      case 'box': return t.empty ? null : { label: t.label, icon: t.owner ? 'steal' : 'hand', bad: !!t.owner };
      case 'item': return { label: t.label, name: ITEMS[t.item].name, icon: 'hand' };
      case 'bench': return { label: 'Workbench', icon: 'gear' };
      case 'book': return { label: 'Read', name: books[t.id].title, icon: 'book' };
      case 'look': case 'sign': case 'board': return { label: t.label, icon: 'eye' };
      case 'terminal': return { label: 'Read', icon: 'book' };
      case 'exit': return t.walk ? null : { label: t.label, icon: 'door' };
      case 'rest': return g.fighting ? null : { label: 'Rest', name: t.name, icon: 'fire' };
      case 'bed': return g.fighting ? null : { label: 'Sleep', name: t.name, icon: 'bed' };
      case 'breaker': return t.on ? null : { label: t.label, icon: 'hand' };
      case 'machine': return f.helmAwake ? null : { label: g.count('cell') ? 'Fit the power cell' : 'Look', icon: 'gear' };
      case 'retired': return f.wardenSpared && !g.fighting ? { label: 'Talk', name: 'The Last Warden', icon: 'talk' } : null;
      case 'core': return f.wardenDone && !f.haveCore ? { label: t.label, icon: 'hand' } : null;
      case 'lamp': return g.count('core') && !f.ended ? { label: 'Look into the Lamp', icon: 'eye' } : null;
      case 'door': return t.locked ? this.doorOffer(t) : null;
      case 'practice': return { label: t.label, icon: 'gear' };
      default: return null;
    }
  }

  doorOffer(d) {
    const g = this.g;
    if (d.lock === 'breakers' && this.inside(d)) return { label: 'Lift the bar', icon: 'lock' };
    if (d.lock === 'gate') return { label: g.count('writ') || g.count('gatekey') ? 'Unlock' : 'Locked', name: d.label, icon: 'lock' };
    if (d.lock === 'tinker') {
      if (this.inside(d)) return { label: 'Unbolt', name: d.label, icon: 'lock' };
      if (g.count(d.key)) return { label: 'Unlock', name: d.label, icon: 'lock' };
      return { label: 'Pick the lock', name: `Tinker ${g.skill('tinker')} of ${d.need}`, icon: 'lock', bad: g.skill('tinker') < d.need };
    }
    return { label: 'Locked', icon: 'lock' };
  }

  // some doors only lock from one side
  inside(d) {
    const h = this.g.hero;
    return d.free && (d.side ? h.x - d.x : h.z - d.z) * d.free > 0;
  }

  // ------------------------------------------------------------- using it
  go() {
    const g = this.g;
    const t = this.near;
    if (!t || !this.offer) return;
    g.hero.lookAt(t);
    g.sound.play('ui_select');
    const run = this[`use_${t.kind}`];
    if (run) run.call(this, t);
    this.near = this.offer = null;
    g.ui.hud.offer(null);
  }

  use_npc(t) {
    const g = this.g;
    const p = g.people.find((q) => q.thing === t);
    if (p) g.talk(t.id, p);
  }

  use_retired() {
    const g = this.g;
    const w = g.foes.find((f) => f.kind === 'warden');
    if (w) g.talk('warden', w);
  }

  use_box(t) {
    const g = this.g;
    if (t.owner && !this.steal(t)) return;
    t.empty = true;
    g.state.opened[t.id] = true;
    g.sound.play(t.look === 'locker' ? 'open' : 'lock');
    g.redraw();
    const loot = g.roll(t.loot);
    if (!loot.length) g.ui.toast('Empty.');
    g.collect(loot);
    if (!t.owner) g.practice('tinker', 5);
    g.fx.bit({ x: t.x, y: t.y + 0.9, z: t.z + 0.4, frame: 'twinkle', life: 0.4, s: 0.7, s1: 2, col: [1, 0.9, 0.6, 1] });
    g.save();
  }

  // someone else's things: fine, as long as nobody sees
  steal(t) {
    const g = this.g;
    const h = g.hero;
    const order = t.owner === 'order';
    const eyes = order
      ? [...g.foes.filter((f) => f.faction === 'order' && !f.dead && f.stunT <= 0), ...g.people.filter((p) => p.thing.faction === 'order')]
      : g.people;
    const range = h.sneaking ? 3.4 : 7.5;
    const seen = eyes.find((e) => {
      const d = dist(e, h);
      if (d > range * (g.sky.dark > 0.5 && g.world.outdoors ? 0.7 : 1)) return false;
      const facing = (e.dir.x * (h.x - e.x) + e.dir.z * (h.z - e.z)) / (d || 1);
      return (facing > 0.15 || d < 1.3) && g.sees(e, h);
    });
    if (order && (g.state.flags.orderHostile || g.disguised('order'))) return true;
    if (seen) {
      const name = seen.name || g.story.talkFor(seen.id)?.name || 'Somebody';
      const lines = order
        ? ['Hands OFF the captain’s things!', 'Thief in the camp!']
        : ['Oi! Put that back.', 'I saw that. I SAW that.', 'We do that sort of thing in daylight now, do we?'];
      seen.lookAt(h);
      g.ui.say(name, lines[Math.floor(Math.random() * lines.length)]);
      g.sound.play('spotted');
      g.rep(order ? 'order' : t.owner === 'hand' ? 'hand' : 'town', -2);
      if (order) {
        if (g.warned) g.angerOrder();
        g.warned = true;
      }
      return false;
    }
    g.practice('sneak', 16);
    g.state.stats.stolen++;
    return true;
  }

  use_item(t) {
    const g = this.g;
    t.gone = true;
    g.state.opened[t.id] = true;
    g.give(t.item);
    g.save();
  }

  takeSplinter(t) {
    const g = this.g;
    const s = g.state;
    t.gone = true;
    s.opened[t.id] = true;
    s.splinters++;
    const all = g.world.things.filter((q) => q.kind === 'splinter');
    const got = all.filter((q) => q.gone).length;
    g.sound.play('splinter', { rate: 0.9 + Math.min(0.5, got * 0.03), exact: true });
    g.fx.ringAt(t.x, t.y - 0.5, t.z, [0.5, 1, 0.95], 0.3, 1.8, 0.45);
    g.fx.light(t.x, t.y, t.z, [0.5, 1, 0.95], 6, 0.5, 2);
    for (let i = 0; i < 12; i++) g.fx.bit({ x: t.x, y: t.y, z: t.z, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 3, fall: 4, life: 0.7, frame: 'twinkle', s: 0.9, col: [0.6, 1, 0.95, 1] });
    g.ui.toast(got === all.length ? `Every splinter in ${g.world.def.name}!` : `Splinter ${got} of ${all.length}`, 'i_shardlet', 'item');
    g.practice('legs', 11);
    g.tips.show('splinter');
    g.buzz(12);
  }

  takeBag(t) {
    const g = this.g;
    t.gone = true;
    g.collect(t.loot);
    g.world.things = g.world.things.filter((q) => q !== t);
  }

  use_bench() {
    this.g.ui.sheet.open('bench');
  }

  use_book(t) {
    const g = this.g;
    const b = books[t.id];
    const first = !g.state.read[t.id];
    g.state.read[t.id] = true;
    g.ui.reader.open(b.title, b.pages, 'book', () => {
      if (first && b.skill) g.skillUp(b.skill);
      if (t.id === 'verdict' && g.state.quests.verdict?.stage === 'find') g.quest('verdict', 'tell');
      else if (t.id === 'verdict' && !g.state.quests.verdict) g.quest('verdict', 'tell');
    });
  }

  use_look(t) {
    this.g.ui.reader.open('', [t.text], 'note');
  }

  use_sign(t) {
    this.use_look(t);
  }

  use_board() {
    this.g.ui.reader.open(notice.title, notice.pages, 'note');
  }

  use_terminal(t) {
    const x = terminals[t.id];
    this.g.sound.play('terminal');
    this.g.ui.reader.open(x.title, x.pages, 'screen');
  }

  use_exit(t) {
    this.leave(t);
  }

  leave(t) {
    const g = this.g;
    if (t.id === 'lift' && !g.state.flags.sawSky) {
      g.state.flags.sawSky = true;
      g.sound.play('doorslide');
      g.reveal();
      return;
    }
    if (t.id === 'drain') g.state.flags.usedDrain = true;
    if (t.id === 'shaft') g.state.flags.usedShaft = true;
    const out = g.place === 'court' && t.at === 'gate';
    g.travel(t.to, t.at, () => {
      if (!out) return;
      const f = g.state.flags;
      f.gateOpen = true;
      f.door_courtgate = true;
      if (f.haveCore && !f.terrace && !f.orderHostile && !f.vanceDead && !f.ended) {
        f.terrace = true;
        g.later(0.9, () => {
          const v = g.people.find((p) => p.id === 'vance');
          if (!v) return;
          const spot = g.world.findFree(g.hero.x + 1.6, g.hero.z + 1.4, 0.4);
          v.x = v.thing.x = v.block.x = spot.x;
          v.z = v.thing.z = v.block.z = spot.z;
          v.y = g.world.at(spot.x, spot.z);
          v.home = { ...spot };
          g.talk('terrace', v);
        }, true);
      }
    });
  }

  use_rest(t) {
    this.g.ui.rest(t);
  }

  use_bed(t) {
    const g = this.g;
    if (t.id === 'inn' && !g.state.flags.freeBed && !g.state.flags.ended) {
      g.ui.confirm('A bed for the night', 'Barley asks five chips for a bed.', 'Pay 5 chips', () => {
        if (g.state.chips < 5) {
          g.ui.toast('You can’t afford it.', 'i_chips');
          return;
        }
        g.chips(-5);
        g.ui.rest(t);
      });
      return;
    }
    g.ui.rest(t);
  }

  // ------------------------------------------------------------- locks and switches
  use_door(d) {
    const g = this.g;
    const say = (text) => {
      g.ui.toast(text, null);
      g.sound.play('empty');
    };
    if (d.lock === 'gate') {
      if (g.count('writ') || g.count('gatekey')) {
        g.unlock(d.id);
        g.flag('gateOpen');
        g.sound.play('doorslide');
        if (!g.state.flags.wayIn) g.state.flags.wayIn = 'key';
      } else say('Sealed. Captain Vance would have the key.');
    } else if (d.lock === 'tinker') this.pick(d);
    else if (d.lock === 'breakers' && this.inside(d)) {
      g.flag('greatOpen');
      g.unlock(d.id);
      d.stay = true;
      g.sound.play('doorslide', { rate: 0.7 });
      g.shake(0.4);
      g.save();
    } else if (d.lock === 'breakers') say('Two switches hold it shut. The feeds are marked WEST and EAST.');
    else if (d.lock === 'eye') say('It only opens for the eye on the far wall.');
    else if (d.lock === 'toggle') say('Jammed. The robot looks as if it wants to help.');
    else say('It won’t move.');
  }

  pick(d) {
    const g = this.g;
    if (g.count(d.key) || this.inside(d)) {
      g.unlock(d.id);
      return;
    }
    if (g.skill('tinker') >= d.need) {
      g.unlock(d.id);
      g.practice('tinker', 22);
      g.ui.toast('Picked.', 'i_spring');
      return;
    }
    g.sound.play('empty');
    g.ui.toast(`You need Tinker ${d.need}, or the key.`, 'i_key');
  }

  use_breaker(t) {
    const g = this.g;
    const f = g.state.flags;
    f[`breaker_${t.id}`] = true;
    this.lightBreaker(t);
    g.redraw();
    g.sound.play('power');
    g.shake(0.25);
    g.practice('tinker', 10);
    if (t.id === 'feed') {
      f.feedCut = true;
      g.ui.toast('Feed C is cut. Somewhere, something large notices.');
    } else if (f.breaker_west && f.breaker_east) {
      f.greatOpen = true;
      g.quest('lamp', 'warden');
      g.later(0.8, () => {
        g.unlock('greatdoor');
        const d = g.world.things.find((q) => q.id === 'greatdoor');
        if (d) d.stay = true;
        g.sound.play('doorslide', { rate: 0.7 });
        g.shake(0.5);
        g.ui.toast('The Great Door grinds open.');
      });
    } else g.ui.toast('One feed is live. One to go.');
    g.safeSpot();
    g.save();
  }

  lightBreaker(t) {
    t.on = true;
    if (t.light) t.light.i = t.light.base = 1;
  }

  // ------------------------------------------------------------- the first of the five
  use_machine(t) {
    const g = this.g;
    if (!g.count('cell')) {
      g.ui.reader.open('', ['A small yellow machine, no taller than you, asleep on its feet in a charging frame. There’s a socket in its chest the size of your fist, and nothing in it.'], 'note', () => g.quest('five', 'cell'));
      return;
    }
    // everything that matters is saved now. only the show comes later
    g.take('cell');
    g.flag('helmAwake');
    g.joins('helm');
    g.questDone('five');
    g.save();
    g.sound.play('wake');
    g.shake(0.35);
    const x = t.x;
    const z = t.z;
    g.fx.burst('zap', x, g.world.at(x, z) + 1.2, z, { s: 1.6, rate: 1.3 });
    g.fx.light(x, 1.5, z, [0.5, 1, 0.95], 8, 1.2, 2.4);
    g.later(0.9, () => {
      g.addFriend('helm', true);
      const f = g.friends.find((q) => q.id === 'helm');
      if (f) {
        const p = g.world.findFree(x, z + 1.2, 0.35);
        f.x = p.x;
        f.z = p.z;
      }
      g.ui.say('Toggle', 'Hello! What is your name? …It says HELM. It says “where are the others”.', 5);
      g.sound.play('chirp1');
    });
  }

  use_core() {
    const g = this.g;
    const t = g.world.things.find((q) => q.kind === 'core');
    t.gone = true;
    g.sound.play('coregrab');
    g.fx.light(t.x, 2, t.z, [1, 0.85, 0.5], 12, 1.4, 3);
    g.fx.ring(t.x, t.z, [1, 0.85, 0.5], 0.5, 5, 0.9);
    const l = g.world.lamps.find((q) => q.id === 'core');
    if (l) l.i = 0.25;
    g.story.takeCore();
    g.safeSpot();
    g.save();
  }

  use_lamp() {
    const g = this.g;
    const p = g.people.find((q) => q.id === 'harrow');
    if (p) g.talk('harrow', p);
  }

  use_practice() {
    this.g.ui.range.open();
  }

  // ------------------------------------------------------------- pictures of things
  draw(R) {
    const g = this.g;
    const t = g.time;
    const f = g.state.flags;
    for (const o of g.world.things) {
      if (o.gone) continue;
      if (Math.abs(o.x - R.cam.x) > 14 || Math.abs(o.z - R.cam.z) > 20) continue;
      const y = o.kind === 'lamp' || o.kind === 'core' ? g.world.at(o.x, o.z) : o.y;
      if (o.kind === 'splinter') this.drawSplinter(R, o, t);
      else if (o.kind === 'bag') {
        const bob = Math.sin(t * 4 + o.x) * 0.05;
        R.cut.push(props.sack, o.x, y + bob, o.z, { s: 0.7, em: 0.25 });
        R.glow.push(props.glow, o.x, y + 0.4, o.z, { s: 1.1, col: [1, 0.8, 0.45, 0.3] });
      } else if (o.kind === 'item') {
        const icon = props[`i_${ITEMS[o.item].icon}`];
        const up = y + (o.up || 0.12) + Math.sin(t * 2.4) * 0.05;
        R.cut.push(icon, o.x, up, o.z, { s: 0.95, em: 0.5 });
        R.glow.push(props.glow, o.x, up + 0.45, o.z, { s: 1.4, col: [0.5, 1, 0.95, 0.32] });
      } else if (o.kind === 'core') {
        const up = y + 1.35 + Math.sin(t * 1.6) * 0.08;
        R.cut.push(props.core, o.x, up, o.z, { s: 1.15, em: 1 });
        R.glow.push(props.glow, o.x, up + 0.7, o.z, { s: 3.6, col: [1, 0.78, 0.4, 0.55 + 0.1 * Math.sin(t * 3)] });
      } else if (o.kind === 'lamp') this.drawLamp(R, o, f.ended, t);
      else if (o.kind === 'machine' && !f.helmAwake) {
        const u = g.story.helmArt();
        R.cut.push(u, o.x, y + 0.12, o.z + 0.05, { s: 1.15, col: [0.5, 0.5, 0.62, 1] });
      } else if (o.kind === 'book') {
        if (!g.state.read[o.id]) R.glow.push(props.twinkle, o.x, y + 1.5, o.z + 0.3, { s: 0.7 + 0.2 * Math.sin(t * 3 + o.x), col: [1, 0.85, 0.5, 0.7] });
      }
      if (o === this.near && o.kind !== 'npc') {
        R.mist.push(props.arrow, o.x, y + (o.kind === 'door' ? 2.5 : 2.15) + Math.sin(t * 5) * 0.08, o.z + 0.3, { s: 0.62, em: 1, col: [1, 0.88, 0.6, 0.95] });
      }
    }
  }

  drawSplinter(R, o, t) {
    const y = o.y + Math.sin(t * 2 + o.x) * 0.09;
    const wide = 0.35 + 0.65 * Math.abs(Math.cos(t * 1.7 + o.z));
    const f = props.splinter;
    R.cut.push(f, o.x, y, o.z, { w: (f.w / 24) * wide * 0.8, h: (f.h / 24) * 0.8, em: 1, noShadow: true });
    R.glow.push(props.glow, o.x, y, o.z, { s: 1.5, col: [0.4, 1, 0.95, 0.4 + 0.12 * Math.sin(t * 4 + o.x)] });
  }

  // the Lamp: dying, blazing or gone, depending on you
  drawLamp(R, o, ended, t) {
    const y = o.y;
    const c = ended === 'town' ? [1, 0.9, 0.72, 1] : ended === 'hand' ? [0.34, 0.36, 0.5, 1] : [0.72, 0.74, 0.86, 1];
    const flick = ended ? 1 : 0.7 + 0.3 * Math.sin(t * 2.2) * Math.sin(t * 5.7);
    R.cut.push(props.lampcrystal, o.x, y + Math.sin(t * 0.9) * 0.05, o.z, { s: 1.15, em: ended === 'hand' ? 0 : ended === 'town' ? 0.9 : 0.55 * flick, col: c });
    const l = this.g.world.lampLight;
    if (ended === 'town') {
      R.glow.push(props.glow, o.x, y + 1.7, o.z - 0.4, { s: 6.4 + Math.sin(t) * 0.3, col: [1, 0.8, 0.5, 0.3] });
      if (l) Object.assign(l, { i: 1.55, rad: 24 });
    } else if (ended === 'hand') {
      if (l) l.i = 0;
    } else {
      R.glow.push(props.glow, o.x, y + 1.7, o.z, { s: 3.4, col: [1, 0.86, 0.62, 0.3 * flick] });
      if (l) l.i = 0.9 * flick;
    }
  }
}
