// Loads the three picture sheets and knows where every sprite and texture sits.
export const PX = 24; // sprite pixels per step in the world

export const props = {}; // plants, rocks, particles, item pictures
export const units = {}; // characters: { h, w, l, a: { idle: [frames] } }
export const effects = {}; // animated bursts
export const tiles = {}; // ground and wall textures: name -> number
export const images = {};

const load = (url) =>
  new Promise((done, fail) => {
    const im = new Image();
    im.onload = () => done(im);
    im.onerror = () => fail(new Error(`Could not load ${url}`));
    im.src = url;
  });
const json = async (url) => (await fetch(url)).json();

// [x, y, w, h, left, top] -> what the sprite batch needs
function frame(r, sw, sh, sheet) {
  return {
    x: r[0],
    y: r[1],
    w: r[2],
    h: r[3],
    left: r[4],
    top: r[5],
    u0: r[0] / sw,
    v0: r[1] / sh,
    u1: (r[0] + r[2]) / sw,
    v1: (r[1] + r[3]) / sh,
    sheet,
  };
}

export async function loadArt(step) {
  const art = './assets/art/';
  const jobs = [
    load(`${art}tiles.webp`).then((im) => (images.tiles = im)),
    load(`${art}props.webp`).then((im) => (images.props = im)),
    load(`${art}units.webp`).then((im) => (images.units = im)),
    load('./assets/scenes/tower.webp').then((im) => (images.sky = im)),
  ];
  for (const j of jobs) j.then(step);
  const [t, p, u] = await Promise.all([
    json(`${art}tiles.json`),
    json(`${art}props.json`),
    json(`${art}units.json`),
    ...jobs,
  ]);
  Object.assign(tiles, t.names);
  for (const [name, r] of Object.entries(p.frames)) {
    props[name] = frame(r, p.size, p.size, 0);
  }
  const [sw, sh] = u.size;
  const all = u.frames.map((r) => frame(r, sw, sh, 1));
  const list = (ids) => ids.map((i) => all[i] || null);
  for (const [name, unit] of Object.entries(u.units)) {
    const a = {};
    for (const [anim, ids] of Object.entries(unit.a)) a[anim] = list(ids);
    units[name] = { ...unit, a };
  }
  for (const [name, ids] of Object.entries(u.fx)) effects[name] = centered(list(ids));
  for (const [name, [sheet, from, to]] of Object.entries(REELS)) effects[name] = centered(list(u.fx[sheet].slice(from, to + 1)));
}

// some effect sheets hold several little films one after the other. these are the ones to show:
// name: [sheet, first picture, last picture]
const REELS = {
  hit: ['hit', 5, 11],
  hitblue: ['hitblue', 0, 6],
  hitred: ['hitred', 0, 6],
  boom: ['boom', 27, 35],
  smallboom: ['boom', 38, 46],
  whiteboom: ['whiteboom', 2, 14],
};

// some effects were drawn off to one side: this puts their middle where they happen
function centered(list) {
  const real = list.filter(Boolean);
  const mid = (a, b) => (Math.min(...real.map(a)) + Math.max(...real.map(b))) / 2;
  const x = Math.round(mid((f) => f.left, (f) => f.left + f.w));
  const y = Math.round(mid((f) => f.top, (f) => f.top + f.h));
  return list.map((f) => f && { ...f, left: f.left - x, top: f.top - y });
}

// the average color of a picture, 0 to 1. bits that fly off something wear it
const means = new Map();
export function meanColor(name) {
  if (means.has(name)) return means.get(name);
  const f = props[name];
  const c = document.createElement('canvas');
  c.width = f.w;
  c.height = f.h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(images.props, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
  const d = g.getImageData(0, 0, f.w, f.h).data;
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    // the dark outline doesn't count
    if (d[i + 3] < 128 || d[i] + d[i + 1] + d[i + 2] < 120) continue;
    for (let k = 0; k < 3; k++) sum[k] += d[i + k] / 255;
    n++;
  }
  const mean = sum.map((v) => (n ? v / n : 0.6));
  means.set(name, mean);
  return mean;
}

// cuts one picture out of a sheet for the menus
const cuts = new Map();
export function picture(name, scale = 2) {
  const key = `${name}@${scale}`;
  if (cuts.has(key)) return cuts.get(key);
  let f = props[name];
  if (!f && units[name]) f = units[name].a.breathing?.[0] || units[name].a.idle[0];
  const c = document.createElement('canvas');
  c.width = f.w * scale;
  c.height = f.h * scale;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sheet = f.sheet ? images.units : images.props;
  g.drawImage(sheet, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
  const url = c.toDataURL();
  cuts.set(key, url);
  return url;
}
