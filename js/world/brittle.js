// What can be smashed: how hard it is, what it sounds like, and what flies out of it.
//   hits   ordinary blows it takes. a finishing cut counts double
//   tough  only a big blow counts: BREAK, a firepot, a long drop, a boss
//   light  rolling into it is enough
//   bits   [picture, how many, size]. tint gives them their color
//   dust   the color of its cloud
//   loot   what may be inside: a table in js/game/data.js
const WOOD = {
  sound: ['smashwood1', 'smashwood2', 'smashwood3'],
  bits: [['wood0', 3], ['wood1', 3], ['wood2', 3], ['wood3', 3]],
  dust: [0.62, 0.5, 0.46],
};
const CLAY = {
  sound: ['smashpot1', 'smashpot2'],
  bits: [['shard0', 4], ['shard1', 4], ['shard2', 4]],
  dust: [0.75, 0.62, 0.58],
};
const STONE = {
  sound: ['smashstone'],
  bits: [['chip0', 7, 1.1], ['chip1', 7], ['shard0', 3, 1.3]],
  dust: [0.62, 0.62, 0.76],
};
const CLOTH = {
  sound: ['rip'],
  bits: [['rag0', 4], ['rag1', 4]],
  dust: [0.7, 0.6, 0.62],
};
const GLASS = {
  sound: ['shatter'],
  bits: [['glass0', 6], ['glass1', 6]],
  dust: [0.6, 0.8, 0.85],
};
const LEAVES = {
  sound: ['snip1', 'snip2'],
  bits: [['leaf0', 4], ['leaf1', 4], ['leaf2', 3], ['leaf3', 3]],
  dust: null,
  quiet: true,
};

export const BRITTLE = {
  crate: { ...WOOD, light: true, loot: 'b_crate' },
  barrel: { ...WOOD, light: true, loot: 'b_barrel', bits: [...WOOD.bits, ['hoop', 2]] },
  keg: { ...WOOD, fire: true },
  stool: { ...WOOD, light: true, few: 0.5 },
  bench: { ...WOOD, few: 0.8 },
  table: { ...WOOD, hits: 2 },
  shelf: { ...WOOD, hits: 2, loot: 'b_shelf', bits: [...WOOD.bits, ['page', 4]] },
  counter: { ...WOOD, hits: 3, loot: 'b_shelf' },
  stall: { ...WOOD, hits: 3, loot: 'b_shelf', bits: [...WOOD.bits, ['rag0', 5, 1.4], ['rag1', 5, 1.4]] },
  fence: { ...WOOD, few: 0.5 },
  rail: { ...STONE, tough: true, few: 0.5, tint: [0.6, 0.66, 0.82] },
  sign: { ...WOOD, light: true, few: 0.7 },
  post: { ...WOOD, tough: true },
  deadwood: { ...WOOD, tough: true, bits: [['wood0', 5, 1.2], ['wood1', 5, 1.2], ['wood3', 5, 1.2]] },
  target: { ...WOOD, hits: 2, bits: [['wood1', 3], ['straw', 9]] },
  pot: { ...CLAY, light: true, loot: 'b_pot', tint: [0.86, 0.55, 0.38] },
  vase: { ...CLAY, light: true, loot: 'b_vase', tint: [0.5, 0.72, 0.95] },
  urn: { ...CLAY, light: true, loot: 'b_vase', tint: [0.86, 0.32, 0.32] },
  junk: { ...WOOD, light: true, bits: [['chip0', 5], ['chip1', 5], ['hoop', 2], ['wood2', 3]] },
  sack: { ...CLOTH, light: true, loot: 'b_sack', tint: [0.85, 0.74, 0.58], dust: [0.95, 0.9, 0.82], puff: 9 },
  banner: { ...CLOTH, few: 0.8 },
  bones: { ...CLAY, light: true, few: 0.6, tint: [0.96, 0.92, 0.84] },
  statue: { ...STONE, tough: true, loot: 'b_statue', tint: [0.55, 0.62, 0.86] },
  stone: { ...STONE, tough: true, tint: [0.62, 0.66, 0.84] },
  column: { ...STONE, tough: true, few: 1.7, tint: [0.62, 0.68, 0.9] },
  pillar: { ...WOOD, tough: true, few: 1.5, tint: [0.9, 0.35, 0.35], bits: [['shard0', 5, 1.4], ['chip0', 5, 1.2], ['wood1', 5, 1.2]] },
  stonelamp: { ...STONE, tough: true, tint: [0.66, 0.68, 0.82] },
  rock: { ...STONE, tough: true, few: 0.8, tint: [0.56, 0.58, 0.78] },
  crystal: { ...GLASS, loot: 'b_crystal', tint: [0.5, 1, 0.96] },
  redcrystal: { ...GLASS, loot: 'b_crystal', tint: [1, 0.5, 0.6] },
  lantern: { ...CLOTH, hang: true, loot: 'b_lantern', tint: [1, 0.5, 0.36], few: 0.8 },
  bush: { ...LEAVES, light: true },
};

// pictures that stand around in the world, and which of these they really are
export const STANDING = {
  sack: 'sack', signpost: 'sign', target: 'target', statue: 'statue', bones: 'bones',
  pot1: 'pot', pot2: 'vase', pot3: 'urn',
  columnstub: 'stone', columnbroken: 'stone', slab: 'stone', slab2: 'stone',
  junk1: 'junk', junk2: 'junk',
  crystal1: 'crystal', crystal2: 'crystal', redcrystal1: 'redcrystal', redcrystal3: 'redcrystal',
  rock1: 'rock', rock2: 'rock', rock3: 'rock', rock4: 'rock',
  deadtree1: 'deadwood', deadtree2: 'deadwood',
  bush1: 'bush', bush2: 'bush', bush3: 'bush', bush4: 'bush', pinkbush: 'bush',
  bannertown: 'banner', bannerorder: 'banner', bannerrust: 'banner', bannerhand: 'banner',
};

// what a blade mows down as it goes by
export const GRASS = new Set(['tuft1', 'tuft2', 'tuft3', 'tuft4', 'flower1', 'reeds1', 'reeds2', 'glowlily1', 'glowlily2']);
