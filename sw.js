// Keeps the whole game on the phone. A new version is downloaded completely
// before any of it is used, and only starts when you tap "Update ready".
const VERSION = '0.4.0';
const CACHE = `afterbloom-${VERSION}`;
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/panels.css',
  './css/style.css',
  './js/config.js',
  './js/engine/atlas.js',
  './js/engine/gl.js',
  './js/engine/input.js',
  './js/engine/math.js',
  './js/engine/renderer.js',
  './js/engine/shaders.js',
  './js/engine/sound.js',
  './js/game/actor.js',
  './js/game/cinnabar.js',
  './js/game/combat.js',
  './js/game/data.js',
  './js/game/effects.js',
  './js/game/focus.js',
  './js/game/foes.js',
  './js/game/friends.js',
  './js/game/game.js',
  './js/game/hero.js',
  './js/game/legs.js',
  './js/game/race.js',
  './js/game/sky.js',
  './js/game/smash.js',
  './js/game/state.js',
  './js/game/tips.js',
  './js/game/uses.js',
  './js/game/warden.js',
  './js/game/words.js',
  './js/main.js',
  './js/story/court.js',
  './js/story/lowlight.js',
  './js/story/quests.js',
  './js/story/road.js',
  './js/story/shelter.js',
  './js/story/stair.js',
  './js/story/story.js',
  './js/ui/dom.js',
  './js/ui/focusview.js',
  './js/ui/hud.js',
  './js/ui/icons.js',
  './js/ui/map.js',
  './js/ui/rangeview.js',
  './js/ui/ring.js',
  './js/ui/rings.js',
  './js/ui/sheet.js',
  './js/ui/slides.js',
  './js/ui/talk.js',
  './js/ui/title.js',
  './js/ui/ui.js',
  './js/ui/wheel.js',
  './js/world/brittle.js',
  './js/world/city.js',
  './js/world/kit.js',
  './js/world/mesh.js',
  './js/world/places/court.js',
  './js/world/places/house.js',
  './js/world/places/range.js',
  './js/world/places/reach.js',
  './js/world/places/roof.js',
  './js/world/places/shelter.js',
  './js/world/places/stair.js',
  './js/world/plan.js',
  './js/world/world.js',
  './assets/art/btn-bad.png',
  './assets/art/btn-hot.png',
  './assets/art/btn.png',
  './assets/art/chip.png',
  './assets/art/frame-talk.png',
  './assets/art/frame.png',
  './assets/art/props.json',
  './assets/art/props.webp',
  './assets/art/slot-on.png',
  './assets/art/slot.png',
  './assets/art/tiles.json',
  './assets/art/tiles.webp',
  './assets/art/units.json',
  './assets/art/units.webp',
  './assets/fonts/grenze-gotisch.woff2',
  './assets/fonts/grenze-latin-400-italic.woff2',
  './assets/fonts/grenze-latin-400-normal.woff2',
  './assets/fonts/grenze-latin-600-normal.woff2',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable.png',
  './assets/music/boss.m4a',
  './assets/music/court.m4a',
  './assets/music/fight.m4a',
  './assets/music/house.m4a',
  './assets/music/intro.m4a',
  './assets/music/mask.m4a',
  './assets/music/reach.m4a',
  './assets/music/shelter.m4a',
  './assets/music/stair.m4a',
  './assets/music/title.m4a',
  './assets/music/town.m4a',
  './assets/scenes/bloom.webp',
  './assets/scenes/city.webp',
  './assets/scenes/comets.webp',
  './assets/scenes/crystals.webp',
  './assets/scenes/desert.webp',
  './assets/scenes/fire.webp',
  './assets/scenes/hall.webp',
  './assets/scenes/market.webp',
  './assets/scenes/red.webp',
  './assets/scenes/study.webp',
  './assets/scenes/tower.webp',
  './assets/sfx/sfx.m4a',
  './assets/sfx/sound.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // no-cache: always ask the server, so old and new files never mix
    try {
      await Promise.all(FILES.map(async (f) => {
        const r = await fetch(new Request(f, { cache: 'no-cache' }));
        if (!r.ok) throw new Error(`${f}: ${r.status}`);
        await cache.put(f, r);
      }));
    } catch (err) {
      // half a game is no use: throw it away and keep playing the old one
      await caches.delete(CACHE);
      throw err;
    }
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'use-new-version') self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // only this game's own old versions: other apps share this address
    for (const k of await caches.keys()) {
      if (k.startsWith('afterbloom-') && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const page = e.request.mode === 'navigate';
    const hit = await cache.match(page ? './index.html' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(e.request);
    } catch (err) {
      if (page) return cache.match('./index.html');
      throw err;
    }
  })());
});
