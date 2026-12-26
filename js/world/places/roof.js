// The top of the High House, where the talking stops. Tiles, lantern strings,
// two lower roofs to run to, and nothing else for a very long way down.
import * as C from '../city.js';
import * as K from '../kit.js';

const W = 46;
const H = 44;

export const roof = {
  id: 'roof',
  name: 'The Top of the High House',
  W,
  H,
  outdoors: true,
  haze: true,
  sheer: -1, // fall past this and you're back where you last stood
  ground: 'redroof',
  cliff: 'lacquerwin',
  music: 'stair',
  duel: 'mask',
  sky: 'red',
  seed: 9,
  plain: -7,
  pad: { n: 40, s: 18, w: 26, e: 26 },
  light: { amb: [0.4, 0.34, 0.6], sun: [0.8, 0.42, 0.4], fog: [0.46, 0.38, 0.6], sky: [0.95, 0.72, 0.8], dark: 0.8 },
  build(w) {
    for (let z = -w.pad.n; z <= H + w.pad.s; z++) {
      for (let x = -w.pad.w; x <= W + w.pad.e; x++) {
        const on = x >= 9 && x <= 37 && z >= 10 && z <= 34;
        // the roof falls away gently to its edges, then all at once
        const edge = Math.min(x - 9, 37 - x, z - 10, 34 - z);
        w.setCorner(x, z, on ? 4 + Math.min(1.2, edge * 0.16) : -9 + Math.sin(x * 0.4) * Math.cos(z * 0.33) * 0.8);
      }
    }
    // a gold walk round the middle
    w.rect(12, 13, 22, 18, 'redroof');
    w.patch(23, 22, 5.2, 'courtgold');
    w.patch(23, 22, 4, 'planks');
    for (const [x, z, ww, dd] of [[23, 9.9, 29, 0.5], [23, 34.1, 29, 0.5], [8.9, 22, 0.5, 24.6], [37.1, 22, 0.5, 24.6]]) w.mesh.box(x, 3.7, z, ww, 0.5, dd, 'goldtrim', {});
    // the lantern tower at the back
    C.tier(w, 18, 11, 10, 3, 4.6, 2.6, 1.6, { over: 0.8 });
    // two lower roofs, one either side
    C.tier(w, 1, 16, 6, 11, 0.5, 2.2, 1.3, { over: 0.6, axis: 'z' });
    C.tier(w, 39, 16, 6, 11, 0.5, 2.2, 1.3, { over: 0.6, axis: 'z' });
    for (const [x, z] of [[13, 16], [33, 16], [13, 29], [33, 29]]) {
      w.mesh.tube(x, 4.6, z, 0.26, 4.4, 'lacquer', 'goldtrim', 10, 0.9);
      w.block(x, z, 0.36, true, 4.4);
    }
    C.lanterns(w, 13, 16, 9.4, 33, 16, 9.4, 5, 0.7);
    C.lanterns(w, 13, 29, 9.4, 33, 29, 9.4, 5, 0.7);
    C.lanterns(w, 12.4, 22, 9, 4, 22, 6.6, 2, 0.2);
    C.lanterns(w, 33.6, 22, 9, 42, 22, 6.6, 2, 0.2);
    w.entries.start = { x: 23, z: 28, face: 1 };
    w.lamp(23, 3, 22, C.GLOW, 11, 0.9);
    w.lamp(15, 2.4, 14, K.COLD, 8, 0.6);
    w.lamp(31, 2.4, 14, K.COLD, 8, 0.6);
    w.spawns.push({ type: 'cinnabar', id: 'cinnabar', x: 23, z: 18.4, camp: 'boss', post: true, face: 1, trial: true });
    w.scatter([['cherry1', 1], ['cherry2', 1]], 0, () => false);
  },
};
