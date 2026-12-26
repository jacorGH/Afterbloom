// The Lantern Stair: the Lacquer Hand's city, five terraces up a mountain.
// You come in at the bottom. The High House is at the top, and every roof is a road.
import * as K from '../kit.js';
import * as C from '../city.js';
import { clamp } from '../../engine/math.js';

const W = 100;
const H = 132;

// where each terrace ends in the south, and how high it lies
const TERRACES = [
  { z: 24, y: 15 }, { z: 46, y: 13 }, { z: 66, y: 9 }, { z: 86, y: 5 }, { z: 110, y: 1 }, { z: 999, y: 0 },
];
const levelAt = (z) => TERRACES.find((t) => z < t.z).y;

export const stair = {
  id: 'stair',
  name: 'The Lantern Stair',
  W,
  H,
  outdoors: true,
  water: true,
  haze: true,
  ground: 'stairstone',
  cliff: 'stonewall',
  music: 'stair',
  sky: 'red',
  seed: 31,
  plain: 14, // the mountain goes on up behind
  pad: { n: 40, s: 16, w: 20, e: 20 },
  light: { amb: [0.42, 0.38, 0.62], sun: [0.62, 0.4, 0.46], fog: [0.42, 0.42, 0.62], sky: [0.9, 0.82, 0.92], dark: 0.75 },
  build(w) {
    land(w);
    foot(w);
    market(w);
    steps(w);
    street(w);
    garden(w);
    palace(w);
    strings(w);
    plants(w);
    treasure(w);
    w.clutter(() => clutter(w));
    w.closed = [{ x: 1, z: 2, w: 98, d: 42.6, faction: 'hand', guests: true }]; // the palace grounds: invitation only
    w.barks.push(
      { id: 'stairfoot', x: 36, z: 112, w: 28, d: 18 },
      { id: 'market', x: 30, z: 88, w: 40, d: 20 },
      { id: 'steps', x: 6, z: 68, w: 60, d: 16 },
      { id: 'gardens', x: 6, z: 24, w: 88, d: 19 },
    );
  },
};

// ------------------------------------------------------------- things that are only waiting to be broken
function clutter(w) {
  K.barrel(w, 39.4, 118.4);
  K.crate(w, 38.4, 121.2, 0.9, 0.3);
  // the market
  K.pots(w, 21.8, 105, 3, ['pot1', 'pot2', 'pot1']);
  K.pots(w, 33.4, 105, 3, ['pot2', 'pot1', 'pot3']);
  K.pots(w, 56.8, 104.6, 3, ['pot3', 'pot2', 'pot1']);
  K.pots(w, 77, 103.8, 3, ['pot1', 'pot2', 'pot3']);
  K.barrel(w, 24.8, 105.6, true); // fireworks
  K.barrel(w, 72.4, 104.4, true);
  K.crates(w, 80.4, 105.8);
  K.pots(w, 31.4, 96, 2, ['pot3', 'pot2']);
  K.barrel(w, 67.8, 96);
  K.barrel(w, 68.6, 96.4);
  K.pots(w, 9.4, 94.2, 3, ['pot2', 'pot1', 'pot1']);
  K.crates(w, 21.6, 94.2);
  K.pots(w, 74.8, 94.4, 3, ['pot1', 'pot3', 'pot2']);
  // the middle steps
  K.pots(w, 26.2, 79.8, 3, ['pot2', 'pot1', 'pot1']);
  K.barrel(w, 22.6, 77);
  K.barrel(w, 38.4, 75.6, true);
  K.pots(w, 29.6, 74.6, 2, ['pot3', 'pot2']);
  K.pots(w, 63.2, 75.4, 3, ['pot1', 'pot2', 'pot1']);
  K.vase(w, 82.6, 75.6, 'pot3');
  K.vase(w, 89.6, 75.6, 'pot3');
  K.barrel(w, 88.6, 84.6, true); // near enough to a wall that has had enough
  // the high street
  K.pots(w, 12.8, 55.8, 3, ['pot1', 'pot2', 'pot1']);
  K.crates(w, 18.4, 55.8);
  K.pots(w, 37.4, 57.4, 2, ['pot2', 'pot3']);
  K.pots(w, 62, 57.4, 3, ['pot1', 'pot1', 'pot2']);
  K.pots(w, 69.4, 57.4, 2, ['pot3', 'pot1']);
  K.barrel(w, 75.6, 55.6, true);
  K.pots(w, 87.6, 56, 3, ['pot2', 'pot1', 'pot1']);
  // the palace grounds
  K.vase(w, 41.6, 21.4, 'pot3');
  K.vase(w, 58.4, 21.4, 'pot3');
  K.barrel(w, 70.8, 28.2, true);
  K.barrel(w, 93, 35.6);
}

// ------------------------------------------------------------- the mountain
function land(w) {
  for (let z = -w.pad.n; z <= H + w.pad.s; z++) {
    for (let x = -w.pad.w; x <= W + w.pad.e; x++) {
      let h = levelAt(z + 0.5);
      // behind the palace the mountain drops away into cloud
      if (z < 2) h = 15 - clamp((2 - z) / 12, 0, 1) * 17;
      // cliffs close in on either side
      const side = clamp((5 - x) / 10, 0, 1.2) + clamp((x - (W - 5)) / 10, 0, 1.2);
      h += side * side * 7 + side * Math.sin(x * 0.8 + z * 0.5) * 0.7;
      if (z > 112) h += Math.sin(x * 0.17) * Math.cos(z * 0.21) * 0.22;
      w.setCorner(x, z, h);
    }
  }
  w.rect(-20, 112, W + 40, 36, 'moss');
  w.rect(-20, -40, W + 40, 42, 'rubble');
  // the great stair, up the middle, and two lesser ones
  C.flight(w, 50, 112.6, 109, 0, 1, 4.4, { bare: true });
  C.flight(w, 50, 90.4, 83.6, 1, 5, 4.2);
  C.flight(w, 50, 70.4, 63.6, 5, 9, 4);
  C.flight(w, 50, 50.4, 43.6, 9, 13, 3.8);
  C.flight(w, 50, 27.4, 23.6, 13, 15, 5);
  C.flight(w, 46 - 32, 90, 83.6, 1, 5, 1.6);
  C.flight(w, 69, 70, 63.6, 5, 9, 1.6);
  for (const z of [86, 66, 46]) {
    // a low rail along the edge of every terrace
    for (let x = 6; x < 94; x += 4) {
      const mid = x + 2;
      if (Math.abs(mid - 50) < 7 || (z === 86 && Math.abs(mid - 14) < 4) || (z === 66 && Math.abs(mid - 69) < 4)) continue;
      const y = levelAt(z - 1);
      w.mesh.box(mid, y, z - 0.6, 3.9, 0.12, 0.12, 'lacquer', {});
      w.mesh.box(mid, y + 0.5, z - 0.6, 3.9, 0.12, 0.12, 'lacquer', {});
      w.mesh.box(x + 0.1, y, z - 0.6, 0.18, 0.78, 0.18, 'goldtrim', {});
      for (let k = 0; k < 8; k++) w.block(x + 0.25 + k * 0.5, z - 0.6, 0.2, false, 0.62);
    }
  }
}

// ------------------------------------------------------------- the road in, and the Bottom Gate
function foot(w) {
  w.road([[50, 134], [48, 125], [51, 118], [50, 113]], 3.4, 'road', 0);
  w.entries.road = { x: 49, z: 124.6, face: 1 };
  K.shard(w, 57.6, 121.4, 3, { turn: 0.5, tilt: 0.3 });
  K.listening(w, 'come', 56.8, 123.2, 2.4);
  C.lanterns(w, 45.4, 118, 3.2, 54.8, 115.6, 6.2, 4, 0.2);
  K.campfire(w, 42, 121);
  w.thing({ kind: 'rest', id: 'foot', name: 'The foot of the Stair', x: 42, z: 121, r: 1.6, label: 'Rest' });
  w.sprite('signpost', 45.6, 117.4, { r: 0.2 });
  w.thing({ kind: 'sign', x: 45.6, z: 117.4, r: 1.5, label: 'Read', text: 'THE LANTERN STAIR. No faces past this gate. If you have brought one, please cover it.' });
  // the wall. the gate stands open, if the two in front of it let you by
  C.wall(w, 0, 109, 44, 1, 4.2);
  C.wall(w, 56, 109, 44, 1, 4.2);
  C.arch(w, 50, 109.6, 5.6, 6.2, { y: 0.4 });
  w.sprite('bannerhand', 43.6, 111.2);
  w.sprite('bannerhand', 56.4, 111.2);
  w.thing({ kind: 'npc', id: 'bao', unit: 'panda', x: 47.4, z: 110.8, r: 2, faction: 'hand' });
  w.thing({ kind: 'npc', id: 'bun', unit: 'panda', x: 52.6, z: 110.8, r: 2, faction: 'hand', flip: true });
  C.stoneLamp(w, 44.4, 113.6);
  C.stoneLamp(w, 55.6, 113.6);
  w.zones.push({ x: 1, z: 111, w: 98, d: 21, name: 'The Foot of the Stair', id: 'stairfoot', safe: true });
}

// ------------------------------------------------------------- first terrace: things for sale
function market(w) {
  // against the cliff, west to east
  C.home(w, 5, 87, 8, 6, { two: true });
  C.home(w, 18, 87, 9, 6, { two: true });
  const mask = C.hall(w, 30, 88, 9, 7, { door: 4, name: 'Faces by Ochre' });
  mask.room.owner = 'stair';
  K.counter(w, 34, 90.6, 3.4);
  K.shelf(w, 32.4, 89.3, 2, 'crate');
  w.sprite('target', 37, 89.8, { r: 0.3, s: 0.7 });
  w.thing({ kind: 'npc', id: 'ochre', unit: 'ochre', x: 34.4, z: 89.9, r: 2.2 });
  const pawn = C.hall(w, 60, 88, 9, 7, { door: 4, name: 'Pledge & Pledge' });
  pawn.room.owner = 'stair';
  K.counter(w, 64.4, 90.6, 3.6);
  K.shelf(w, 62, 89.3, 1.8);
  K.shelf(w, 66.6, 89.3, 1.8, 'crate');
  K.box(w, 67.4, 92.6, 'pawn-chest', 'pawn', { owner: 'stair', label: 'Steal' });
  w.thing({ kind: 'npc', id: 'pledge', unit: 'pledge', x: 64.4, z: 89.95, r: 2.2 });
  C.home(w, 71, 87, 8, 6, { two: true });
  // stalls down the street
  C.stall(w, 38, 104, 3.6);
  w.thing({ kind: 'npc', id: 'ladle', unit: 'ladle', x: 38, z: 102.8, r: 2.4 });
  w.sources.push({ kind: 'steam', x: 39.2, z: 103.8, y: w.at(39, 104) + 1.2 });
  K.stool(w, 37, 105.2);
  K.stool(w, 38.6, 105.3);
  C.stall(w, 28, 104.4, 3, { cloth: 'tentsilk' });
  C.stall(w, 61, 104, 3.2);
  C.stall(w, 69.4, 104.4, 3, { cloth: 'tentsilk' });
  C.stall(w, 18.6, 104, 3);
  w.sprite('sack', 30.4, 104.6, { r: 0.3 });
  w.sprite('sack', 63.6, 104.2, { r: 0.3 });
  K.barrel(w, 66.6, 105);
  K.crates(w, 14, 106.6);
  K.crates(w, 73, 106.4);
  w.thing({ kind: 'npc', id: 'pip', unit: 'pip', x: 41.6, z: 99.4, r: 1.6 });
  w.thing({ kind: 'npc', id: 'stairA', unit: 'guest3', x: 58, z: 100, r: 1.5, wander: 3.4 });
  w.thing({ kind: 'npc', id: 'stairB', unit: 'folk2', x: 26, z: 100, r: 1.5, wander: 3 });
  w.thing({ kind: 'npc', id: 'juggler', unit: 'juggler', x: 53.4, z: 95.4, r: 1.7 });
  w.thing({ kind: 'bench', x: 60.8, z: 94.9, r: 0 });
  // the bathhouse: a sunken pool, and a channel that runs in under the hill
  for (let z = 88; z <= 100; z++) {
    for (let x = 84; x <= 95; x++) {
      const d = Math.max(Math.abs(x - 89.5) / 5, Math.abs(z - 95) / 4.4);
      if (d <= 1.01) w.setCorner(x, z, -1.9);
      if (Math.abs(x - 89.5) < 1.6 && z < 92) w.setCorner(x, z, -1.9);
    }
  }
  w.rect(82, 88, 16, 14, 'planks');
  const m = w.mesh;
  for (const [x, z] of [[82.6, 101.6], [96.6, 101.6]]) {
    m.tube(x, 1, z, 0.28, 3.4, 'lacquer', 'goldtrim', 8);
    w.block(x, z, 0.32, true, 3.4);
  }
  m.box(89.6, 4.2, 101.6, 15.4, 0.4, 0.5, { all: 'lacquer', top: 'goldtrim' }, {});
  w.deck(89.6, 4.6, 101.6, 15.4, 0.7);
  w.sources.push({ kind: 'steam', x: 87, z: 95, y: -0.3 }, { kind: 'steam', x: 91.6, z: 96.4, y: -0.3 }, { kind: 'steam', x: 89.6, z: 93, y: -0.3 });
  w.thing({ kind: 'npc', id: 'frog', unit: 'frog', x: 83.2, z: 97.6, r: 2 });
  m.box(89.5, -1.9, 87.2, 3.4, 4.6, 1.2, { all: 'stonewall', top: 'goldtrim' }, {});
  m.box(89.5, -1.9, 87.85, 2, 2.6, 0.12, 'dark', {});
  w.thing({ kind: 'exit', id: 'channel', x: 89.5, z: 88.6, r: 1.5, y: -1.2, label: 'Swim into the channel', to: 'house', at: 'cellar' });
  w.entries.channel = { x: 89.5, z: 92.4, face: 1 };
  w.zones.push({ x: 1, z: 86, w: 98, d: 24, name: 'Lantern Market', id: 'stairmarket', music: 'stair', safe: true });
}

// ------------------------------------------------------------- second terrace: where people live
function steps(w) {
  // the one house with no lantern
  const dark = C.hall(w, 11, 68, 10, 8, { door: 5, front: 'lacquer', light: false, name: 'The house with no lantern' });
  dark.room.dark = true;
  w.lamp(16, 1.9, 77.6, C.GLOW, 8, 0, { id: 'seven' }); // nobody's lit this for a long time
  w.thing({ kind: 'lantern', x: 17.9, z: 76.5, y: 6.1, r: 0, only: 'stairEnd' });
  K.shelf(w, 13, 69.4, 2.2);
  K.shelf(w, 18.6, 69.4, 2.2);
  K.table(w, 13.6, 73, 1.6, 0.9);
  w.sprite('letterfloat', 14.8, 74.2, { flat: true });
  w.sprite('letterfloat', 17.2, 72.6, { flat: true, flip: true });
  w.sprite('letterfloat', 16, 73.8, { flat: true });
  w.lamp(16, 1.6, 71.6, K.TEAL, 5, 0.55, { pulse: true });
  w.thing({ kind: 'npc', id: 'tansy', unit: 'tansy', x: 18.2, z: 71.4, r: 2 });
  w.thing({ kind: 'npc', id: 'seven', unit: 'seven', x: 14.6, z: 71.2, r: 2, only: 'stairEnd' });
  w.thing({ kind: 'book', id: 'seven', x: 13, z: 69.9, r: 1.2, label: 'Read' });
  w.thing({ kind: 'look', x: 18.6, z: 69.9, r: 1.3, label: 'Look', text: 'Two hundred and six letters, tied in bundles of ten. Every one is addressed to One-One-Four. None of them was sent.' });
  K.box(w, 19.4, 73.4, 'dark-chest', 'darkhouse', {});
  C.home(w, 25, 67, 9, 6, { two: true });
  C.home(w, 36, 68, 7, 6, {});
  C.home(w, 57, 68, 8, 6, { two: true });
  // the cloth throws you up onto the roofs
  C.stall(w, 30.4, 79.8, 3, { cloth: 'tentsilk' });
  C.stall(w, 79.4, 82.2, 3);
  C.home(w, 80, 67, 12, 7, { h: 3.6, rise: 2 });
  // the wellhouse, with half a roof across its mouth
  C.tier(w, 89, 79, 5, 3, 5, 2, 0.9, { over: 0.4, wall: 'stonewall', front: 'stonewall' });
  w.mesh.box(91.5, 5, 82.06, 1.6, 1.5, 0.12, 'dark', {});
  K.crack(w, 'springwall', 91.5, 83, 3, 1, 1.9, { y: 5 });
  w.sprite('statue', 78, 76.4, { r: 0.6 });
  w.sprite('statue', 94, 76.4, { r: 0.6, flip: true });
  C.stoneLamp(w, 81, 78.6);
  C.stoneLamp(w, 91, 78.6);
  w.thing({ kind: 'look', x: 86, z: 74.8, r: 1.7, label: 'Read', text: 'Over the temple door: “FOUR WORDS TO HOLD IT UP.” Somebody has added a fifth line below, and somebody else has scratched it out so hard the wood splintered.' });
  w.thing({ kind: 'npc', id: 'koi', unit: 'koi', x: 86, z: 79.4, r: 1.8 });
  w.thing({ kind: 'npc', id: 'monkey', unit: 'monkey', x: 61, z: 77, r: 1.8, flip: true });
  w.thing({ kind: 'npc', id: 'stairC', unit: 'guest4', x: 38, z: 79, r: 1.5, wander: 3 });
  K.barrel(w, 34.6, 74.4);
  K.crates(w, 44.6, 75.4);
  K.campfire(w, 72.6, 78);
  w.thing({ kind: 'rest', id: 'steps', name: 'The Middle Steps', x: 72.6, z: 78, r: 1.6, label: 'Rest' });
  w.zones.push({ x: 1, z: 66, w: 98, d: 20, name: 'The Middle Steps', id: 'middlesteps' });
}

// ------------------------------------------------------------- third terrace: where the money lives
function street(w) {
  C.home(w, 6, 48, 9, 7, { two: true });
  C.home(w, 17, 48, 8, 6, {});
  const count = C.hall(w, 28, 48, 11, 8, { door: 5, name: 'The Counting House' });
  count.room.owner = 'hand';
  for (const x of [30.4, 33.4, 36.6]) K.shelf(w, x, 49.4, 2.4);
  K.table(w, 31, 52.6, 1.8, 0.9);
  K.table(w, 36, 52.6, 1.8, 0.9);
  w.thing({ kind: 'book', id: 'debts', x: 33.4, z: 49.9, r: 1.2, label: 'Read' });
  K.box(w, 37.6, 54, 'count-chest', 'counting', { owner: 'hand', label: 'Steal' });
  C.hall(w, 60, 48, 11, 8, { door: 5, name: 'The Patient Kettle' });
  K.counter(w, 63.4, 50.4, 3.6);
  K.shelf(w, 63, 49.3, 2.6, 'crate');
  K.table(w, 67.6, 53, 1.5, 0.9);
  K.stool(w, 66.6, 53.6);
  K.stool(w, 68.6, 53.5);
  w.thing({ kind: 'npc', id: 'inkwell2', unit: 'broker', x: 68.8, z: 51.9, r: 1.9, flip: true });
  w.thing({ kind: 'npc', id: 'soboro', unit: 'soboro', x: 63.4, z: 49.75, r: 2.2 });
  w.thing({ kind: 'bed', id: 'kettle', name: 'The Patient Kettle', x: 61.6, z: 54, r: 1.3, label: 'Sleep' });
  K.bed(w, 61.4, 53);
  C.home(w, 74, 48, 9, 6, { two: true });
  C.home(w, 86, 48, 8, 7, { two: true });
  C.stoneLamp(w, 43.6, 59.4);
  C.stoneLamp(w, 56.4, 59.4);
  C.stall(w, 23.6, 59.6, 3);
  C.stall(w, 80, 59.6, 3.2, { cloth: 'tentsilk' });
  K.crates(w, 40.6, 57);
  K.barrel(w, 72.6, 55.4);
  w.thing({ kind: 'npc', id: 'stairD', unit: 'guest1', x: 58, z: 60.4, r: 1.6 });
  w.sprite('bannerhand', 44.6, 47.4);
  w.sprite('bannerhand', 55.4, 47.4);
  w.zones.push({ x: 1, z: 46, w: 98, d: 20, name: 'The High Street', id: 'highstreet' });
}

// ------------------------------------------------------------- fourth terrace: the palace grounds
function garden(w) {
  C.wall(w, 5, 44, 39, 1, 3.4, { y: 13, tex: 'lacquer' });
  C.wall(w, 56, 44, 39, 1, 3.4, { y: 13, tex: 'lacquer' });
  C.arch(w, 50, 44.4, 5.2, 5.4, { y: 13 });
  // west: a garden gone quiet round a fallen piece of the Crown
  w.rect(6, 26, 34, 16, 'moss');
  w.patch(19, 34, 6, 'pave');
  K.shard(w, 19, 32.4, 3.4, { turn: 0.3, tilt: 0.24 });
  K.listening(w, 'hush', 19.2, 34.6, 2.6);
  for (const [x, z] of [[10, 29], [28.6, 30], [12, 39], [27.4, 39.4]]) C.stoneLamp(w, x, z);
  for (const [n, x, z] of [['cherry1', 8, 34], ['cherry2', 15, 27.6], ['cherry1', 25, 27.4], ['cherry2', 33, 37], ['cherry1', 36.6, 29]]) w.sprite(n, x, z, { r: 0.42, s: 0.85 });
  // east: the kitchens
  C.home(w, 78, 26, 12, 7, { h: 3 });
  K.crates(w, 75.6, 31);
  K.barrel(w, 76.4, 28.4);
  K.barrel(w, 91.6, 34);
  C.stall(w, 84, 38.4, 3);
  w.thing({ kind: 'exit', id: 'kitchen', x: 84.5, z: 33.5, r: 1.5, label: 'Slip in through the kitchen', to: 'house', at: 'kitchen' });
  w.mesh.box(84.5, 13, 33.06, 1.4, 2.2, 0.12, 'doorwood', {});
  w.entries.kitchen = { x: 84.5, z: 35.4, face: 1 };
  K.campfire(w, 62, 40);
  K.box(w, 90, 40, 'yard-box', 'ordercrate', { look: 'crate', owner: 'hand', label: 'Steal' });
  w.spawns.push(
    { type: 'naginata', x: 46.6, z: 42.6, camp: 'house', post: true, face: 1, name: 'Gate guard' },
    { type: 'naginata', x: 53.4, z: 42.6, camp: 'house', post: true, face: -1, name: 'Gate guard' },
    { type: 'handblade', x: 30, z: 34, camp: 'house', walk: [[30, 33], [22, 38.6], [11, 36], [22, 29.4]] },
    { type: 'cat', x: 14, z: 37, camp: 'house', walk: [[14, 37], [24, 36], [24, 31]] },
    { type: 'palaceguard', x: 60, z: 30, camp: 'house', walk: [[58, 31], [42, 31]] },
    { type: 'handblade', x: 74, z: 38, camp: 'house', walk: [[74, 38], [74, 28], [70, 40]] },
    { type: 'stars', x: 88, z: 36, camp: 'house', walk: [[90, 36.6], [78, 36.6]] },
  );
  w.zones.push({ x: 1, z: 24, w: 98, d: 21, name: 'The Palace Grounds', id: 'grounds' });
}

// ------------------------------------------------------------- the top
function palace(w) {
  const y = 15;
  // three storeys, each one a step back from the last
  C.tier(w, 27, 9, 46, 11, y, 5, 2.2, { over: 1.1 });
  C.tier(w, 35, 10, 30, 7, y + 5.6, 3.6, 1.9, { over: 1 });
  C.tier(w, 42, 11, 16, 4, y + 9.8, 3, 1.8, { over: 0.9 });
  const m = w.mesh;
  for (const x of [33, 39, 61, 67]) {
    m.tube(x, y, 20.8, 0.4, 5, 'lacquer', 'goldtrim', 10, 0.92);
    w.block(x, 20.8, 0.44, true, 5);
  }
  m.box(50, y, 20.12, 5, 4, 0.24, { all: 'goldtrim', front: 'doorcourt' }, {});
  w.lamp(46, 2.8, 22, C.GLOW, 7, 1.1);
  w.lamp(54, 2.8, 22, C.GLOW, 7, 1.1);
  w.sprite('statue', 44.4, 22.4, { r: 0.6, s: 1.2 });
  w.sprite('statue', 55.6, 22.4, { r: 0.6, s: 1.2, flip: true });
  w.thing({ kind: 'exit', id: 'palacedoor', x: 50, z: 21, r: 1.7, label: 'The High House', to: 'house', at: 'door' });
  w.entries.palace = { x: 50, z: 23.4, face: 1 };
  // a balcony that nobody was meant to reach
  m.box(50, y + 9.2, 16.9, 3, 2.3, 0.16, { all: 'goldtrim', front: 'lacquerwin' }, {});
  w.thing({ kind: 'exit', id: 'balcony', x: 50, z: 17.6, y: y + 7.6, span: 2.6, r: 2.1, label: 'Try the shutters', to: 'house', at: 'balcony' });
  w.entries.balcony = { x: 50, z: 18.4, y: y + 6.8, face: 1 };
  w.lamp(50, 9.4, 17.8, C.GLOW, 6, 1);
  w.spawns.push(
    { type: 'stars', x: 38, z: 19, camp: 'top', high: true, walk: [[36, 19.2], [46, 19.2]], name: 'Roof watch' },
    { type: 'shade', x: 62, z: 19, camp: 'top', high: true, walk: [[64, 19.2], [54, 19.2]], name: 'Roof watch' },
  );
}

// ------------------------------------------------------------- lanterns over everything
function strings(w) {
  // across the great stair
  for (const [z, y] of [[92, 6.6], [84, 10.6], [72, 10.6], [64, 14.6], [52, 14.8], [38, 18.2]]) C.lanterns(w, 41, z, y, 59, z, y, 7);
  // from roof to roof
  C.lanterns(w, 13.6, 92, 7.4, 18, 92, 7, 2, 0.2);
  C.lanterns(w, 39.4, 94, 6.4, 45, 100, 5.4, 3, 0.3);
  C.lanterns(w, 69.6, 93, 6.4, 71, 93, 6.6, 1);
  C.lanterns(w, 74, 98, 5.4, 83, 100.4, 6, 4, 0.5);
  C.lanterns(w, 21.6, 73, 11, 25, 73, 11, 2, 0.2);
  C.lanterns(w, 65.6, 73, 11, 80, 74, 12.2, 5, 0.8);
  C.lanterns(w, 39, 53, 15, 60, 53, 15, 1, 0);
  C.lanterns(w, 71.8, 54, 14.6, 74, 54, 15, 1);
  // up the cliffs, for people in a hurry
  C.lanterns(w, 35, 88, 7.6, 35, 83, 9.4, 3, 0);
  C.lanterns(w, 60, 67, 12, 62, 61, 13, 3, 0);
  C.lanterns(w, 34, 47, 15.4, 34, 41, 17.6, 3, 0);
  C.lanterns(w, 66, 46, 15.6, 62, 38, 17.6, 4, 0);
  C.lanterns(w, 30, 25, 18.4, 32, 20, 21.6, 3, 0);
  C.lanterns(w, 70, 25, 18.4, 68, 20, 21.6, 3, 0);
}

function plants(w) {
  for (const [n, x, z, s = 1] of [
    ['cherry1', 38, 118], ['cherry2', 62.6, 114.6], ['cherry2', 30, 121], ['cherry1', 70, 122],
    ['cherry1', 45.4, 97.4, 0.9], ['cherry2', 55.4, 91.4, 0.8], ['cherry1', 80.6, 104.6, 0.9],
    ['cherry2', 23, 79.6, 0.9], ['cherry1', 47, 77.6, 0.85], ['cherry2', 67, 81, 0.9], ['cherry1', 96, 81, 0.9], ['cherry1', 75.6, 71, 0.8],
    ['cherry2', 25.6, 60, 0.9], ['cherry1', 47.4, 57.4, 0.8], ['cherry2', 84, 60, 0.9], ['cherry1', 10, 60, 0.9],
    ['cherry1', 70, 33, 0.9], ['cherry2', 94, 29, 0.8], ['cherry1', 43, 36.6, 0.8],
  ]) w.sprite(n, x, z, { r: 0.42, s });
  // green things in the gaps between houses, and at the foot of every cliff
  for (const [z, list] of [[87.4, [14.4, 28.4, 40.4, 58.4, 70.4]], [67.4, [23.4, 34.8, 44.2, 66.6, 74.4, 94.6]], [47.4, [15.8, 25.8, 40.6, 72.6, 84.4]], [25.4, [41.8, 58.4, 74.6]]]) {
    for (const x of list) {
      w.sprite('pinkbush', x, z + 0.4, { r: 0.3 });
      w.sprite('tuft1', x + 0.9, z + 0.9);
    }
  }
  for (const [x, z] of [[41.6, 92.4], [58.4, 96.8], [41.8, 76.6], [57.6, 79.6], [41.4, 56.6], [58.6, 54.4]]) C.stoneLamp(w, x, z);
  w.scatter([['pinkbush', 3, 0.3], ['bush2', 1, 0.3]], 34, (x, z) => z > 113 && z < 131 && K.groundIs(w, x, z, 'moss') && Math.abs(x - 50) > 5, 2);
  w.scatter([['pinkbush', 1, 0.3]], 14, (x, z) => z > 26 && z < 42 && x < 40 && K.groundIs(w, x, z, 'moss'), 2);
  w.scatter([['tuft1', 4], ['tuft2', 3], ['flower1', 3]], 620, (x, z) => K.groundIs(w, x, z, 'moss'));
  w.scatter([['cherry1', 1], ['cherry2', 1], ['tree2', 2], ['stoneB', 2]], 60, (x, z, inside) => !inside && z > 24 && (x < -2 || x > W + 2), 3.4);
  w.scatter([['stoneA', 2], ['stoneB', 3], ['stoneC', 1]], 22, (x, z) => z < -6 && z > -36, 5);
}

// ------------------------------------------------------------- things worth climbing for
function treasure(w) {
  // the pawnbroker's lost pledges, wherever a thief in a hurry might drop them
  w.thing({ kind: 'item', item: 'kettle', id: 'pledge1', x: 22.4, z: 90, r: 1.4, label: 'Take', high: true });
  w.thing({ kind: 'item', item: 'comb', id: 'pledge2', x: 86, z: 70.6, r: 1.4, label: 'Take', high: true });
  w.thing({ kind: 'item', item: 'leg', id: 'pledge3', x: 90, z: 51.4, r: 1.4, label: 'Take', high: true });
  K.box(w, 9, 57.6, 'street-chest', 'stairchest', {});
  K.box(w, 95.4, 71, 'temple-chest', 'stairchest', {});
  // roof crews. they don't belong to anybody and they don't like company
  w.spawns.push(
    { type: 'footpad', x: 28, z: 70, camp: 'crew1', high: true, walk: [[27, 69.4], [32, 69.4]] },
    { type: 'stars', x: 39.4, z: 71, camp: 'crew1', high: true, post: true, face: -1 },
    { type: 'footpad', x: 61, z: 70.4, camp: 'crew2', high: true, post: true, face: 1 },
    { type: 'footpad', x: 78, z: 50.6, camp: 'crew3', high: true, walk: [[76, 50.6], [81, 50.6]] },
    { type: 'handblade', x: 21, z: 51, camp: 'crew4', high: true, post: true, face: 1, name: 'Roof crew' },
    { type: 'stars', x: 10.6, z: 51.4, camp: 'crew4', high: true, post: true, face: 1 },
  );
  const spots = [
    [50, 109.6], [30, 109.5], [72, 109.5], [57.6, 121.4], [34, 119], // the foot
    [9, 90], [34.6, 91.4], [64.6, 91.4], [75, 90], [89.6, 101.6], [50, 92, 7], [61, 103.8], // the market
    [16, 72], [29.4, 70], [39.4, 71], [61, 71], [86, 70.6], [73, 73.4, 13.2], [78, 76.4], // the steps
    [10.4, 51.4], [33.4, 52], [65.4, 52], [78.4, 51], [49.6, 53, 16.4], // the street
    [50, 44.4], [19, 32.4], [84, 29.4], [12, 44.4], [62, 38, 18.8], // the grounds
    [30, 14.4], [70, 14.4], [50, 13, 30.6], // the top
  ];
  spots.forEach(([x, z, y], k) => K.splinter(w, `stair${k}`, x, z, { y }));
}
