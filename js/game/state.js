// Your saved game: what a new one looks like, and how it is kept safe.
import { SAVE_KEY, SET_KEY, SAVE_FORMAT, VERSION } from '../config.js';

export function freshState() {
  return {
    format: SAVE_FORMAT,
    version: VERSION,
    name: 'Wren',
    past: null,
    hp: 100,
    level: 1,
    ups: 0, // skill-ups since the start
    picks: 0, // perks waiting to be chosen
    skills: { blade: 1, pistol: 1, sneak: 1, talk: 1, tinker: 1, legs: 1 },
    practice: { blade: 0, pistol: 0, sneak: 0, talk: 0, tinker: 0, legs: 0 },
    perks: [],
    inv: {},
    chips: 0,
    built: { sword: true },
    outfit: 'coat',
    outfits: ['coat'],
    flags: {},
    rep: { town: 0, order: 0, hand: 0, rust: 0 },
    quests: {},
    track: 'wake',
    opened: {},
    read: {},
    dead: {},
    friends: [],
    place: 'shelter',
    x: null,
    z: null,
    y: null, // how high you were standing. a roof is a fine place to save
    best: {}, // your quickest ring runs
    words: {}, // the Words of the Crown you know, and how strong each is
    word: null, // the one on the button
    splinters: 0, // slivers of the Crown you've picked up
    finds: 0, // things found in what you've broken since you last rested
    safe: { place: 'shelter', at: 'start' },
    clock: 0.06, // 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight
    time: 0, // seconds played
    walked: {}, // map squares you've seen, for each place
    found: {},
    tips: {},
    stats: { kills: 0, falls: 0, unseen: 0, talked: 0, stolen: 0, smashed: 0 },
  };
}

export const DEFAULTS = {
  music: 0.7,
  loud: false, // play even when an iPhone is on silent
  fx: 0.8,
  buzz: true,
  detail: 'auto',
  difficulty: 'normal',
  lefty: false,
  buttons: 1, // size
  fade: 0.85, // how solid the buttons look
  tips: true,
};

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadSettings = () => ({ ...DEFAULTS, ...(read(SET_KEY) || {}) });
export const saveSettings = (s) => write(SET_KEY, s);

// older saves get whatever newer versions added
export function upgrade(s) {
  if (!s || typeof s !== 'object' || !s.skills) return null;
  const f = freshState();
  const out = { ...f, ...s };
  for (const k of ['skills', 'practice', 'rep', 'stats', 'built']) out[k] = { ...f[k], ...(s[k] || {}) };
  out.format = SAVE_FORMAT;
  return out;
}

export const loadState = () => upgrade(read(SAVE_KEY));
export const hasSave = () => !!read(SAVE_KEY);
export const saveState = (s) => write(SAVE_KEY, { ...s, version: VERSION });

// a copy you can keep in Files or send to yourself
export const packCopy = (s) => JSON.stringify({ afterbloom: 1, saved: new Date().toISOString(), state: s });
export function readCopy(text) {
  try {
    const o = JSON.parse(text);
    return o && o.afterbloom ? upgrade(o.state) : null;
  } catch {
    return null;
  }
}

// asks the browser not to clear the save when space runs low
export function keepSaves() {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
