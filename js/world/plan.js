// Draws the floor plan of an indoor place: carve rooms, walls appear around them.
export class Plan {
  constructor(W, H) {
    this.W = W;
    this.H = H;
    this.g = Array.from({ length: H }, () => new Array(W).fill(' '));
  }

  // c: a letter that remembers which room a tile belongs to
  room(x, z, w, d, c = '.') {
    for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) this.g[j][i] = c;
    return this;
  }

  // a round room
  dome(cx, cz, r, c = '.') {
    for (let j = 0; j < this.H; j++) {
      for (let i = 0; i < this.W; i++) {
        if (Math.hypot(i + 0.5 - cx, j + 0.5 - cz) < r) this.g[j][i] = c;
      }
    }
    return this;
  }

  // fill some of a room back in
  wall(x, z, w = 1, d = 1) {
    return this.room(x, z, w, d, '#');
  }

  rows() {
    const g = this.g;
    const out = g.map((r) => [...r]);
    const floor = (x, z) => g[z] && g[z][x] && g[z][x] !== ' ' && g[z][x] !== '#';
    for (let z = 0; z < this.H; z++) {
      for (let x = 0; x < this.W; x++) {
        if (g[z][x] !== ' ') continue;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) if (floor(x + dx, z + dz)) out[z][x] = '#';
        }
      }
    }
    return out.map((r) => r.join(''));
  }
}
