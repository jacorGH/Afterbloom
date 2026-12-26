// The button by your thumb: what it says next to each thing, and what it does.
import { props } from '../engine/atlas.js';
import { clamp, dist } from '../engine/math.js';
import { ITEMS } from './data.js';
import { books as courtBooks, terminals, notice } from '../story/court.js';
import { stairBooks } from '../story/stair.js';

const books = { ...courtBooks, ...stairBooks };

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
      if (d < 3 && Math.abs(t.y - h.y) > (t.span || 1.7) && t.kind !== 'splinter') continue; // on another floor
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
      case 'letter': return { label: t.label, icon: 'book' };
      case 'rest': return g.fighting ? null : { label: 'Rest', name: t.name, icon: 'fire' };
      case 'bed': return g.fighting ? null : { label: 'Sleep', name: t.name, icon: 'bed' };
      case 'breaker': return t.on ? null : { label: t.label, icon: 'hand' };
      case 'machine':
        if (t.id === 'wing') return f.wingFree ? null : { label: 'Cut it loose', icon: 'gear' };
        return f.helmAwake ? null : { label: g.count('cell') ? 'Fit the power cell' : 'Look', icon: 'gear' };
      case 'retired': return f.wardenSpared && !g.fighting ? { label: 'Talk', name: 'The Last Warden', icon: 'talk' } : null;
      case 'core': return f.wardenDone && !f.haveCore ? { label: t.label, icon: 'hand' } : null;
      case 'lamp': return g.count('core') && !f.ended ? { label: 'Look into the Lamp', icon: 'eye' } : null;
      case 'door': return t.locked ? this.doorOffer(t) : null;
      case 'practice': return { label: t.label, icon: 'gear' };
      case 'shard': return g.state.words[t.id] || g.fighting ? null : { label: t.label, name: 'It’s humming', icon: 'star' };
      default: return null;
    }
  }

  doorOffer(d) {
    const g = this.g;
    if (d.lock === 'breakers' && this.inside(d)) return { label: 'Lift the bar', icon: 'lock' };
    if (d.lock === 'ears') return { label: this.inside(d) ? 'Open' : 'Look', name: 'It’s listening', icon: 'eye' };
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
    const house = t.owner === 'hand' && g.place !== 'reach';
    if (house && g.state.flags.cinnabarDone) return true;
    const eyes = order || house
      ? [...g.foes.filter((f) => f.faction === t.owner && !f.dead && !f.asleep && f.stunT <= 0 && !(f.frozenT > 0)), ...g.people.filter((p) => house || p.thing.faction === 'order')]
      : g.people;
    const range = g.words.quiet > 0 ? 1 : h.sneaking ? 3.4 : 7.5;
    const seen = eyes.find((e) => {
      const d = dist(e, h);
      if (d > range * (g.sky.dark > 0.5 && g.world.outdoors ? 0.7 : 1)) return false;
      const facing = (e.dir.x * (h.x - e.x) + e.dir.z * (h.z - e.z)) / (d || 1);
      return (facing > 0.15 || d < 1.3) && g.sees(e, h);
    });
    if (order && (g.state.flags.orderHostile || g.disguised('order'))) return true;
    if (house && (g.state.flags.houseHostile || g.disguised('hand'))) return true;
    if (seen) {
      const name = seen.name || g.story.talkFor(seen.id)?.name || 'Somebody';
      const lines = order
        ? ['Hands OFF the captain’s things!', 'Thief in the camp!']
        : house ? ['That belongs to the HOUSE.', 'Thief! Well, obviously. But a RUDE one.', 'We steal things politely here.']
        : ['Oi! Put that back.', 'I saw that. I SAW that.', 'We do that sort of thing in daylight now, do we?'];
      seen.lookAt(h);
      g.ui.say(name, lines[Math.floor(Math.random() * lines.length)]);
      g.sound.play('spotted');
      g.rep(order ? 'order' : t.owner === 'hand' ? 'hand' : 'town', -2);
      if (order || house) {
        if (g.warned) g.anger(t.owner);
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

  // a fallen piece of the Crown says its word, and now you know it
  use_shard(t) {
    const g = this.g;
    g.ui.wheel.learn(t.id, () => {
      g.story.learned(t.id);
      g.later(2.5, () => g.tips.show(g.words.known.length > 1 ? 'words2' : 'word'));
    });
  }

  // a cracked wall comes down
  crumble(t) {
    const g = this.g;
    if (t.gone) return;
    t.gone = true;
    g.state.opened[t.id] = true;
    t.update();
    g.redraw();
    g.sound.play('boom', { x: t.x, z: t.z, rate: 0.8 });
    g.shake(0.5);
    g.story.crumbled(t.id);
    for (let k = 0; k < 14; k++) {
      const x = t.x + (Math.random() - 0.5) * t.W;
      const z = t.z + (Math.random() - 0.5) * t.D;
      g.fx.dust(x, t.y + Math.random() * 1.6, z, 2);
      g.fx.bit({ x, y: t.y + 0.5 + Math.random() * 1.4, z, vx: (Math.random() - 0.5) * 5, vy: Math.random() * 4, vz: Math.random() * 3, fall: 13, life: 1.1, frame: 'rock3', kind: 'cut', em: 0, s: 0.6 + Math.random() * 0.6, spin: 6, col: [0.8, 0.8, 0.95, 1], floor: t.y });
    }
    if (g.place !== 'range') g.save();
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
    if (t.id === 'palacedoor') this.frontDoor(t);
    else if (t.id === 'balcony') this.shutters(t);
    else this.leave(t);
  }

  use_letter() {
    this.g.story.readLetter();
  }

  // the High House: with paper and a mask you're a guest. without, you're a problem
  frontDoor(t) {
    const g = this.g;
    if (g.state.flags.cinnabarDone || g.guest() || (g.disguised('hand') && !g.state.flags.houseHostile)) {
      this.leave(t);
      return;
    }
    const paper = g.count('invite') > 0;
    const text = g.state.flags.houseHostile ? '“Go AWAY,” says a voice behind the door. “We’ve sent for people.”'
      : paper ? '“Lovely invitation,” says a voice behind the door. “Dreadful costume. A mask, please, and then we’ll see.”'
        : '“Invitation?” says a voice behind the door.';
    g.ui.ask('The High House', text, [
      ['Kick it in', 'bad', () => {
        g.angerHouse();
        g.shake(0.5);
        g.sound.play('boom', { rate: 1.2 });
        this.leave(t);
      }],
      ['Not now', '', null],
    ]);
  }

  // bolted on the inside, at the top of the highest house in the city
  shutters(t) {
    const g = this.g;
    const f = g.state.flags;
    const open = (how) => {
      f.shutters = how;
      this.leave(t);
    };
    if (f.shutters || f.cinnabarDone) {
      this.leave(t);
      return;
    }
    const ways = [];
    if (g.words.level('come')) ways.push(['Tell the bolt to COME', 'hot', () => {
      g.words.cry('come');
      g.sound.play('lock');
      g.later(0.7, () => open('word'));
    }]);
    if (g.skill('tinker') >= 4) ways.push(['Slip the bolt', ways.length ? '' : 'hot', () => {
      g.practice('tinker', 20);
      open('tinker');
    }]);
    if (g.count('bomb')) ways.push(['Use a firepot', ways.length ? '' : 'hot', () => {
      g.take('bomb');
      g.combat.explode(g.hero.x, g.hero.z - 1.4, 1, 1, true, g.hero.y);
      g.later(0.6, () => open('bomb'));
    }]);
    const stuck = !ways.length;
    ways.push(['Leave it', '', null]);
    g.ui.ask('The shutters', stuck ? 'Bolted on the inside. Tinker 4 would do it, or a firepot. Or the right word.' : 'Bolted on the inside. There’s a light on, and somebody turning pages.', ways);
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
    if (t.id === 'shutters') g.state.flags.shutters = g.state.flags.shutters || 'inside'; // they stay unbolted
    if (t.to === 'house' && g.place === 'stair' && !g.state.flags.wayUp) g.state.flags.wayUp = t.id;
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
    } else if (d.lock === 'ears') {
      if (this.inside(d)) g.unlock(d.id);
      else {
        const music = !g.state.flags.organOff && g.words.quiet <= 0;
        g.ui.reader.open('', [music
          ? 'In the middle of the door there’s an ear, cast in brass, as big as a plate. It’s turned toward the organ downstairs. It looks tired.'
          : 'The brass ear turns, very slightly, toward your boots. Then toward your breathing. Perhaps if you stood still.'], 'note');
      }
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
    if (t.id === 'bellows') {
      g.story.stopOrgan('bellows');
      g.ui.toast('The bellows sigh, and stop. So does the organ.');
    } else if (t.id === 'feed') {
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
    if (t.id === 'wing') {
      this.freeWing(t);
      return;
    }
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

  // the second of the five
  freeWing(t) {
    const g = this.g;
    g.flag('wingFree');
    g.joins('wing');
    if (!g.state.quests.two) g.quest('two', 'find', true);
    g.questDone('two');
    g.save();
    g.sound.play('wake', { rate: 1.3 });
    g.shake(0.3);
    g.fx.burst('zap', t.x, t.y + 1.6, t.z, { s: 1.6, rate: 1.3 });
    g.fx.light(t.x, t.y + 1.5, t.z, [0.75, 0.4, 1], 8, 1.2, 2.4);
    g.later(0.7, () => {
      g.addFriend('wing', true);
      const f = g.friends.find((q) => q.id === 'wing');
      if (f) Object.assign(f, g.world.findFree(t.x, t.z + 1.2, 0.35));
      g.ui.say('Toggle', g.state.flags.helmAwake ? 'It says WING. It says “where are the others”. Helm is hugging it. It is a very sharp hug.' : 'It says WING. It says “where are the others”. It bit me, but nicely.', 6);
      g.sound.play('chirp1');
      g.later(6, () => g.tips.show('flap'));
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
      else if (o.kind === 'shard') this.drawShard(R, o, t);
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
      else if (o.kind === 'machine' && !f[o.id === 'wing' ? 'wingFree' : 'helmAwake']) {
        const wing = o.id === 'wing';
        R.cut.push(g.story.machineArt(o.id), o.x, y + (wing ? 0.7 : 0.12), o.z + 0.05, { s: wing ? 1 : 1.15, col: wing ? [0.7, 0.6, 0.85, 1] : [0.5, 0.5, 0.62, 1] });
      } else if (o.kind === 'lantern') {
        R.cut.push(props.lanternred, o.x, o.y + Math.sin(t * 1.3) * 0.03, o.z, { s: 0.9, em: 0.6 });
        R.glow.push(props.glow, o.x, o.y + 0.8, o.z + 0.1, { s: 3, col: [1, 0.6, 0.35, 0.4] });
      } else if (o.kind === 'letter') this.drawLetter(R, o, t);
      else if (o.id === 'eardoor' && o.locked) this.drawEar(R, o, t); else if (o.kind === 'book') {
        if (!g.state.read[o.id]) R.glow.push(props.twinkle, o.x, y + 1.5, o.z + 0.3, { s: 0.7 + 0.2 * Math.sin(t * 3 + o.x), col: [1, 0.85, 0.5, 0.7] });
      }
      if (o === this.near && o.kind !== 'npc') {
        R.mist.push(props.arrow, o.x, y + (o.kind === 'door' ? 2.5 : 2.15) + Math.sin(t * 5) * 0.08, o.z + 0.3, { s: 0.62, em: 1, col: [1, 0.88, 0.6, 0.95] });
      }
    }
  }

  // it glows until you've listened, and a column of light says where it is
  drawShard(R, o, t) {
    const g = this.g;
    if (g.state.words[o.id]) return;
    const y = o.y;
    const beat = 0.5 + 0.5 * Math.sin(t * 2.2 + o.x);
    for (let k = 0; k < 7; k++) R.glow.push(props.glow, o.x, y + 1 + k * 1.5, o.z - 0.1, { s: 3.4 - k * 0.2, col: [0.4, 1, 0.92, (0.3 - k * 0.032) * (0.7 + beat * 0.5)] });
    R.mist.push(props.ringthick, o.x, y + 0.05, o.z, { flat: 1, s: 1.3 + beat * 0.5, col: [0.5, 1, 0.95, 0.5 * (1 - beat * 0.6)] });
    R.glow.push(props.twinkle, o.x + Math.sin(t * 1.3) * 1.2, y + 2 + Math.sin(t * 2.1) * 0.6, o.z + 0.4, { s: 1.6, col: [0.7, 1, 0.95, beat] });
  }

  // rings go in for every sound it hears. fewer rings: you're getting quieter
  drawEar(R, o, t) {
    const heard = clamp(o.heard ?? 1, 0, 1);
    const beat = heard * (0.5 + 0.5 * Math.sin(t * 9));
    R.cut.push(props.ear, o.x, o.y + 1.65, o.z + 0.62, { s: 1 + beat * 0.06, em: 0.4 });
    for (let k = 0; k < 3; k++) {
      const q = (t * 0.9 + k / 3) % 1;
      const a = heard * q * (1 - q) * 3.4;
      if (a > 0.03) R.glow.push(props.ringthick, o.x, o.y + 1.65, o.z + 0.7, { s: 2.1 - q * 1.5, col: [1, 0.6, 0.35, a] });
    }
    R.glow.push(props.glow, o.x, o.y + 1.65, o.z + 0.6, { s: 2.2, col: [0.5, 1, 0.9, (1 - heard) * 0.8] });
  }

  // it comes down like a leaf, and waits for you
  drawLetter(R, o, t) {
    o.from = Math.max(0, (o.from || 0) - 0.03 * (o.from + 0.6));
    const up = o.from;
    const x = o.x + Math.sin(t * 2.1) * up * 0.22;
    const y = o.y + 0.5 + up + Math.sin(t * 2.4) * 0.07;
    R.cut.push(props.i_hazelamp, x, y, o.z, { s: 1, em: 0.6 });
    R.cut.push(props.letterfloat, x + 0.45, y + 0.35, o.z - 0.02, { s: 0.9, em: 0.4, rot: Math.sin(t * 1.7) * 0.25 });
    R.glow.push(props.glow, x, y + 0.4, o.z, { s: 2.6 + Math.sin(t * 3) * 0.2, col: [1, 0.72, 0.4, 0.5] });
    for (let k = 0; k < 5; k++) R.glow.push(props.glow, o.x, o.y + 1 + k * 1.5, o.z - 0.1, { s: 2.4, col: [1, 0.75, 0.45, 0.16 - k * 0.02] });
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
