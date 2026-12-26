// The High House on Mask Night: a party downstairs, guards upstairs, and at the back
// a door with an ear in it that only opens when everything is quiet.
import * as K from '../kit.js';
import * as C from '../city.js';
import { Plan } from '../plan.js';

const W = 60;
const H = 66;
const GOLD = [1, 0.72, 0.42];

export const house = {
  id: 'house',
  name: 'The High House',
  W,
  H,
  water: true,
  ground: 'dark',
  music: 'house',
  mood: 'house',
  duel: 'mask',
  seed: 61,
  // the music stops when the bellows do
  hushed: (g) => !!g.state.flags.organOff,
  build(w) {
    const p = new Plan(W, H);
    p.room(23, 54, 14, 8, 'h').room(28, 62, 4, 2, 'h'); // the hall
    p.room(27, 52, 6, 2, 'h');
    p.room(14, 55, 7, 6, 'c').room(21, 57, 2, 1, 'c'); // coats
    p.room(16, 32, 28, 20, 'b'); // the ballroom
    p.room(28, 29, 4, 3, 'g');
    p.room(8, 22, 44, 7, 'g').room(52, 26, 3, 3, 'g'); // the gallery upstairs
    p.room(8, 10, 10, 10, 'v').room(11, 20, 2, 2, 'v'); // things he keeps
    p.room(42, 10, 10, 10, 's').room(46, 20, 2, 2, 's'); // his study
    p.room(29, 19, 3, 3, 'q').room(23, 8, 16, 11, 'q'); // her room
    p.room(47, 34, 10, 10, 'k').room(44, 38, 3, 2, 'k').room(53, 29, 2, 5, 'k'); // the kitchen and its back stairs
    p.room(47, 50, 10, 11, 'x').room(50, 44, 2, 6, 'x'); // the cellar
    K.indoor(w, p.rows(), {
      height: 3.3,
      floor: floorOf,
      wall: (x, z) => {
        if (x > 46 && z > 43) return 'stonewall';
        if (x > 46 && z > 28) return 'plankwall';
        if (z < 20 && x > 21 && x < 40) return 'lacquer';
        return (x * 3 + z * 7) % 8 < 3 ? 'lacquer' : 'lacquerwin';
      },
      side: (x, z) => (x > 46 && z > 43 ? 'stonewall' : 'lacquer'),
      top: 'dark',
    });
    hall(w);
    ballroom(w);
    gallery(w);
    vault(w);
    study(w);
    her(w);
    kitchen(w);
    cellar(w);
    w.clutter(() => clutter(w));
    w.closed = [
      { x: 16, z: 32, w: 28, d: 32, faction: 'hand', guests: true },
      { x: 14, z: 54, w: 24, d: 10, faction: 'hand', guests: true },
      { x: 7, z: 21.6, w: 48, d: 10.2, faction: 'hand' },
      { x: 7, z: 9, w: 12, d: 12.6, faction: 'hand' },
      { x: 41, z: 9, w: 12, d: 12.6, faction: 'hand' },
      { x: 46.6, z: 33, w: 11, d: 28, faction: 'hand' },
    ];
    w.barks.push({ id: 'party', x: 17, z: 36, w: 26, d: 15 });
    // up among the lanterns, where nobody dusts
    [[30, 46, 6.1], [20.4, 38.4, 6.4], [42.5, 33.6, 3.6], [12, 25.4, 5.6], [49, 25.4, 5.6], [30, 57.6, 5.6]].forEach(([x, z, y], k) => K.splinter(w, `house${k}`, x, z, { y }));
  },
  tick: listen,
};

// everything in this house is two hundred years old and irreplaceable
function clutter(w) {
  K.vase(w, 24, 61, 'pot3');
  K.vase(w, 36, 61, 'pot3');
  K.vase(w, 36, 56.6, 'pot2');
  for (const [x, z] of [[16.9, 37.4], [16.9, 46.4], [43.1, 35.6], [43.1, 43]]) K.vase(w, x, z, 'pot3');
  K.table(w, 18.8, 42.4, 1.3, 0.8);
  K.stool(w, 17.8, 43);
  K.stool(w, 19.8, 43.1);
  K.table(w, 41.8, 37.2, 1.3, 0.8);
  K.stool(w, 40.8, 37.8);
  K.stool(w, 42.8, 37.9);
  for (const x of [15, 21.4, 39.4, 50.6]) K.vase(w, x, 22.7, x % 2 > 1 ? 'pot2' : 'pot3');
  K.pots(w, 54.2, 43.2, 2, ['pot1', 'pot1']);
  K.pots(w, 54.4, 35, 2, ['pot1', 'pot2']);
  K.vase(w, 51.4, 18.3, 'pot2');
  K.barrel(w, 56.2, 57.4, true); // for the midnight fireworks
  K.barrel(w, 56.3, 58.5, true);
}

function floorOf(x, z, c) {
  if (c === 'x') return 'rubble';
  if (c === 'k') return (x + z) % 2 ? 'court' : 'stairstone';
  if (c === 'c' || c === 's') return 'carpet';
  if (c === 'v') return 'deck';
  if (c === 'q') return Math.hypot(x + 0.5 - 31, z + 0.5 - 13.4) < 3.6 ? 'carpet' : 'planks';
  if (c === 'b') {
    const d = Math.hypot(x + 0.5 - 30, z + 0.5 - 42);
    if (d < 2.4 || (d > 6.4 && d < 7.6)) return 'courtgold';
    return x > 27 && x < 32 ? 'carpet' : 'planks';
  }
  if (c === 'h') return x > 27 && x < 32 ? 'carpet' : 'planks';
  return z === 25 || z === 26 ? 'carpet' : 'planks';
}

function post(w, x, z, h = 4.2) {
  w.mesh.box(x, 0, z, 0.9, 0.4, 0.9, 'goldtrim', {});
  w.block(x, z, 0.42, false, 0.4);
  w.piece('pillar', x, z, { r: 0.4, h: 3, up: 0.4 }, () => {
    w.mesh.tube(x, 0.4, z, 0.3, h, 'lacquer', 'goldtrim', 10, 0.94);
    w.block(x, z, 0.42, true, h);
  });
}

// ------------------------------------------------------------- downstairs
function hall(w) {
  w.entries.door = { x: 30, z: 60.4, face: 1 };
  w.thing({ kind: 'exit', id: 'out', x: 30, z: 63.4, r: 1, walk: true, to: 'stair', at: 'palace' });
  for (const x of [25, 35]) post(w, x, 55.6);
  w.sprite('bannerhand', 26, 54.6);
  w.sprite('bannerhand', 34, 54.6);
  C.lanterns(w, 26, 57.6, 4.8, 34, 57.6, 4.8, 3, 0.2);
  w.lamp(30, 2.2, 62, [1, 0.8, 0.7], 6, 0.9);
  w.thing({ kind: 'npc', id: 'coats', unit: 'folk3', x: 24.4, z: 58.2, r: 1.8, unless: 'houseHostile' });
  w.zones.push({ x: 23, z: 52, w: 14, d: 12, name: 'The High House', id: 'highhouse' });
  // the cloakroom
  for (const x of [15.6, 18.4]) K.shelf(w, x, 55.6, 2.2, 'crate');
  w.lamp(17.6, 1.8, 58, GOLD, 6, 0.9);
  K.box(w, 15, 59.6, 'coat-chest', 'coats', { owner: 'hand', label: 'Steal' });
  for (const [x, z] of [[17, 59.8], [18, 59.2], [17.4, 58.8]]) w.sprite('sack', x, z, { r: 0.2 });
  w.thing({ kind: 'rest', id: 'coats', name: 'A heap of coats', x: 17.6, z: 59.2, r: 1.5, label: 'Lie down' });
}

function ballroom(w) {
  for (const x of [22, 38]) for (const z of [36, 42, 48]) post(w, x, z, 5);
  // lanterns the size of carts, and nobody watching them
  C.lanterns(w, 20.4, 46, 5.4, 39.6, 46, 5.4, 5, 0.3);
  C.lanterns(w, 20.4, 38.4, 5.6, 35.6, 38.4, 5.6, 5, 0.3);
  // a balcony down either side
  K.platform(w, 17.5, 41, 3, 17, 2.7, { ladder: 0, tex: 'planks' });
  K.platform(w, 42.5, 41, 3, 17, 2.7, { ladder: 0, tex: 'planks' });
  K.box(w, 42.6, 50.8, 'ball-chest', 'house1', { owner: 'hand', label: 'Steal' });
  w.thing({ kind: 'exit', id: 'vent', x: 17.5, z: 33.4, y: 2.7, r: 1.3, label: 'Crawl through the vent', to: 'house', at: 'vent' });
  w.mesh.box(17.5, 2.7, 32.1, 1.3, 1, 0.2, { all: 'goldtrim', front: 'grate' }, {});
  // the organ, and the pipe that feeds it
  const m = w.mesh;
  m.box(39.4, 0, 33, 5, 1.1, 1.2, { all: 'lacquer', top: 'goldtrim' }, {});
  w.solidBox(39.4, 33, 5, 1.2, true, 1.1);
  for (let k = 0; k < 8; k++) m.tube(37.4 + k * 0.57, 1.1, 32.8, 0.2, 1.4 + Math.sin(k * 0.9 + 0.4) * 0.9 + 1, 'goldtrim', 'brass', 8);
  w.sources.push({ kind: 'steam', x: 41.2, z: 33.2, y: 3 });
  w.thing({ kind: 'npc', id: 'organist', unit: 'guest5', x: 39.2, z: 34.4, r: 1.7, unless: 'houseHostile' });
  // the long table
  K.table(w, 24.8, 34.2, 4.4, 1, 'counter');
  w.sprite('sack', 22.4, 33.4, { s: 0.6 });
  // the guests
  const who = { unless: 'houseHostile', hide: 'cinnabarDone' };
  w.thing({ kind: 'npc', id: 'cinnabar', unit: 'cinnabar', x: 30, z: 36.8, r: 2.1, scale: 1.1, unless: 'houseHostile', hide: 'cinnabarDone' });
  w.thing({ kind: 'npc', id: 'partyA', unit: 'guest1', x: 25, z: 41, r: 1.6, ...who });
  w.thing({ kind: 'npc', id: 'partyB', unit: 'guest2', x: 26.6, z: 41.6, r: 1.6, flip: true, ...who });
  w.thing({ kind: 'npc', id: 'partyC', unit: 'guest3', x: 34.6, z: 44, r: 1.6, wander: 3, ...who });
  w.thing({ kind: 'npc', id: 'partyD', unit: 'guest4', x: 26, z: 47.4, r: 1.6, wander: 3, ...who });
  w.spawns.push(
    { type: 'oni', x: 27, z: 33.4, camp: 'doors', post: true, face: 1, knows: true, name: 'Doorman' },
    { type: 'oni', x: 33, z: 33.4, camp: 'doors', post: true, face: -1, knows: true, name: 'Doorman' },
    { type: 'naginata', x: 41, z: 47, camp: 'doors', walk: [[40.6, 48], [40.6, 39]] },
  );
  w.zones.push({ x: 16, z: 32, w: 28, d: 20, name: 'The Ballroom', id: 'ballroom' });
}

// ------------------------------------------------------------- upstairs
function gallery(w) {
  w.entries.vent = { x: 10, z: 26.4, face: 1 };
  for (const x of [14, 21, 39, 46]) post(w, x, 27.6, 3.2);
  for (const x of [18, 25, 35.6, 43]) w.sprite('statue', x, 22.8, { r: 0.45, s: 0.95 });
  C.lanterns(w, 12, 25.4, 4.6, 26, 25.4, 4.6, 3, 0.2);
  C.lanterns(w, 35, 25.4, 4.6, 49, 25.4, 4.6, 3, 0.2);
  w.lamp(30.5, 2.4, 24, K.TEAL, 8, 0.9);
  K.box(w, 9.2, 27.6, 'gallery-box', 'house1', { owner: 'hand', label: 'Steal' });
  w.spawns.push(
    { type: 'handblade', x: 20, z: 25.4, camp: 'gallery', walk: [[12, 25.4], [27, 25.4]] },
    { type: 'palaceguard', x: 40, z: 25.4, camp: 'gallery', walk: [[49, 25.4], [35, 25.4]] },
    { type: 'cat', x: 24.4, z: 27.4, camp: 'cats', asleep: true },
    { type: 'cat', x: 37, z: 24, camp: 'cats', asleep: true },
  );
  // the door with the ear
  K.door(w, 30.5, 20.5, { id: 'eardoor', wide: 3, tall: 3, tex: 'doorcourt', locked: true, lock: 'ears', free: -1 }); // from her side it just opens
  for (const x of [28.4, 32.6]) w.sprite('bannerhand', x, 22.4);
  w.zones.push({ x: 8, z: 22, w: 47, d: 10, name: 'The Gallery', id: 'gallery' });
}

function vault(w) {
  K.door(w, 12, 20.5, { id: 'housevault', wide: 2, tex: 'doorsteel', locked: true, lock: 'tinker', need: 3, key: 'housekey', label: 'The strongroom' });
  w.sprite('frame', 12.6, 12.4, {});
  w.thing({ kind: 'machine', id: 'wing', x: 12.6, z: 12.8, r: 1.9, label: 'Look' });
  w.lamp(12.6, 1.8, 14, [0.7, 0.4, 1], 7, 0.9, { pulse: true });
  K.box(w, 9.4, 17.6, 'vault-a', 'vault2', { owner: 'hand', label: 'Steal' });
  K.box(w, 16.4, 11.4, 'vault-b', 'house1', { owner: 'hand', label: 'Steal' });
  K.crates(w, 15.4, 17.4);
  w.thing({ kind: 'look', x: 15.4, z: 13.6, r: 1.4, label: 'Read', text: 'A pawn ticket, tied to the frame. “ONE MACHINE, WINGED. Bites. Pledged against: one city.”' });
}

function study(w) {
  K.shelf(w, 44, 10.6, 3);
  K.shelf(w, 49.6, 10.6, 3);
  K.table(w, 47, 13, 2.6, 1.1, 'counter');
  w.thing({ kind: 'book', id: 'ledger', x: 47, z: 13.4, r: 1.6, label: 'Read' });
  w.lamp(47, 1.9, 13.6, GOLD, 7, 1.2);
  w.thing({ kind: 'item', item: 'housekey', id: 'housekey', x: 50, z: 16.6, r: 1.3, label: 'Take', up: 0.5 });
  K.box(w, 43.4, 17.6, 'study-chest', 'house1', { owner: 'hand', label: 'Steal' });
  w.sprite('target', 50.6, 12.6, { r: 0.3, s: 0.8 });
  w.spawns.push({ type: 'shade', x: 45, z: 16.4, camp: 'study', walk: [[44, 16.4], [49.4, 15.4]], knows: true, name: 'Secretary' });
}

// Seven's room. the only quiet one
function her(w) {
  w.entries.seven = { x: 30.5, z: 17.4, face: 1 };
  w.entries.balcony = { x: 36.8, z: 10.4, face: -1 };
  K.pod(w, 25, 9.2, true);
  for (const x of [28, 34]) K.shelf(w, x, 8.6, 2.4);
  K.table(w, 25.6, 14.6, 1.6, 0.9);
  K.stool(w, 26.4, 15.6);
  for (const [x, z] of [[27.2, 13], [33.6, 16], [28.6, 16.6], [35, 13.4], [32.8, 11.2], [29.4, 10.8]]) w.sprite('letterfloat', x, z, { flat: true, flip: (x * 7) % 2 > 1 });
  w.lamp(31, 2.2, 13, [1, 0.9, 0.78], 9, 1.25);
  w.lamp(25, 1.8, 10.4, K.TEAL, 5, 0.7);
  w.thing({ kind: 'npc', id: 'seven', unit: 'seven', x: 31.6, z: 12, r: 2.2, hide: 'stairEnd' });
  w.mesh.box(37.6, 0.2, 8.1, 1.6, 2.4, 0.16, { all: 'goldtrim', front: 'lacquerwin' }, {});
  w.thing({ kind: 'exit', id: 'shutters', x: 37.6, z: 9, r: 1.3, label: 'Out onto the roof', to: 'stair', at: 'balcony' });
  w.zones.push({ x: 23, z: 8, w: 16, d: 10.4, name: 'Seven’s Room', id: 'sevenroom' });
}

// ------------------------------------------------------------- below stairs
function kitchen(w) {
  w.entries.kitchen = { x: 50, z: 36.6, face: 1 };
  w.thing({ kind: 'exit', id: 'kitchenout', x: 49.6, z: 34.9, r: 1.3, label: 'Out to the garden', to: 'stair', at: 'kitchen' });
  w.mesh.box(49.6, 0, 34.06, 1.4, 2.3, 0.14, 'doorwood', {});
  K.counter(w, 51.4, 38.4, 4.4);
  K.counter(w, 49, 42.6, 3.2);
  K.table(w, 55, 41.6, 1.6, 0.9);
  K.shelf(w, 52, 34.6, 1.8, 'crate');
  for (const x of [50.2, 51.8]) w.sources.push({ kind: 'steam', x, z: 38.3, y: 1 });
  w.lamp(51.4, 2.2, 39.6, K.WARM, 8, 1.1, { flicker: true });
  w.thing({ kind: 'npc', id: 'secondcook', unit: 'folk2', x: 51.4, z: 37.4, r: 2, unless: 'houseHostile' });
  K.barrel(w, 56, 36);
  K.box(w, 55.8, 38.6, 'larder', 'larder', { look: 'crate', owner: 'hand', label: 'Steal' });
  w.spawns.push({ type: 'naginata', x: 53.6, z: 27.6, camp: 'back', post: true, face: -1, name: 'Back-stairs guard' });
  w.zones.push({ x: 46, z: 33, w: 12, d: 11, name: 'The Kitchens', id: 'kitchens' });
}

function cellar(w) {
  // the channel comes up in here
  for (let z = 56; z <= 60; z++) for (let x = 49; x <= 54; x++) w.setCorner(x, z, x < 52 ? Math.max(-1.9, -0.4 - (z - 56) * 0.5) : -1.9); // steps down on the left
  w.entries.cellar = { x: 51.6, z: 58, face: 1 };
  w.thing({ kind: 'exit', id: 'channelout', x: 53.4, z: 59.4, r: 1.2, y: -1.2, label: 'Swim back out', to: 'stair', at: 'channel' });
  w.lamp(51.6, 1, 58, [0.4, 0.6, 1], 6, 0.9);
  w.sources.push({ kind: 'drip', x: 49.6, z: 55, y: 2.6 });
  // the bellows that feed the organ upstairs
  const m = w.mesh;
  m.box(54.8, 0, 51.2, 3, 1.8, 1.8, { all: 'generator' }, {});
  w.solidBox(54.8, 51.2, 3, 1.8, true, 1.8);
  m.tube(54.8, 1.8, 51, 0.3, 3, 'brass', 'brass', 8);
  bellows(w, 52.2, 50.9);
  w.lamp(53.4, 1.6, 52.6, K.WARM, 6, 0.9, { flicker: true });
  w.sources.push({ kind: 'steam', x: 54.8, z: 51.4, y: 2 });
  K.barrel(w, 48, 51.4);
  K.barrel(w, 48.8, 51);
  K.barrel(w, 47.9, 52.4);
  K.crates(w, 48.4, 59.6);
  K.box(w, 48.2, 54.4, 'cellar-chest', 'house2', { owner: 'hand', label: 'Steal' });
  w.spawns.push({ type: 'oni', x: 55, z: 55, camp: 'cellar', asleep: true, face: -1, name: 'Cellarman', knows: true });
  w.zones.push({ x: 46, z: 44, w: 12, d: 18, name: 'The Cellar', id: 'cellar' });
}

function bellows(w, x, z) {
  const t = w.thing({ kind: 'breaker', id: 'bellows', x, z, r: 1.5, on: false, label: 'Shut the valve', y: 0 });
  w.block(x, z, 0.5, true);
  w.mover(t, (m, b) => {
    m.box(x, 0, z, 1.1, 1.9, 0.5, { all: 'metal', front: b.on ? 'breakeroff' : 'breakeron' }, {});
  });
  t.light = w.lamp(x, 1.4, z + 0.7, K.RED, 4, 0.15);
}

// ------------------------------------------------------------- the ear
// it hears the organ, your boots and your friends' boots. a moment of real silence opens it
function listen(g, dt) {
  const f = g.state.flags;
  const d = g.world.things.find((t) => t.id === 'eardoor');
  if (!d || !d.locked) return;
  const h = g.hero;
  const near = Math.hypot(h.x - d.x, h.z - d.z) < 5.5;
  const hush = g.words.quiet > 0;
  const music = f.organOff || hush ? 0 : 0.75;
  const boots = hush || !near ? 0 : h.air ? 0.5 : Math.max(0, (h.pace || 0) - 2.1) * 0.25;
  const want = Math.min(1, music + boots + (g.fighting && !hush ? 0.6 : 0));
  d.heard = (d.heard ?? want) + (want - (d.heard ?? want)) * Math.min(1, dt * (want > (d.heard ?? 0) ? 9 : 2.4));
  if (!near || d.heard > 0.05 || g.mode !== 'play') return;
  g.unlock('eardoor');
  g.sound.play('doorslide', { rate: 0.6, vol: 0.6 });
  g.story.earOpens(hush);
}
