// The game itself: places, time, the camera, using things, and keeping score.
import { Renderer } from '../engine/renderer.js';
import { images, props } from '../engine/atlas.js';
import { Input } from '../engine/input.js';
import { Sound } from '../engine/sound.js';
import { clamp, dist, ease, lerp, rand } from '../engine/math.js';
import { World } from '../world/world.js';
import { shelter } from '../world/places/shelter.js';
import { reach } from '../world/places/reach.js';
import { court } from '../world/places/court.js';
import { range } from '../world/places/range.js';
import { stair } from '../world/places/stair.js';
import { house } from '../world/places/house.js';
import { roof } from '../world/places/roof.js';
import { CAMERA, DAY, DIFFICULTY } from '../config.js';
import { ITEMS, LOOT, OUTFITS, PERKS, SKILLS, SKILL_MAX, LEVEL_EVERY, skillCost } from './data.js';
import { Hero } from './hero.js';
import { Foe } from './foes.js';
import { Warden } from './warden.js';
import { Cinnabar } from './cinnabar.js';
import { Person, Friend, FRIENDS } from './friends.js';
import { Combat } from './combat.js';
import { Smash } from './smash.js';
import { Effects } from './effects.js';
import { Aim } from './focus.js';
import { Tips } from './tips.js';
import { Sky } from './sky.js';
import { Uses } from './uses.js';
import { Race } from './race.js';
import { Words } from './words.js';
import { Story } from '../story/story.js';
import { QUESTS } from '../story/quests.js';
import * as Save from './state.js';
import { UI } from '../ui/ui.js';

export const PLACES = { shelter, reach, court, range, stair, house, roof };
const COMES_BACK = new Set(['glowmite', 'hound', 'crab']); // wildlife returns when you rest
// behind the title: a slow walk past the best views
const VIEWS = {
  reach: [[58, 66], [58, 61], [66, 62], [80, 48], [82, 36], [70, 50], [50, 74], [40, 74], [30, 77], [34, 86], [50, 92], [58, 78]],
  stair: [[50, 116], [50, 102], [36, 98], [50, 94], [50, 80], [24, 77], [50, 74], [62, 60], [50, 57], [50, 41], [24, 37], [50, 30], [50, 60], [86, 99]],
};
// what a guard says to somebody who shouldn't be there: once politely, then not
const WARNINGS = {
  order: ['Back from the door! The captain said NOBODY. I won’t shout twice.', 'You were told! Shields!'],
  hand: ['Invitation? No? Then turn round, and walk. Nicely.', 'That isn’t walking. HOUSE! To me!'],
};

export class Game {
  constructor(canvas) {
    this.R = new Renderer(canvas);
    this.R.setArt(images);
    this.settings = Save.loadSettings();
    this.input = new Input();
    this.sound = new Sound();
    this.fx = new Effects(this);
    this.combat = new Combat(this);
    this.smash = new Smash(this);
    this.aim = new Aim(this);
    this.tips = new Tips(this);
    this.sky = new Sky();
    this.story = new Story(this);
    this.uses = new Uses(this);
    this.race = new Race(this);
    this.words = new Words(this);
    this.foes = [];
    this.friends = [];
    this.people = [];
    this.timers = [];
    this.tracers = [];
    this.mode = 'title'; // title, play, talk, menu, focus, scene, dead
    this.time = 0;
    this.timeScale = 1;
    this.stopT = 0;
    this.slowT = 0;
    this.shakeT = 0;
    this.lastFight = 99;
    this.saveT = 0;
    this.fade = 1;
    this.fadeTo = 1;
    this.pickT = 0;
    this.state = Save.freshState();
    this.ui = new UI(this);
    this.input.onTwoThumbs = () => this.ui.ring.toggle();
    this.input.onPress = (name) => this.ui.learned(name);
    this.apply();
    this.perf = { slow: 0, fast: 0, step: 0 };
  }

  // ------------------------------------------------------------- settings
  apply() {
    const s = this.settings;
    const q = this.R.quality;
    const small = Math.min(window.innerWidth, window.innerHeight) < 500;
    const levels = {
      high: { scale: 1, shadow: 2048, dof: true, bloom: true },
      auto: { scale: small ? 0.85 : 0.9, shadow: 1024, dof: true, bloom: true },
      low: { scale: 0.6, shadow: 0, dof: false, bloom: false },
    };
    Object.assign(q, levels[s.detail] || levels.auto);
    this.sound.setVolumes({ music: s.music, fx: s.fx });
    this.sound.loud(s.loud);
    this.input.lefty = s.lefty;
    document.body.classList.toggle('lefty', s.lefty);
    document.body.style.setProperty('--btn', s.buttons);
    document.body.style.setProperty('--see', s.fade);
  }

  set(key, value) {
    this.settings[key] = value;
    Save.saveSettings(this.settings);
    this.apply();
  }

  // when pictures come slowly, draw them a little less sharp
  measure(ms) {
    if (this.settings.detail !== 'auto' || this.mode === 'title') return;
    const p = this.perf;
    p.slow = ms > 24 ? p.slow + 1 : Math.max(0, p.slow - 0.4);
    if (p.slow < 50 || p.step >= 4) return;
    p.slow = 0;
    p.step++;
    const q = this.R.quality;
    if (p.step === 1) q.scale = 0.72;
    else if (p.step === 2) q.dof = false;
    else if (p.step === 3) q.scale = 0.58;
    else q.shadow = 0;
  }

  // ------------------------------------------------------------- starting and stopping
  newGame() {
    this.ui.quiet();
    this.showroom = null;
    this.state = Save.freshState();
    this.warned = this.blown = false;
    this.enter('shelter', 'start');
    this.hero.hp = this.hero.maxHp;
    this.mode = 'play';
    this.story.begin();
    this.save();
  }

  resume() {
    const s = Save.loadState();
    if (!s) return false;
    this.showroom = null;
    this.ui.quiet();
    this.state = s;
    const safe = s.place === 'range' ? s.safe : null;
    if (safe) this.enter(safe.place, safe.at, safe);
    else this.enter(s.place, s.x === null ? s.safe.at : { x: s.x, z: s.z, y: s.y ?? undefined });
    if (s.hp <= 0) this.hero.hp = this.hero.maxHp;
    this.mode = 'play';
    return true;
  }

  save() {
    if (!this.hero || this.place === 'range' || this.hero.dead || this.showroom) return false;
    const s = this.state;
    s.place = this.place;
    if (this.place === 'roof') Object.assign(s, { place: 'house', x: 30, z: 14, y: null }); // before the fight
    else if (this.trial) Object.assign(s, { x: 26.5, z: 37, y: null });
    else if (!this.fighting) {
      const at = this.hero.last; // never in mid-air
      s.x = +at.x.toFixed(2);
      s.z = +at.z.toFixed(2);
      s.y = +at.y.toFixed(2);
    }
    this.saveT = 0;
    return Save.saveState(s);
  }

  safeSpot(at) {
    this.state.safe = at || { place: this.place, at: { ...this.hero.last } };
  }

  // a spot with room to stand. y: on a roof, or anywhere else off the ground
  landing(w, at) {
    if (at.y !== undefined && at.y !== null) {
      const f = w.floor(at.x, at.z, at.y);
      if (Math.abs(f - at.y) < 0.4 && w.free(at.x, at.z, 0.3, { y: f, swims: true })) return { x: at.x, z: at.z, y: f };
    }
    const p = w.findFree(at.x, at.z, 0.34);
    return { ...p, y: w.floor(p.x, p.z, w.at(p.x, p.z)) };
  }

  // ------------------------------------------------------------- places
  // builds a place and puts you in it. at: a named entrance, or { x, z }
  enter(id, at) {
    const def = PLACES[id];
    const w = (this.world = new World(def));
    const s = this.state;
    this.place = s.place = id;
    this.foes = [];
    this.friends = [];
    this.people = [];
    this.timers = this.timers.filter((t) => t.keep);
    this.tracers = [];
    this.fx.clear();
    this.race.stop();
    if (this.world?.deckBins) this.words.clear();
    this.combat.clear();
    this.smash.clear();
    this.aim.on = this.aim.firing = false;
    this.aim.seen = null;
    this.trial = false;
    this.timeScale = 1;
    this.near = null;
    this.warned = false;
    const spot = typeof at === 'string' || !at ? w.entries[at] || Object.values(w.entries)[0] : at;
    const p = this.landing(w, spot);
    this.hero = new Hero(this, p.x, p.z, p.y);
    this.hero.face = 1;
    if (id !== 'range') this.furnish(w);
    this.R.setWorld(w);
    this.R.setSky(def.sky || 'tower');
    this.redraw(true);
    w.spawns.forEach((q, i) => this.spawn(q, `${id}:${q.id || i}`));
    for (const f of s.friends) this.addFriend(f, true);
    if (typeof at === 'string') this.safeSpot({ place: id, at });
    this.cam = { x: p.x, z: p.z - 1, y: this.hero.y, dist: 1, tilt: 0 };
    this.footY = this.hero.y;
    this.lost = null;
    this.zone = null;
    this.lastFight = 99;
    this.fedT = Math.max(0, this.fedT || 0);
    this.sound.air(w.outdoors ? 'wind' : id);
    if (id === 'court') this.arriveCourt();
    this.story.arrived(id, at);
    this.ui.map.newPlace(w);
    this.ui.moved();
    this.ui.hud.refresh();
    this.explore();
  }

  // puts back everything you've already opened, taken or switched
  furnish(w) {
    const s = this.state;
    const f = s.flags;
    w.things = w.things.filter((t) => !(t.kind === 'npc' || t.only || t.unless || t.hide) || this.story.present(t));
    for (const t of w.things) {
      if (t.kind === 'npc') this.people.push(new Person(this, t));
      if (t.kind === 'box' && s.opened[t.id]) t.empty = true;
      if ((t.kind === 'item' || t.kind === 'splinter') && s.opened[t.id]) t.gone = true;
      if (t.kind === 'door' && t.id && f[`door_${t.id}`]) t.locked = false;
      if (t.kind === 'door') t.update();
      if (t.kind === 'crack' && s.opened[t.id]) {
        t.gone = true;
        t.update();
      }
      if (t.kind === 'breaker' && f[`breaker_${t.id}`]) this.uses.lightBreaker(t);
      if (t.kind === 'core' && f.haveCore) t.gone = true;
    }
  }

  spawn(q, id) {
    const s = this.state;
    if (s.dead[id] || (q.id && s.dead[q.id])) return null;
    if (q.type === 'warden' && s.flags.wardenDone && !s.flags.wardenSpared) return null;
    if (q.unless && s.flags[q.unless]) return null;
    const F = { warden: Warden, cinnabar: Cinnabar }[q.type] || Foe;
    const f = new F(this, q, id);
    if (q.type === 'warden' && s.flags.wardenDone) f.asleepForGood = true;
    this.foes.push(f);
    return f;
  }

  // walk through a door to somewhere else
  travel(id, at, before) {
    if (this.traveling) return;
    this.traveling = true;
    this.input.on = false;
    this.fadeOut(() => {
      before?.();
      this.enter(id, at);
      this.traveling = false;
      this.input.on = this.mode === 'play';
      this.save();
      this.fadeIn();
    });
  }

  fadeOut(then) {
    this.fadeTo = 0;
    this.faded = then;
  }

  fadeIn() {
    this.fadeTo = 1;
  }

  // the moving pieces changed: rebuild them before the next picture
  redraw(now = false) {
    this.stale = true;
    if (now) this.freshen();
  }

  freshen() {
    this.stale = false;
    this.R.setMoving(this.world.buildMoving());
  }

  // ------------------------------------------------------------- every frame
  update(real) {
    const dt = clamp(real, 0, 0.05);
    this.time += dt;
    this.input.update();
    this.updateFade(dt);
    const paused = this.mode === 'menu' || this.mode === 'scene';
    let scale = this.timeScale;
    if (this.stopT > 0) {
      this.stopT -= dt;
      scale = 0.04;
    } else if (this.slowT > 0) {
      this.slowT -= dt;
      scale *= this.slowK;
    }
    if (this.mode === 'focus') scale = 0.015;
    if (this.ui.wheel.on) scale *= 0.12; // time to pick a word
    const step = paused ? 0 : dt * scale;
    if (this.hero && !paused) this.live(step, dt);
    this.aim.update(dt);
    if (this.mode === 'title') this.showroomStep(dt);
    this.moveCamera(dt);
    this.openRoof(dt);
    this.fx.weather(paused ? 0 : dt * Math.max(scale, 0.12));
    this.ui.update(dt);
  }

  // the roof and front of a house vanish while you're inside it
  openRoof(dt) {
    if (!this.hero) return;
    const roof = this.R.roof;
    const h = this.hero;
    let room = this.showroom || h.y > this.world.lid(h.x, h.z, -99) - 0.4 ? null : this.world.roomAt(h.x, h.z);
    if (!room && !this.showroom) {
      // a gate or a wall right in front of you is as bad as a roof. one at a time: the last one comes back first
      const v = this.world.veils.find((q) => h.x > q.x && h.z > q.z && h.x < q.x + q.w && h.z < q.z + q.d && h.y < q.top);
      if (v && (v.id === roof.id || roof.fade < 0.06)) room = v;
    }
    if (room && room.id !== roof.id) roof.fade = 0;
    if (room) roof.id = room.id;
    // you can still make out a wall you'd bump into
    roof.fade = ease(roof.fade, !room ? 0 : room.id < 1000 ? 1.05 : 0.8, 9, dt);
  }

  live(dt, real) {
    const playing = this.mode === 'play';
    const s = this.state;
    this.sound.ear.x = this.hero.x;
    this.sound.ear.z = this.hero.z;
    this.runTimers(dt);
    this.hero.update(dt, playing && !this.aim.firing ? this.input : null);
    for (const f of this.foes) {
      if (this.mode === 'talk') f.animate(dt);
      else f.update(dt);
    }
    this.foes = this.foes.filter((f) => !f.dead || f.deadT < 3.4);
    for (const f of this.friends) f.update(dt);
    for (const p of this.people) p.update(this.mode === 'talk' ? dt : dt);
    this.combat.update(dt);
    this.smash.update(dt);
    for (const t of this.tracers) {
      t.t += dt / t.time;
      if (t.t >= 1 && !t.landed) {
        t.landed = true;
        t.land();
      }
    }
    this.tracers = this.tracers.filter((t) => !t.landed);
    this.fx.update(dt);
    if (this.showroom) return;
    this.doors(real);
    this.world.def.tick?.(this, dt);
    if (!playing) return;
    s.time += real;
    s.clock = (s.clock + dt / DAY) % 1;
    this.lastFight += dt;
    this.fighting = this.foes.some((f) => !f.dead && f.mood === 'fight' && !f.type.still);
    if (this.fighting) this.lastFight = 0;
    this.mend(dt);
    this.race.update(real);
    if (this.input.hit('word')) this.words.speak();
    for (let k = 1; k <= 5; k++) if (this.input.hit(`word${k}`)) this.words.speak(this.words.known[k - 1]);
    this.words.update(dt);
    this.intoHaze(real);
    this.where();
    this.uses.look();
    this.lessons();
    if (this.input.hit('use')) this.uses.go();
    if (this.input.hit('focus')) this.aim.enter();
    if (this.input.hit('ring')) this.ui.ring.toggle();
    if (this.input.hit('menu')) this.ui.menu.open();
    if (this.input.hit('map')) this.ui.sheet.open('map');
    this.saveT += real;
    if (this.saveT > 20 && !this.fighting) this.save();
    this.chooseMusic();
  }

  runTimers(dt) {
    const ready = [];
    for (const t of this.timers) {
      t.t -= dt;
      if (t.t <= 0) ready.push(t);
    }
    if (!ready.length) return;
    this.timers = this.timers.filter((t) => t.t > 0);
    for (const t of ready) t.fn();
  }

  // run something a little later, in game time
  later(sec, fn, keep = false) {
    this.timers.push({ t: sec, fn, keep });
  }

  // out of danger, wounds close by themselves, up to half
  mend(dt) {
    const h = this.hero;
    // noodles work even while somebody's hitting you
    if (this.fedT > 0) {
      this.fedT -= dt;
      if (!h.dead) h.hp += dt * 1.6;
      if (this.fedT <= 0) this.ui.toast('The noodles have worn off.', 'i_noodles');
    }
    if (this.lastFight < 6 || h.dead) return;
    if (h.hp < h.maxHp * 0.5) h.hp += dt * 2.4;
    h.focus = Math.min(h.maxFocus, h.focus + dt * 9);
  }

  updateFade(dt) {
    const d = dt * 3.2;
    if (this.fade < this.fadeTo) this.fade = Math.min(this.fadeTo, this.fade + d);
    else this.fade = Math.max(this.fadeTo, this.fade - d);
    if (this.fade === 0 && this.faded) {
      const fn = this.faded;
      this.faded = null;
      fn();
    }
  }

  // ------------------------------------------------------------- doors slide for whoever comes near
  doors(dt) {
    for (const d of this.world.things) {
      if (d.kind !== 'door') continue;
      const reach = 0.7 + d.wide * 0.5;
      let want = 0;
      if (!d.locked) {
        const near = (e) => Math.abs(e.y - d.y) < 1.7 && Math.abs(e.x - d.x) < (d.side ? 1.5 : reach) && Math.abs(e.z - d.z) < (d.side ? reach : 1.5);
        if (d.stay || near(this.hero)) want = 1;
        else if (this.friends.some(near) || this.foes.some((f) => !f.dead && near(f))) want = 1;
      }
      if (d.open === want) continue;
      if (want && d.open === 0) this.sound.play(d.tex === 'doorwood' ? 'open' : 'doorslide', { x: d.x, z: d.z, vol: 0.55, gap: 0.3 });
      d.open = want > d.open ? Math.min(1, d.open + dt * 4.5) : Math.max(0, d.open - dt * 3);
      d.update();
      this.redraw();
    }
  }

  unlock(id) {
    const d = this.world.things.find((t) => t.kind === 'door' && t.id === id);
    this.state.flags[`door_${id}`] = true;
    if (!d) return;
    d.locked = false;
    d.update();
    this.sound.play('lock', { x: d.x, z: d.z });
    this.redraw();
  }

  lock(id) {
    const d = this.world.things.find((t) => t.kind === 'door' && t.id === id);
    if (!d) return;
    d.locked = true;
    d.open = 0;
    d.update();
    this.redraw();
  }

  // ------------------------------------------------------------- where you are
  // Toggle carries you on the way down, once you two have met
  canGlide() {
    return this.place === 'range' || this.friends.some((f) => f.id === 'toggle' && !f.down);
  }

  // how close you are to where the haze takes over, in steps
  toHaze() {
    const h = this.hero;
    const w = this.world;
    if (!w.def.haze) return 99;
    return Math.min(h.x, h.z, w.W - h.x, w.H - h.z);
  }

  // you can always walk into the haze. it always walks you back out
  intoHaze(real) {
    const h = this.hero;
    const w = this.world;
    if (!this.lost) {
      const sheer = w.def.sheer !== undefined;
      if ((this.toHaze() > 1.1 && !(sheer && h.y < w.def.sheer)) || h.dead || this.traveling) return;
      const way = this.story.throughHaze(h, w);
      if (way) {
        this.sound.play('blink', { rate: 0.5 });
        this.travel(...way);
        return;
      }
      this.lost = { t: 0, at: { ...h.last } };
      this.input.on = false;
      this.sound.play('blink', { rate: 0.6 });
      return;
    }
    const l = this.lost;
    const was = l.t;
    l.t += real;
    if (was < 0.8 && l.t >= 0.8) {
      if (w.def.sheer !== undefined) {
        // nothing out there but air: back to where you stood
        const at = l.at.y > w.def.sheer ? l.at : this.landing(w, w.entries.start);
        Object.assign(h, { x: at.x, z: at.z, y: at.y });
      }
      else {
        const p = w.findFree(clamp(h.x, 7, w.W - 7), clamp(h.z, 7, w.H - 7), 0.4);
        Object.assign(h, { x: p.x, z: p.z, y: w.floor(p.x, p.z, w.at(p.x, p.z), true) });
      }
      h.air = false;
      h.vy = 0;
      h.legs.reset();
      h.lookAt({ x: w.W / 2, z: w.H / 2 });
      Object.assign(this.cam, { x: h.x, z: h.z, y: h.y });
      for (const f of this.friends) Object.assign(f, { x: h.x + 0.8, z: h.z + 0.5, y: h.y, air: false, arc: null });
    }
    if (l.t < 1.7) return;
    this.lost = null;
    this.input.on = this.mode === 'play';
    if (w.def.sheer === undefined) this.story.haze();
  }

  where() {
    const h = this.hero;
    const w = this.world;
    const s = this.state;
    this.exploreT = (this.exploreT || 0) - 1;
    if (this.exploreT < 0) {
      this.exploreT = 20;
      this.explore();
    }
    const z = w.zoneAt(h.x, h.z);
    if (z !== this.zone) {
      this.zone = z;
      if (z && z.id) this.zoneIn(z);
    }
    for (const b of w.barks) {
      if (h.x >= b.x && h.z >= b.z && h.x < b.x + b.w && h.z < b.z + b.d) this.story.bark(b.id);
    }
    const t = this.trespassing();
    if (t && !this.wasTrespass) this.tips.show('trespass');
    this.wasTrespass = t;
    if (this.place === 'shelter' && s.quests.wake?.stage === 'ward' && h.z > 38.6 && h.x > 15) this.quest('wake', 'lift');
    if (this.sky.dark > 0.75 && w.outdoors) this.tips.show('night');
    // the fallen pieces start to hum, once you're near one or have been around for a while
    if (this.place === 'reach' && !s.quests.words && !this.fighting && (s.found.lowlight || Math.hypot(h.x - 65, h.z - 118) < 9)) this.story.humming();
  }

  zoneIn(z) {
    const s = this.state;
    if (z.name && z.name !== 'Shelter Nine' && z.id !== 'trial') this.ui.banner(z.name, s.found[z.id] ? '' : 'New place');
    if (z.name && !s.found[z.id]) {
      s.found[z.id] = true;
      if (this.world.outdoors) this.practice('talk', 2);
    }
    if (z.id === 'focuslesson' && s.built.pistol) {
      this.hero.focus = this.hero.maxFocus;
      this.tips.show('focus');
    }
    if (z.id === 'sneaklesson') this.tips.show('asleep');
    if (z.id === 'trial') this.meetWarden();
    this.story.zone(z);
    if (z.id === 'lowlight' && !s.quests.lamp?.done && s.quests.lamp?.stage === 'find' && s.flags.haveCore) this.quest('lamp', 'choose');
  }

  // remembers which parts of the map you've seen
  explore() {
    const w = this.world;
    if (this.place === 'range' || this.showroom) return;
    const cols = Math.ceil(w.W / 4);
    const n = cols * Math.ceil(w.H / 4);
    let m = this.state.walked[this.place];
    if (!m || m.length !== n) m = '0'.repeat(n);
    const a = [...m];
    const cx = Math.floor(this.hero.x / 4);
    const cz = Math.floor(this.hero.z / 4);
    const r = w.outdoors ? 3 : 2;
    let changed = false;
    for (let z = cz - r; z <= cz + r; z++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || z < 0 || x >= cols || z * cols + x >= n || Math.hypot(x - cx, z - cz) > r + 0.4) continue;
        if (a[z * cols + x] === '0') {
          a[z * cols + x] = '1';
          changed = true;
        }
      }
    }
    if (!changed) return;
    this.state.walked[this.place] = a.join('');
    this.ui.map.dirty = true;
  }

  // whose ground you're on without their leave, or nothing
  trespassing() {
    const h = this.hero;
    for (const c of this.world.closed || []) {
      if (h.x < c.x || h.z < c.z || h.x > c.x + c.w || h.z > c.z + c.d) continue;
      return this.welcome(c) ? null : c.faction;
    }
    return null;
  }

  welcome(c) {
    const f = this.state.flags;
    if (this.disguised(c.faction)) return true;
    if (c.faction === 'order') return !!(f.orderHostile || f.gateOpen || this.count('writ') || f.ended);
    return !!(f.houseHostile || f.cinnabarDone || (this.guest() && (c.guests || f.upstairs)));
  }

  masked() {
    return !!OUTFITS[this.state.outfit].mask;
  }

  // somebody with an invitation, a mask and nice manners
  guest() {
    return this.masked() && !this.blown && !this.state.flags.houseHostile && this.count('invite') > 0;
  }

  caughtTrespassing(foe) {
    const [polite, enough] = WARNINGS[foe.faction] || WARNINGS.order;
    for (const f of this.foes) if (f.faction === foe.faction) f.aware = 0;
    if (!this.warned) {
      this.warned = true;
      foe.pauseT = 3;
      foe.mood = 'curious';
      foe.goal = { x: this.hero.x, z: this.hero.z };
      this.ui.say(foe.name, polite);
      this.sound.play('spotted');
      return;
    }
    if (this.warned === 2) return;
    this.warned = 2;
    this.ui.say(foe.name, enough);
    this.anger(foe.faction);
  }

  // ------------------------------------------------------------- sides
  outfitFaction() {
    return OUTFITS[this.state.outfit].faction || null;
  }

  disguised(faction) {
    return !this.blown && this.outfitFaction() === faction;
  }

  // some of them know everybody by their walk, whatever you're wearing
  disguisedFrom(f) {
    return !!f.faction && !f.spawn.knows && this.disguised(f.faction);
  }

  hostile(f) {
    if (f.kind === 'warden' || f.kind === 'cinnabar') return !!this.trial;
    if (f.faction === 'order') return !!this.state.flags.orderHostile && !this.disguised('order');
    if (f.faction === 'hand') return !!this.state.flags.houseHostile && !this.disguisedFrom(f);
    if (f.faction && this.disguised(f.faction)) return f.mood === 'fight';
    return true;
  }

  // everyone your blade may hit. people at peace with you are left out,
  // unless you're creeping where you shouldn't be
  targets() {
    const h = this.hero;
    const on = this.trespassing();
    return this.foes.filter((f) => {
      if (f.dead || f.asleepForGood) return false;
      if (f.mood === 'fight' || this.hostile(f)) return true;
      return h.sneaking && (f.faction === on || (f.faction === 'order' && !!f.spawn.lookout));
    });
  }

  // you struck first
  provoke(f) {
    if (f.faction && this.disguised(f.faction)) {
      this.blown = true;
      this.ui.toast('Your disguise is blown.', 'i_mask');
    }
    const at = { order: 'orderHostile', hand: 'houseHostile' }[f.faction];
    if (at && !this.state.flags[at]) {
      // a quiet blow that nobody saw stays quiet
      this.later(0.8, () => {
        const seen = !f.dead || this.foes.some((o) => o !== f && !o.dead && o.faction === f.faction && dist(o, f) < 9 && this.sees(o, f));
        if (seen) this.anger(f.faction);
      });
    }
  }

  anger(faction) {
    if (faction === 'hand') this.angerHouse();
    else this.angerOrder();
  }

  // the High House remembers you until you've slept on it
  angerHouse() {
    const f = this.state.flags;
    if (f.houseHostile || f.cinnabarDone) return;
    f.houseHostile = true;
    this.rep('hand', -2);
    this.ui.toast('The High House is after you. It forgets by morning: rest, and it’s over.', 'bannerhand');
    this.story.panic();
    for (const o of this.foes) if (o.faction === 'hand' && dist(o, this.hero) < 14) o.alarm(true);
  }

  angerOrder() {
    const f = this.state.flags;
    if (f.orderHostile) return;
    f.orderHostile = true;
    this.rep('order', -10);
    this.ui.toast('The Sunward Order is now your enemy.', 'bannerorder');
    const v = this.people.find((p) => p.id === 'vance');
    this.removePerson('sunpriest');
    if (v) {
      this.removePerson('vance');
      const c = this.spawn({ type: 'captain', x: v.x, z: v.z, camp: 'order', id: 'vance', face: -1 }, 'reach:vance');
      if (c) c.alarm();
    }
    for (const o of this.foes) if (o.faction === 'order' && dist(o, this.hero) < 15) o.alarm(true);
  }

  // the height of whatever is under someone, even while they're in the air
  footing(e) {
    return e.air || e.arc ? this.world.floor(e.x, e.z, e.y) : e.y;
  }

  // can a see b, wherever the two of them are standing
  sees(a, b) {
    return this.world.sees(a.x, a.z, b.x, b.z, a.y, b.y);
  }

  turnToStrike(f, peek = false) {
    const most = DIFFICULTY[this.settings.difficulty].atOnce;
    const busy = this.foes.filter((o) => o !== f && !o.dead && o.striking && !o.type.keep).length;
    if (peek) return busy < most;
    if (busy >= most) return false;
    if (this.time - (this.lastBlow || 0) < 0.25) return false;
    this.lastBlow = this.time;
    return true;
  }

  // a sound that others can hear
  noise(x, z, reach, strength = 0.5, place = false) {
    if (this.words.quiet > 0 && !place) return;
    for (const f of this.foes) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < reach) f.hears(x, z, strength * (1.2 - d / reach), place);
    }
  }

  campAlive(camp) {
    return this.foes.some((f) => !f.dead && f.camp === camp);
  }

  // ------------------------------------------------------------- someone falls
  foeFell(f, from) {
    const s = this.state;
    if (this.place !== 'range') {
      s.dead[f.id] = f.kind;
      if (f.spawn.id) s.dead[f.spawn.id] = f.kind;
      s.stats.kills++;
    }
    if (from === this.hero || this.friends.includes(from)) this.hero.focus = Math.min(this.hero.maxFocus, this.hero.focus + 8);
    if (f.type.boss) {
      this.slow(0.25, 0.9);
      this.shake(0.6);
      this.buzz(60);
    }
    if (f.type.loot && this.place !== 'range') this.dropBag(f);
    if (f.kind === 'eye') {
      this.sound.play('powerdown');
      this.unlock('shutter');
      this.quest('wake', 'ward');
      const l = this.world.lamps.find((q) => q.id === 'eye');
      if (l) l.i = l.base = 0;
    }
    if (f.kind === 'oldsaw' && this.place === 'reach') {
      this.quest('saw', 'claim');
      this.rep('town', 2);
    }
    if (f.kind === 'captain' && this.place === 'reach') s.flags.vanceDead = true;
    if (f.kind === 'warden' && this.place === 'court') this.story.wardenFell();
    if (f.kind === 'cinnabar') this.story.cinnabarFell(f);
    if (this.place === 'range') this.ui.range.fell(f);
  }

  dropBag(f) {
    const loot = this.roll(f.type.loot);
    if (!loot.length) return;
    if (f.type.boss) {
      // what a boss carries matters too much to be left lying in the grass
      this.collect(loot);
      return;
    }
    const y = this.world.floor(f.x, f.z, f.y);
    const low = y < this.world.at(f.x, f.z) + 0.5;
    const spot = low ? this.world.findFree(f.x, f.z, 0.2) : f;
    this.world.things.push({ kind: 'bag', loot, x: spot.x, y: low ? this.world.at(spot.x, spot.z) : y, z: spot.z, r: 1.25, quiet: true, t: 0 });
  }

  // what comes out of a box or a pocket
  roll(name) {
    const out = [];
    const rich = this.has('packrat') ? 1 : 0;
    for (const [item, lo, hi, chance = 1] of LOOT[name] || []) {
      if (Math.random() > chance) continue;
      let n = Math.round(rand(lo - 0.49, hi + 0.49));
      n = clamp(n, lo, hi);
      if (rich && n > 0 && item !== 'chips' && ITEMS[item]?.kind === 'junk') n += 1;
      if (rich && item === 'chips') n = Math.round(n * 1.4);
      if (n > 0) out.push([item, n]);
    }
    return out;
  }

  collect(loot) {
    for (const [item, n] of loot) {
      if (item === 'chips') this.chips(n);
      else if (item.startsWith('outfit:')) this.giveOutfit(item.slice(7));
      else this.give(item, n);
    }
  }

  // you fell. nothing you own is lost
  fallen() {
    this.mode = 'dead';
    this.input.on = false;
    this.input.dropStick();
    this.sound.play('pale_death', { rate: 0.8 });
    this.sound.hush(0.25);
    this.state.stats.falls++;
    this.timeScale = 0.5;
    this.later(1, () => this.ui.fallen());
  }

  getUp() {
    const s = this.state;
    this.sound.hush(1);
    this.fadeOut(() => {
      s.hp = 9999;
      delete s.flags.houseHostile;
      const at = s.safe;
      if (this.place === 'range') this.enter('range', 'start');
      else this.enter(at.place, at.at);
      this.hero.hp = this.hero.maxHp;
      this.hero.focus = this.hero.maxFocus;
      this.mode = 'play';
      this.input.on = true;
      this.timeScale = 1;
      this.save();
      this.fadeIn();
    });
  }

  // ------------------------------------------------------------- the trial
  arriveCourt() {
    const s = this.state;
    s.flags.beenInside = true;
    // down the light shaft you land behind the Great Door
    const behind = this.hero.z < 43 && !s.flags.greatOpen;
    if (!s.quests.lamp || ['find', 'gate'].includes(s.quests.lamp.stage)) this.quest('lamp', behind ? 'warden' : 'breakers');
    if (s.flags.greatOpen) this.unlock('greatdoor');
    const w = this.foes.find((f) => f.kind === 'warden');
    if (w) w.shine = 0;
  }

  meetWarden() {
    const s = this.state;
    if (s.flags.wardenDone || this.trial) return;
    const w = this.foes.find((f) => f.kind === 'warden');
    if (!w) return;
    this.safeSpot({ place: 'court', at: { x: 26.5, z: 38 } });
    this.save();
    this.talk('warden', w);
  }

  // the one you're facing, when it's just the two of you
  rival() {
    return this.foes.find((f) => f.kind === 'warden' || f.kind === 'cinnabar');
  }

  startTrial() {
    const w = this.rival();
    if (!w || this.trial) return;
    this.trial = true;
    if (this.place === 'court') this.lock('courtdoor');
    w.begin();
    this.ui.boss(w);
    if (this.place === 'court') this.tips.show('warden');
  }

  openTrial() {
    this.trial = false;
    if (this.place === 'court') this.unlock('courtdoor');
    this.ui.boss(null);
    this.save();
  }

  // ------------------------------------------------------------- talking
  talk(id, who) {
    const t = this.story.talkFor(id);
    if (!t) return;
    this.mode = 'talk';
    this.input.on = false;
    this.input.dropStick();
    this.talkingTo = who;
    const h = this.hero;
    if (who) {
      h.acting = null;
      h.clip = null;
      h.stepAside(who);
    }
    this.sound.hush(0.55);
    this.ui.talk.open(t, who, id);
  }

  endTalk() {
    this.talkingTo = null;
    this.sound.hush(1);
    if (this.mode === 'talk') {
      this.mode = 'play';
      this.input.on = true;
    }
    this.save();
  }

  removePerson(id) {
    const p = this.people.find((q) => q.id === id);
    if (!p) return;
    p.block.gone = true;
    this.people = this.people.filter((q) => q !== p);
    this.world.things = this.world.things.filter((t) => t !== p.thing);
  }

  // from now on they walk with you, wherever you wake up
  joins(id) {
    if (!this.state.friends.includes(id)) this.state.friends.push(id);
  }

  addFriend(id, quiet = false) {
    if (this.friends.some((f) => f.id === id)) return;
    this.joins(id);
    const old = this.people.find((p) => p.id === id);
    const h = this.hero;
    const at = old || this.world.findFree(h.x - 1.2 - this.friends.length * 0.8, h.z + 0.6, 0.3);
    if (old) this.removePerson(id);
    this.friends.push(new Friend(this, id, at.x, at.z));
    if (!quiet) this.ui.toast(`${FRIENDS[id].name} joins you.`, FRIENDS[id].unit);
  }

  // ------------------------------------------------------------- growing
  skill(name) {
    const bonus = (name === 'talk' && this.has('silver')) || (name === 'tinker' && this.has('handy')) ? 1 : 0;
    return (this.state.skills[name] || 1) + bonus;
  }

  has(perk) {
    return this.state.perks.includes(perk);
  }

  setPast(skill) {
    const s = this.state;
    s.past = skill;
    s.skills[skill] += 2;
    this.sound.play('mana');
  }

  setName(v) {
    this.state.name = (v || '').trim().slice(0, 14) || 'Wren';
  }

  // doing a thing makes you better at it
  practice(name, amount) {
    if (this.place === 'range' || this.showroom) return;
    const s = this.state;
    if (s.skills[name] >= SKILL_MAX) return;
    s.practice[name] += amount;
    if (s.practice[name] >= skillCost(s.skills[name])) {
      s.practice[name] -= skillCost(s.skills[name]);
      this.skillUp(name, true);
    }
  }

  skillUp(name, kept = false) {
    const s = this.state;
    if (s.skills[name] >= SKILL_MAX) return;
    s.skills[name]++;
    if (!kept) s.practice[name] = 0;
    s.ups++;
    this.ui.toast(`${SKILLS[name].name} is now ${s.skills[name]}`, SKILLS[name].icon, 'skill');
    this.sound.play('mana', { gap: 0.5 });
    if (s.ups % LEVEL_EVERY) return;
    s.level++;
    s.picks++;
    this.hero.hp = this.hero.maxHp;
    const h = this.hero;
    this.fx.burst('pillar', h.x, h.y + 1.8, h.z, { s: 1.5, rate: 2 });
    this.fx.light(h.x, h.y + 1.4, h.z, [1, 0.85, 0.5], 7, 0.9, 2);
    this.sound.play('levelup');
    this.ui.levelUp();
    this.later(2.2, () => this.tips.show('perk'));
  }

  // three perks to choose from, leaning toward what you use
  perkOffer() {
    const s = this.state;
    if (s.offer && s.offer.every((p) => !s.perks.includes(p))) return s.offer;
    const pool = Object.keys(PERKS).filter((p) => !s.perks.includes(p));
    const weight = (p) => {
      const k = PERKS[p].skill;
      return (k === 'any' ? 3 : s.skills[k]) + Math.random() * 4;
    };
    s.offer = pool.map((p) => [weight(p), p]).sort((a, b) => b[0] - a[0]).slice(0, 3).map((a) => a[1]);
    return s.offer;
  }

  takePerk(id) {
    const s = this.state;
    if (s.picks < 1 || s.perks.includes(id)) return;
    s.picks--;
    s.perks.push(id);
    s.offer = null;
    if (id === 'tough') this.hero.hp += 30;
    this.sound.play('equip');
    this.save();
  }

  rep(side, n) {
    this.state.rep[side] = clamp((this.state.rep[side] || 0) + n, -20, 20);
  }

  flag(name, value = true) {
    this.state.flags[name] = value;
  }

  // ------------------------------------------------------------- pockets
  count(item) {
    return this.state.inv[item] || 0;
  }

  give(item, n = 1) {
    const s = this.state;
    s.inv[item] = this.count(item) + n;
    const it = ITEMS[item];
    this.ui.toast(`${it.name}${n > 1 ? ` ×${n}` : ''}`, `i_${it.icon}`, 'item');
    this.sound.play('pick', { gap: 0.08 });
    if (item === 'book-tinker') {
      s.inv[item] = 1;
      this.skillUp('tinker');
    }
    if (item === 'cell' && !s.flags.helmAwake) this.quest('five', 'helm');
    this.shelterSteps();
  }

  take(item, n = 1) {
    const s = this.state;
    s.inv[item] = Math.max(0, this.count(item) - n);
    if (!s.inv[item]) delete s.inv[item];
  }

  chips(n) {
    const s = this.state;
    s.chips = Math.max(0, s.chips + n);
    if (n > 0) this.ui.toast(`${n} chip${n === 1 ? '' : 's'}`, 'i_chips', 'item');
    this.sound.play('gold', { gap: 0.15 });
  }

  giveOutfit(id) {
    const s = this.state;
    if (s.outfits.includes(id)) {
      this.chips(30);
      return;
    }
    s.outfits.push(id);
    this.ui.toast(OUTFITS[id].name, `i_${OUTFITS[id].icon}`, 'item');
    this.sound.play('equip');
    this.tips.show('outfit');
  }

  dress(id) {
    const s = this.state;
    if (!s.outfits.includes(id) || s.outfit === id) return;
    s.outfit = id;
    this.hero.wear();
    // changing where they can't see you makes you a stranger again
    if (!this.fighting) this.blown = false;
    this.fx.burst('puff', this.hero.x, this.hero.y + 0.5, this.hero.z + 0.2, { s: 1.4 });
    this.sound.play('equip');
  }

  drinkTonic() {
    const h = this.hero;
    if (!this.count('tonic')) {
      this.sound.play('empty');
      this.ui.toast('No tonics left.', 'i_tonic');
      return;
    }
    if (h.hp >= h.maxHp - 1) return;
    this.take('tonic');
    h.healing += h.maxHp * 0.5 * (this.has('medic') ? 1.5 : 1);
    this.fx.heal(h);
    this.sound.play('heal');
    this.ui.hud.refresh();
  }

  eatNoodles() {
    if (!this.count('noodles')) return;
    this.take('noodles');
    this.fedT = 120;
    this.sound.play('heal', { rate: 1.2 });
    this.fx.heal(this.hero);
    this.ui.toast('Hot! For two minutes you mend as you go, and run faster.', 'i_noodles');
    this.ui.hud.refresh();
  }

  // ------------------------------------------------------------- the journal
  quest(id, stage, quiet = false) {
    const s = this.state;
    const old = s.quests[id];
    if (old && (old.done || old.stage === stage)) return;
    const order = Object.keys(QUESTS[id].steps);
    if (old && order.indexOf(old.stage) > order.indexOf(stage)) return;
    s.quests[id] = { stage, done: false };
    if (!old || id === s.track) s.track = id;
    if (QUESTS[id].main) s.track = id;
    if (!quiet) {
      // the next step of the quest you follow lights up in its own line instead
      if (!old) this.ui.questNote('New quest', QUESTS[id].name);
      else if (id !== s.track) this.ui.questNote(QUESTS[id].name, QUESTS[id].steps[stage][0]);
      this.sound.play('quest', { gap: 1 });
    }
    this.ui.hud.refresh();
  }

  questDone(id) {
    const s = this.state;
    if (s.quests[id]?.done) return;
    s.quests[id] = { stage: 'done', done: true };
    this.ui.questNote('Done', QUESTS[id].name);
    this.sound.play('questdone');
    if (s.track === id) s.track = Object.keys(s.quests).find((q) => !s.quests[q].done) || id;
    this.save();
  }

  // where the current quest wants you. in another place: the way there
  marker() {
    const s = this.state;
    if (this.race.on) return this.race.target();
    const st = s.quests[s.track];
    if (!st || st.done) return null;
    const step = QUESTS[s.track].steps[st.stage];
    const m = step && step[1](this);
    if (!m) return null;
    if (m.place === this.place) return m;
    const far = this.story.wayTo(m.place);
    if (far) return far;
    if (this.place === 'reach' && m.place === 'court') return s.flags.gateOpen || this.count('writ') || this.count('gatekey') ? { x: 82, z: 18.6 } : { x: 64, z: 23.4 };
    if (this.place === 'court' && s.flags.usedShaft && !s.flags.gateOpen) return { x: 29.4, z: 36.6 };
    if (this.place === 'court') return s.flags.usedDrain && !s.flags.gateOpen ? { x: 9, z: 66.8 } : { x: 26.5, z: 74 };
    if (this.place === 'shelter') return { x: 22, z: 43.5 };
    return null;
  }

  shelterSteps() {
    const s = this.state;
    if (this.place !== 'shelter' || !s.quests.wake) return;
    if (s.quests.wake.stage === 'parts' && this.count('spring') && this.count('coil') && this.count('glass')) {
      this.quest('wake', 'bench');
      this.story.bark('bench');
    }
  }

  lessons() {
    const h = this.hero;
    if (!h.air && h.y > this.world.at(h.x, h.z) + 2.2) {
      if (this.foes.some((f) => !f.dead && h.y - f.y > 1.8 && dist(f, h) < 4 && this.hostile(f))) this.tips.show('above');
      else if (this.canGlide()) this.tips.show('glidehint');
    }
    if (this.fighting) {
      this.tips.show('attack');
      if (this.foes.some((f) => f.striking && dist(f, h) < 5)) this.tips.show('dodge');
      if (this.state.built.pistol && this.lastFight === 0 && this.state.tips.attack && this.foes.length) this.tips.show('shoot');
    }
  }

  // ------------------------------------------------------------- resting
  rest(until, spot) {
    const s = this.state;
    this.mode = 'scene';
    this.input.on = false;
    this.fadeOut(() => {
      const target = until === 'night' ? 0.62 : 0.06;
      s.clock = target;
      s.hp = 9999;
      for (const [k, type] of Object.entries(s.dead)) if (COMES_BACK.has(type)) delete s.dead[k];
      if (s.flags.houseHostile) delete s.flags.houseHostile;
      s.finds = Math.max(0, (s.finds || 0) - 12);
      const at = { x: this.hero.x, z: this.hero.z };
      this.blown = false;
      this.enter(this.place, at);
      this.hero.hp = this.hero.maxHp;
      this.hero.focus = this.hero.maxFocus;
      if (spot && spot.id) s.found[`rest_${spot.id}`] = true;
      this.safeSpot({ place: this.place, at });
      this.mode = 'play';
      this.input.on = true;
      this.save();
      this.fadeIn();
      this.ui.toast(until === 'night' ? 'Night falls. Saved.' : 'A new day. Saved.', 'campfire');
    });
  }

  // ------------------------------------------------------------- the end of the chapter
  ending(way, o = {}) {
    this.mode = 'scene';
    this.input.on = false;
    this.sound.play('coregrab');
    this.fadeOut(() => {
      this.save();
      this.sound.music('intro');
      this.ui.slides.play(o.slides || this.story.endingSlides(way), () => {
        this.ui[o.card || 'chapterEnd'](way, () => {
          const at = o.at || { town: { x: 28, z: 74.6 }, order: { x: 83, z: 38 }, hand: { x: 77.6, z: 105.4 } }[way];
          this.enter(o.place || 'reach', at);
          this.mode = 'play';
          this.input.on = true;
          this.save();
          this.fadeIn();
        });
      });
      this.fade = this.fadeTo = 1;
    });
  }

  // the first time you see the sky
  reveal() {
    this.mode = 'scene';
    this.input.on = false;
    this.fadeOut(() => {
      this.enter('reach', 'shelter');
      this.questDone('wake');
      this.quest('lamp', 'find', true);
      this.save();
      this.ui.slides.reveal(() => {
        this.mode = 'play';
        this.input.on = true;
        this.ui.questNote('New quest', QUESTS.lamp.name);
        this.sound.play('quest', { gap: 1 });
        this.fadeIn();
        this.later(1.5, () => this.ui.say('Toggle', 'It IS big.', 3));
        this.later(7, () => this.ui.say('Toggle', 'I have a propeller, by the way. If you fall off something, hold the jump button. I am rated for one sleeper.', 6));
        this.later(16, () => this.tips.show('jump'));
      });
      this.fade = this.fadeTo = 1;
    });
  }

  // ------------------------------------------------------------- camera
  moveCamera(dt) {
    if (!this.hero) return;
    const tall = window.innerHeight > window.innerWidth;
    const base = tall ? CAMERA.tall : CAMERA.wide;
    const v = this.world.outdoors ? base : { ...base, ...CAMERA.indoor };
    const c = this.cam;
    const h = this.hero;
    const R = this.R;
    let x = h.x;
    let z = h.z;
    // little hops don't rock the camera. it follows you up once you land, climb or fly
    const legs = h.legs;
    if (!h.air || legs.grip || legs.pull || legs.gliding || h.y < this.footY) this.footY = h.y;
    else this.footY = Math.max(this.footY, h.y - 2.3);
    let y = this.footY;
    let zoom = 1;
    let up = tall ? 0.03 : 0.05;
    if (this.showroom) {
      ({ x, z, y, zoom } = this.showroom);
      up = tall ? -0.2 : -0.1;
    } else if (this.mode === 'focus' && this.aim.target) {
      const t = this.aim.target;
      x = t.x; // the labels around it need it in the middle
      z = lerp(h.z, t.z, 0.9) + 0.2;
      y = t.y + (t.kind === 'eye' ? 1 : t.tall * 0.35);
      zoom = clamp(0.42 + t.tall * 0.05, 0.42, 0.72);
      up = 0;
    } else if (this.aim.firing && this.aim.seen) {
      const t = this.aim.seen;
      x = (h.x + t.x) / 2;
      z = (h.z + t.z) / 2;
      zoom = clamp(0.5 + dist(h, t) * 0.045, 0.55, 0.92);
    } else if (this.mode === 'talk' && this.talkingTo) {
      const t = this.talkingTo;
      const big = t.kind === 'warden';
      x = lerp(h.x, t.x, big ? 0.8 : 0.5);
      z = lerp(h.z, t.z, big ? 0.72 : 0.5) + (tall ? 0.6 : 0.4);
      zoom = big ? 1.02 : 0.62;
      up = tall ? -0.42 : -0.34;
    } else {
      const lead = this.fighting ? 0.3 : CAMERA.lead;
      x += h.dir.x * lead * clamp((h.moved || 0) / 5, 0, 1);
      z += h.dir.z * lead * 0.8 * clamp((h.moved || 0) / 5, 0, 1);
      const w = this.trial && this.rival();
      if (w) {
        x += clamp((w.x - h.x) * 0.4, -2.5, 2.5);
        z += clamp((w.z - h.z) * (tall ? 0.42 : 0.55), tall ? -4.2 : -4.6, tall ? 3 : 2);
        zoom = tall ? 1.14 : 1.3;
        if (!tall) up = -0.12;
      }
      if (h.sneaking) zoom *= 0.92;
      // further back when you're high up, so you can see where you might land
      if (legs.gliding || legs.grip) zoom *= 1.08 + clamp(legs.height / 26, 0, 0.22);
      else if (this.world.outdoors && !this.fighting) zoom *= 1 + clamp((h.y - this.world.at(h.x, h.z)) / 30, 0, 0.14);
    }
    // the ring menu turns around you, so you're moved to where it has room
    if (this.ui.ring.on) {
      const at = this.ui.ring.middle();
      const high = window.innerHeight;
      const unit = high / (2 * v.dist * c.dist * Math.tan(base.fov / 2)); // pixels to one step
      x = h.x + (window.innerWidth / 2 - at.x) / unit;
      z = h.z;
      up = ((at.y + unit * 0.25) * 2) / high - 1;
    }
    const pace = this.mode === 'focus' || this.aim.firing ? 9 : this.mode === 'talk' ? 5 : CAMERA.follow;
    c.x = ease(c.x, x, pace, dt);
    c.z = ease(c.z, z, pace, dt);
    c.y = ease(c.y, y, h.vy < -8 ? 11 : pace * 0.8, dt);
    c.dist = ease(c.dist, zoom, 5, dt);
    c.up = ease(c.up ?? up, up, 5, dt);
    let sx = 0;
    let sy = 0;
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt * 1.9);
      const k = this.shakeT * this.shakeT * 0.55;
      sx = rand(-k, k);
      sy = rand(-k, k);
    }
    const far = v.dist * c.dist;
    const tilt = this.clearTilt(c.x, c.y + 0.7, c.z, far, v.pitch);
    // it tips over a hill quickly and comes back down gently
    c.pitch = c.place === this.place ? ease(c.pitch, tilt, tilt > c.pitch ? 7 : 2, dt) : tilt;
    c.place = this.place;
    Object.assign(R.cam, { x: c.x + sx, y: c.y + 0.7 + sy, z: c.z, dist: far, pitch: c.pitch, fov: base.fov, shiftY: c.up });
    R.skyAt = clamp((c.x - this.world.W / 2) / (this.world.W / 2), -1, 1);
  }

  // how far down the camera has to look so no hill hides you, or swallows the camera
  clearTilt(x, y, z, far, tilt) {
    if (!this.world.outdoors) return tilt;
    const clear = (p) => {
      const south = Math.cos(p) * far;
      const slope = Math.tan(p);
      for (let s = 1.5; s < south + 2.5; s += 1) {
        // the line of sight climbs from you to the camera, then stays level behind it
        const line = y + Math.min(s, south) * slope;
        const room = Math.min(3.2, 0.3 + (s / south) * 3);
        for (const side of [-2, 0, 2]) if (this.world.at(x + side, z + s) > line - room) return false;
      }
      return true;
    };
    let p = tilt;
    while (p < 1.3 && !clear(p)) p += 0.04;
    return p;
  }

  shake(power) {
    this.shakeT = Math.min(1, Math.max(this.shakeT, power));
  }

  hitstop(sec) {
    this.stopT = Math.max(this.stopT, sec);
  }

  slow(k, sec) {
    this.slowK = k;
    this.slowT = sec;
  }

  buzz(ms) {
    if (this.settings.buzz && navigator.vibrate) navigator.vibrate(ms);
  }

  // ------------------------------------------------------------- music follows what's happening
  chooseMusic() {
    let want = this.zone?.music || this.world.def.music;
    if (this.state.flags.ended === 'hand' && want === 'town') want = 'reach';
    if (this.world.def.hushed?.(this)) want = null;
    if (this.trial) want = this.world.def.duel || 'boss';
    else if (this.fighting || (this.lastFight < 4 && this.sound.want === 'fight')) {
      const big = this.foes.some((f) => !f.dead && f.mood === 'fight' && f.type.boss);
      want = big ? 'boss' : 'fight';
    }
    if (want !== this.sound.want) this.sound.music(want);
  }

  // ------------------------------------------------------------- behind the title
  openShowroom() {
    this.mode = 'title';
    this.showroom = null;
    const keep = this.state;
    // once you've seen the lanterns, the title shows them too
    const place = Save.loadState()?.found.stairfoot ? 'stair' : 'reach';
    this.views = VIEWS[place];
    const [x, z] = this.views[0];
    this.state = Save.freshState();
    this.state.clock = 0.47;
    this.showroom = { x, z, y: 1, zoom: 1.1 };
    this.enter(place, { x, z });
    this.state = keep;
    this.titleT = 0;
    this.sound.music('title');
  }

  showroomStep(dt) {
    if (!this.showroom) return;
    this.titleT += dt;
    const way = this.views;
    const t = (this.titleT / 9) % way.length;
    const i = Math.floor(t);
    const a = way[i];
    const b = way[(i + 1) % way.length];
    const k = t - i;
    const s = this.showroom;
    s.x = lerp(a[0], b[0], k);
    s.z = lerp(a[1], b[1], k);
    s.y = this.world.at(s.x, s.z);
    this.hero.x = s.x;
    this.hero.z = s.z;
  }

  // ------------------------------------------------------------- drawing
  draw() {
    const R = this.R;
    const w = this.world;
    if (!w) return;
    if (this.stale) this.freshen();
    this.sky.apply(R.env, w, this.showroom ? 0.47 : this.state.clock);
    // the haze closes in near the edge of the map
    const deep = this.showroom ? 0 : clamp(1 - (this.toHaze() - 1) / 8, 0, 1);
    R.env.fogFrom = lerp(R.env.fogFrom, -9, deep);
    R.env.fogTo = lerp(R.env.fogTo, 13, deep);
    R.cut.clear();
    R.mist.clear();
    R.glow.clear();
    R.ghost.clear();
    const h = this.hero;
    const aimed = this.mode === 'focus' ? this.aim.target : null;
    for (const a of [h, ...this.friends]) {
      a.alpha = aimed && a.z > aimed.z - 0.3 && dist(a, aimed) < 3.4 ? 0.22 : 1;
    }
    if (this.words.quiet > 0) h.alpha = Math.min(h.alpha, 0.55);
    if (!this.showroom) h.draw(R);
    for (const f of this.friends) f.draw(R);
    for (const p of this.people) p.draw(R);
    for (const f of this.foes) f.draw(R);
    this.combat.draw(R);
    this.smash.draw(R);
    this.drawTracers(R);
    this.uses.draw(R);
    this.race.draw(R);
    this.words.draw(R);
    this.fx.draw(R);
    this.setLamps();
    R.focus = this.showroom ? null : [h.x, h.y, h.z];
    const post = R.post;
    post.fade = this.fade;
    post.aim = Math.max(this.aim.look, clamp(this.words.quiet * 1.5, 0, 0.7));
    const low = this.showroom || h.dead ? 0 : clamp(1 - h.hp / (h.maxHp * 0.34), 0, 1);
    const lost = this.lost ? Math.sin(clamp(this.lost.t / 1.7, 0, 1) * Math.PI) : 0;
    post.flash = [0.78, 0.68, 0.88, clamp(lost * 1.5, 0, 1)];
    post.hurt = low * (0.45 + 0.2 * Math.sin(this.time * 5)) + h.flash * 0.25;
    R.render(this.time);
    this.ui.ink();
  }

  drawTracers(R) {
    for (const t of this.tracers) {
      const k = clamp(t.t, 0, 1);
      const x = lerp(t.from.x, t.to.x, k);
      const y = lerp(t.from.y, t.to.y, k);
      const z = lerp(t.from.z, t.to.z, k);
      const rot = Math.atan2((t.to.y - t.from.y) - (t.to.z - t.from.z) * 0.75, t.to.x - t.from.x);
      R.glow.push(props.bolt, x, y, z, { s: 1.7, rot });
      R.glow.push(props.glow, x, y, z, { s: 1.5, col: [0.5, 1, 0.95, 0.8] });
    }
  }

  setLamps() {
    const c = this.R.cam;
    const dark = this.sky.dark;
    const list = [];
    for (const l of this.world.lamps) {
      if (l.gone) continue;
      const d = Math.hypot(l.x - c.x, l.z - (c.z - 2));
      if (d > 19 + l.rad) continue;
      let i = l.i;
      if (this.world.outdoors) i *= l.night ? 0.12 + dark : 0.45 + dark * 0.75;
      if (l.flicker) i *= 0.86 + 0.14 * Math.sin(this.time * 11 + l.x * 3) + rand(-0.05, 0.05);
      if (l.pulse) i *= 0.55 + 0.45 * Math.sin(this.time * 2.6 + l.x);
      list.push({ d: d - l.rad * 0.3, l: { ...l, i } });
    }
    for (const l of this.fx.lamps()) list.push({ d: -9, l });
    const h = this.hero;
    if (!this.showroom) list.push({ d: -5, l: { x: h.x, y: h.y + 1.6, z: h.z + 1, r: 1, g: 0.85, b: 0.7, rad: 5.5, i: 0.18 + dark * 0.4 } });
    list.sort((a, b) => a.d - b.d);
    this.R.setLamps(list.slice(0, 16).map((q) => q.l));
  }
}
