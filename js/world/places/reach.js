// The Reach: the open country around the town of Lowlight.
// x grows to the east, z grows to the south. The Crown always hangs in the north.
import { WATER } from '../world.js';
import * as K from '../kit.js';
import * as C from '../city.js';
import { clamp } from '../../engine/math.js';

const W = 116;
const H = 130;

export const reach = {
  id: 'reach',
  name: 'The Reach',
  W,
  H,
  outdoors: true,
  water: true,
  haze: true, // past the edge it's all haze. you can walk in. you walk out again
  ground: 'moss',
  music: 'reach',
  seed: 41,
  pad: { n: 44, s: 12, w: 20, e: 20 },
  build(w) {
    land(w);
    roads(w);
    yard(w);
    lowlight(w);
    undercourt(w);
    rustyard(w);
    crater(w);
    marsh(w);
    arch(w);
    brokerCamp(w);
    wayside(w);
    westRoad(w);
    hollows(w);
    highPlaces(w);
    plants(w);
    w.clutter(() => clutter(w));
    w.barks.push(
      { id: 'town', x: 18, z: 62, w: 24, d: 16 },
      { id: 'camp', x: 74, z: 40, w: 18, d: 9 },
      { id: 'crater', x: 48, z: 47, w: 20, d: 20 },
      { id: 'rust', x: 80, z: 74, w: 9, d: 18 },
      { id: 'arch', x: 14, z: 26, w: 18, d: 14 },
      { id: 'draft', x: 60, z: 114, w: 9, d: 9 },
    );
    w.closed = [{ x: 70, z: 17, w: 25, d: 10.4, faction: 'order' }]; // ground the Order lets nobody walk on
  },
};

// ------------------------------------------------------------- the lay of the land
function land(w) {
  const wave = (x, z) =>
    Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.093) * 0.55 +
    Math.sin(x * 0.047 - z * 0.061 + 2) * 0.8 +
    Math.sin(x * 0.23 + z * 0.19) * 0.16;
  for (let z = -w.pad.n; z <= H + w.pad.s; z++) {
    for (let x = -w.pad.w; x <= W + w.pad.e; x++) {
      let h = wave(x, z) + 0.7;
      // high ground closes in on the west and east
      const west = clamp((9 - x) / 12, 0, 1.6);
      const east = clamp((x - (W - 9)) / 12, 0, 1.6);
      h += (west * west + east * east) * 5.5;
      h += (west + east) * Math.sin(x * 0.7 + z * 0.4) * 0.8;
      // the north slides away into a shining marsh, all the way to the horizon
      const north = clamp((8 - z) / 14, 0, 1);
      h = h * (1 - north) + (-0.75 + Math.sin(x * 0.31) * Math.sin(z * 0.27) * 0.9) * north;
      // the south ends in a lake. a hill there would stand between you and the camera
      const south = clamp((z + Math.sin(x * 0.21) * 1.2 - (H - 6.5)) / 6, 0, 1);
      h = h * (1 - south) - 2.6 * south;
      w.setCorner(x, z, h);
    }
  }
  for (let z = -w.pad.n; z < 4; z++) {
    for (let x = -w.pad.w; x < W + w.pad.e; x++) {
      if (z < 2 - Math.sin(x * 0.4) * 2) w.paint(x, z, (x * 7 + z * 13) % 11 < 4 ? 'moss' : 'mud');
    }
  }
  // patches of bare dirt, rock and brighter grass
  const r = w.rnd;
  for (let k = 0; k < 95; k++) {
    const name = ['dust', 'dust', 'slate', 'meadow', 'meadow'][Math.floor(r() * 5)];
    w.patch(r() * 150 - 18, r() * 128 + 4, 2 + r() * 4.5, name);
  }
  w.hill(100, 52, 13, 2.6, 0.2);
  w.hill(34, 44, 12, 2.2, 0.3);
  w.hill(42, 104, 9, 1.8, 0.3);
  w.hill(100, 110, 12, 2.4, 0.3);
}

function roads(w) {
  w.road([[57, 118], [47, 117], [44, 108], [47, 98], [54, 88]], 3);
  w.road([[54, 88], [50, 80], [52, 72], [45, 71]], 3);
  w.road([[54, 88], [62, 78], [70, 70], [76, 58], [80, 46]], 3);
  w.road([[54, 88], [66, 90], [78, 86], [87, 84]], 2.6);
  w.road([[66, 90], [70, 96], [76, 101]], 2, 'dust');
  w.road([[50, 80], [38, 90], [32, 99]], 2, 'dust');
  w.road([[70, 70], [62, 62]], 1.8, 'dust');
}

// ------------------------------------------------------------- where you come out
function yard(w) {
  w.hill(58, 109, 9.5, 6.5, 0.42, 0.8);
  w.level(58, 118, 7.5, 0.6);
  w.rect(55, 114, 7, 5, 'pave');
  for (let z = 112; z <= 119; z++) for (let x = 53; x <= 64; x++) w.setCorner(x, z, 0.6);
  const y = w.at(58.5, 115.5);
  const m = w.mesh;
  // the shelter door, set into the hill
  m.box(58.5, y - 0.2, 112.6, 6.4, 4.1, 2.4, { all: 'metal', front: 'shelterwall', top: 'metallight' }, {});
  m.box(58.5, y, 113.9, 3, 3, 0.3, 'doorsteel', {});
  m.box(58.5, y + 3.0, 114, 3.6, 0.4, 0.5, 'hazard', {});
  m.box(61.1, y + 0.9, 113.84, 1.6, 1.6, 0.08, 'plate9', {});
  w.wallCells(55, 111, 7, 3, true, y + 3.9);
  w.lamp(58.5, 3.3, 114.6, K.WARM, 5, 0.8);
  w.thing({ kind: 'exit', x: 58.5, z: 114.9, r: 1.4, label: 'Shelter Nine', to: 'shelter', at: 'door' });
  w.entries.shelter = { x: 58.5, z: 116.4, face: 1 };
  K.campfire(w, 54.5, 120.5);
  w.thing({ kind: 'rest', id: 'yard', name: 'Shelter yard', x: 54.5, z: 120.5, r: 1.8, label: 'Rest' });
  w.sprite('signpost', 47, 119, { r: 0.2 });
  K.shard(w, 66, 118, 2.6, { turn: 0.4, tilt: 0.3 });
  w.sprite('bones', 62.5, 121.5);
  K.box(w, 63, 116.2, 'yard-crate', 'junk', { look: 'crate' });
  w.zones.push({ x: 44, z: 104, w: 26, d: 22, name: 'Shelter Nine', id: 'yard' });
}

// ------------------------------------------------------------- the town
function lowlight(w) {
  const y = 0.8;
  w.level(27.5, 70.5, 27, y, 0.35);
  w.rect(16, 64, 26, 12, 'dust');
  w.road([[45, 71], [36, 71], [28, 72]], 3.4, 'road', 0);
  w.patch(28, 71, 6.4, 'pave');
  w.road([[28, 72], [26, 84], [18, 85]], 2.4, 'road', 0);
  w.road([[26, 81], [32, 85.4], [38, 85.6]], 2, 'road', 0);
  K.rampart(w, [[44, 68.6], [44, 56], [38, 53.5], [20, 53], [10.5, 57], [9.5, 72], [11, 86], [20, 89.5], [36, 89], [43.5, 84], [44, 73.4]]);
  // the gate
  const g = w.mesh;
  for (const z of [68.6, 73.4]) {
    g.box(44, w.at(44, z), z, 1.1, 4.2, 1.1, { all: 'scrap', top: 'rust' }, {});
    g.box(44, w.at(44, z) + 4.2, z, 0.5, 0.5, 0.5, 'glowwarm', {});
    w.lamp(44.4, 4.2, z, K.WARM, 6, 0.9, { night: true });
    w.block(44, z, 0.7, true, 4.2);
  }
  g.box(44, w.at(44, 71) + 3.4, 71, 0.5, 0.7, 5, 'plankwall', {});
  w.deck(44, w.at(44, 71) + 4.1, 71, 0.8, 5);
  w.sprite('bannertown', 45.1, 68.2);
  w.sprite('bannertown', 45.1, 74.4);

  // houses along the north side of the square
  const shop = K.house(w, 13, 56, 9, 7, { y, wall: 'scrap', roof: 'rooftin', door: 4, windows: [1, 6], pane: 'windowdark', floor: 'rust', name: 'Brass & Daughter' });
  K.shelf(w, 15.2, 57.4, 2, 'crate');
  w.box(18.2, 0, 57.5, 2, 1, 0.8, { all: 'metal', top: 'benchtop' }, {});
  w.solidBox(18.2, 57.5, 2, 0.8, false, 1);
  w.box(20.2, 0, 57.6, 0.9, 1.6, 0.7, { all: 'metal', front: 'stove' }, {});
  w.block(20.2, 57.6, 0.5, true, 1.6);
  w.lamp(20.2, 0.8, 58.6, K.WARM, 4, 0.9, { flicker: true });
  w.thing({ kind: 'bench', x: 18.2, z: 57.9, r: 1.5, label: 'Workbench' });
  w.thing({ kind: 'npc', id: 'odda', unit: 'tinker', x: 16.4, z: 59.6, r: 1.6 });
  shop.room.owner = 'lowlight';

  const inn = K.house(w, 24, 55, 10, 8, { y, wall: 'plaster', roof: 'rooftile', rise: 2.2, door: 4, windows: [1, 7], name: 'The Last Light', h: 2.8 });
  K.counter(w, 27, 57.6, 3.4);
  K.shelf(w, 26.8, 56.35, 3, 'crate');
  K.barrel(w, 29.9, 56.6);
  K.bed(w, 32.1, 57.4);
  K.table(w, 26.6, 60.4, 1.3, 0.9);
  K.stool(w, 25.6, 60.9);
  K.stool(w, 27.6, 60.8);
  w.thing({ kind: 'npc', id: 'barley', unit: 'innkeep', x: 27, z: 56.95, r: 2.2 });
  w.thing({ kind: 'bed', id: 'inn', name: 'The Last Light', x: 32.1, z: 58.7, r: 1.4, label: 'Sleep' });
  K.box(w, 30.9, 60.9, 'inn-chest', 'inn', { owner: 'lowlight', label: 'Steal' });
  inn.room.owner = 'lowlight';

  K.house(w, 35, 57, 8, 6, { y, wall: 'plankwall', roof: 'awning', rise: 1.3, door: 3, windows: [1, 5], name: 'Quartermain Goods' });
  K.counter(w, 38, 59.2, 3);
  K.shelf(w, 37, 58.3, 1.8, 'crate');
  K.shelf(w, 40, 58.3, 1.8);
  w.thing({ kind: 'npc', id: 'quarter', unit: 'quarter', x: 38.4, z: 58.75, r: 2.2 });
  K.box(w, 41.2, 60.6, 'shop-chest', 'shop', { owner: 'lowlight', label: 'Steal' });

  // the south lane
  K.house(w, 13, 75, 9, 7, { y, wall: 'stonewall', roof: 'rooftile', rise: 1.9, door: 4, windows: [1, 6], name: 'The Reading Room' });
  K.shelf(w, 15.4, 76.4, 2.2);
  K.shelf(w, 19.4, 76.4, 2.2);
  K.table(w, 15.5, 79.2, 1.4, 0.8);
  w.thing({ kind: 'npc', id: 'vellum', unit: 'owl', x: 18.4, z: 78, r: 1.7 });
  w.thing({ kind: 'book', id: 'crownfall', x: 15.4, z: 76.9, r: 1.3, label: 'Read' });
  w.thing({ kind: 'book', id: 'blades', x: 19.4, z: 76.9, r: 1.3, label: 'Read' });
  w.thing({ kind: 'book', id: 'softfeet', x: 15.5, z: 79.2, r: 1.2, label: 'Read' });

  K.house(w, 34, 78, 7, 6, { y, wall: 'plankwall', roof: 'rooftin', rise: 1.5, door: 3, windows: [1, 5], name: 'Empty cottage' });
  K.bed(w, 36, 80.2);
  K.box(w, 39, 80, 'cottage-chest', 'cottage');
  w.thing({ kind: 'bed', id: 'cottage', name: 'Lowlight cottage', x: 36.9, z: 80.8, r: 1.2, label: 'Sleep' });

  // the Lamp: a dying crystal on a Crown machine
  const L = { x: 28, z: 70 };
  g.box(L.x, y, L.z, 4.2, 0.4, 4.2, { all: 'courtbase', top: 'courtgold' }, {});
  g.box(L.x, y + 0.4, L.z, 2.4, 0.9, 2.4, { all: 'courtstone', top: 'brass' }, {});
  for (const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
    g.box(L.x + dx, y + 0.4, L.z + dz, 0.34, 2.4, 0.34, 'brass', {});
  }
  w.block(L.x, L.z, 1.9, false, 0.42);
  w.block(L.x, L.z, 1.1, false, 1.3);
  w.thing({ kind: 'lamp', id: 'lamp', x: L.x, z: L.z, r: 2.7, quiet: true, y: y + 1.3 });
  w.lampLight = w.lamp(L.x, 2.6, L.z + 0.5, [1, 0.86, 0.62], 11, 0.6, { id: 'lamp' });
  w.thing({ kind: 'npc', id: 'harrow', unit: 'lampkeeper', x: 30.8, z: 71.6, r: 1.8, flip: true });
  w.thing({ kind: 'npc', id: 'pocket', unit: 'kid', x: 22.4, z: 73.2, r: 1.6 });
  w.thing({ kind: 'npc', id: 'wicket', unit: 'watch', x: 42.4, z: 69.9, r: 1.7 });
  w.thing({ kind: 'npc', id: 'folkA', unit: 'folk1', x: 21, z: 67, r: 1.5, wander: 3 });
  w.thing({ kind: 'npc', id: 'folkB', unit: 'folk3', x: 34, z: 73.5, r: 1.5, wander: 3.5 });
  w.thing({ kind: 'npc', id: 'folkC', unit: 'folk4', x: 29, z: 84.6, r: 1.5, wander: 3 });
  w.thing({ kind: 'npc', id: 'mother', unit: 'folk2', x: 24.4, z: 66.3, r: 1.5 });
  w.box(25.4, 0, 64.8, 1.6, 1.6, 0.16, { all: 'beam', front: 'notice' }, { });
  w.block(25.4, 64.8, 0.3, false, 1.6);
  w.block(24.9, 64.8, 0.2, false, 1.6);
  w.thing({ kind: 'board', id: 'notice', x: 25.4, z: 65, r: 1.4, label: 'Read' });
  // market stall
  g.box(36.4, y, 67.4, 3, 0.9, 0.9, { all: 'plankwall', top: 'counter' }, {});
  w.solidBox(36.4, 67.4, 3, 0.9, false, 0.9);
  g.slope(36.4, y, 67.2, 3.6, 2, 2, 2.6, 'awning');
  w.deck(36.4, y + 2.3, 67.2, 3.6, 2, { rise: 0.6, ridge: 'south', bounce: 1 });
  for (const dx of [-1.6, 1.6]) g.box(36.4 + dx, y, 68, 0.12, 2, 0.12, 'beam', {});
  w.sprite('sack', 34.2, 67.8, { r: 0.3 });
  w.sprite('sack', 38.7, 67.4, { r: 0.3, flip: true });
  K.lampPost(w, 22.5, 69.5);
  K.lampPost(w, 34.5, 71.2);
  K.lampPost(w, 24.5, 83);
  K.lampPost(w, 39, 75.5);
  K.crates(w, 12.6, 66);
  K.barrel(w, 40.6, 64.7);
  K.barrel(w, 41.4, 65.3);
  K.crate(w, 42.2, 77, 1);
  K.box(w, 12.6, 83.6, 'lane-junk', 'junk', { look: 'junk1', fat: 0.6 });
  K.fence(w, [[27, 88], [33, 88]]);
  for (const [x, z] of [[27.8, 87.2], [29.2, 87.1], [30.6, 87.3], [32, 87.2]]) w.sprite('reeds2', x, z, { s: 0.7 });
  w.zones.push({ x: 10, z: 54, w: 35, d: 35, name: 'Lowlight', id: 'lowlight', music: 'town', safe: true });
}

// ------------------------------------------------------------- the ruin and the Order's camp
function undercourt(w) {
  const top = 3.2;
  // a shelf of rock with a cliff behind it
  w.level(82, 28, 22, top, 0.4);
  for (let z = 2; z <= 17; z++) {
    for (let x = 58; x <= 108; x++) {
      const e = clamp(Math.min(x - 58, 108 - x) / 6, 0, 1);
      const t = clamp((17 - z) / 1.6, 0, 1);
      w.setCorner(x, z, w.corner(x, z) + (6.4 + Math.sin(x * 0.7) * 0.7) * t * e * clamp((z - 1) / 4, 0, 1));
    }
  }
  w.rect(72, 18, 20, 9, 'pave', top);
  w.road([[80, 46], [82, 38], [82, 27]], 3.4, 'road', 0.7);
  const m = w.mesh;
  const y = top;
  // the great front, cut into the cliff
  m.box(82, y, 16.6, 19, 7.4, 2, { all: 'courtwall', top: 'courtstone' }, {});
  m.box(82, y, 17.9, 20, 1, 0.9, { all: 'courtbase', top: 'brass' }, {});
  for (const x of [74, 77.4, 86.6, 90]) {
    m.tube(x, y, 18.5, 0.62, 6.2, 'courtstone', 'brass', 12, 0.88);
    m.box(x, y, 18.5, 1.7, 0.5, 1.7, 'brass', {});
    m.box(x, y + 6.1, 18.5, 1.7, 0.5, 1.7, 'brass', {});
    w.block(x, 18.5, 0.8, true, 6.6);
  }
  m.box(82, y + 6.6, 18.2, 19.4, 1.1, 2.6, { all: 'courtbase', top: 'courtstone' }, {});
  m.gable(82, y + 7.7, 18.1, 19.4, 2.6, 2.4, 'courtstone', 'courtwall', 'z', 0);
  w.deck(82, y + 7.7, 18.1, 19.4, 2.6, { rise: 2.3, ridge: 'z' });
  for (const x of [79.2, 84.8]) m.box(x, y, 17.75, 0.9, 5, 0.3, 'courtglow', {});
  w.wallCells(71, 14, 22, 4, true, y + 7.4);
  K.door(w, 82, 17.8, { id: 'courtgate', wide: 4, tall: 4.4, tex: 'doorcourt', locked: true, lock: 'gate', label: 'The Undercourt' });
  w.sprite('statue', 75.6, 21.4, { r: 0.6, s: 1.1 });
  w.sprite('statue', 88.4, 21.4, { r: 0.6, s: 1.1, flip: true });
  w.lamp(79.2, 2.6, 19, K.COLD, 6, 1);
  w.lamp(84.8, 2.6, 19, K.COLD, 6, 1);
  w.thing({ kind: 'exit', x: 82, z: 17.2, r: 1.2, walk: true, to: 'court', at: 'gate' });
  w.entries.gate = { x: 82, z: 20.4, face: 1 };

  // the camp
  w.level(83, 35, 12, 2.6, 0.5);
  K.tent(w, 90, 30.5, 4.6, 4, 'tentorder', 2.7);
  K.tent(w, 73.4, 33, 3.4, 3.4, 'tentorder');
  K.tent(w, 73.6, 38.6, 3.4, 3.4, 'tentorder');
  K.tent(w, 92.4, 37.6, 3.4, 3.4, 'tentorder');
  K.campfire(w, 81.6, 33.2);
  K.rampart(w, [[79.6, 44.6], [70.4, 43.6], [68.6, 33], [69.4, 25]], 'plankwall', 1.9);
  K.rampart(w, [[84.6, 44.6], [94.6, 43.4], [97, 33], [96, 22]], 'plankwall', 1.9);
  for (const [x, z] of [[79.4, 45.4], [84.8, 45.4], [86.4, 32], [78.4, 25.6], [85.8, 25.6]]) w.sprite('bannerorder', x, z);
  K.crates(w, 87.8, 40.2);
  K.barrel(w, 76.6, 41.6);
  K.barrel(w, 93.6, 41.4, true);
  K.table(w, 88.2, 33.4, 1.5, 0.9);
  K.box(w, 92.2, 33.6, 'camp-chest', 'order', { owner: 'order', label: 'Steal' });
  K.box(w, 73.2, 41, 'camp-crate', 'ordercrate', { look: 'crate', owner: 'order', label: 'Steal' });
  w.thing({ kind: 'npc', id: 'vance', unit: 'captain', x: 86.2, z: 34.4, r: 2, faction: 'order', flip: true });
  w.thing({ kind: 'npc', id: 'sunpriest', unit: 'sunpriest', x: 77.6, z: 30.4, r: 1.7, faction: 'order' });
  w.spawns.push(
    { type: 'squire', x: 80.4, z: 43.4, camp: 'order', post: true, face: 1, name: 'Gate guard' },
    { type: 'squire', x: 83.8, z: 43.4, camp: 'order', post: true, face: -1, name: 'Gate guard' },
    { type: 'knight', x: 76, z: 27, camp: 'order', walk: [[76, 27], [76, 36], [88, 38], [94, 27], [86, 24]] },
    { type: 'archer', x: 71.4, z: 28, camp: 'order', walk: [[71.4, 27], [71.4, 41]] },
    { type: 'knight', x: 90, z: 24, camp: 'order', walk: [[91, 24], [74, 24]] },
    { type: 'archer', x: 93.6, z: 39.6, camp: 'order', post: true, face: -1 },
  );
  w.zones.push({ x: 68, z: 18, w: 30, d: 27, name: 'Order Camp', id: 'ordercamp', music: 'reach' });

  // the quiet way in: a gully west of the wall, down to a drain
  w.road([[60, 52], [62, 44], [63.4, 34], [64, 25]], 1.6, 'dust', 0.9);
  w.level(64, 24.5, 4, 1.7, 0.7);
  const dy = w.at(64, 23);
  m.box(64, dy - 0.2, 20.7, 3.6, 3.2, 1.6, { all: 'stonewall', top: 'stoneplain' }, {});
  m.box(64, dy, 21.55, 1.5, 1.8, 0.2, 'grate', {});
  w.wallCells(62, 19, 4, 3, true, dy + 3);
  w.thing({ kind: 'exit', id: 'drain', x: 64, z: 22.4, r: 1.4, label: 'Crawl into the drain', to: 'court', at: 'drain' });
  w.entries.drain = { x: 64, z: 23.6, face: 1 };
  w.sources.push({ kind: 'steam', x: 64, z: 22.1, y: dy + 0.4 });
  w.sprite('bush2', 61.2, 25.4, { r: 0.4 });
  w.sprite('bush1', 66.6, 26, { r: 0.35 });
  w.sprite('bush3', 61.6, 30, { r: 0.3 });
  w.sprite('bush2', 65.6, 34.6, { r: 0.4 });
  w.spawns.push({ type: 'archer', x: 66.4, z: 38, camp: 'order', walk: [[66, 41], [66, 30]], lookout: true });
}

// ------------------------------------------------------------- raiders
function rustyard(w) {
  w.level(96, 83, 13, 0.9, 0.35);
  w.patch(96, 83, 11.5, 'ash');
  w.patch(97, 81, 5, 'rust');
  K.rampart(w, [[86.6, 81.4], [87, 74], [94, 70.6], [104, 72], [107, 80], [106, 91], [97, 95], [88.4, 92.6], [86.6, 86.4]], 'scrap', 2.3);
  w.sprite('bannerrust', 85.6, 80.6);
  w.sprite('bannerrust', 85.6, 87);
  K.tent(w, 91.4, 75.6, 3.4, 3, 'tentrust');
  K.tent(w, 103, 88, 3.4, 3, 'tentrust');
  K.house(w, 97, 73, 8, 7, { y: 0.9, wall: 'scrap', roof: 'rooftin', rise: 1.1, door: 3, windows: [6], pane: 'windowdark', floor: 'rust', name: 'Old Saw’s den' });
  K.box(w, 99, 74.7, 'saw-chest', 'saw', {});
  w.thing({ kind: 'item', item: 'cell', id: 'cell1', x: 102.6, z: 75.2, r: 1.2, label: 'Take' });
  K.bed(w, 103, 77.2);
  K.campfire(w, 95.6, 85.4);
  K.barrel(w, 90.6, 82, true);
  K.barrel(w, 91.4, 82.6, true);
  K.barrel(w, 101.6, 82.4, true);
  K.crates(w, 89.4, 90);
  K.crate(w, 104.6, 83.6, 1);
  K.box(w, 93, 91.6, 'rust-junk', 'junk', { look: 'junk2', fat: 0.8 });
  K.box(w, 105, 79.4, 'rust-crate', 'rust', { look: 'crate' });
  w.sprite('deadtree1', 108.6, 86, { r: 0.4 });
  w.sprite('bones', 98.6, 88.6);
  w.sprite('scorch', 95, 81, { flat: true, s: 1.6 });
  w.spawns.push(
    { type: 'rust1', x: 88.6, z: 83, camp: 'rust', post: true, face: -1 },
    { type: 'rustbow', x: 90, z: 78.4, camp: 'rust' },
    { type: 'rust2', x: 94.4, z: 87, camp: 'rust', sits: true },
    { type: 'rust4', x: 97.4, z: 86.4, camp: 'rust', sits: true },
    { type: 'rustbow', x: 102.6, z: 84.6, camp: 'rust', walk: [[102.6, 84.6], [94, 91]] },
    { type: 'oldsaw', x: 98.6, z: 82.4, camp: 'rust', id: 'oldsaw', name: 'Old Saw' },
  );
  w.zones.push({ x: 86, z: 70, w: 22, d: 26, name: 'Rustjack Yard', id: 'rustyard' });
}

// ------------------------------------------------------------- where a piece of the Crown came down
function crater(w) {
  w.level(58, 57, 16, 1.2, 0.5);
  w.hill(58, 57, 15, 1.5, 0.75);
  w.hill(58, 57, 11.5, -2.6, 0.45);
  w.patch(58, 57, 11, 'bloom');
  w.patch(58, 57, 4, 'dust');
  K.shard(w, 58, 55.4, 5.4, { turn: 0.35, tilt: 0.32, h: 7, sunk: 0.4 });
  K.shard(w, 63.6, 58.4, 1.9, { turn: 0.9, tilt: -0.3 });
  K.shard(w, 53.4, 60.6, 1.5, { turn: 0.2, tilt: 0.5 });
  w.sprite('crystalbig', 53.6, 55.6, { r: 0.8, em: 0.55, s: 0.9 });
  w.sprite('crystal2', 62.4, 54.6, { r: 0.5, em: 0.55 });
  w.sprite('crystal2', 60.6, 62.4, { r: 0.45, em: 0.5, flip: true });
  w.sprite('crystal1', 55, 63, { r: 0.3, em: 0.5 });
  w.lamp(53.6, 1.4, 56.6, K.TEAL, 6, 0.9);
  w.lamp(61, 1.2, 62, K.TEAL, 5, 0.7);
  for (const [x, z, n] of [[50, 58, 'tree4'], [65.6, 63, 'tree4'], [51, 65, 'bush4'], [66, 53, 'bush4'], [49, 52.6, 'bush4'], [57, 66.4, 'glowlily2'], [63, 65, 'glowlily1'], [52.4, 57.4, 'glowlily2'], [64.6, 60.4, 'glowlily2']]) {
    w.sprite(n, x, z, { r: n === 'tree4' ? 0.35 : 0, em: n.startsWith('glow') ? 0.5 : 0 });
  }
  w.sources.push({ kind: 'motes', x: 58, z: 57, y: 0, r: 9 });
  K.box(w, 58.6, 60.6, 'crater-chest', 'crater', {});
  w.thing({ kind: 'npc', id: 'choir', unit: 'singer', x: 67.6, z: 66, r: 1.7, flip: true });
  w.spawns.push(
    { type: 'hound', x: 56, z: 61, camp: 'bloom' },
    { type: 'hound', x: 61.4, z: 60.4, camp: 'bloom' },
    { type: 'hound', x: 54, z: 58, camp: 'bloom' },
    { type: 'hollow', x: 57.4, z: 63.4, camp: 'bloom' },
  );
  w.zones.push({ x: 47, z: 46, w: 22, d: 22, name: 'Crownfall', id: 'crater' });
}

// ------------------------------------------------------------- the wet southwest
function marsh(w) {
  w.hill(25, 107, 14, -2.6, 0.4, 0.85);
  w.level(25, 107, 3.4, 0.2, 0.6);
  // a drowned path from the eastern shore, just out of the water
  const path = [[36.6, 103.4], [35.2, 104.2], [33.8, 105], [32.3, 105.4], [30.8, 105.4], [29.4, 105.8], [28, 106.4]];
  for (const [x, z] of path) w.level(x, z, 1.7, -0.12, 0.75);
  w.patch(25, 107, 10, 'mud');
  w.patch(25, 107, 3, 'dust');
  w.road(path, 1.8, 'road', 0);
  K.box(w, 24, 105.8, 'marsh-chest', 'marsh', {});
  K.campfire(w, 27.3, 108.7);
  K.tent(w, 22.8, 108.4, 2.4, 2.4, 'metallight', 1.6);
  w.thing({ kind: 'npc', id: 'moonman', unit: 'moonman', x: 25.4, z: 106.6, r: 1.7 });
  w.sprite('redcrystal1', 16.4, 101, { r: 0.4, em: 0.2 });
  w.sprite('redcrystal3', 39.4, 109.6, { r: 0.4, em: 0.2 });
  const r = w.rnd;
  for (let k = 0; k < 46; k++) {
    const a = r() * 6.28;
    const d = 8 + r() * 5;
    w.sprite(r() < 0.6 ? 'reeds1' : 'reeds2', 25 + (Math.cos(a) * d) / 0.85, 107 + Math.sin(a) * d, { s: 0.85 + r() * 0.3, flip: r() < 0.5 });
  }
  w.spawns.push({ type: 'crab', x: 32.6, z: 100.4, camp: 'crab' }, { type: 'crab', x: 17, z: 110, camp: 'crab' });
  w.zones.push({ x: 11, z: 94, w: 28, d: 27, name: 'Mirror Marsh', id: 'marsh' });
}

// ------------------------------------------------------------- the lonely northwest
function arch(w) {
  w.level(22, 28, 8, 1.2, 0.5);
  w.patch(22, 28, 5, 'slate');
  const y = w.at(22, 25);
  const m = w.mesh;
  m.tube(18.6, y - 0.3, 25, 1, 5.6, 'stoneplain', 'stoneplain', 9, 0.8);
  m.tube(25.4, y - 0.3, 25, 1, 5, 'stoneplain', 'stoneplain', 9, 0.8);
  m.box(22, y + 4.7, 25, 9, 1.1, 1.8, 'stoneplain', { tilt: -0.07 });
  w.block(18.6, 25, 1, true, 5.3);
  w.block(25.4, 25, 1, true, 4.7);
  w.deck(22, y + 5.8, 25, 9, 1.8);
  w.sprite('pillar2', 14, 31, { r: 0.7, tall: true });
  w.sprite('pillar1', 30, 29.6, { r: 0.6, tall: true });
  w.sprite('columnstub', 27, 31.6, { r: 0.4 });
  w.thing({ kind: 'npc', id: 'bramble', unit: 'wolf', x: 22, z: 28.6, r: 1.8, scale: 1 });
  w.sprite('bones', 24.6, 30.2);
  w.spawns.push(
    { type: 'hound', x: 17, z: 33, camp: 'arch' },
    { type: 'hound', x: 27, z: 34.4, camp: 'arch' },
    { type: 'hollow', x: 22, z: 35, camp: 'arch' },
  );
  K.box(w, 20, 24.2, 'arch-chest', 'arch', {});
  w.zones.push({ x: 10, z: 18, w: 26, d: 22, name: 'The Leaning Arch', id: 'arch' });
}

// ------------------------------------------------------------- the Lacquer Hand's man
function brokerCamp(w) {
  w.level(78, 103, 6, 1, 0.6);
  w.patch(78, 103, 4, 'dust');
  K.tent(w, 78.6, 100.4, 4.4, 3.2, 'tentsilk', 2.5);
  w.sprite('bannerhand', 75.4, 101.4);
  w.sprite('bannerhand', 82, 101.4);
  K.campfire(w, 76.2, 104.6);
  w.thing({ kind: 'rest', id: 'broker', name: 'The red tent', x: 76.2, z: 104.6, r: 1.6, label: 'Rest' });
  K.box(w, 81.4, 103.4, 'broker-chest', 'broker', { owner: 'hand', label: 'Steal' });
  w.thing({ kind: 'npc', id: 'inkwell', unit: 'broker', x: 78.8, z: 103.6, r: 1.8, flip: true });
  w.lamp(78.6, 2.2, 102.6, [1, 0.45, 0.35], 6, 1);
  w.zones.push({ x: 72, z: 96, w: 13, d: 13, name: 'The Red Tent', id: 'redtent', safe: true });
}

// ------------------------------------------------------------- things along the roads
// an old road into the western haze. it doesn't go anywhere, unless you have the right lantern
function westRoad(w) {
  w.road([[38, 90], [30, 92.4], [20, 92], [9, 92.6], [-6, 92.6]], 2.6, 'road', 0.9);
  w.entries.west = { x: 5.2, z: 92.8, face: 1 };
  for (const [x, z] of [[8.4, 90.6], [8.4, 94.8]]) C.stoneLamp(w, x, z);
  w.sprite('signpost', 12.6, 90.6, { r: 0.2 });
  w.thing({ kind: 'sign', x: 12.6, z: 90.6, r: 1.5, label: 'Read', text: 'The letters have worn away, all but two words: “LANTERN” and “UP”.' });
}

// bricked up since before the Crown fell. BREAK opens them, and so does a firepot
function hollows(w) {
  K.hollow(w, 'hollow-a', 43.5, 50, 'cliff', {});
  K.hollow(w, 'hollow-b', 33.5, 27, 'cliff', {});
}

function wayside(w) {
  w.sprite('signpost', 55.8, 86, { r: 0.2 });
  w.thing({ kind: 'sign', x: 55.8, z: 86, r: 1.5, label: 'Read', text: 'West: Lowlight. North: keep out, by order of the Order. East: “FREE HUGS”, in a hand you don’t trust.' });
  K.campfire(w, 58.4, 91.4);
  w.thing({ kind: 'rest', id: 'fork', name: 'The fork', x: 58.4, z: 91.4, r: 1.6, label: 'Rest' });
  w.sprite('stoneB', 61, 89.6, { r: 0.8, tall: true });
  // a wrecked cart, and the people who wrecked it
  const y = w.at(72, 83);
  const m = w.mesh;
  m.box(73, y + 0.25, 83.4, 2.4, 0.9, 1.4, 'plankwall', { turn: 0.5, tilt: 0.24 });
  m.tube(74.6, y, 84.6, 0.55, 0.16, 'beam', 'cratetop', 10);
  w.block(73, 83.4, 1, false, 1);
  K.crate(w, 71, 82.2, 0.7, 0.6);
  K.box(w, 75.2, 82.2, 'cart-crate', 'cart', { look: 'crate' });
  w.sprite('scorch', 72.4, 85, { flat: true });
  w.spawns.push(
    { type: 'rust1', x: 71.4, z: 84.6, camp: 'cart' },
    { type: 'rust2', x: 75, z: 85.4, camp: 'cart' },
  );
  w.spawns.push(
    { type: 'glowmite', x: 45.6, z: 103.4, camp: 'mites1' },
    { type: 'glowmite', x: 42.4, z: 106, camp: 'mites1' },
    { type: 'glowmite', x: 66.4, z: 74.4, camp: 'mites2' },
    { type: 'glowmite', x: 68, z: 77, camp: 'mites2' },
    { type: 'glowmite', x: 92, z: 60, camp: 'mites3' },
    { type: 'glowmite', x: 95, z: 57.6, camp: 'mites3' },
    { type: 'glowmite', x: 36, z: 42, camp: 'mites4' },
  );
  K.campfire(w, 57.4, 42.6);
  w.thing({ kind: 'rest', id: 'gully', name: 'Gully camp', x: 57.4, z: 42.6, r: 1.6, label: 'Rest' });
  w.thing({ kind: 'npc', id: 'sorrel', unit: 'peddler', x: 55.4, z: 41.4, r: 1.7 });
  w.sprite('stoneA', 98.6, 47, { r: 1.2, tall: true });
  w.sprite('stoneC', 104, 60, { r: 2, tall: true });
  w.sprite('stoneB', 92.4, 63, { r: 0.8, tall: true });
  w.sprite('stoneC', 40, 38, { r: 2, tall: true, flip: true });
  w.sprite('stoneA', 47, 33, { r: 1.2, tall: true });
  w.sprite('pillar2', 68.6, 104, { r: 0.7, tall: true });
  w.sprite('pillar3', 90.4, 103, { r: 0.6, tall: true });
  w.sprite('pillar1', 38.6, 47.6, { r: 0.6, tall: true });
  K.shard(w, 101, 100.6, 3, { turn: 0.7, tilt: 0.35 });
  K.shard(w, 48.4, 21.4, 2.4, { turn: 0.2, tilt: -0.3 });
  K.shard(w, 34.4, 15, 3.4, { turn: 0.5, tilt: 0.24 });
  K.box(w, 101.8, 103.2, 'shard-east', 'shard', { look: 'crate' });
  K.box(w, 49.4, 23.6, 'shard-north', 'shard', { look: 'crate' });
  K.box(w, 100.6, 49.2, 'stone-crate', 'junk', { look: 'junk1', fat: 0.6 });
  w.thing({ kind: 'item', item: 'book-tinker', id: 'book-hill', x: 34.6, z: 43.6, r: 1.2, label: 'Take' });
}

// ------------------------------------------------------------- for people who look up
function highPlaces(w) {
  // two of the pieces still remember their word
  K.listening(w, 'rise', 65.2, 119.4, 2.2);
  K.listening(w, 'hold', 58.2, 58.4, 2.4);
  // broken pieces of the Crown still push the air upward
  K.draft(w, 63.4, 119, 1.9, 10);
  K.draft(w, 60.4, 59.8, 2.1, 12.5);
  K.draft(w, 98.4, 101.6, 1.9, 10.5);
  K.draft(w, 36.6, 17, 1.9, 10);
  K.draft(w, 22, 23, 1.9, 11);

  // on the cliff over the courthouse: a way in that nobody guards
  const m = w.mesh;
  const y = w.at(85, 9.5);
  w.level(85, 9.5, 4, y, 0.6);
  for (const [dx, dz, W, D] of [[0, -1.25, 3, 0.5], [0, 1.25, 3, 0.5], [-1.25, 0, 0.5, 2], [1.25, 0, 0.5, 2]]) {
    m.box(85 + dx, y - 0.2, 9.5 + dz, W, 0.75, D, { all: 'courtbase', top: 'brass' }, {});
    w.solidBox(85 + dx, 9.5 + dz, W, D, false, 0.55);
  }
  m.box(85, y - 0.1, 9.5, 2.1, 0.14, 2.1, 'dark', {});
  w.lamp(85, 1, 9.5, K.COLD, 5, 1);
  w.sources.push({ kind: 'dust', x: 85, z: 9.5, y: y + 1 });
  w.thing({ kind: 'exit', id: 'shaft', x: 85, z: 9.5, r: 2.1, label: 'Climb down the light shaft', to: 'court', at: 'shaft' });
  w.entries.shaft = { x: 85, z: 12.6, face: 1 };
  w.clear(85, 10.5, 4.5);
  K.box(w, 66.4, 9.4, 'cliff-chest', 'cliff', {});
  w.clear(66.4, 10.4, 2);
  // a stool, a bottle and a view: somebody else likes it up here
  K.stool(w, 74.6, 12.2);
  w.thing({ kind: 'look', x: 74.6, z: 12.2, r: 1.6, label: 'Read', text: 'Scratched into the stool, neatly: “Day 41. They still have not looked up.”' });

  // a rock in the marsh that only a swimmer reaches
  w.level(23.4, 101, 2.4, 0.22, 0.6);
  w.patch(23.4, 101, 1.8, 'dust');
  K.box(w, 23.2, 100.6, 'islet-chest', 'islet', {});

  // Old Saw keeps a bow on the roof
  w.spawns.push({ type: 'rustbow', x: 101, z: 76.4, camp: 'rust', post: true, high: true, face: -1, name: 'Rustjack bow' });

  const spots = [
    [58.5, 107.4], [58.5, 112.6], [63.4, 119, 8.6], [66, 118], // round the shelter
    [29, 59], [44, 71], [17.5, 78.5], [37.5, 81], [20, 53], // Lowlight
    [58, 55.4], [60.4, 59.8, 11.4], [22, 25], [22, 23, 9.6], [38.6, 47.6], [40, 38], // north
    [82, 18.1], [97.4, 8.6], [75, 9], [97, 33], // the courthouse
    [102, 74.6], [104, 60], [101, 100.6], [98.4, 101.6, 9.4], // east
    [24.6, 101.8], [68.6, 104], [34.4, 15], // odds and ends
  ];
  spots.forEach(([x, z, y], k) => K.splinter(w, `reach${k}`, x, z, { y }));
}

// ------------------------------------------------------------- things that are only waiting to be broken
function clutter(w) {
  // round the shelter: the first ones you meet
  K.barrel(w, 53.8, 114.6);
  K.barrel(w, 54.6, 114.1);
  K.crate(w, 53.7, 115.7, 0.85, 0.3);
  // Lowlight: pots by every door
  K.pots(w, 14.8, 63.5, 3);
  K.pots(w, 20.2, 63.5, 2, ['pot2', 'pot1']);
  K.pots(w, 25.4, 63.5, 3, ['pot1', 'pot1', 'pot2']);
  K.barrel(w, 31.6, 63.6);
  K.barrel(w, 32.4, 64);
  K.pots(w, 35.8, 64.2, 3, ['pot2', 'pot1', 'pot2']);
  K.barrel(w, 42.8, 66.2, true);
  K.pots(w, 14.6, 82.5, 2);
  K.pots(w, 20.6, 82.6, 3, ['pot1', 'pot2', 'pot1']);
  K.pots(w, 34.8, 84.6, 3);
  K.crate(w, 32.8, 84.5, 0.9, 0.2);
  K.bench(w, 25.4, 75.6, 1.8);
  K.bench(w, 31.4, 75.6, 1.8);
  // the Order camp keeps things tidy. so far
  K.barrel(w, 77.4, 42.2);
  K.barrel(w, 94.4, 41, true);
  K.barrel(w, 73.6, 26.6, true);
  K.fence(w, [[86.6, 42.6], [91.4, 42.6]]);
  w.sprite('target', 85.6, 30.4, { r: 0.4 });
  w.sprite('target', 77.4, 38.2, { r: 0.4 });
  // Rustjacks don't
  K.barrel(w, 88, 79.2, true);
  K.barrel(w, 99.2, 90, true);
  K.barrel(w, 100, 90.6, true);
  K.crate(w, 101.8, 91, 0.9, 0.3);
  K.crate(w, 96, 80.8, 0.9, 0.3);
  K.pots(w, 97.4, 91.4, 2, ['pot1', 'pot1']);
  K.stool(w, 95.8, 84.6);
  K.stool(w, 99.4, 85);
  K.fence(w, [[90.2, 85.8], [93, 85]]);
  K.barrel(w, 69.6, 83.4);
  K.barrel(w, 77, 84, true);
  w.sprite('sack', 73.6, 86.2, { r: 0.3 });
  // a broker's good things
  K.vase(w, 74.4, 102.8, 'pot3', 'plankwall');
  K.vase(w, 83.4, 103.2, 'pot2', 'plankwall');
  K.crates(w, 84.6, 100.6);
  // by the fires
  K.barrel(w, 60.8, 93);
  K.crate(w, 61.6, 92.3, 0.85, 0.2);
  K.crates(w, 52.6, 44.4);
  K.pots(w, 52.6, 40.6, 2);
  K.barrel(w, 60.6, 41.4);
  // a third way through a bricked-up wall, for people without firepots or manners
  K.barrel(w, 45.4, 52.9, true);
}

// ------------------------------------------------------------- everything that grows
function plants(w) {
  // nothing tall may grow in front of the places where things happen
  for (const [x, z, r] of [[22, 31, 7], [22, 38, 5.5], [78, 110, 5], [64, 27, 5], [78, 104, 6], [57, 43, 5], [85, 37, 5], [55, 92, 5], [57, 119, 5], [67, 67, 3]]) w.clear(x, z, r);
  const dry = (x, z) => w.at(x, z) > WATER + 0.12;
  const flat = (x, z) => w.slope(x, z) < 0.75;
  const not = (x, z, names) => !names.some((n) => K.groundIs(w, x, z, n));
  const bare = ['road', 'pave', 'planks', 'rust', 'ash', 'mud'];
  const town = (x, z) => x > 8 && x < 46 && z > 52 && z < 91;
  w.scatter(
    [['tree1', 5, 0.42], ['tree2', 4, 0.46], ['tree3', 4, 0.4], ['deadtree1', 1, 0.34], ['deadtree2', 1, 0.3]],
    190, (x, z) => dry(x, z) && flat(x, z) && !town(x, z) && not(x, z, [...bare, 'bloom', 'dust']), 2.1,
  );
  w.scatter([['bush1', 3, 0.3], ['bush2', 3, 0.4], ['bush3', 3, 0.22]], 270, (x, z) => dry(x, z) && !town(x, z) && not(x, z, [...bare, 'bloom']), 1.1);
  w.scatter([['rock1', 4, 0.36], ['rock2', 3, 0.55], ['rock3', 5, 0], ['rock4', 1, 0.85]], 150, (x, z) => dry(x, z) && !town(x, z) && not(x, z, bare), 1.2);
  w.scatter([['leaves', 1, 0, { flat: true }]], 170, (x, z) => dry(x, z) && not(x, z, ['rust', 'planks', 'bloom']));
  w.scatter([['tuft1', 5], ['tuft2', 4], ['tuft3', 5], ['flower1', 2]], 3300, (x, z) => dry(x, z) && not(x, z, [...bare, 'bloom', 'slate', 'dust']));
  w.scatter([['tuft4', 5], ['rock3', 2]], 260, (x, z) => dry(x, z) && K.groundIs(w, x, z, 'dust'));
  w.scatter([['glowlily1', 3, 0, { em: 0.4 }], ['glowlily2', 2, 0, { em: 0.4 }], ['bush4', 1, 0]], 70, (x, z) => K.groundIs(w, x, z, 'bloom'));
  // far stones standing in the northern marsh
  w.scatter([['stoneA', 2], ['stoneB', 4], ['stoneC', 1], ['rock4', 3]], 46, (x, z) => z < -3 && z > -40, 4);
  w.scatter([['reeds1', 3], ['reeds2', 3], ['tuft2', 3]], 260, (x, z) => z < 6 && z > -30 && Math.abs(w.at(x, z) - WATER) < 0.35);
  w.scatter([['stoneA', 1], ['stoneB', 2], ['stoneC', 1], ['tree2', 2]], 34, (x, z, inside) => !inside && z > 6 && (x < -4 || x > W + 4), 4);
}
