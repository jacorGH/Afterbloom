// The map: drawn from the ground itself, and only where you've walked.
import { tiles, images } from '../engine/atlas.js';
import { WATER } from '../world/world.js';
import { $, el, tap } from './dom.js';
import { icon } from './icons.js';
import { PLACES } from '../story/quests.js';

const SCALE = 3; // map pixels for each step

export class MapView {
  constructor(g) {
    this.g = g;
    this.dirty = true;
  }

  newPlace(w) {
    this.w = w;
    this.base = null;
    this.dirty = true;
  }

  // the average color of every ground texture
  colors() {
    if (MapView.tones) return MapView.tones;
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(images.tiles, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    MapView.tones = Object.values(tiles).map((i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    return MapView.tones;
  }

  // the whole place, painted once
  paint() {
    const w = this.w;
    const tones = this.colors();
    const c = document.createElement('canvas');
    c.width = w.W * SCALE;
    c.height = w.H * SCALE;
    const g = c.getContext('2d');
    const im = g.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const wx = (x + 0.5) / SCALE;
        const wz = (y + 0.5) / SCALE;
        const cx = Math.floor(wx);
        const cz = Math.floor(wz);
        let [r, gr, b] = tones[w.surface[w.fi(cx, cz)]] || [20, 16, 34];
        let k = 1.12;
        if (w.outdoors) {
          const h = w.at(wx, wz);
          k += (w.at(wx + 0.6, wz) - w.at(wx - 0.6, wz)) * 0.35 - (w.at(wx, wz + 0.6) - w.at(wx, wz - 0.6)) * 0.25;
          if (w.def.water && h < WATER) [r, gr, b] = [66, 74, 138];
        }
        const s = w.solid[w.i(cx, cz)];
        if (s === 1) {
          if (!w.outdoors) [r, gr, b] = w.surface[w.fi(cx, cz)] === tiles.dark ? [30, 24, 52] : [92, 84, 130];
          else [r, gr, b] = [60, 44, 78];
        }
        const i = (y * c.width + x) * 4;
        im.data[i] = r * k;
        im.data[i + 1] = gr * k;
        im.data[i + 2] = b * k;
        im.data[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    // roofs, big stones and trees
    for (const q of w.rooms) {
      g.fillStyle = '#4f7f98';
      g.fillRect(q.x * SCALE, q.z * SCALE, q.w * SCALE, q.d * SCALE);
      g.strokeStyle = '#1d1433';
      g.strokeRect(q.x * SCALE, q.z * SCALE, q.w * SCALE, q.d * SCALE);
    }
    for (const o of w.round) {
      if (o.r < 0.33 || o.x < 0 || o.z < 0) continue;
      g.fillStyle = o.r > 0.9 ? '#8f8fc0' : '#3a1838';
      g.beginPath();
      g.arc(o.x * SCALE, o.z * SCALE, Math.max(1.2, o.r * SCALE), 0, 7);
      g.fill();
    }
    this.base = c;
  }

  // the painted map with unseen squares covered
  picture() {
    if (!this.base) this.paint();
    if (this.dirty || !this.seen) {
      this.dirty = false;
      const w = this.w;
      const c = this.seen || (this.seen = document.createElement('canvas'));
      c.width = this.base.width;
      c.height = this.base.height;
      const g = c.getContext('2d');
      g.drawImage(this.base, 0, 0);
      const m = this.g.place === 'range' ? '' : this.g.state.walked[this.g.place] || '';
      if (m) {
        const cols = Math.ceil(w.W / 4);
        g.fillStyle = '#120c22';
        const s = 4 * SCALE;
        for (let i = 0; i < m.length; i++) {
          if (m[i] === '0') g.fillRect((i % cols) * s, Math.floor(i / cols) * s, s, s);
        }
      }
    }
    return { canvas: this.seen, scale: SCALE };
  }

  // ------------------------------------------------------------- the full map, in the sheet
  fill(body) {
    const g = this.g;
    const p = this.picture();
    const w = this.w;
    const tall = w.H / w.W;
    const box = el(`<div class="mapbox"><canvas width="${p.canvas.width}" height="${p.canvas.height}"></canvas></div>`);
    $('canvas', box).getContext('2d').drawImage(p.canvas, 0, 0);
    box.style.maxWidth = `calc((100dvh - 280px) / ${tall.toFixed(3)})`;
    box.style.margin = '0 auto';
    const pin = (x, z, art, name, cls = '', fn) => {
      const b = el(`<button class="pinmap ${cls}" style="left:${(x / w.W) * 100}%;top:${(z / w.H) * 100}%">${icon(art)}${name ? `<span>${name}</span>` : ''}</button>`);
      if (fn) tap(b, fn);
      else b.style.pointerEvents = 'none';
      box.append(b);
    };
    if (w.outdoors) {
      for (const q of PLACES) {
        if ((q.in || 'reach') !== g.place) continue;
        if (!g.state.found[q.id] && !(q.rest && g.state.found[`rest_${q.rest}`])) continue;
        const go = q.rest && g.state.found[`rest_${q.rest}`];
        pin(q.x, q.z, go ? 'fire' : 'pin', q.name, go ? 'goto' : '', go ? () => this.goTo(q) : null);
      }
    }
    const m = g.marker();
    if (m) pin(m.x, m.z, 'diamond', '', 'goal');
    pin(g.hero.x, g.hero.z, 'ring', 'You', 'goal');
    body.append(box);
    const tip = w.outdoors ? 'Tap a fire where you’ve rested to travel there.' : w.def.name;
    body.append(el(`<p class="hint" style="text-align:center;margin-top:8px">${tip}</p>`));
  }

  goTo(q) {
    const g = this.g;
    if (g.fighting) {
      g.ui.toast('Not while you’re being chased.');
      return;
    }
    const t = this.w.things.find((o) => (o.kind === 'rest' || o.kind === 'bed') && o.id === q.rest);
    if (!t) return;
    g.ui.confirm(q.name, g.place === 'stair' ? 'Walk there, by the back ways?' : 'Walk there? It takes a few hours.', 'Go', () => {
      g.ui.sheet.close();
      g.state.clock = (g.state.clock + 0.08) % 1;
      g.travel(g.place, { x: t.x, z: t.z + 1.4 });
    });
  }
}
