// The hour of the day, and the light in every place.
import { clamp, lerp, norm } from '../engine/math.js';

// clock 0 is dawn, 0.25 noon, 0.5 dusk, 0.75 midnight
const HOURS = [
  { t: 0.0, amb: [0.44, 0.4, 0.58], sun: [0.86, 0.6, 0.46], fog: [0.66, 0.52, 0.7], sky: [1, 0.92, 0.94], dark: 0.1, sx: -0.75 },
  { t: 0.12, amb: [0.48, 0.45, 0.6], sun: [0.88, 0.72, 0.56], fog: [0.62, 0.55, 0.78], sky: [1.02, 1, 1], dark: 0, sx: -0.6 },
  { t: 0.36, amb: [0.48, 0.45, 0.6], sun: [0.9, 0.74, 0.56], fog: [0.62, 0.55, 0.78], sky: [1.02, 1, 1], dark: 0, sx: -0.45 },
  { t: 0.5, amb: [0.42, 0.36, 0.56], sun: [0.92, 0.5, 0.34], fog: [0.6, 0.4, 0.58], sky: [1, 0.78, 0.76], dark: 0.25, sx: -0.85 },
  { t: 0.58, amb: [0.33, 0.33, 0.58], sun: [0.3, 0.26, 0.42], fog: [0.27, 0.23, 0.44], sky: [0.44, 0.42, 0.66], dark: 0.8, sx: -0.6 },
  { t: 0.7, amb: [0.31, 0.34, 0.6], sun: [0.2, 0.25, 0.44], fog: [0.17, 0.18, 0.38], sky: [0.29, 0.32, 0.58], dark: 1, sx: -0.4 },
  { t: 0.9, amb: [0.32, 0.34, 0.6], sun: [0.22, 0.26, 0.44], fog: [0.2, 0.2, 0.4], sky: [0.34, 0.36, 0.6], dark: 0.95, sx: -0.5 },
  { t: 1.0, amb: [0.44, 0.4, 0.58], sun: [0.86, 0.6, 0.46], fog: [0.66, 0.52, 0.7], sky: [1, 0.92, 0.94], dark: 0.1, sx: -0.75 },
];

const INDOORS = {
  shelter: { amb: [0.37, 0.4, 0.54], sun: [0.24, 0.26, 0.32], fog: [0.05, 0.05, 0.12], void: [0.028, 0.024, 0.06] },
  house: { amb: [0.44, 0.36, 0.54], sun: [0.34, 0.26, 0.28], fog: [0.07, 0.03, 0.1], void: [0.035, 0.018, 0.055] },
  court: { amb: [0.36, 0.4, 0.62], sun: [0.24, 0.28, 0.42], fog: [0.04, 0.05, 0.14], void: [0.02, 0.024, 0.07] },
};

const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export class Sky {
  constructor() {
    this.dark = 0;
  }

  // sets the light for this moment. some places have a light of their own
  apply(env, world, clock) {
    this.byHour(env, world, clock);
    const l = world.def.light;
    if (!l) return;
    for (const k of ['amb', 'sun', 'fog', 'sky', 'void', 'fogFrom', 'fogTo']) if (l[k]) env[k] = l[k];
    if (l.sunDir) env.sunDir = norm(l.sunDir);
    this.dark = l.dark ?? this.dark;
  }

  byHour(env, world, clock) {
    env.outdoors = world.outdoors;
    if (!world.outdoors) {
      const m = INDOORS[world.def.mood] || INDOORS.shelter;
      Object.assign(env, m, { sunDir: norm([-0.35, -1, -0.35]), fogFrom: 8, fogTo: 34, sky: [0, 0, 0] });
      this.dark = 0.6;
      return;
    }
    const t = ((clock % 1) + 1) % 1;
    let i = 0;
    while (i < HOURS.length - 2 && HOURS[i + 1].t <= t) i++;
    const a = HOURS[i];
    const b = HOURS[i + 1];
    const k = clamp((t - a.t) / (b.t - a.t), 0, 1);
    env.amb = blend(a.amb, b.amb, k);
    env.sun = blend(a.sun, b.sun, k);
    env.fog = blend(a.fog, b.fog, k);
    env.sky = blend(a.sky, b.sky, k);
    env.sunDir = norm([lerp(a.sx, b.sx, k), -1, -0.5]);
    env.fogFrom = 12;
    env.fogTo = 46;
    this.dark = lerp(a.dark, b.dark, k);
  }

  // what a clock on the wall would say
  static words(clock) {
    const h = Math.floor((((clock % 1) + 1) % 1) * 24 + 6) % 24;
    if (h >= 5 && h < 8) return 'Dawn';
    if (h < 12 && h >= 8) return 'Morning';
    if (h >= 12 && h < 17) return 'Afternoon';
    if (h >= 17 && h < 20) return 'Dusk';
    return 'Night';
  }
}
