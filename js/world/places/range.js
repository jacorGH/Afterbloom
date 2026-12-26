// The practice yard: freeze-aim with nothing at stake. Opened from the title screen.
import * as K from '../kit.js';

const W = 40;
const H = 44;

export const range = {
  id: 'range',
  name: 'Practice Yard',
  W,
  H,
  outdoors: true,
  ground: 'moss',
  music: 'fight',
  seed: 77,
  pad: { n: 44, s: 12, w: 18, e: 18 },
  build(w) {
    for (let z = -w.pad.n; z <= H + w.pad.s; z++) {
      for (let x = -w.pad.w; x <= W + w.pad.e; x++) {
        // hills to the west and east. never to the south: that's where the camera is
        const out = Math.max(0, Math.max(6 - x, x - (W - 6)) / 8);
        const north = Math.max(0, Math.min(1, (4 - z) / 12));
        w.setCorner(x, z, (0.6 + Math.sin(x * 0.4) * Math.cos(z * 0.35) * 0.25 + out * out * 3) * (1 - north) - north * 0.2);
      }
    }
    w.level(20, 22, 17, 0.6, 0.3);
    w.patch(20, 22, 13, 'dust');
    w.patch(20, 22, 6.5, 'pave');
    K.rampart(w, [[7, 36], [6, 20], [9, 9], [20, 6], [31, 9], [34, 20], [33, 36]], 'plankwall', 1.7);
    K.fence(w, [[7, 36], [13.5, 37], [20, 37.4], [26.5, 37], [33, 36]]); // low, so you can see over it
    for (const [x, z] of [[16.4, 8.6], [23.6, 8.6], [8.8, 23.8], [31.6, 23.4]]) w.sprite('target', x, z, { r: 0.4 });
    w.sprite('bannertown', 14.4, 8);
    w.sprite('bannertown', 25.6, 8);
    K.barrel(w, 11.6, 17.4, true);
    K.barrel(w, 28.6, 17, true);
    K.barrel(w, 20, 12.8, true);
    K.crates(w, 30.6, 30.4);
    K.crates(w, 9.6, 30.8);
    K.shard(w, 27, 33.4, 2.2, { turn: 0.6, tilt: 0.3 });
    K.campfire(w, 13.4, 33);
    K.lampPost(w, 12.4, 22);
    K.lampPost(w, 30, 26.6);
    // the way round without touching the ground: up the west side, off the tent, over the tower
    K.platform(w, 9.8, 27, 2.6, 2.4, 1.6);
    K.platform(w, 9.4, 20.4, 2.4, 2.6, 3, { ladder: 0 });
    K.tent(w, 11.8, 12.8, 3.4, 3, 'tentrust', 2);
    K.platform(w, 20, 9.4, 3.4, 2.6, 5, { ladder: 0 });
    K.platform(w, 27.8, 12, 2.6, 2.4, 3.2, { ladder: 0 });
    K.platform(w, 31, 19.4, 2.4, 2.6, 2);
    K.draft(w, 20, 24.4, 1.8, 9);
    w.entries.start = { x: 20, z: 27, face: 1 };
    w.thing({ kind: 'practice', x: 20, z: 30.4, r: 1.7, label: 'Choose' });
    w.sprite('signpost', 20, 30.4, { r: 0.2 });
    w.scatter([['tree1', 4], ['tree2', 3], ['stoneB', 1], ['bush2', 3]], 60, (x, z, inside) => !inside && z > 0, 2.4);
    w.scatter([['tuft1', 4], ['tuft2', 3], ['tuft3', 4], ['flower1', 1]], 420, (x, z) => K.groundIs(w, x, z, 'moss'));
    w.scatter([['stoneA', 2], ['stoneB', 3], ['stoneC', 2], ['tree2', 3]], 30, (x, z) => z < -6 && z > -38, 4);
  },
};
