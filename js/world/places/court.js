// The Undercourt: a buried courthouse, still in session. You enter from the south.
import * as K from '../kit.js';
import { Plan } from '../plan.js';

const W = 54;
const H = 78;

export const court = {
  id: 'court',
  name: 'The Undercourt',
  W,
  H,
  ground: 'dark',
  music: 'court',
  mood: 'court',
  cliff: 'cavewall',
  seed: 23,
  build(w) {
    const p = new Plan(W, H);
    p.room(20, 63, 13, 10, 'g'); // gate hall
    p.room(25, 73, 3, 2, 'g');
    p.room(5, 60, 8, 8, 'x'); // the drain
    p.room(9, 58, 1, 2, 'x');
    p.room(25, 60, 3, 3, 'm');
    p.room(16, 45, 21, 15, 'm'); // hall of scales
    p.room(4, 46, 10, 12, 'r'); // records
    p.room(14, 52, 2, 1, 'd').room(13, 52, 1, 1, 'd');
    p.room(39, 44, 11, 18, 'e'); // engine gallery
    p.room(37, 52, 2, 2, 'd');
    p.room(42, 41, 2, 3, 'd');
    p.room(38, 29, 11, 12, 'v'); // the machine's vault
    p.room(43, 26, 2, 3, 'v').room(41, 21, 7, 5, 'v'); // bricked up behind the vault
    p.room(25, 42, 3, 3, 'd'); // the great door
    p.room(21, 34, 11, 8, 'a'); // antechamber
    p.room(25, 31, 3, 3, 'd');
    p.dome(26.5, 19, 12.4, 'o'); // the courtroom
    p.room(23, 4, 7, 6, 'o');
    const rows = p.rows();
    K.indoor(w, rows, {
      height: 3.1,
      floor: (x, z, c) => floorOf(x, z, c),
      wall: (x, z) => {
        if (z > 57 && x < 15) return 'cavewall';
        const k = (x * 5 + z * 11) % 7;
        return k === 0 ? 'courtglow' : k === 3 ? 'courtbase' : 'courtwall';
      },
      side: (x, z) => (z > 57 && x < 15 ? 'cavewall' : 'courtstone'),
    });
    gate(w);
    drain(w);
    scales(w);
    records(w);
    gallery(w);
    machine(w);
    antechamber(w);
    courtroom(w);
    w.clutter(() => clutter(w));
    w.barks.push({ id: 'court', x: 5, z: 60, w: 30, d: 14 });
  },
};

// where people used to wait to be heard
function clutter(w) {
  K.bench(w, 22.6, 58.6, 2);
  K.bench(w, 31, 58.6, 2);
  K.vase(w, 17, 46, 'pot2', 'courtstone');
  K.vase(w, 36, 46, 'pot2', 'courtstone');
  K.pots(w, 21.4, 72.2, 2, ['pot1', 'pot2']);
  K.bench(w, 24, 41.2, 1.8);
  K.stool(w, 21.8, 40.6);
  K.crate(w, 49.2, 53.6, 0.9, 0.2);
  K.pots(w, 5, 53.4, 2, ['pot2', 'pot1']);
}

function floorOf(x, z, c) {
  const runner = x >= 25 && x <= 27;
  if (c === 'x') return 'rubble';
  if (c === 'r') return x > 5 && x < 12 && z > 48 && z < 56 ? 'carpet' : 'court';
  if (c === 'e') return (x + z) % 9 === 0 ? 'grate' : 'deck';
  if (c === 'v') return x > 40 && x < 46 && z > 31 && z < 38 ? 'courtgold' : 'court';
  if (c === 'o') {
    const d = Math.hypot(x + 0.5 - 26.5, z + 0.5 - 19);
    if (d < 3) return 'courtgold';
    return d > 7 && d < 8.6 ? 'courtgold' : 'court';
  }
  if (runner && c !== 'd') return 'carpet';
  return 'court';
}

function column(w, x, z) {
  const m = w.mesh;
  m.box(x, 0, z, 1.3, 0.4, 1.3, 'brass', {});
  w.block(x, z, 0.62, false, 0.4);
  // BREAK brings it down. so does the Warden, given time
  w.piece('column', x, z, { r: 0.55, h: 3, up: 0.4 }, () => {
    m.tube(x, 0.4, z, 0.48, 3, 'courtstone', 'brass', 10, 0.9);
    w.block(x, z, 0.62, true);
  });
}

function gate(w) {
  w.entries.gate = { x: 26.5, z: 72.4, face: 1 };
  w.thing({ kind: 'exit', x: 26.5, z: 74.4, r: 1, walk: true, to: 'reach', at: 'gate' });
  for (const x of [22, 31]) for (const z of [65.6, 69.6]) column(w, x, z);
  w.lamp(26.5, 2.4, 72.6, [1, 0.8, 0.7], 6, 1);
  w.lamp(26.5, 2.2, 65.4, K.COLD, 8, 1);
  w.sprite('statue', 21.4, 63.9, { r: 0.5 });
  w.sprite('statue', 31.6, 63.9, { r: 0.5, flip: true });
  w.thing({ kind: 'look', x: 31.6, z: 64.4, r: 1.5, label: 'Read', text: 'At the statue’s feet: “LET NO ONE LEAVE UNHEARD.” Under it, scratched small: “let no one leave.”' });
  K.box(w, 31.8, 71.8, 'gate-chest', 'court1', {});
  w.spawns.push({ type: 'sentry', x: 24.4, z: 65, camp: 'gate', walk: [[23.6, 64.6], [29.6, 64.6], [29.6, 67.4], [23.6, 67.4]] });
}

function drain(w) {
  w.entries.drain = { x: 9, z: 66.4, face: 1 };
  w.thing({ kind: 'exit', x: 9, z: 67.2, r: 1.2, label: 'Back outside', to: 'reach', at: 'drain' });
  w.lamp(9, 1.6, 65.4, [0.8, 0.7, 1], 6, 1);
  w.sources.push({ kind: 'drip', x: 6.4, z: 62, y: 2.6 });
  w.sprite('crystal1', 5.8, 61.2, { em: 0.5, r: 0.3 });
  w.lamp(6, 0.8, 62, K.TEAL, 4, 0.7);
  K.box(w, 11.8, 61.2, 'drain-junk', 'junk', { look: 'junk2', fat: 0.7 });
  w.spawns.push({ type: 'glowmite', x: 6.8, z: 62.6, camp: 'drain', asleep: true }, { type: 'glowmite', x: 11.4, z: 63.6, camp: 'drain', asleep: true });
  K.door(w, 9.5, 58.5, { tex: 'doorcourt' });
}

function scales(w) {
  for (const x of [19, 34]) for (const z of [47.6, 52.4, 57]) column(w, x, z);
  w.sprite('statue', 23, 46.2, { r: 0.55, s: 1.15 });
  w.sprite('statue', 30, 46.2, { r: 0.55, s: 1.15, flip: true });
  w.lamp(26.5, 2.4, 57, K.COLD, 8, 0.9);
  w.lamp(21, 2.4, 49, K.COLD, 7, 0.8);
  w.lamp(32, 2.4, 49, K.COLD, 7, 0.8);
  w.sprite('columnbroken', 30.6, 55.4, { r: 0.6, tall: true });
  w.sprite('columnstub', 22, 54.8, { r: 0.5 });
  w.sprite('slab', 35.4, 58.6, { r: 0.5 });
  K.box(w, 17, 58.8, 'scales-chest', 'court2', {});
  w.spawns.push(
    { type: 'sentinel', x: 21, z: 52, camp: 'scales', walk: [[21, 50], [21, 57], [32, 57], [32, 50]] },
    { type: 'sentry', x: 30, z: 49, camp: 'scales', walk: [[31, 49], [23, 49]] },
  );
  K.door(w, 26.5, 43.5, { id: 'greatdoor', wide: 3, tall: 3, tex: 'doorcourt', locked: true, lock: 'breakers', free: -1 }); // barred on the inside
  w.lamp(26.5, 2.6, 45.4, K.RED, 5, 0.9, { id: 'greatdoor' });
}

function records(w) {
  K.door(w, 14.5, 52.5, { id: 'recordsdoor', side: true, tex: 'doorcourt', locked: true, lock: 'tinker', need: 2, key: 'clerk-key', label: 'Records', free: -1 }); // bolted from the inside
  for (const x of [5.4, 8, 12]) K.shelf(w, x, 46.5, 2);
  K.table(w, 9, 52, 2.2, 1, 'counter');
  K.stool(w, 9, 53.2);
  K.terminal(w, 10, 46.8, { id: 'docket' });
  w.thing({ kind: 'book', id: 'wardens', x: 5.4, z: 47, r: 1.2, label: 'Read' });
  w.thing({ kind: 'book', id: 'verdict', x: 12, z: 47, r: 1.2, label: 'Read' });
  w.lamp(9, 2, 51, K.WARM, 7, 1);
  breaker(w, 4.9, 55.6, 'west');
  K.box(w, 12.6, 56.6, 'records-safe', 'court3', { look: 'locker', label: 'Open' });
  w.spawns.push({ type: 'cutter', x: 11.4, z: 49.6, camp: 'records', walk: [[6.4, 49.6], [6.4, 54.6], [11.6, 54.6], [11.6, 49.6]] });
}

export function breaker(w, x, z, id) {
  const t = w.thing({ kind: 'breaker', id, x, z, r: 1.5, on: false, label: 'Throw the switch', y: 0 });
  w.block(x, z, 0.5, true);
  w.mover(t, (m, b) => {
    m.box(x, 0, z, 1.1, 1.9, 0.5, { all: 'metal', front: b.on ? 'breakeron' : 'breakeroff' }, {});
  });
  t.light = w.lamp(x, 1.4, z + 0.7, K.TEAL, 4, 0.15);
  return t;
}

function gallery(w) {
  for (const [x, z] of [[41, 47], [47.6, 47], [41, 57], [47.6, 57]]) K.pylon(w, x, z, 2.4);
  w.box(44.4, 0, 51.6, 3, 1.5, 2, { all: 'generator' });
  w.solidBox(44.4, 51.6, 3, 2, true);
  K.barrel(w, 40, 60.6, true);
  K.barrel(w, 40.8, 61, true);
  K.crates(w, 48.4, 60);
  w.lamp(41, 1.6, 48.4, K.TEAL, 6, 0.9);
  w.lamp(47.6, 1.6, 58.4, K.TEAL, 6, 0.9);
  w.lamp(44.4, 1.8, 54, K.WARM, 5, 0.7, { flicker: true });
  breaker(w, 48.6, 45, 'east');
  K.box(w, 40, 45, 'gallery-crate', 'court2', { look: 'crate' });
  w.sources.push({ kind: 'spark', x: 44.4, z: 52.8, y: 1.4 });
  w.spawns.push(
    { type: 'sentry', x: 44, z: 57, camp: 'gallery', walk: [[42.6, 55], [46.4, 55], [46.4, 60], [42.6, 60]] },
    { type: 'cutter', x: 45, z: 47, camp: 'gallery', walk: [[43, 47], [46.4, 49]] },
  );
  K.door(w, 43, 42.5, { id: 'vaultdoor', wide: 2, tex: 'doorcourt', locked: true, lock: 'tinker', need: 3, key: 'warden-key', label: 'Seized Goods' });
}

function machine(w) {
  // one of the five
  w.sprite('frame', 43, 33.4, {});
  w.thing({ kind: 'machine', id: 'helm', x: 43, z: 33.8, r: 1.9, label: 'Look' });
  w.lamp(43, 1.8, 35, K.TEAL, 6, 0.6, { id: 'helm' });
  breaker(w, 47.4, 30.4, 'feed');
  K.shelf(w, 39.6, 29.5, 2, 'crate');
  K.box(w, 39.4, 38.6, 'vault-chest', 'vault', {});
  w.thing({ kind: 'look', x: 46.6, z: 36.6, r: 1.5, label: 'Read', text: 'A tag on the frame: “EXHIBIT 5-A, one of five. Seized from its makers. Do NOT let the five be near each other.”' });
  w.sprite('slab2', 47.6, 38, { r: 0.4 });
  // the other four stood here, until somebody moved them
  K.crack(w, 'fivewall', 44, 28.5, 2, 1, 3.1, { y: 0, tex: 'courtwall' });
  for (const x of [42, 43.7, 45.4, 47]) w.sprite('frame', x, 22, { s: 0.85 });
  w.lamp(44.5, 1.8, 23.4, K.TEAL, 6, 0.8, { pulse: true });
  w.thing({ kind: 'look', x: 44.5, z: 22.6, r: 1.9, label: 'Read', text: 'Four empty frames. The tags say 5-B, 5-C, 5-D and 5-E. Each has been signed for, the night before your trial, in the same neat hand: a single “7”.' });
  K.box(w, 41.8, 24.8, 'five-chest', 'vault', {});
}

function antechamber(w) {
  // daylight, and a rope that somebody left
  w.entries.shaft = { x: 29.4, z: 37.4, face: -1 };
  w.box(29.4, 0.02, 36.4, 1.5, 0.05, 1.5, 'courtgold');
  w.box(29.4, 0.05, 36.4, 0.09, 6.4, 0.09, 'awning');
  w.lamp(29.4, 2.4, 36.8, [1, 0.94, 0.8], 5.5, 1.35);
  w.sources.push({ kind: 'dust', x: 29.4, z: 36.4, y: 1.5 });
  w.thing({ kind: 'exit', id: 'rope', x: 29.4, z: 36.4, r: 1.3, label: 'Climb the rope', to: 'reach', at: 'shaft' });
  w.lamp(26.5, 2.2, 38, [1, 0.85, 0.6], 7, 1);
  w.sprite('campfire', 23, 39.4);
  w.sources.push({ kind: 'fire', x: 23, z: 39.2, y: 0.1 });
  w.lamp(23, 0.8, 39.6, K.WARM, 5, 1.2, { flicker: true });
  w.block(23, 39.2, 0.5);
  w.thing({ kind: 'rest', id: 'ante', name: 'The jury room', x: 23, z: 39.4, r: 1.7, label: 'Rest' });
  w.sprite('bones', 30, 40.4);
  w.thing({ kind: 'look', x: 30, z: 40.4, r: 1.4, label: 'Look', text: 'A Rustjack, long dead, curled round a note: “it only wants the PRISONERS. so i told it i wasnt one. it said PROVE IT”' });
  K.box(w, 30.6, 35, 'ante-chest', 'ante', {});
  K.door(w, 26.5, 32.5, { id: 'courtdoor', wide: 3, tall: 3, tex: 'doorcourt' });
}

function courtroom(w) {
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.31;
    const x = 26.5 + Math.cos(a) * 10.4;
    const z = 19 + Math.sin(a) * 10.4;
    if (Math.abs(x - 26.5) < 3.6) continue;
    column(w, x, z);
  }
  // the bench, and the core behind it
  const m = w.mesh;
  m.box(26.5, 0, 6.4, 2.2, 0.5, 2.2, { all: 'courtbase', top: 'courtgold' }, {});
  m.box(26.5, 0.5, 6.4, 1.1, 0.8, 1.1, 'brass', {});
  w.block(26.5, 6.4, 1.2);
  w.thing({ kind: 'core', id: 'core', x: 26.5, z: 6.6, r: 2.2, label: 'Take the core', y: 1.3 });
  w.lamp(26.5, 2.4, 7.4, [1, 0.8, 0.45], 9, 1.4, { id: 'core' });
  for (const x of [23.6, 29.4]) m.box(x, 0, 4.4, 0.9, 3, 0.4, 'courtglow', {});
  w.lamp(18, 2.6, 13, K.COLD, 8, 0.9);
  w.lamp(35, 2.6, 13, K.COLD, 8, 0.9);
  w.lamp(18, 2.6, 25, K.COLD, 8, 0.8);
  w.lamp(35, 2.6, 25, K.COLD, 8, 0.8);
  w.thing({ kind: 'retired', x: 26.5, z: 15.6, r: 2.9, quiet: true });
  w.spawns.push({ type: 'warden', x: 26.5, z: 15.6, id: 'warden', post: true, camp: 'warden', face: 1 });
  w.zones.push({ x: 14, z: 7, w: 25, d: 22.6, id: 'trial', name: 'The Courtroom' });
}
