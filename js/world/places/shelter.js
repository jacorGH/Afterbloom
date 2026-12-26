// Shelter Nine: where you wake up. North is the cell block, south is the lift.
import * as K from '../kit.js';
import { Plan } from '../plan.js';

const W = 34;
const H = 52;

export const shelter = {
  id: 'shelter',
  name: 'Shelter Nine',
  W,
  H,
  ground: 'dark',
  music: 'shelter',
  mood: 'shelter',
  seed: 9,
  build(w) {
    const p = new Plan(W, H);
    p.room(5, 3, 11, 7, 'c'); // cell block
    p.room(18, 3, 10, 7, 's'); // stores
    p.room(10, 10, 1, 1, 'd').room(22, 10, 1, 1, 'd');
    p.room(5, 11, 23, 3, 'h'); // corridor
    p.room(10, 14, 2, 1, 'd');
    p.room(5, 15, 12, 10, 'b'); // boiler room
    p.room(17, 19, 1, 1, 'd');
    p.room(18, 15, 10, 10, 'l'); // the shutter room
    p.room(22, 25, 2, 1, 'd');
    p.room(5, 26, 23, 12, 'w'); // the ward
    p.room(9, 38, 1, 1, 'd').room(21, 38, 2, 1, 'd');
    p.room(5, 39, 9, 8, 'r'); // records
    p.room(16, 39, 12, 9, 'f'); // lift
    const rows = p.rows();
    const floors = { c: 'tilefloor', s: 'deck', d: 'grate', h: 'deck', b: 'rust', l: 'deck', w: 'tilefloor', r: 'carpet', f: 'deck' };
    K.indoor(w, rows, {
      floor: (x, z, c) => {
        if (c === 'b' && (x === 10 || x === 11)) return 'grate';
        if (c === 'f' && x >= 19 && x < 25 && z >= 41 && z < 46) return x === 19 || x === 24 || z === 41 || z === 45 ? 'hazard' : 'rust';
        return floors[c] || 'deck';
      },
      wall: (x, z) => {
        const k = (x * 7 + z * 13) % 9;
        if (z >= 13 && z < 25 && x < 18) return 'shelterpipe';
        if (k === 0) return 'sheltervent';
        if (k === 4) return 'shelterpipe';
        return 'shelterwall';
      },
      side: () => 'metal',
    });
    cells(w);
    stores(w);
    corridor(w);
    boiler(w);
    shutter(w);
    ward(w);
    records(w);
    lift(w);
    w.clutter(() => {
      K.crate(w, 27.1, 11.6, 0.85, 0.2);
      K.barrel(w, 15.9, 24.3);
      K.barrel(w, 6, 36.6);
      K.barrel(w, 6.9, 36.9);
      K.bench(w, 11.4, 36.8, 1.8);
      K.crate(w, 5.9, 46.2, 0.9, 0.25);
    });
    w.barks.push(
      { id: 'stores', x: 18, z: 3, w: 10, d: 7 },
      { id: 'boiler', x: 5, z: 15, w: 12, d: 4 },
      { id: 'eye', x: 18, z: 18, w: 10, d: 7 },
      { id: 'ward', x: 18, z: 26, w: 10, d: 5 },
      { id: 'records', x: 5, z: 39, w: 9, d: 8 },
      { id: 'lift', x: 16, z: 39, w: 12, d: 9 },
    );
  },
};

function cells(w) {
  // the pods stand against the north wall. yours is the open one
  [6, 8, 10.5, 13, 15].forEach((x, k) => K.pod(w, x, 3.4, k === 2 || k === 4));
  w.lamp(10.5, 1.6, 4.6, K.TEAL, 6, 1);
  w.lamp(6.4, 2.2, 8, K.COLD, 6, 0.9);
  w.lamp(14, 2.2, 7.6, K.RED, 4.5, 0.6, { pulse: true });
  w.entries.start = { x: 10.5, z: 5, face: 1 };
  w.sprite('bones', 14.6, 5.2);
  w.thing({ kind: 'look', x: 14.6, z: 5.2, r: 1.4, label: 'Look', text: 'Pod five opened early. Decades early. Whoever it was scratched a tally into the floor, and got to nine thousand.' });
  w.thing({ kind: 'look', x: 7, z: 4.4, r: 1.6, label: 'Look', text: 'Frost, and behind it a face. The little light under the glass is orange. It has been orange for a very long time.' });
  w.thing({ kind: 'npc', id: 'toggle', unit: 'toggle', x: 12.4, z: 6, r: 1.8, flip: true });
  K.box(w, 5.8, 8.6, 'cell-locker', 'cell', { look: 'locker', label: 'Open' });
  K.door(w, 10.5, 10.5, { id: 'celldoor', tex: 'doorsteel', locked: true, lock: 'toggle' });
}

function stores(w) {
  K.door(w, 22.5, 10.5, { tex: 'doorsteel' });
  w.box(20.4, 0, 3.6, 2, 1, 0.8, { all: 'metal', top: 'benchtop' });
  w.solidBox(20.4, 3.6, 2, 0.8);
  w.thing({ kind: 'bench', x: 20.4, z: 3.9, r: 1.5, label: 'Workbench' });
  K.box(w, 23.5, 3.4, 'stores-a', 'springs', { look: 'locker', label: 'Open' });
  K.box(w, 25, 3.4, 'stores-b', 'coils', { look: 'locker', label: 'Open' });
  K.box(w, 26.5, 3.4, 'stores-c', 'tonics', { look: 'locker', label: 'Open' });
  K.crates(w, 26.4, 8.4);
  K.crate(w, 18.8, 8.6, 1);
  K.box(w, 18.8, 5.4, 'stores-junk', 'glass', { look: 'junk1', fat: 0.6 });
  w.box(27.9, 0.9, 5.6, 0.1, 1.6, 1.6, 'metal');
  w.lamp(22.5, 2.3, 5.4, K.WARM, 7.5, 1.2);
}

function corridor(w) {
  w.box(15.5, 0.3, 11.04, 1.9, 1.9, 0.08, 'poster');
  w.thing({ kind: 'look', x: 15.5, z: 11.9, r: 1.3, label: 'Read', text: '“THE CROWN HOLDS YOU UP.” Someone has added, in grease pencil: “so far.”' });
  w.lamp(8, 2.3, 12.4, K.COLD, 6, 0.9);
  w.lamp(18, 2.3, 12.4, K.COLD, 6, 0.7, { flicker: true });
  w.lamp(26, 2.3, 12.4, K.COLD, 6, 0.9);
  w.sprite('junk1', 26.8, 13.2, { r: 0.5 });
  K.box(w, 5.7, 12, 'hall-crate', 'junk', { look: 'crate' });
  K.door(w, 11, 14.5, { wide: 2, tex: 'doorsteel' });
}

function boiler(w) {
  const m = w.mesh;
  for (const x of [6.4, 14.8]) {
    m.tube(x, 0, 16.2, 1, 2.3, 'brass', 'metal', 12);
    m.tube(x, 2.3, 16.2, 0.4, 0.9, 'metal', 'metal', 8);
    w.block(x, 16.2, 1, true);
  }
  w.box(6, 0, 20.4, 1.2, 1.4, 1.2, { all: 'generator' });
  w.block(6, 20.4, 0.72, true);
  w.box(15.6, 0, 22.8, 1.2, 1.4, 1.2, { all: 'generator' });
  w.block(15.6, 22.8, 0.72, true);
  K.barrel(w, 5.8, 23.8);
  K.barrel(w, 6.6, 24.2);
  K.barrel(w, 14.2, 19, true);
  w.lamp(6.4, 1.2, 17.8, K.WARM, 6, 1.2, { flicker: true });
  w.lamp(14.8, 1.2, 17.8, K.WARM, 6, 1.1, { flicker: true });
  w.lamp(11, 2.2, 23, K.RED, 6, 0.7, { pulse: true });
  w.sources.push({ kind: 'steam', x: 6.4, z: 17, y: 2.6 }, { kind: 'steam', x: 14.8, z: 17, y: 2.6 });
  K.box(w, 15.8, 16.8, 'boiler-crate', 'junk', { look: 'crate' });
  w.spawns.push(
    { type: 'glowmite', x: 9.4, z: 20.6, camp: 'mites' },
    { type: 'glowmite', x: 12.6, z: 22.4, camp: 'mites' },
  );
  K.door(w, 17.5, 19.5, { side: true, tex: 'doorsteel' });
}

function shutter(w) {
  // the door ahead only opens when its eye goes dark
  K.door(w, 23, 25.5, { id: 'shutter', wide: 2, tex: 'doorsteel', locked: true, lock: 'eye' });
  w.box(23, 2.1, 15.1, 1.4, 0.7, 0.2, 'metal');
  w.spawns.push({ type: 'eye', x: 23, z: 16.6, id: 'eye', still: true });
  K.pylon(w, 19.4, 16.2, 1.6);
  K.pylon(w, 26.6, 16.2, 1.6);
  // a rail keeps you back from it
  K.fence(w, [[18.2, 18.4], [27.8, 18.4]], 'metal');
  K.crates(w, 26.4, 23.6);
  w.lamp(23, 1.8, 17.4, K.RED, 6, 1.1, { pulse: true, id: 'eye' });
  w.lamp(20, 2.2, 23, K.COLD, 6, 0.9);
  K.box(w, 18.8, 23.8, 'shutter-crate', 'powder', { look: 'crate' });
  w.zones.push({ x: 18, z: 18, w: 10, d: 7, id: 'focuslesson' });
}

function ward(w) {
  for (const x of [6.6, 10.6, 14.6, 18.6, 25.8]) K.bed(w, x, 27.6);
  for (const x of [6.6, 10.6, 14.6, 26]) K.bed(w, x, 35.6);
  w.lamp(8, 2.3, 30.4, K.COLD, 6, 0.55, { flicker: true });
  w.lamp(25, 2.3, 31.6, K.COLD, 7, 0.9);
  w.lamp(16, 1.4, 32, [0.7, 0.4, 1], 5, 0.8);
  w.box(17.6, 0, 33.8, 0.2, 1.7, 2.6, 'awning');
  w.solidBox(17.6, 33.8, 0.3, 2.6, true);
  w.box(12.6, 0, 31.4, 2.6, 1.7, 0.2, 'awning');
  w.solidBox(12.6, 31.4, 2.6, 0.3, true);
  K.crate(w, 21, 34.4, 1);
  K.crate(w, 20.6, 31, 0.9, 0.3);
  w.sprite('bones', 8.6, 33);
  K.box(w, 5.8, 30.6, 'ward-locker', 'tonics2', { look: 'locker', label: 'Open' });
  w.spawns.push({ type: 'pale', x: 16, z: 31.6, id: 'pale', asleep: true, camp: 'pale', face: 1 });
  w.zones.push({ x: 18, z: 26, w: 10, d: 4, id: 'sneaklesson' });
}

function records(w) {
  K.door(w, 9.5, 38.5, { tex: 'doorsteel' });
  K.shelf(w, 6.4, 39.4, 2);
  K.shelf(w, 12.6, 39.4, 2);
  K.table(w, 6.6, 44.6, 1.6, 0.9);
  K.terminal(w, 8, 39.7, { id: 'record', label: 'Read' });
  w.thing({ kind: 'item', item: 'drum', id: 'drum', x: 6.6, z: 44.6, r: 1.4, up: 0.8, label: 'Take' });
  w.thing({ kind: 'book', id: 'sleepers', x: 12.6, z: 39.9, r: 1.2, label: 'Read' });
  K.box(w, 13.2, 45.8, 'records-chest', 'records', {});
  w.lamp(9.5, 1.8, 43, K.WARM, 7, 1.05);
}

function lift(w) {
  K.door(w, 22, 38.5, { wide: 2, tex: 'doorsteel' });
  const m = w.mesh;
  for (const [x, z] of [[19.2, 41.2], [24.8, 41.2], [19.2, 45.8], [24.8, 45.8]]) {
    m.box(x, 0, z, 0.3, 2.6, 0.3, 'brass', {});
    w.block(x, z, 0.24);
  }
  w.lamp(22, 2.6, 43.5, [1, 0.9, 0.7], 8, 1.3);
  w.box(17, 0.4, 39.05, 1.7, 1.7, 0.08, 'plate9');
  K.barrel(w, 27.2, 40);
  K.crates(w, 26.6, 46.8);
  K.box(w, 16.8, 46.6, 'lift-locker', 'lift', { look: 'crate' });
  w.sources.push({ kind: 'dust', x: 22, z: 43.5, y: 2.5 });
  w.thing({ kind: 'exit', id: 'lift', x: 22, z: 43.5, r: 1.7, label: 'Ride the lift up', to: 'reach', at: 'shelter' });
  w.entries.door = { x: 22, z: 44.6, face: 1 };
}
