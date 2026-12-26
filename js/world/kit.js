// Ready-made pieces for building places: rooms, houses, doors, furniture.
import { tiles } from '../engine/atlas.js';
import { STANDING } from './brittle.js';

export const WARM = [1, 0.62, 0.3];
export const TEAL = [0.35, 0.95, 0.95];
export const COLD = [0.55, 0.72, 1];
export const RED = [1, 0.3, 0.28];

// ------------------------------------------------------------- indoor places drawn as text
// '#' is wall, ' ' is nothing at all, anything else is floor.
// opt.floor(x, z, char) and opt.wall(x, z) name the textures
export function indoor(w, rows, opt) {
  const at = (x, z) => (rows[z] && rows[z][x]) || ' ';
  const open = (x, z) => at(x, z) !== '#' && at(x, z) !== ' ';
  const H = opt.height || 2.7;
  for (let z = 0; z < w.H; z++) {
    for (let x = 0; x < w.W; x++) {
      const c = at(x, z);
      if (open(x, z)) {
        w.paint(x, z, opt.floor(x, z, c));
        continue;
      }
      w.solid[w.i(x, z)] = 1;
      w.tall[w.i(x, z)] = 1;
      w.paint(x, z, 'dark');
      if (c === ' ') continue;
      const face = open(x, z + 1);
      const h = face ? H : 0.45;
      // each pattern is two steps wide: both halves come from the same choice
      const tex = opt.wall(x - (x % 2), z);
      const m = w.mesh;
      const ax = x % 2;
      const az = z % 2;
      const y = 0;
      if (face) m.quad([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, h, z + 1], [x, h, z + 1]], tex, 1, h, 0.62, 0, ax);
      const side = opt.side ? opt.side(x, z) : tex;
      const low = (nx) => !open(nx, z) && at(nx, z) === '#' && open(nx, z + 1) === face;
      if (!low(x - 1)) m.quad([[x, y, z], [x, y, z + 1], [x, h, z + 1], [x, h, z]], side, 1, h, 0.62, 0, az);
      if (!low(x + 1)) m.quad([[x + 1, y, z + 1], [x + 1, y, z], [x + 1, h, z], [x + 1, h, z + 1]], side, 1, h, 0.62, 0, 1 - az);
      if (open(x, z - 1)) m.quad([[x + 1, y, z], [x, y, z], [x, h, z], [x + 1, h, z]], tex, 1, h, 0.62, 0, 1 - ax);
      m.quad([[x, h, z + 1], [x + 1, h, z + 1], [x + 1, h, z], [x, h, z]], opt.top || 'dark', 1, 1, 1);
    }
  }
  return { at, open };
}

// calls make(x, z) for every spot marked with a letter
export function marks(rows, table) {
  rows.forEach((row, z) => {
    [...row].forEach((c, x) => {
      if (table[c]) table[c](x + 0.5, z + 0.5);
    });
  });
}

// ------------------------------------------------------------- houses you can walk into
let roomId = 10;
export function house(w, x, z, W, D, o = {}) {
  const wall = o.wall || 'plankwall';
  const H = o.h || 2.6;
  const y = o.y ?? w.at(x + W / 2, z + D / 2);
  const id = ++roomId;
  w.rect(x, z, W, D, o.floor || 'planks', y);
  for (let k = -1; k <= 2; k++) {
    for (let i = -1; i <= W + 1; i++) {
      w.setCorner(x + i, z + D + k, k < 1 ? y : (w.corner(x + i, z + D + k) + y) / 2);
    }
  }
  const doorAt = o.door ?? Math.floor(W / 2);
  const m = w.mesh;
  const t = 0.42;
  const strip = (cx, cz, ww, dd, tex, kind) => {
    m.kind = kind;
    m.box(cx, y, cz, ww, H, dd, { all: tex, top: 'beam' }, {});
    m.kind = 0;
  };
  // back and sides stay, the front opens up when you're inside
  strip(x + W / 2, z + 0.5, W, t, wall, 0);
  strip(x + 0.5, z + D / 2, t, D, wall, 0);
  strip(x + W - 0.5, z + D / 2, t, D, wall, 0);
  const left = doorAt;
  const right = W - doorAt - 1;
  const fz = z + D - 0.5;
  if (left > 0) strip(x + left / 2, fz, left, t, o.front || wall, id);
  if (right > 0) strip(x + W - right / 2, fz, right, t, o.front || wall, id);
  m.kind = id;
  m.box(x + doorAt + 0.5, y + 2.05, fz, 1.1, H - 2.05, t, wall, {});
  for (const wx of o.windows || []) {
    m.box(x + wx + 0.5, y + 0.75, fz + t / 2 + 0.04, 1.2, 1.2, 0.08, { all: 'beam', front: o.pane || 'windowlit' }, {});
  }
  const rise = o.rise ?? 1.7;
  if (o.roof !== 'none') {
    const over = o.over ?? 0.45;
    m.gable(x + W / 2, y + H, z + D / 2, W - 0.3, D - 0.3, rise, o.roof || 'rooftin', wall, o.axis || 'x', over);
    // the roof is as good a place to stand as any
    w.deck(x + W / 2, y + H - 0.1, z + D / 2, W - 0.3 + over * 2, D - 0.3 + over * 2, {
      rise: rise + 0.1, ridge: o.axis || 'x', shut: true, bounce: o.roof === 'awning' ? 1 : 0,
    });
  }
  m.kind = 0;
  // cells
  for (let cz = z; cz < z + D; cz++) {
    for (let cx = x; cx < x + W; cx++) {
      const edge = cx === x || cz === z || cx === x + W - 1 || cz === z + D - 1;
      const gap = cz === z + D - 1 && cx === x + doorAt;
      if (edge) w.tops[w.i(cx, cz)] = y + H;
      if (edge && !gap) {
        w.solid[w.i(cx, cz)] = 1;
        w.tall[w.i(cx, cz)] = 1;
      }
      w.keep[w.i(cx, cz)] = 1;
    }
  }
  w.clear(x + doorAt + 0.5, z + D + 1, 2.4);
  const room = { id, x: x + 0.4, z: z + 0.4, w: W - 0.8, d: D - 0.5, name: o.name };
  w.rooms.push(room);
  if (!o.noDoor) door(w, x + doorAt + 0.5, fz, { tex: 'doorwood', y, roof: id, ...o.doorOpt });
  if (o.light !== false) w.lamp(x + W / 2, 2.1, z + D / 2, o.glow || WARM, Math.max(W, D) * 0.95, 1.15);
  return { x, z, W, D, y, room, id, cx: x + W / 2, cz: z + D / 2 };
}

// ------------------------------------------------------------- doors
// they slide open by themselves unless something locks them
export function door(w, x, z, o = {}) {
  const d = w.thing({
    kind: 'door', x, z, r: 1.4, open: 0, wide: 1, side: false, tex: 'doorsteel',
    locked: false, y: w.at(x, z), quiet: true, ...o,
  });
  w.mover(d, (m, t) => {
    const h = t.tall || 2.05;
    const slide = t.open * t.wide * 0.94;
    m.kind = t.roof || 0; // doors of a house fade together with its front
    if (t.wide >= 2) {
      const half = t.wide / 2;
      for (const k of [-1, 1]) {
        const c = k * (half / 2 + slide / 2);
        if (t.side) m.box(x, t.y, z + c, 0.22, h, half - 0.02, t.tex, {});
        else m.box(x + c, t.y, z, half - 0.02, h, 0.22, t.tex, {});
      }
    } else if (t.side) m.box(x, t.y, z + slide, 0.2, h, 1, t.tex, {});
    else m.box(x + slide, t.y, z, 1, h, 0.2, t.tex, {});
    m.kind = 0;
  });
  // a shut door blocks the view. a locked one blocks the way too
  d.update = () => {
    const n = Math.floor(d.wide);
    for (let k = 0; k < n; k++) {
      const off = k - (n - 1) / 2;
      const i = w.i(Math.floor(x + (d.side ? 0 : off)), Math.floor(z + (d.side ? off : 0)));
      w.solid[i] = d.locked ? 1 : 0;
      w.tall[i] = d.open > 0.5 ? 0 : 1;
    }
  };
  d.update();
  return d;
}

// ------------------------------------------------------------- things that hold things
// look: chest, locker, crate, sack, junk, desk...
export function box(w, x, z, id, loot, o = {}) {
  const t = w.thing({ kind: 'box', id, loot, x, z, r: 1.35, look: 'chest', label: 'Search', ...o });
  t.y = w.at(x, z);
  if (t.look === 'chest') {
    w.block(x, z, 0.5, false, 0.62);
    w.mover(t, (m, b) => {
      m.box(x, b.y, z, 1.05, 0.62, 0.72, { all: 'chest', front: b.empty ? 'chestopen' : 'chest', side: 'crate' }, { noTop: b.empty });
      if (b.empty) {
        m.box(x, b.y + 0.02, z, 0.9, 0.05, 0.56, 'dark', {});
        m.box(x, b.y + 0.56, z - 0.4, 1.05, 0.5, 0.12, 'chest', {});
      }
    });
  } else if (t.look === 'locker') {
    w.block(x, z, 0.46, true, 2);
    w.mover(t, (m, b) => {
      m.box(x, b.y, z, 1, 2, 0.6, { all: 'metal', front: b.empty ? 'lockeropen' : 'locker' }, {});
    });
  } else if (t.look === 'crate') {
    // a crate can be searched, or simply smashed
    w.piece('crate', x, z, { thing: t, h: 0.77 }, () => {
      w.block(x, z, 0.5, false, 0.77);
      w.mover(t, (m, b) => {
        const s = 0.85;
        if (!b.gone) m.box(x, b.y, z, s, s * 0.9, s, { all: 'crate', top: b.empty ? 'dark' : 'cratetop' }, { turn: t.turn || 0 });
      });
    });
  } else {
    w.piece(STANDING[t.look] || 'junk', x, z, { thing: t, h: 0.7 }, () => {
      w.block(x, z, t.fat || 0.5, false, 0.7);
      w.sprite(t.look, x, z, { flip: t.flip });
    });
  }
  return t;
}

// ------------------------------------------------------------- furniture and clutter
// all of it can be smashed: see js/world/brittle.js and js/game/smash.js
export function crate(w, x, z, s = 0.9, turn = 0) {
  return w.piece('crate', x, z, { r: s * 0.56, h: s }, () => {
    w.box(x, 0, z, s, s, s, { all: 'crate', top: 'cratetop' }, { turn });
    w.block(x, z, s * 0.56, s > 1.1, s);
  });
}

export function crates(w, x, z) {
  const low = crate(w, x, z, 0.95, 0.1);
  crate(w, x + 0.98, z + 0.12, 0.8, -0.15);
  // the one on top comes down with the one it stands on
  w.piece('crate', x + 0.3, z, { r: 0.4, h: 0.7, up: 0.95, on: low }, () => {
    w.box(x + 0.3, 0.95, z, 0.7, 0.7, 0.7, { all: 'crate', top: 'cratetop' }, { turn: 0.35 });
    w.block(x + 0.3, z, 0.36, true, 1.65);
  });
}

// red ones go bang
export function barrel(w, x, z, red = false) {
  return w.piece(red ? 'keg' : 'barrel', x, z, { r: 0.38, h: 0.95 }, () => {
    if (red) w.mesh.tube(x, w.at(x, z), z, 0.36, 0.95, 'barrelred', 'rust', 10);
    else w.mesh.tube(x, w.at(x, z), z, 0.38, 0.95, 'barrel', 'cratetop', 10);
    w.block(x, z, red ? 0.36 : 0.38, false, 0.95);
  });
}

// pots against a wall. kinds: which pictures, in turn
const HEAP = [[0, 0], [0.62, 0.18], [-0.56, 0.24], [0.16, 0.66], [-0.5, -0.36], [0.84, -0.32]];
export function pots(w, x, z, n = 3, kinds = ['pot1', 'pot2', 'pot1']) {
  for (let k = 0; k < n; k++) {
    const s = 0.88 + ((k * 7) % 5) * 0.06;
    w.sprite(kinds[k % kinds.length], x + HEAP[k][0], z + HEAP[k][1], { r: 0.26, s, flip: k % 2 === 1 });
  }
}

// a good one, on a stand of its own
export function vase(w, x, z, name = 'pot3', tex = 'lacquer') {
  w.box(x, 0, z, 0.64, 0.62, 0.64, { all: tex, top: 'goldtrim' }, {});
  w.block(x, z, 0.38, false, 0.62);
  w.sprite(name, x, z + 0.02, { y: 0.62, r: 0.25, high: 1.7 });
}

export function table(w, x, z, W = 1.6, D = 0.9, tex = 'counter') {
  const y = w.at(x, z);
  const m = w.mesh;
  return w.piece('table', x, z, { W, D, r: W / 2, h: 0.78 }, () => {
    m.box(x, y + 0.66, z, W, 0.12, D, { all: 'beam', top: tex }, {});
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) m.box(x + a * (W / 2 - 0.1), y, z + b * (D / 2 - 0.1), 0.12, 0.68, 0.12, 'beam', {});
    }
    w.solidBox(x, z, W, D, false, 0.78);
  });
}

export function stool(w, x, z) {
  return w.piece('stool', x, z, { r: 0.26, h: 0.42 }, () => w.mesh.tube(x, w.at(x, z), z, 0.24, 0.42, 'beam', 'cratetop', 8));
}

// a plain bench, W long
export function bench(w, x, z, W = 1.8) {
  const y = w.at(x, z);
  const m = w.mesh;
  return w.piece('bench', x, z, { W, D: 0.42, r: W / 2, h: 0.46 }, () => {
    m.box(x, y + 0.34, z, W, 0.12, 0.42, { all: 'beam', top: 'counter' }, {});
    for (const a of [-1, 1]) m.box(x + a * (W / 2 - 0.16), y, z, 0.14, 0.36, 0.36, 'beam', {});
    w.solidBox(x, z, W, 0.42, false, 0.46);
  });
}

export function bed(w, x, z) {
  const y = w.at(x, z);
  w.mesh.box(x, y, z, 1.1, 0.42, 2, { all: 'beam', top: 'bedtop' }, {});
  w.mesh.box(x, y, z - 1, 1.2, 0.85, 0.14, 'beam', {});
  w.solidBox(x, z, 1.1, 2, false, 0.42);
}

export function shelf(w, x, z, W = 1.6, tex = 'books') {
  return w.piece('shelf', x, z, { W, D: 0.46, r: W / 2, h: 2.1 }, () => {
    w.box(x, 0, z, W, 2.1, 0.46, { all: 'beam', front: tex }, {});
    w.solidBox(x, z, W, 0.46, true, 2.1);
  });
}

export function counter(w, x, z, W) {
  return w.piece('counter', x, z, { W, D: 0.62, r: W / 2, h: 0.95 }, () => {
    w.box(x, 0, z, W, 0.95, 0.62, { all: 'plankwall', top: 'counter' }, {});
    w.solidBox(x, z, W, 0.62, false, 0.95);
  });
}

export function lampPost(w, x, z, color = WARM, tall = 2.5) {
  const y = w.at(x, z);
  const m = w.mesh;
  w.piece('post', x, z, { r: 0.3, h: tall }, () => {
    m.box(x, y, z, 0.16, tall, 0.16, 'beam', {});
    m.box(x + 0.3, y + tall - 0.12, z, 0.75, 0.1, 0.1, 'beam', {});
    m.box(x + 0.55, y + tall - 0.52, z, 0.26, 0.36, 0.26, color === TEAL ? 'glowteal' : 'glowwarm', {});
    w.block(x, z, 0.14, false, tall);
    w.hooks.push({ x, y: y + tall, z });
    w.lamp(x + 0.55, tall - 0.4, z + 0.2, color, 6.5, 1.25, { night: true });
  });
}

export function campfire(w, x, z) {
  w.sprite('campfire', x, z + 0.2);
  w.block(x, z, 0.5, false, 0.35);
  w.sources.push({ kind: 'fire', x, z, y: w.at(x, z) + 0.15 });
  w.lamp(x, 0.8, z, WARM, 7, 1.5, { flicker: true });
}

export function tent(w, x, z, W, D, tex, h = 1.9) {
  const y = w.at(x, z);
  const m = w.mesh;
  m.gable(x, y, z, W, D, h, tex, tex, 'z', 0.1);
  m.box(x, y, z + D / 2 + 0.12, 0.1, h + 0.2, 0.1, 'beam', {});
  // tight cloth: jump on it and see
  w.deck(x, y, z, W, D, { rise: h, ridge: 'z', bounce: 1, full: true });
}

export function fence(w, points, tex = 'beam') {
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, az] = points[k];
    const [bx, bz] = points[k + 1];
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(l / 1.6));
    const turn = Math.atan2(-(bz - az), bx - ax);
    const seg = l / n;
    const at = (t) => [ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n];
    // each stretch between two posts is a piece of its own
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i + 0.5);
      const [px, pz] = at(i);
      w.piece(tex === 'metal' ? 'rail' : 'fence', x, z, { r: seg / 2, h: 1, ends: [px, pz, ...at(i + 1)] }, () => {
        const y = w.at(x, z);
        const m = w.mesh;
        m.box(x, y + 0.42, z, seg + 0.05, 0.12, 0.08, tex, { turn });
        m.box(x, y + 0.78, z, seg + 0.05, 0.12, 0.08, tex, { turn });
        m.box(px, w.at(px, pz), pz, 0.14, 1.05, 0.14, tex, { turn });
        const steps = Math.ceil(seg / 0.4);
        for (let j = 0; j < steps; j++) w.block(...at(i + (j + 0.5) / steps), 0.22, false, 0.92);
      });
    }
  }
}

// a scrap wall that follows points, with posts
export function rampart(w, points, tex = 'scrap', h = 2.6) {
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, az] = points[k];
    const [bx, bz] = points[k + 1];
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(l / 2));
    const turn = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const low = Math.min(w.at(x, z), w.at(ax + (bx - ax) * (i / n), az + (bz - az) * (i / n)));
      const tall = h + ((i * 7 + k * 3) % 5) * 0.13;
      w.mesh.box(x, low - 0.3, z, l / n + 0.02, tall + 0.3, 0.36, { all: tex, top: 'beam' }, { turn });
      if (i % 2 === 0) {
        const px = ax + ((bx - ax) * i) / n;
        const pz = az + ((bz - az) * i) / n;
        w.mesh.box(px, w.at(px, pz) - 0.2, pz, 0.34, h + 0.9, 0.44, 'beam', { turn });
      }
    }
    const steps = Math.ceil(l / 0.4);
    for (let i = 0; i <= steps; i++) {
      const x = ax + ((bx - ax) * i) / steps;
      const z = az + ((bz - az) * i) / steps;
      w.block(x, z, 0.36, true, h + 0.2);
      w.clear(x, z, 1.2);
    }
  }
}

// a piece of the fallen Crown, half buried
export function shard(w, x, z, s, o = {}) {
  const y = w.at(x, z);
  const h = o.h || s;
  w.mesh.box(x, y - s * (o.sunk ?? 0.35), z, s, h, s, { all: 'cubeplain', front: 'cube', right: o.plain ? 'cubeplain' : 'cube' }, {
    turn: o.turn ?? 0.5,
    tilt: o.tilt ?? 0.25,
  });
  w.block(x, z, s * 0.62, true, h - s * (o.sunk ?? 0.35), { dome: s * 0.3 });
  if (o.glow !== false) w.lamp(x, h * 0.4, z + s * 0.7, TEAL, 3.5 + s, 0.75);
}

export function terminal(w, x, z, o = {}) {
  const t = w.thing({ kind: 'terminal', x, z, r: 1.4, label: 'Read', on: true, y: w.at(x, z), ...o });
  w.block(x, z, 0.42, false, 1.45);
  w.mover(t, (m, b) => {
    m.box(x, b.y, z, 0.8, 0.75, 0.6, 'metal', {});
    m.box(x, b.y + 0.75, z - 0.06, 0.86, 0.72, 0.42, { all: 'metallight', front: b.on ? 'screen' : 'screenoff' }, {});
  });
  if (t.on) w.lamp(x, 1.2, z + 0.7, TEAL, 3.2, 0.7);
  return t;
}

export function pod(w, x, z, open = false, tex) {
  w.box(x, 0, z, 1.25, 2.15, 0.9, { all: 'metallight', front: tex || (open ? 'podopen' : 'podfront') }, {});
  w.block(x, z, 0.6, true, 2.15);
}

export function pylon(w, x, z, h = 3.4) {
  const y = w.at(x, z);
  w.mesh.box(x, y, z, 1, 0.4, 1, 'brass', {});
  w.mesh.box(x, y + 0.4, z, 0.62, h, 0.62, { all: 'courtstone', front: 'glowteal' }, {});
  w.mesh.box(x, y + 0.4, z + 0.02, 0.34, h, 0.66, 'courtstone', {});
  w.block(x, z, 0.55, true, h + 0.4);
}

export const groundIs = (w, x, z, name) => w.surfaceAt(x, z) === tiles[name];

// ------------------------------------------------------------- reasons to look up
// a wooden platform on legs. you can walk under it, or climb it
export function platform(w, x, z, W, D, h, o = {}) {
  const tex = o.tex || 'planks';
  const y = w.at(x, z);
  const m = w.mesh;
  m.box(x, y + h - 0.22, z, W, 0.22, D, { all: 'beam', top: tex }, {});
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const px = x + a * (W / 2 - 0.16);
      const pz = z + b * (D / 2 - 0.16);
      m.box(px, w.at(px, pz) - 0.1, pz, 0.24, y - w.at(px, pz) + h, 0.24, 'beam', {});
      w.block(px, pz, 0.17, false, y - w.at(px, pz) + h);
    }
  }
  // a ladder up the front. ladder: how far along it stands
  if (o.ladder !== undefined) ladder(w, x + o.ladder, z + D / 2 + 0.16, h);
  return w.deck(x, y + h, z, W, D);
}

export function ladder(w, x, z, h, o = {}) {
  const y = o.y ?? w.at(x, z);
  const m = w.mesh;
  for (const k of [-0.3, 0.3]) m.box(x + k, y, z, 0.1, h + 0.35, 0.1, 'beam', {});
  for (let s = 0.3; s < h; s += 0.42) m.box(x, y + s, z, 0.58, 0.09, 0.07, 'planks', {});
  for (const k of [-0.24, 0, 0.24]) w.block(x + k, z, 0.16, false, y - w.at(x + k, z) + h);
}

// a splinter of the Crown, hanging over whatever is there. y: at this height instead
export function splinter(w, id, x, z, o = {}) {
  return w.thing({ kind: 'splinter', id: `sp-${id}`, x, z, r: 0, quiet: true, high: o.y === undefined, lift: 1, ...o });
}

// warm air that carries a glider up to height top
export function draft(w, x, z, r, top) {
  w.drafts.push({ x, z, r, top });
}

// a fallen piece that still remembers its word. id: which
export function listening(w, id, x, z, r = 2.4) {
  return w.thing({ kind: 'shard', id, x, z, r, label: 'Listen' });
}

// an old strongbox of a building, bricked up. something's inside
export function hollow(w, id, x, z, loot, o = {}) {
  const y = w.at(x, z);
  const W = 5;
  const D = 4;
  const h = 2.5;
  const x0 = Math.round(x - W / 2);
  const z0 = Math.round(z - D / 2);
  for (let j = -1; j <= D + 2; j++) for (let i = -1; i <= W + 1; i++) w.setCorner(x0 + i, z0 + j, y);
  w.rect(x0 + 1, z0 + 1, W - 2, D - 1, 'rubble');
  const m = w.mesh;
  const tex = o.tex || 'courtstone';
  const top = y + h;
  m.box(x0 + W / 2, y - 0.3, z0 + 0.5, W, h + 0.3, 1, tex, {});
  w.wallCells(x0, z0, W, 1, true, top);
  for (const i of [0, W - 1]) {
    m.box(x0 + i + 0.5, y - 0.3, z0 + D / 2 + 0.5, 1, h + 0.3, D - 1, tex, {});
    w.wallCells(x0 + i, z0 + 1, 1, D - 1, true, top);
  }
  m.box(x0 + W / 2, top, z0 + 1.1, W + 0.4, 0.3, 2.4, { all: tex, top: 'slate' }, {});
  w.deck(x0 + W / 2, top + 0.3, z0 + 1.1, W + 0.4, 2.4);
  crack(w, `${id}-wall`, x0 + W / 2, z0 + D - 0.5, W - 2, 1, h, { y });
  box(w, x0 + W / 2, z0 + 1.7, id, loot, {});
  w.lamp(x0 + W / 2, 1.4, z0 + 2.2, TEAL, 4, 0.7);
  w.clear(x0 + W / 2, z0 + D / 2, 4);
}

// a wall that has had enough. BREAK brings it down, and so does a firepot
export function crack(w, id, x, z, W, D, h, o = {}) {
  const y = o.y ?? w.at(x, z);
  const t = w.thing({ kind: 'crack', id, x, z, r: 0, y, quiet: true, W, D });
  const cells = [];
  for (let cz = Math.floor(z - D / 2 + 0.01); cz < z + D / 2 - 0.01; cz++) {
    for (let cx = Math.floor(x - W / 2 + 0.01); cx < x + W / 2 - 0.01; cx++) cells.push(w.i(cx, cz));
  }
  t.update = () => {
    for (const i of cells) {
      w.solid[i] = t.gone ? 0 : 1;
      w.tall[i] = t.gone ? 0 : 1;
      w.tops[i] = o.top ?? Infinity;
    }
  };
  t.update();
  w.mover(t, (m, k) => {
    if (!k.gone) m.box(x, y, z, W, h, D, { all: o.tex || 'courtwall', front: 'cracked', back: 'cracked', left: 'cracked', right: 'cracked' }, {});
  });
  return t;
}
