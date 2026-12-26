// One place in the game: its ground, buildings, scenery, people and dangers.
// Places are described in world/places/*.js with the tools in this file.
import { props, tiles, PX } from '../engine/atlas.js';
import { MESH_FLOATS } from '../engine/renderer.js';
import { clamp, lerp, rng } from '../engine/math.js';
import { MeshBuilder } from './mesh.js';
import { BRITTLE, STANDING, GRASS } from './brittle.js';

// ground whose edges stay straight. everything else frays into its neighbor
const NEAT = new Set(['pave', 'planks', 'rust', 'deck', 'grate', 'tilefloor', 'hazard', 'court', 'courtgold', 'carpet', 'dark']);
export const WATER = -0.42;
export const STEP = 0.46; // you walk up this much without jumping
const FLOAT = 0.8; // how deep a swimmer sits in the water
const NOTHING = -Infinity;
const PARTS = ['round', 'decks', 'hooks', 'lamps', 'sources', 'decor']; // what a breakable thing can be made of

export class World {
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.bins = null;
    this.W = def.W;
    this.H = def.H;
    this.outdoors = !!def.outdoors;
    // extra land past the edge, so the view never runs out of world
    this.pad = def.pad || { n: 6, s: 6, w: 6, e: 6 };
    const p = this.pad;
    this.fw = this.W + p.w + p.e;
    this.fh = this.H + p.n + p.s;
    this.heights = new Float32Array((this.fw + 1) * (this.fh + 1));
    this.surface = new Uint8Array(this.fw * this.fh);
    this.solid = new Uint8Array(this.W * this.H); // 1 wall, 2 deep water
    this.tops = new Float32Array(this.W * this.H).fill(Infinity); // how high each wall goes
    this.tall = new Uint8Array(this.W * this.H); // blocks sight
    this.busy = new Uint8Array(this.W * this.H); // for path finding: something stands here
    this.keep = new Uint8Array(this.W * this.H); // no random plants here
    this.mesh = new MeshBuilder(16384);
    this.decor = [];
    this.round = []; // round obstacles { x, z, r, tall, h }
    this.decks = []; // roofs and platforms you can stand on, and walk under
    this.hooks = []; // what the word COME can catch hold of { x, y, z, hang }
    this.drafts = []; // warm air that lifts a glider { x, z, r, top }
    this.lamps = [];
    this.sources = []; // fire, steam, sparks
    this.things = []; // everything you can use: doors, chests, people, signs
    this.spawns = [];
    this.entries = {};
    this.exits = [];
    this.zones = [];
    this.barks = []; // spots where Toggle has something to say
    this.rooms = []; // roofed spaces that open up when you step in
    this.veils = []; // gates and walls that fade while they're between you and the camera
    this.moving = []; // meshes that change: doors, lids, switches
    this.pieces = []; // what can be smashed. js/world/brittle.js says how
    this.grass = new Map(); // what a blade mows down, in 4 x 4 bins
    this.rnd = rng(def.seed || 7);
    this.cliffTile = tiles[def.cliff || 'cliff'];
    this.fill(def.ground || 'dust');
    def.build(this);
    this.finish();
  }

  // ------------------------------------------------------------- lookups
  fi(x, z) {
    return (z + this.pad.n) * this.fw + (x + this.pad.w);
  }

  i(x, z) {
    return z * this.W + x;
  }

  in(x, z) {
    return x >= 0 && z >= 0 && x < this.W && z < this.H;
  }

  corner(x, z) {
    const cx = clamp(x + this.pad.w, 0, this.fw);
    const cz = clamp(z + this.pad.n, 0, this.fh);
    return this.heights[cz * (this.fw + 1) + cx];
  }

  setCorner(x, z, h) {
    const cx = x + this.pad.w;
    const cz = z + this.pad.n;
    if (cx < 0 || cz < 0 || cx > this.fw || cz > this.fh) return;
    this.heights[cz * (this.fw + 1) + cx] = h;
  }

  // height of the ground at any point
  at(x, z) {
    const fx = Math.floor(x);
    const fz = Math.floor(z);
    const tx = x - fx;
    const tz = z - fz;
    const a = lerp(this.corner(fx, fz), this.corner(fx + 1, fz), tx);
    const b = lerp(this.corner(fx, fz + 1), this.corner(fx + 1, fz + 1), tx);
    return lerp(a, b, tz);
  }

  slope(x, z) {
    const h = this.at(x, z);
    return Math.max(Math.abs(this.at(x + 0.4, z) - h), Math.abs(this.at(x, z + 0.4) - h)) / 0.4;
  }

  // ------------------------------------------------------------- what's in the way, and what's underfoot
  // the top of the highest thing that stops someone with their feet at y.
  // NOTHING when the way is clear, Infinity when it can't be climbed.
  // this.blocker is that thing, if it's a round one
  wall(x, z, r, y, swims = false) {
    this.blocker = null;
    if (x - r < 0.2 || z - r < 0.2 || x + r > this.W - 0.2 || z + r > this.H - 0.2) return Infinity;
    const over = y + STEP;
    let top = NOTHING;
    for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) {
      for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
        const i = this.i(cx, cz);
        const s = this.solid[i];
        if (!s || (s === 2 && swims)) continue;
        const high = s === 2 ? WATER : this.tops[i];
        if (high <= over || high <= top) continue;
        const nx = clamp(x, cx, cx + 1);
        const nz = clamp(z, cz, cz + 1);
        if ((x - nx) ** 2 + (z - nz) ** 2 < r * r) top = high;
      }
    }
    for (const o of this.near(x, z)) {
      if (o.gone) continue;
      const d = (x - o.x) ** 2 + (z - o.z) ** 2;
      if (d >= (r + o.r) ** 2) continue;
      const high = this.topOf(o, 0);
      if (high > over && high > top) {
        top = high;
        this.blocker = o;
      }
    }
    for (const d of this.decksNear(x, z)) {
      if (!d.full) continue;
      const nx = clamp(x, d.x - d.w / 2, d.x + d.w / 2);
      const nz = clamp(z, d.z - d.d / 2, d.z + d.d / 2);
      if ((x - nx) ** 2 + (z - nz) ** 2 >= r * r) continue;
      const high = this.deckAt(d, nx, nz);
      if (high !== null && high > over && high > top) {
        top = high;
        this.blocker = null;
      }
    }
    return top;
  }

  // can something with its feet at opt.y (or on the ground) be here
  free(x, z, r, opt = NONE) {
    return this.wall(x, z, r, opt.y ?? this.at(x, z), opt.swims) === NOTHING;
  }

  // height of a round thing, d steps from its middle. rocks have round tops
  topOf(o, d) {
    return o.top - (o.dome ? o.dome * (d / o.r) ** 2 : 0);
  }

  // height of a roof or platform here, or null outside it
  deckAt(d, x, z) {
    const dx = Math.abs(x - d.x) / (d.w / 2);
    const dz = Math.abs(z - d.z) / (d.d / 2);
    if (dx > 1 || dz > 1 || (d.round && dx * dx + dz * dz > 1)) return null;
    if (d.ridge === 'x') return d.y + d.rise * (1 - dz);
    if (d.ridge === 'z') return d.y + d.rise * (1 - dx);
    if (d.ridge === 'south') return d.y + d.rise * (0.5 - (z - d.z) / d.d);
    return d.y;
  }

  // the highest thing you could stand on with your feet at y. what it is: this.under
  floor(x, z, y = 1e9, swims = false) {
    let best = this.at(x, z);
    this.under = null;
    if (swims && this.def.water && best < WATER - FLOAT) best = WATER - FLOAT;
    const over = y + STEP;
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    if (this.in(cx, cz)) {
      const i = this.i(cx, cz);
      const t = this.tops[i];
      if (this.solid[i] === 1 && t <= over && t > best) best = t;
    }
    for (const o of this.near(x, z)) {
      if (o.gone) continue;
      const d = Math.hypot(x - o.x, z - o.z);
      if (d > o.r + 0.18) continue;
      const t = this.topOf(o, Math.min(d, o.r));
      if (t <= over && t > best) {
        best = t;
        this.under = o;
      }
    }
    for (const d of this.decksNear(x, z)) {
      const t = this.deckAt(d, x, z);
      if (t !== null && t <= over && t > best) {
        best = t;
        this.under = d;
      }
    }
    return best;
  }

  deepAt(x, z) {
    return !!this.def.water && this.at(x, z) < WATER - FLOAT;
  }

  // the lowest roof above a head at height y, or Infinity under the open sky
  lid(x, z, y) {
    let best = Infinity;
    for (const d of this.decksNear(x, z)) {
      if (!d.shut) continue;
      const t = this.deckAt(d, x, z);
      if (t !== null && t > y && t < best) best = t;
    }
    return best;
  }

  // a stretch of ground from which something tall would be in the way.
  // give the number it returns to mesh.kind, and that thing fades while you're there
  veil(x, z, w, d, top) {
    const id = 1000 + this.veils.length;
    this.veils.push({ id, x, z, w, d, top });
    return id;
  }

  // under a roof with walls around it
  indoorsAt(x, z, y) {
    return !!this.roomAt(x, z) && this.lid(x, z, y) < Infinity;
  }

  // obstacles are kept in 4 x 4 bins so lookups stay quick
  near(x, z) {
    const k = (z >> 2) * 512 + (x >> 2);
    return this.bins.get(k) || EMPTY;
  }

  decksNear(x, z) {
    return this.deckBins.get((z >> 2) * 512 + (x >> 2)) || EMPTY;
  }

  binDeck(d) {
    for (let bz = Math.floor((d.z - d.d / 2) / 4); bz <= Math.floor((d.z + d.d / 2) / 4); bz++) {
      for (let bx = Math.floor((d.x - d.w / 2) / 4); bx <= Math.floor((d.x + d.w / 2) / 4); bx++) {
        const k = bz * 512 + bx;
        if (!this.deckBins.has(k)) this.deckBins.set(k, []);
        this.deckBins.get(k).push(d);
      }
    }
  }

  dropDeck(d) {
    this.decks = this.decks.filter((k) => k !== d);
    for (const [k, list] of this.deckBins) if (list.includes(d)) this.deckBins.set(k, list.filter((q) => q !== d));
  }

  bin(o) {
    const reach = o.r + 1.2;
    for (let bz = Math.floor((o.z - reach) / 4); bz <= Math.floor((o.z + reach) / 4); bz++) {
      for (let bx = Math.floor((o.x - reach) / 4); bx <= Math.floor((o.x + reach) / 4); bx++) {
        const k = bz * 512 + bx;
        if (!this.bins.has(k)) this.bins.set(k, []);
        this.bins.get(k).push(o);
      }
    }
  }

  // moves something, sliding along whatever is in the way.
  // e.air: it's off the ground, so its height is its own business
  move(e, dx, dz, r = e.r) {
    const opt = e.moveOpt || NONE;
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.22) || 1;
    let hit = false;
    for (let s = 0; s < steps; s++) {
      const mx = dx / steps;
      const mz = dz / steps;
      if (this.canStep(e, e.x + mx, e.z + mz, r, opt)) this.put(e, e.x + mx, e.z + mz, opt);
      else {
        hit = true;
        if (this.canStep(e, e.x + mx, e.z, r, opt)) this.put(e, e.x + mx, e.z, opt);
        else if (this.canStep(e, e.x, e.z + mz, r, opt)) this.put(e, e.x, e.z + mz, opt);
        else {
          // round a corner: try a little to either side
          const l = Math.hypot(mx, mz);
          for (const a of [0.8, -0.8]) {
            const nx = e.x + mx * Math.cos(a) - mz * Math.sin(a);
            const nz = e.z + mx * Math.sin(a) + mz * Math.cos(a);
            if (l > 0.001 && this.canStep(e, nx, nz, r, opt)) {
              this.put(e, nx, nz, opt);
              break;
            }
          }
        }
      }
    }
    return hit;
  }

  // one small step. feet follow the ground, until it drops away under them
  put(e, x, z, opt) {
    e.x = x;
    e.z = z;
    if (e.air) return;
    const f = this.floor(x, z, e.y, opt.swims && opt.floats);
    if (opt.falls && e.y - f > 0.5) {
      e.air = true;
      e.vy = 0;
      e.fellFrom = e.y;
    } else e.y = f;
  }

  // the same rule as canStep, for a whole step between two cells
  walkable(ax, az, bx, bz, length) {
    const a = this.at(ax, az);
    const m = this.at((ax + bx) / 2, (az + bz) / 2);
    const b = this.at(bx, bz);
    const half = length / 2;
    return m - a < half * 1.05 && b - m < half * 1.05 && a - m < half * 2 && m - b < half * 2;
  }

  canStep(e, x, z, r, opt) {
    if (this.wall(x, z, r, e.y, opt.swims) !== NOTHING) {
      // already stuck in something: let it walk out
      return this.wall(e.x, e.z, r, e.y, opt.swims) !== NOTHING && this.deeper(e, x, z);
    }
    const land = this.at(x, z);
    if (e.air) return land < e.y + 0.3;
    const f = this.floor(x, z, e.y, opt.swims && opt.floats);
    const d = Math.hypot(x - e.x, z - e.z) || 1;
    if (f <= land + 0.01 && (land - e.y) / d > 1.15) return false; // too steep to walk up
    return opt.falls || (f - e.y) / d > -2.2 || f - e.y > -0.4;
  }

  deeper(e, x, z) {
    const mid = (v) => Math.abs(v - Math.floor(v) - 0.5);
    const s = this.in(Math.floor(x), Math.floor(z)) ? this.solid[this.i(Math.floor(x), Math.floor(z))] : 1;
    return !s || mid(x) + mid(z) > mid(e.x) + mid(e.z);
  }

  findFree(x, z, r = 0.4) {
    if (this.free(x, z, r)) return { x, z };
    for (let d = 0.5; d < 7; d += 0.5) {
      for (let a = 0; a < 12; a++) {
        const px = x + Math.cos(a * 0.524) * d;
        const pz = z + Math.sin(a * 0.524) * d;
        if (this.free(px, pz, r) && !this.deepAt(px, pz) && Math.abs(this.at(px, pz) - this.at(x, z)) < 1.5) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  // can someone at a see someone at b. ay and by: how high their feet are
  sees(ax, az, bx, bz, ay, by) {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(d / 0.3);
    const ha = (ay ?? this.at(ax, az)) + 1.3;
    const hb = (by ?? this.at(bx, bz)) + 1.1;
    let side = this.roofSide(ax, az, ha);
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const line = ha + (hb - ha) * t;
      // a roof hides whoever is under it from whoever is on it
      const now = this.roofSide(x, z, line);
      if (now === -2 || (now && side && now !== side)) return false;
      side = now;
      if (k === n) break;
      const cx = Math.floor(x);
      const cz = Math.floor(z);
      if (this.in(cx, cz) && this.tall[this.i(cx, cz)] && this.tops[this.i(cx, cz)] > line) return false;
      if (this.at(x, z) > line + 0.2) return false;
      for (const o of this.near(x, z)) {
        if (o.tall && !o.gone && o.top > line && (x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r * 0.8) return false;
      }
    }
    return true;
  }

  // 1 above a roof, -1 under it, -2 inside something solid, 0 where there is nothing
  roofSide(x, z, y) {
    for (const d of this.decksNear(x, z)) {
      const t = this.deckAt(d, x, z);
      if (t !== null) return y > t ? 1 : d.full ? -2 : -1;
    }
    return 0;
  }

  // walks around walls: returns the next point to head for
  path(ax, az, bx, bz, limit = 900) {
    const sx = Math.floor(ax);
    const sz = Math.floor(az);
    const gx = Math.floor(bx);
    const gz = Math.floor(bz);
    if (!this.in(sx, sz) || !this.in(gx, gz)) return null;
    const start = this.i(sx, sz);
    const goal = this.i(gx, gz);
    if (start === goal) return [{ x: bx, z: bz }];
    const cost = new Map([[start, 0]]);
    const from = new Map();
    const open = [[0, start]];
    let looked = 0;
    let best = start;
    let bestD = 1e9;
    while (open.length && looked++ < limit) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
      const [, c] = open[k];
      open[k] = open[open.length - 1];
      open.pop();
      if (c === goal) {
        best = c;
        break;
      }
      const x = c % this.W;
      const z = (c - x) / this.W;
      const left = Math.hypot(x - gx, z - gz);
      if (left < bestD) {
        bestD = left;
        best = c;
      }
      for (const [dx, dz, w] of STEPS) {
        const nx = x + dx;
        const nz = z + dz;
        if (!this.in(nx, nz)) continue;
        const n = this.i(nx, nz);
        if (n !== goal && this.blocked(nx, nz)) continue;
        if (dx && dz && (this.blocked(x + dx, z) || this.blocked(x, z + dz))) continue;
        if (!this.walkable(x + 0.5, z + 0.5, nx + 0.5, nz + 0.5, w)) continue;
        const g = cost.get(c) + w;
        if (cost.has(n) && cost.get(n) <= g) continue;
        cost.set(n, g);
        from.set(n, c);
        open.push([g + Math.hypot(nx - gx, nz - gz) * 1.05, n]);
      }
    }
    const way = [];
    let c = best;
    while (c !== start && c !== undefined) {
      const x = c % this.W;
      way.push({ x: x + 0.5, z: (c - x) / this.W + 0.5 });
      c = from.get(c);
    }
    way.reverse();
    if (best === goal && way.length) way[way.length - 1] = { x: bx, z: bz };
    return way;
  }

  blocked(x, z) {
    const i = this.i(x, z);
    return this.solid[i] > 0 || this.busy[i] > 0;
  }

  zoneAt(x, z) {
    for (const q of this.zones) {
      if (x >= q.x && z >= q.z && x < q.x + q.w && z < q.z + q.d) return q;
    }
    return null;
  }

  roomAt(x, z) {
    for (const q of this.rooms) {
      if (x > q.x && z > q.z && x < q.x + q.w && z < q.z + q.d) return q;
    }
    return null;
  }

  // ------------------------------------------------------------- shaping the land
  fill(name) {
    this.surface.fill(tiles[name]);
  }

  // paint a rectangle of ground
  rect(x, z, w, d, name, h) {
    for (let cz = z; cz < z + d; cz++) {
      for (let cx = x; cx < x + w; cx++) this.paint(cx, cz, name);
    }
    if (h === undefined) return;
    for (let cz = z; cz <= z + d; cz++) {
      for (let cx = x; cx <= x + w; cx++) this.setCorner(cx, cz, h);
    }
  }

  paint(x, z, name) {
    const p = this.pad;
    if (x < -p.w || z < -p.n || x >= this.W + p.e || z >= this.H + p.s) return;
    this.surface[this.fi(x, z)] = tiles[name];
  }

  surfaceAt(x, z) {
    return this.surface[this.fi(Math.floor(x), Math.floor(z))];
  }

  // a round patch
  patch(x, z, r, name) {
    for (let cz = Math.floor(z - r); cz <= z + r; cz++) {
      for (let cx = Math.floor(x - r); cx <= x + r; cx++) {
        if (Math.hypot(cx + 0.5 - x, cz + 0.5 - z) < r - this.rnd() * 0.9) this.paint(cx, cz, name);
      }
    }
  }

  // raise (or sink) the land in a smooth mound. flat: how much of the top is level
  hill(x, z, r, h, flat = 0.3, squash = 1) {
    for (let cz = Math.floor(z - r); cz <= z + r + 1; cz++) {
      for (let cx = Math.floor(x - r / squash); cx <= x + r / squash + 1; cx++) {
        const d = Math.hypot((cx - x) * squash, cz - z) / r;
        if (d >= 1) continue;
        const t = clamp((1 - d) / (1 - flat), 0, 1);
        this.setCorner(cx, cz, this.corner(cx, cz) + h * t * t * (3 - 2 * t));
      }
    }
  }

  // level the land toward one height
  level(x, z, r, h, soft = 0.45) {
    for (let cz = Math.floor(z - r); cz <= z + r + 1; cz++) {
      for (let cx = Math.floor(x - r); cx <= x + r + 1; cx++) {
        const d = Math.hypot(cx - x, cz - z) / r;
        if (d >= 1) continue;
        const t = clamp((1 - d) / soft, 0, 1);
        this.setCorner(cx, cz, lerp(this.corner(cx, cz), h, t * t * (3 - 2 * t)));
      }
    }
  }

  // a road through points [x, z], smoothing the land under it
  road(points, width, name = 'road', smoothing = 0.8) {
    for (let k = 0; k < points.length - 1; k++) {
      const [ax, az] = points[k];
      const [bx, bz] = points[k + 1];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      const ha = this.at(ax, az);
      const hb = this.at(bx, bz);
      for (let s = 0; s <= n; s++) {
        const t = s / n;
        const x = lerp(ax, bx, t);
        const z = lerp(az, bz, t);
        const r = width / 2;
        if (smoothing) this.level(x, z, r + 2.6, lerp(ha, hb, t), 1 / smoothing);
        for (let cz = Math.floor(z - r - 1); cz <= z + r + 1; cz++) {
          for (let cx = Math.floor(x - r - 1); cx <= x + r + 1; cx++) {
            const d = Math.hypot(cx + 0.5 - x, cz + 0.5 - z);
            if (d < r + 0.8 && this.in(cx, cz)) this.keep[this.i(cx, cz)] = 1;
            if (d < r) this.paint(cx, cz, name);
          }
        }
      }
    }
  }

  clear(x, z, r) {
    for (let cz = Math.floor(z - r); cz <= z + r; cz++) {
      for (let cx = Math.floor(x - r); cx <= x + r; cx++) {
        if (this.in(cx, cz) && Math.hypot(cx + 0.5 - x, cz + 0.5 - z) < r) this.keep[this.i(cx, cz)] = 1;
      }
    }
  }

  // ------------------------------------------------------------- putting things down
  // top: how high it goes. leave it out and it can't be climbed
  wallCells(x, z, w, d, tall = true, top = Infinity) {
    for (let cz = Math.floor(z); cz < z + d; cz++) {
      for (let cx = Math.floor(x); cx < x + w; cx++) {
        if (!this.in(cx, cz)) continue;
        this.solid[this.i(cx, cz)] = 1;
        this.tops[this.i(cx, cz)] = top;
        if (tall) this.tall[this.i(cx, cz)] = 1;
        this.keep[this.i(cx, cz)] = 1;
      }
    }
  }

  sprite(name, x, z, o = {}) {
    if (!this.making && STANDING[name] && this.in(Math.floor(x), Math.floor(z))) {
      let d;
      const f = props[name];
      const high = f ? (-f.top / PX) * (o.s || 1) * 0.9 : 1;
      this.piece(STANDING[name], x, z, { r: Math.max(0.3, o.r || 0), h: high, up: o.y || 0, frame: name }, () => (d = this.sprite(name, x, z, o)));
      return d;
    }
    const d = { frame: name, x, z, s: 1, ...o };
    this.decor.push(d);
    if (GRASS.has(name)) this.sow(d);
    if (o.r) {
      const f = props[name];
      const h = f ? (-f.top / PX) * d.s * (name.includes('tree') ? 0.8 : 0.9) : 2;
      const b = this.block(x, z, o.r, o.tall ?? o.r > 0.45, o.high ?? o.h ?? h);
      if (/^(rock|stone)/.test(name)) b.dome = h * 0.3;
      if (/^(tree|cherry)/.test(name)) b.leaves = name.startsWith('cherry') ? [1, 0.62, 0.74] : [0.85, 0.3, 0.38];
    }
    return d;
  }

  sow(d) {
    const k = (Math.floor(d.z) >> 2) * 512 + (Math.floor(d.x) >> 2);
    if (!this.grass.has(k)) this.grass.set(k, []);
    this.grass.get(k).push(d);
  }

  // no grass under something you've just put down
  weed(x, z, r) {
    const under = (d) => (GRASS.has(d.frame) || d.frame === 'leaves') && Math.hypot(d.x - x, d.z - z) < r;
    this.decor = this.decor.filter((d) => !under(d));
    for (const [k, list] of this.grass) if (list.some(under)) this.grass.set(k, list.filter((d) => !under(d)));
  }

  // put down after everything else, so that nothing that grows has to move
  clutter(fn) {
    const n = this.pieces.length;
    fn();
    for (const p of this.pieces.slice(n)) {
      p.late = true;
      this.weed(p.x, p.z, p.r + 0.25);
    }
  }

  // ------------------------------------------------------------- things you can smash
  // make() builds it the usual way. whatever that adds to the world is remembered,
  // and goes when it breaks. o: r how wide, h how high, on: the piece it stands on
  piece(kind, x, z, o, make) {
    const from = PARTS.map((k) => this[k].length);
    const first = this.mesh.i.length;
    const within = this.making; // a piece inside a piece is all one
    this.making = true;
    make();
    this.making = within;
    if (within) return null;
    const p = { kind, rule: BRITTLE[kind], x, z, y: this.at(x, z), r: 0.5, h: 0.9, hurt: 0, gone: false, ...o };
    PARTS.forEach((k, j) => (p[k] = this[k].slice(from[j])));
    p.mesh = [first, this.mesh.i.length];
    for (const b of p.round) b.piece = p;
    this.pieces.push(p);
    return p;
  }

  // nothing of it is in the way any more
  takeAway(p) {
    p.gone = true;
    for (const b of p.round) b.gone = true;
    for (const d of p.decks) this.dropDeck(d);
    for (const k of [...p.hooks, ...p.lamps, ...p.sources]) k.gone = true;
    this.recount(p);
  }

  putBack(p) {
    p.gone = false;
    p.hurt = 0;
    p.lit = 0;
    for (const b of p.round) b.gone = false;
    for (const d of p.decks) {
      this.decks.push(d);
      this.binDeck(d);
    }
    for (const k of [...p.hooks, ...p.lamps, ...p.sources]) k.gone = false;
    this.recount(p);
  }

  // path finding: what still stands where it was
  recount(p) {
    const still = new Set();
    for (const o of p.round) {
      for (let z = Math.floor(o.z - o.r - 0.1); z <= o.z + o.r + 0.1; z++) {
        for (let x = Math.floor(o.x - o.r - 0.1); x <= o.x + o.r + 0.1; x++) {
          if (!this.in(x, z)) continue;
          this.busy[this.i(x, z)] = 0;
          for (const q of this.near(x + 0.5, z + 0.5)) if (!q.gone && !q.roams) still.add(q);
        }
      }
    }
    for (const q of still) this.occupy(q);
  }

  // an invisible round obstacle, h high. you can jump over it, climb it and stand on it
  block(x, z, r, tall = false, h = tall ? 3 : 1, o = {}) {
    const b = { x, z, r, tall, h, ...o };
    this.round.push(b);
    if (this.bins) {
      b.top = this.at(x, z) + h;
      this.bin(b);
    }
    return b;
  }

  // a roof or platform, x and z are its middle. ridge: which way a pointed roof runs
  // shut: it's the lid of a room. full: solid all the way down. bounce: cloth throws you back up
  deck(x, y, z, w, d, o = {}) {
    const k = { x, y, z, w, d, rise: 0, ...o };
    this.decks.push(k);
    if (this.deckBins) this.binDeck(k);
    return k;
  }

  lamp(x, y, z, color, rad = 6, i = 1.1, o = {}) {
    const l = { x, y: y + this.at(x, z), z, r: color[0], g: color[1], b: color[2], rad, i, base: i, ...o };
    this.lamps.push(l);
    return l;
  }

  box(x, y, z, w, h, d, tex, o = {}) {
    this.mesh.box(x, y + (o.abs ? 0 : this.at(x, z)), z, w, h, d, tex, o);
    if (o.solid) this.solidBox(x, z, w, d, h > 1.2, y + h);
  }

  // furniture rarely lines up with the grid, so it blocks as a row of circles
  solidBox(x, z, w, d, tall, h) {
    const r = Math.min(w, d) / 2;
    const long = Math.max(w, d) - r * 2;
    const n = Math.max(1, Math.ceil(long / (r * 1.1)) + 1);
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0 : k / (n - 1) - 0.5;
      this.block(x + (w > d ? t * long : 0), z + (w > d ? 0 : t * long), r, tall, h);
    }
  }

  // something you can walk up to and use
  thing(o) {
    const t = { r: 1.5, ...o };
    this.things.push(t);
    return t;
  }

  // a piece that can change its look while you play. draw(mesh, thing) rebuilds it
  mover(o, draw) {
    this.moving.push({ o, draw });
    return o;
  }

  buildMoving() {
    const m = new MeshBuilder(2048);
    for (const { o, draw } of this.moving) draw(m, o);
    return m.done();
  }

  // ------------------------------------------------------------- scattered plants
  // list: [sprite, weight, block radius]. where: test on (x, z)
  scatter(list, count, where, spread = 1.6) {
    const total = list.reduce((s, l) => s + l[1], 0);
    const placed = [];
    for (let k = 0; k < count * 4 && placed.length < count; k++) {
      const x = this.rnd() * (this.W + this.pad.w + this.pad.e) - this.pad.w;
      const z = this.rnd() * (this.H + this.pad.n + this.pad.s) - this.pad.n;
      const inside = this.in(Math.floor(x), Math.floor(z));
      if (inside && this.keep[this.i(Math.floor(x), Math.floor(z))]) continue;
      if (!where(x, z, inside)) continue;
      let t = this.rnd() * total;
      const pick = list.find((l) => (t -= l[1]) < 0) || list[0];
      const [name, , r = 0, o = {}] = pick;
      if (r && placed.some((p) => Math.hypot(p.x - x, p.z - z) < spread + r)) continue;
      const flip = this.rnd() < 0.5;
      const s = (o.s || 1) * (0.88 + this.rnd() * 0.28);
      this.sprite(name, x, z, { ...o, r: inside ? r : 0, tall: r > 0.3, flip, s });
      placed.push({ x, z });
    }
  }

  // ------------------------------------------------------------- finishing touches
  // tells path finding that somebody or something stands here
  occupy(o) {
    for (let z = Math.floor(o.z - o.r - 0.1); z <= o.z + o.r + 0.1; z++) {
      for (let x = Math.floor(o.x - o.r - 0.1); x <= o.x + o.r + 0.1; x++) {
        if (!this.in(x, z)) continue;
        if (Math.hypot(x + 0.5 - o.x, z + 0.5 - o.z) < o.r + 0.42) this.busy[this.i(x, z)] = 1;
      }
    }
  }

  // the same for tents and other solid shapes
  fillCells(d) {
    for (let z = Math.floor(d.z - d.d / 2); z < d.z + d.d / 2; z++) {
      for (let x = Math.floor(d.x - d.w / 2); x < d.x + d.w / 2; x++) {
        if (!this.in(x, z)) continue;
        this.busy[this.i(x, z)] = 1;
        this.keep[this.i(x, z)] = 1;
      }
    }
  }

  finish() {
    this.bins = new Map();
    this.deckBins = new Map();
    for (const o of this.round) {
      o.top = this.at(o.x, o.z) + o.h;
      this.bin(o);
    }
    for (const d of this.decks) this.binDeck(d);
    // everything knows how high it sits. high: on top of whatever is there
    for (const t of this.things) {
      if (t.high) t.y = this.floor(t.x, t.z) + (t.lift || 0);
      else t.y ??= this.at(t.x, t.z);
    }
    // deep water stops you, wading is fine
    if (this.def.water) {
      for (let z = 0; z < this.H; z++) {
        for (let x = 0; x < this.W; x++) {
          if (this.at(x + 0.5, z + 0.5) < WATER - 0.55 && !this.solid[this.i(x, z)]) this.solid[this.i(x, z)] = 2;
        }
      }
    }
    for (const p of this.pieces) p.y = this.at(p.x, p.z) + (p.up || 0);
    for (const o of this.round) this.occupy(o);
    for (const d of this.decks) if (d.full) this.fillCells(d);
    this.makeMap();
    this.groundMesh = this.makeGround();
    this.builtMesh = this.mesh.done();
    this.mesh = null;
  }

  // the small picture the ground shader reads: what is where, and which edges fray
  makeMap() {
    const { fw, fh } = this;
    const names = Object.keys(tiles);
    const neat = new Uint8Array(names.length);
    names.forEach((n, i) => (neat[i] = NEAT.has(n) ? 1 : 0));
    const data = new Uint8Array(fw * fh * 4);
    for (let z = 0; z < fh; z++) {
      for (let x = 0; x < fw; x++) {
        const i = z * fw + x;
        let loose = 1;
        for (let dz = -1; dz <= 1 && loose; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = clamp(x + dx, 0, fw - 1);
            const nz = clamp(z + dz, 0, fh - 1);
            if (neat[this.surface[nz * fw + nx]]) loose = 0;
          }
        }
        data[i * 4] = this.surface[i];
        data[i * 4 + 1] = loose * 255;
        data[i * 4 + 3] = 255;
      }
    }
    this.map = { x: -this.pad.w, z: -this.pad.n, w: fw, h: fh, data };
  }

  makeGround() {
    const { fw, fh, pad } = this;
    const across = fw + 1;
    const wet = this.def.water;
    let quads = 0;
    if (wet) {
      for (let z = 0; z < fh; z++) for (let x = 0; x < fw; x++) if (this.lowest(x, z) < WATER) quads++;
    }
    const corners = across * (fh + 1);
    const verts = new Float32Array((corners + quads * 4) * MESH_FLOATS);
    const idx = new Uint32Array((fw * fh + quads) * 6);
    const H = this.heights;
    const h = (x, z) => H[clamp(z, 0, fh) * across + clamp(x, 0, fw)];
    let k = 0;
    for (let z = 0; z <= fh; z++) {
      for (let x = 0; x <= fw; x++) {
        const y = h(x, z);
        const gx = (h(x + 1, z) - h(x - 1, z)) / 2;
        const gz = (h(x, z + 1) - h(x, z - 1)) / 2;
        const l = Math.hypot(gx, 1, gz);
        const round = (h(x + 1, z) + h(x - 1, z) + h(x, z + 1) + h(x, z - 1)) / 4 - y;
        verts[k++] = x - pad.w;
        verts[k++] = y;
        verts[k++] = z - pad.n;
        verts[k++] = -gx / l;
        verts[k++] = 1 / l;
        verts[k++] = -gz / l;
        k += 3;
        verts[k++] = clamp(1 - round * 0.5 - this.wallShade(x, z), 0.5, 1);
        verts[k++] = 1;
      }
    }
    let n = 0;
    for (let z = 0; z < fh; z++) {
      for (let x = 0; x < fw; x++) {
        const a = z * across + x;
        const flip = Math.abs(H[a] - H[a + across + 1]) > Math.abs(H[a + 1] - H[a + across]);
        const q = flip
          ? [a, a + across, a + 1, a + 1, a + across, a + across + 1]
          : [a, a + across, a + across + 1, a, a + across + 1, a + 1];
        idx.set(q, n);
        n += 6;
      }
    }
    if (wet) {
      let v = corners;
      for (let z = 0; z < fh; z++) {
        for (let x = 0; x < fw; x++) {
          if (this.lowest(x, z) >= WATER) continue;
          for (const [dx, dz] of CORNERS) {
            const depth = clamp((WATER - h(x + dx, z + dz)) / 1.1, 0, 1);
            verts.set([x + dx - pad.w, WATER, z + dz - pad.n, 0, 1, 0, 0, 0, 0, depth, 2], v * MESH_FLOATS);
            v++;
          }
          idx.set([v - 4, v - 3, v - 2, v - 4, v - 2, v - 1], n);
          n += 6;
        }
      }
    }
    return { verts, idx };
  }

  lowest(x, z) {
    const a = this.fw + 1;
    const H = this.heights;
    return Math.min(H[z * a + x], H[z * a + x + 1], H[(z + 1) * a + x], H[(z + 1) * a + x + 1]);
  }

  // floors get a little darker where they meet a wall
  wallShade(fx, fz) {
    const x = fx - this.pad.w;
    const z = fz - this.pad.n;
    let near = 0;
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      if (this.in(x + dx, z + dz) && this.tall[this.i(x + dx, z + dz)]) near++;
    }
    return near ? 0.1 + near * 0.05 : 0;
  }

  drawStill(batch) {
    for (const d of this.decor) {
      const f = props[d.frame];
      if (!f) throw new Error(`No picture called ${d.frame}`);
      d.slot = batch.n;
      batch.push(f, d.x, this.at(d.x, d.z) + (d.y || 0), d.z, d);
    }
  }
}

const EMPTY = [];
const NONE = {};
const CORNERS = [[0, 1], [1, 1], [1, 0], [0, 0]];
const D = Math.SQRT2;
const STEPS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, D], [1, -1, D], [-1, 1, D], [-1, -1, D],
];
