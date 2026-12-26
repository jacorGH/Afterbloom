// Builds walls, furniture and ruins out of simple textured shapes.
import { tiles } from '../engine/atlas.js';
import { MESH_FLOATS } from '../engine/renderer.js';

// textures that show one whole object, so one copy fills each face
const WHOLE = new Set(
  `crate cratetop chest chestopen locker lockeropen screen screenoff books bedtop podfront
   podopen doorsteel doorwood doorcourt stove benchtop counter generator breakeron breakeroff
   barrel barrelred tablet notice glowwarm glowteal glowred cube cubeplain`.split(/\s+/),
);

export class MeshBuilder {
  constructor(room = 4096) {
    this.v = new Float32Array(room * MESH_FLOATS);
    this.i = [];
    this.n = 0;
    this.kind = 0; // roofs get 10 or more: they fade when you step inside
  }

  grow() {
    if ((this.n + 8) * MESH_FLOATS <= this.v.length) return;
    const bigger = new Float32Array(this.v.length * 2);
    bigger.set(this.v);
    this.v = bigger;
  }

  vert(x, y, z, nx, ny, nz, u, v, tile, shade) {
    let k = this.n * MESH_FLOATS;
    const V = this.v;
    V[k++] = x;
    V[k++] = y;
    V[k++] = z;
    V[k++] = nx;
    V[k++] = ny;
    V[k++] = nz;
    V[k++] = u;
    V[k++] = v;
    V[k++] = tile;
    V[k++] = shade;
    V[k++] = this.kind;
    return this.n++;
  }

  // four corners: bottom left, bottom right, top right, top left
  quad(p, name, w, h, dark = 0.72, lift = 0, along = 0) {
    this.grow();
    const [a, b, , d] = p;
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const whole = WHOLE.has(name);
    const id = tiles[name] ?? 0;
    const e = 0.002;
    const u0 = whole ? e : along / 2;
    const u1 = whole ? 1 - e : (along + w) / 2;
    // walls line their pattern up with the floor, so pieces of one wall match
    const v0 = whole ? 1 - e : 1 - e - lift / 2;
    const v1 = whole ? e : 1 - (h + lift) / 2;
    const s = this.n;
    this.vert(...p[0], nx, ny, nz, u0, v0, id, dark);
    this.vert(...p[1], nx, ny, nz, u1, v0, id, dark);
    this.vert(...p[2], nx, ny, nz, u1, v1, id, 1);
    this.vert(...p[3], nx, ny, nz, u0, v1, id, 1);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }

  // tex: one name for all sides, or { all, front, back, left, right, top }
  // o: turn (radians), tilt (radians), lift (pattern offset), noTop
  box(x, y, z, w, h, d, tex, o = {}) {
    const t = typeof tex === 'string' ? { all: tex } : tex;
    const cs = Math.cos(o.turn || 0);
    const sn = Math.sin(o.turn || 0);
    const ct = Math.cos(o.tilt || 0);
    const st = Math.sin(o.tilt || 0);
    const at = (dx, dy, dz) => {
      const ex = dx * ct - dy * st;
      const ey = dx * st + dy * ct;
      return [x + ex * cs + dz * sn, y + ey, z - ex * sn + dz * cs];
    };
    const a = w / 2;
    const c = d / 2;
    const f = [at(-a, 0, c), at(a, 0, c), at(a, h, c), at(-a, h, c)];
    const b = [at(a, 0, -c), at(-a, 0, -c), at(-a, h, -c), at(a, h, -c)];
    const k = o.dark ?? 0.66;
    const lift = o.lift || 0;
    const front = t.front ?? t.all;
    const back = t.back ?? t.all;
    const left = t.left ?? t.side ?? t.all;
    const right = t.right ?? t.side ?? t.all;
    const top = t.top ?? t.all;
    if (front) this.quad(f, front, w, h, k, lift);
    if (back) this.quad(b, back, w, h, k, lift);
    if (left) this.quad([b[1], f[0], f[3], b[2]], left, d, h, k, lift);
    if (right) this.quad([f[1], b[0], b[3], f[2]], right, d, h, k, lift);
    if (top && !o.noTop) this.quad([f[3], f[2], b[3], b[2]], top, w, d, 1);
    if (o.tilt) this.quad([b[1], b[0], f[1], f[0]], t.all || top, w, d, 0.5);
  }

  // a ridge roof. axis x: the ridge runs left to right
  gable(x, y, z, w, d, h, name, end, axis = 'x', over = 0.35) {
    const a = w / 2 + over;
    const c = d / 2 + over;
    const e = 0.12;
    if (axis === 'x') {
      const s = Math.hypot(c, h);
      this.quad([[x - a, y - e, z + c], [x + a, y - e, z + c], [x + a, y + h, z], [x - a, y + h, z]], name, a * 2, s, 0.94);
      this.quad([[x + a, y - e, z - c], [x - a, y - e, z - c], [x - a, y + h, z], [x + a, y + h, z]], name, a * 2, s, 0.94);
      for (const k of [-1, 1]) {
        const ex = x + (k * w) / 2;
        this.tri([ex, y, z + (k * d) / 2], [ex, y, z - (k * d) / 2], [ex, y + h * 0.96, z], end, d, h);
      }
    } else {
      const s = Math.hypot(a, h);
      this.quad([[x + a, y - e, z + c], [x + a, y - e, z - c], [x, y + h, z - c], [x, y + h, z + c]], name, c * 2, s, 0.94);
      this.quad([[x - a, y - e, z - c], [x - a, y - e, z + c], [x, y + h, z + c], [x, y + h, z - c]], name, c * 2, s, 0.94);
      for (const k of [-1, 1]) {
        const ez = z + (k * d) / 2;
        this.tri([x - (k * w) / 2, y, ez], [x + (k * w) / 2, y, ez], [x, y + h * 0.96, ez], end, w, h);
      }
    }
  }

  // a sloped sheet, for awnings and lean-to roofs. low edge faces the camera
  slope(x, y, z, w, d, low, high, name) {
    const a = w / 2;
    const c = d / 2;
    const s = Math.hypot(d, high - low);
    this.quad(
      [[x - a, y + low, z + c], [x + a, y + low, z + c], [x + a, y + high, z - c], [x - a, y + high, z - c]],
      name, w, s, 0.95,
    );
    this.quad(
      [[x - a, y + low - 0.14, z + c], [x + a, y + low - 0.14, z + c], [x + a, y + low, z + c], [x - a, y + low, z + c]],
      name, w, 0.14, 0.8,
    );
  }

  tri(a, b, c, name, w, h) {
    this.grow();
    const ux = b[0] - a[0];
    const uz = b[2] - a[2];
    const l = Math.hypot(ux, uz) || 1;
    const nx = -uz / l;
    const nz = ux / l;
    const id = tiles[name] ?? 0;
    const s = this.n;
    this.vert(...a, nx, 0, nz, 0, 1, id, 0.85);
    this.vert(...b, nx, 0, nz, w / 2, 1, id, 0.85);
    this.vert(...c, nx, 0, nz, w / 4, 1 - h / 2, id, 0.95);
    this.i.push(s, s + 1, s + 2);
  }

  // round things: pillars, barrels, tanks, pipes
  tube(x, y, z, r, h, name, top, sides = 10, taper = 1) {
    const whole = WHOLE.has(name);
    const id = tiles[name] ?? 0;
    const step = (Math.PI * 2) / sides;
    const span = whole ? 1 : (r * Math.PI * 2) / 2;
    for (let k = 0; k < sides; k++) {
      this.grow();
      const a = k * step + 0.3;
      const b = a + step;
      const u = whole ? 0.002 + (k / sides) * 0.99 : (k / sides) * span;
      const w = whole ? 0.002 + ((k + 1) / sides) * 0.99 : ((k + 1) / sides) * span;
      const v0 = whole ? 0.998 : 0.998;
      const v1 = whole ? 0.002 : 1 - h / 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const s = this.n;
      const q = r * taper;
      this.vert(x + ca * r, y, z + sa * r, ca, 0, sa, u, v0, id, 0.66);
      this.vert(x + cb * r, y, z + sb * r, cb, 0, sb, w, v0, id, 0.66);
      this.vert(x + cb * q, y + h, z + sb * q, cb, 0, sb, w, v1, id, 1);
      this.vert(x + ca * q, y + h, z + sa * q, ca, 0, sa, u, v1, id, 1);
      this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    if (!top) return;
    this.grow();
    const t = tiles[top] ?? 0;
    const q = r * taper;
    const mid = this.vert(x, y + h, z, 0, 1, 0, 0.5, 0.5, t, 1);
    for (let k = 0; k <= sides; k++) {
      this.grow();
      const a = k * step + 0.3;
      const cu = 0.5 + Math.cos(a) * 0.48;
      const cv = 0.5 + Math.sin(a) * 0.48;
      this.vert(x + Math.cos(a) * q, y + h, z + Math.sin(a) * q, 0, 1, 0, cu, cv, t, 1);
      if (k) this.i.push(mid, mid + k, mid + k + 1);
    }
  }

  done() {
    return {
      verts: this.v.slice(0, this.n * MESH_FLOATS),
      idx: new Uint32Array(this.i),
    };
  }
}
