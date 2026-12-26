// Pieces for a city on a mountain: lacquered halls, turned-up roofs, great stairs,
// gates, and lanterns on strings that the word COME can catch hold of.
import * as K from './kit.js';

export const GLOW = [1, 0.5, 0.28];

// ------------------------------------------------------------- roofs
// a tiled roof with gold along its edges. you can stand on it
export function eaves(w, x, y, z, W, D, rise, o = {}) {
  const m = w.mesh;
  const over = o.over ?? 0.8;
  const tile = o.tile || 'redroof';
  m.box(x, y - 0.05, z, W + over * 1.85, 0.2, D + over * 1.85, 'goldtrim', {});
  m.gable(x, y + 0.14, z, W, D, rise, tile, o.wall || 'lacquer', o.axis || 'x', over);
  const along = (o.axis || 'x') === 'x';
  if (along) m.box(x, y + 0.08 + rise, z, W + over * 2, 0.22, 0.34, 'goldtrim', {});
  else m.box(x, y + 0.08 + rise, z, 0.34, 0.22, D + over * 2, 'goldtrim', {});
  for (const s of [-1, 1]) {
    if (along) m.box(x + s * (W / 2 + over + 0.1), y + rise, z, 0.46, 0.66, 0.4, 'goldtrim', { tilt: s * -0.5 });
    else m.box(x, y + rise, z + s * (D / 2 + over + 0.1), 0.4, 0.66, 0.46, 'goldtrim', {});
  }
  return w.deck(x, y + 0.08, z, W + over * 2, D + over * 2, { rise: rise + 0.1, ridge: o.axis || 'x', shut: !!o.shut });
}

// ------------------------------------------------------------- buildings
// one storey of a closed building: walls you can climb, a roof you can stand on
export function tier(w, x, z, W, D, y, h, rise, o = {}) {
  const cx = x + W / 2;
  const cz = z + D / 2;
  w.mesh.box(cx, y, cz, W, h, D, { all: o.wall || 'lacquer', front: o.front || 'lacquerwin' }, {});
  for (let j = z; j < z + D; j++) {
    for (let i = x; i < x + W; i++) {
      if (!w.in(i, j)) continue;
      const k = w.i(i, j);
      w.solid[k] = 1;
      w.tall[k] = 1;
      w.tops[k] = y + h;
      w.keep[k] = 1;
    }
  }
  eaves(w, cx, y + h, cz, W, D, rise, o);
  return y + h;
}

// a closed house. two: a smaller storey on top
export function home(w, x, z, W, D, o = {}) {
  const y = o.y ?? w.at(x + W / 2, z + D / 2);
  const h = o.h || 2.7;
  tier(w, x, z, W, D, y, h, o.rise || 1.4, o);
  if (o.two) {
    const a = Math.floor(W * 0.2);
    tier(w, x + a, z + 1, W - a * 2, D - 2, y + h + 0.5, 2.3, 1.4, o);
  }
  if (!o.dark) w.lamp(x + W / 2, h * 0.6, z + D + 0.9, GLOW, 6.5, 1);
  return y + h;
}

// a house you can walk into
export function hall(w, x, z, W, D, o = {}) {
  const y = o.y ?? w.at(x + W / 2, z + D / 2);
  const h = o.h || 2.8;
  const hs = K.house(w, x, z, W, D, {
    y, h, wall: o.wall || 'lacquer', front: o.front || 'lacquerwin', roof: 'none', floor: o.floor || 'planks',
    windows: [], glow: o.glow || K.WARM, ...o,
  });
  w.mesh.kind = hs.id;
  eaves(w, x + W / 2, y + h, z + D / 2, W - 0.3, D - 0.3, o.rise || 1.7, { ...o, shut: true });
  w.mesh.kind = 0;
  return hs;
}

// ------------------------------------------------------------- stairs and terraces
// steps from (z0, y0) in the south up to (z1, y1) in the north
export function flight(w, x, z0, z1, y0, y1, half, o = {}) {
  for (let z = Math.floor(z1); z <= Math.ceil(z0); z++) {
    const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1)));
    for (let i = Math.floor(x - half - 1); i <= Math.ceil(x + half + 1); i++) w.setCorner(i, z, y0 + (y1 - y0) * t);
  }
  const n = Math.max(1, Math.round((y1 - y0) / 0.32));
  const deep = (z0 - z1) / n;
  for (let k = 0; k < n; k++) {
    const top = y0 + ((k + 0.72) * (y1 - y0)) / n;
    w.mesh.box(x, y0 - 0.4, z0 - (k + 0.5) * deep, half * 2, top - y0 + 0.4, deep + 0.02, 'stairstone', {});
  }
  if (o.bare) return;
  // a low wall on either side
  for (const s of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const z = z0 - (k + 0.5) * deep;
      const y = y0 + ((k + 0.5) * (y1 - y0)) / n;
      w.mesh.box(x + s * (half + 0.3), y0 - 0.4, z, 0.6, y - y0 + 1.25, deep + 0.02, { all: 'lacquer', top: 'goldtrim' }, {});
      if (k % 2 === 0) w.block(x + s * (half + 0.3), z, 0.36, false, 0.85);
    }
  }
  w.clear(x, (z0 + z1) / 2, half + 2);
}

// a gate you walk under, or over
export function arch(w, x, z, half, h, o = {}) {
  const y = o.y ?? w.at(x, z);
  const m = w.mesh;
  for (const s of [-1, 1]) {
    m.tube(x + s * half, y - 0.2, z, 0.36, h, 'lacquer', 'goldtrim', 10, 0.86);
    w.block(x + s * half, z, 0.4, true, h);
  }
  m.kind = w.veil(x - half - 4, z - 12.5, half * 2 + 8, 11.9, y + h - 2);
  m.box(x, y + h - 0.35, z, half * 2 + 2.6, 0.5, 0.7, { all: 'lacquer', top: 'redroof' }, {});
  m.box(x, y + h + 0.15, z, half * 2 + 3.4, 0.22, 0.9, 'goldtrim', {});
  m.box(x, y + h - 1.45, z, half * 2 + 0.6, 0.34, 0.4, 'lacquer', {});
  m.kind = 0;
  w.deck(x, y + h + 0.37, z, half * 2 + 3.4, 1);
}

// a straight wall along x or z, h high, that you can climb and run along
export function wall(w, x, z, W, D, h, o = {}) {
  const y = o.y ?? w.at(x + W / 2, z + D / 2);
  w.mesh.kind = w.veil(x, z - 5, W, 4.9, y + h - 1.2);
  w.mesh.box(x + W / 2, y - 0.4, z + D / 2, W, h + 0.4, D, { all: o.tex || 'stonewall', top: 'goldtrim' }, {});
  w.mesh.kind = 0;
  w.wallCells(x, z, W, D, true, y + h);
}

// ------------------------------------------------------------- lanterns
// a string of them from one height to another. each is something to swing from
export function lanterns(w, x0, z0, y0, x1, z1, y1, n, sag = 0.9) {
  for (let k = 0; k < n; k++) {
    const t = n === 1 ? 0.5 : k / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    const y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag;
    const big = k % 2 === 0;
    const low = y - w.at(x, z) - (big ? 1.5 : 1.05);
    // shoot one down, and it lands on whoever is under it
    w.piece('lantern', x, z, { r: 0.35, h: big ? 1.5 : 1, up: low, frame: big ? 'lanternred' : 'lanternsmall' }, () => {
      w.sprite(big ? 'lanternred' : 'lanternsmall', x, z, { y: low, s: 0.9, em: 0.45 });
      w.hooks.push({ x, y, z, hang: true });
      if (big) w.lamp(x, y - w.at(x, z) - 0.8, z + 0.3, GLOW, 5.5, 0.85);
    });
  }
}

// a stone lantern on the ground
export function stoneLamp(w, x, z) {
  const y = w.at(x, z);
  const m = w.mesh;
  w.piece('stonelamp', x, z, { r: 0.42, h: 1.66 }, () => {
    m.box(x, y, z, 0.7, 0.24, 0.7, 'stoneplain', {});
    m.box(x, y + 0.24, z, 0.26, 0.76, 0.26, 'stoneplain', {});
    m.box(x, y + 1, z, 0.54, 0.46, 0.54, 'glowwarm', {});
    m.box(x, y + 1.46, z, 0.9, 0.2, 0.9, 'stoneplain', {});
    w.block(x, z, 0.36, false, 1.66);
    w.hooks.push({ x, y: y + 1.66, z });
    w.lamp(x, 1.4, z + 0.5, GLOW, 5, 0.9);
  });
}

// a market stall under a striped cloth. good to eat at, better to bounce on
export function stall(w, x, z, W = 3, o = {}) {
  const y = w.at(x, z);
  const m = w.mesh;
  const tint = o.cloth === 'tentsilk' ? [0.72, 0.5, 0.86] : [0.95, 0.42, 0.42];
  w.piece('stall', x, z, { W: W + 0.3, D: 0.9, r: W / 2, h: 2.4, tint }, () => {
    m.box(x, y, z, W, 0.92, 0.9, { all: o.wood || 'lacquer', top: 'counter' }, {});
    w.solidBox(x, z, W, 0.9, false, 0.92);
    m.slope(x, y, z - 0.2, W + 0.6, 2.2, 2, 2.6, o.cloth || 'awning');
    w.deck(x, y + 2.3, z - 0.2, W + 0.6, 2.2, { rise: 0.6, ridge: 'south', bounce: 1 });
    for (const s of [-1, 1]) m.box(x + s * (W / 2 + 0.1), y, z + 0.7, 0.12, 2, 0.12, 'beam', {});
  });
}
