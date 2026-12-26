// The rulebook: items, outfits, skills, perks, recipes, loot and foes.
// Change a number here and the whole game follows.

// ------------------------------------------------------------- things you carry
export const ITEMS = {
  // junk becomes something better at a workbench
  spring: { name: 'Spring', icon: 'spring', kind: 'junk', value: 3, say: 'Still has some bounce. More than you can say for most things.' },
  coil: { name: 'Copper coil', icon: 'coil', kind: 'junk', value: 5, say: 'Wound by a machine that no longer exists.' },
  glass: { name: 'Clear glass', icon: 'glass', kind: 'junk', value: 4, say: 'No bubbles, no cracks. Nobody alive can make this.' },
  plate: { name: 'Steel plate', icon: 'plate', kind: 'junk', value: 4, say: 'Rust on one side, somebody’s name on the other.' },
  cloth: { name: 'Good cloth', icon: 'cloth', kind: 'junk', value: 3, say: 'Clean enough.' },
  powder: { name: 'Blast powder', icon: 'powder', kind: 'junk', value: 6, say: 'Keep it away from the fire. And the other fire.' },
  // things you use
  tonic: { name: 'Red tonic', icon: 'tonic', kind: 'use', value: 14, say: 'Gives back half your health. Tastes like a door.' },
  bomb: { name: 'Firepot', icon: 'bomb', kind: 'use', value: 18, say: 'Throw it at the problem.' },
  lure: { name: 'Clatterbox', icon: 'lure', kind: 'use', value: 12, say: 'Throw it, and everyone goes to see what the noise is.' },
  // papers, keys and curios
  drum: { name: 'Record drum', icon: 'drum', kind: 'key', say: 'Your prison record, burned by someone who wanted it burned. Only a Crown machine could still read it.' },
  writ: { name: 'Captain’s writ', icon: 'letter', kind: 'key', say: 'Signed by Captain Vance. Opens the Undercourt’s front door.' },
  gatekey: { name: 'Gate key', icon: 'key', kind: 'key', say: 'Opens the Undercourt’s front door. Not strictly yours.' },
  'clerk-key': { name: 'Clerk’s key', icon: 'key', kind: 'key', say: 'For the records room in the Undercourt.' },
  'warden-key': { name: 'Bailiff’s key', icon: 'key', kind: 'key', say: 'The tag reads “SEIZED GOODS”.' },
  sawtooth: { name: 'Old Saw’s tooth', icon: 'charm', kind: 'key', say: 'A tooth from the blade that ran the Rustjacks. Proof he’s finished.' },
  cell: { name: 'Power cell', icon: 'cell', kind: 'key', say: 'Humming. Something out there is hungry for this.' },
  core: { name: 'Brightstone core', icon: 'corepic', kind: 'key', say: 'Warm as a loaf of bread. It could light a town for a hundred years.' },
  kettle: { name: 'Copper kettle', icon: 'drum', kind: 'key', say: 'Pawned in the winter. It has a dent the shape of an argument.' },
  comb: { name: 'Bone comb', icon: 'charm', kind: 'key', say: 'Eleven teeth. There was a twelfth.' },
  leg: { name: 'Wooden leg', icon: 'plate', kind: 'key', say: 'Left foot. Good shoe.' },
  invite: { name: 'Invitation', icon: 'invite', kind: 'key', say: '“Lord Cinnabar receives. Bring a mask. Bring nothing sharp.”' },
  housekey: { name: 'Strongroom key', icon: 'key', kind: 'key', say: 'For the strongroom in the High House. It has tooth marks.' },
  hazelamp: { name: 'Haze lantern', icon: 'hazelamp', kind: 'key', say: 'It was lit when it arrived, and it hasn’t gone out. The haze leans away from it.' },
  noodles: { name: 'Lantern noodles', icon: 'noodles', kind: 'use', value: 12, say: 'Hot. You mend twice as fast for a while, and you run like somebody’s after the bowl.' },
  ledger: { name: 'The Ledger of Names', icon: 'ledger', kind: 'key', say: 'Four thousand names, and what each of them owes. Most of them owe for the ink.' },
  meat: { name: 'Crab leg', icon: 'meat', kind: 'key', value: 10, say: 'As long as your arm.' },
  'book-tinker': { name: 'Handy Joinery, vol. 2', icon: 'book', kind: 'key', say: 'You read it cover to cover. Tinker went up.' },
};

// ------------------------------------------------------------- outfits
// unit is the character you turn into. cuts: [first frame, last frame, frame that hits]
export const OUTFITS = {
  coat: {
    name: 'Sleeper’s coat', unit: 'sleeper', icon: 'coat', armor: 0.06, sneak: 1, speed: 1, scale: 1,
    say: 'What they buried you in. Fits everything you do.',
    cuts: [[0, 3, 1], [4, 10, 5], [0, 10, 5]], shot: [11, 16, 12],
  },
  plate: {
    name: 'Order plate', unit: 'plate', icon: 'helmet', armor: 0.34, sneak: 1.5, speed: 0.92, scale: 1.08, faction: 'order',
    say: 'Heavy, loud and very shiny. The Sunward Order takes you for one of its own.',
    cuts: [[7, 10, 9], [11, 16, 11], [9, 18, 11]], shot: [1, 6, 3],
  },
  rags: {
    name: 'Rustjack rags', unit: 'rust2', icon: 'hood', armor: 0.1, sneak: 0.85, speed: 1.04, scale: 1.5, faction: 'rust',
    say: 'Hunch over, breathe through your mouth, and the Rustjacks think you’re theirs.',
    cuts: [[1, 6, 3], [1, 6, 3], [1, 6, 3]], shot: [0, 5, 2],
  },
  silks: {
    name: 'Lacquer silks', unit: 'silks', mask: true, icon: 'mask', armor: 0.08, sneak: 0.6, speed: 1.08, scale: 1, faction: 'hand',
    say: 'Made for people who are never there. Guards see you late, if at all.',
    cuts: [[0, 5, 1], [10, 14, 11], [22, 29, 23]], shot: [22, 27, 23],
  },
  kiri: {
    name: 'White mask', unit: 'kiri', icon: 'whitemask', armor: 0.12, sneak: 0.9, speed: 1.06, scale: 1, mask: true,
    say: 'Ochre’s best work. On Mask Night nobody asks who’s under it, and both swords come as part of the costume.',
    cuts: [[3, 7, 5], [8, 12, 10], [3, 7, 5]], shot: [5, 10, 6],
  },
};

// ------------------------------------------------------------- skills grow as you use them
export const SKILLS = {
  blade: { name: 'Blade', icon: 'i_blade', say: 'Cut things. Each level: blade damage +7%.' },
  pistol: { name: 'Pistol', icon: 'i_pistol', say: 'Shoot things. Each level: pistol damage +7%, better odds in Focus.' },
  sneak: { name: 'Sneak', icon: 'i_hood', say: 'Stay near people who can’t see you. Each level: you’re noticed 5% later.' },
  talk: { name: 'Talk', icon: 'i_letter', say: 'Talk to everyone. Opens new things to say, better prices.' },
  tinker: { name: 'Tinker', icon: 'i_spring', say: 'Build, search and pick locks. Opens locks and new recipes.' },
  legs: { name: 'Legs', icon: 'i_boot', say: 'Jump, climb, swim and glide. Each level: higher jumps, quicker feet.' },
};
export const SKILL_MAX = 10;
export const skillCost = (level) => 26 + level * 16; // practice needed for the next level
export const LEVEL_EVERY = 3; // skill-ups for each new perk

// ------------------------------------------------------------- perks
export const PERKS = {
  redarc: { name: 'Red Arc', icon: 'pk_redarc', skill: 'blade', say: 'Your third cut in a row hits everything around you.' },
  thirsty: { name: 'Thirsty Steel', icon: 'pk_thirsty', skill: 'blade', say: 'Finishing a foe with the blade gives back 10 health.' },
  hairtrigger: { name: 'Hair Trigger', icon: 'pk_hairtrigger', skill: 'pistol', say: 'Two more shots in the pistol, and it recharges faster.' },
  coldeye: { name: 'Cold Eye', icon: 'pk_coldeye', skill: 'pistol', say: 'Shots in Focus cost a quarter less.' },
  steady: { name: 'Steady Hand', icon: 'pk_steady', skill: 'pistol', say: 'Every shot in Focus is 12% more likely to land.' },
  softsoles: { name: 'Soft Soles', icon: 'pk_softsoles', skill: 'sneak', say: 'You sneak a third faster and make no sound.' },
  nightfall: { name: 'Nightfall', icon: 'pk_nightfall', skill: 'sneak', say: 'A blow nobody saw coming hits far harder.' },
  silver: { name: 'Silver Tongue', icon: 'pk_silver', skill: 'talk', say: 'Talk counts as one level higher.' },
  haggler: { name: 'Haggler', icon: 'pk_haggler', skill: 'talk', say: 'Shops charge you a fifth less and pay a fifth more.' },
  handy: { name: 'Handy', icon: 'pk_handy', skill: 'tinker', say: 'Tinker counts as one level higher.' },
  packrat: { name: 'Pack Rat', icon: 'pk_packrat', skill: 'tinker', say: 'You find more of everything you search for.' },
  medic: { name: 'Field Medic', icon: 'pk_medic', skill: 'tinker', say: 'Tonics heal half again as much.' },
  secondwind: { name: 'Second Wind', icon: 'pk_secondwind', skill: 'legs', say: 'Jump once more in mid-air.' },
  meteor: { name: 'Meteor', icon: 'pk_meteor', skill: 'legs', say: 'Drop strikes hit much wider and harder.' },
  windborne: { name: 'Windborne', icon: 'pk_windborne', skill: 'legs', say: 'You glide a quarter faster, and sink half as quickly.' },
  tough: { name: 'Hard to Bury', icon: 'pk_tough', skill: 'any', say: '30 more health.' },
  pack: { name: 'Good Company', icon: 'pk_pack', skill: 'any', say: 'Toggle and your other friends hit half again as hard.' },
};

// ------------------------------------------------------------- the Words of the Crown
// rest: seconds of breath each strength costs. col: the light they're written in
export const WORDS = {
  rise: {
    name: 'Rise', icon: 'pk_rise', rest: [7, 6, 5], col: [0.55, 1, 0.9],
    say: 'You go straight up, higher than a house. So does anyone standing next to you.',
    more: ['Higher still, and the air stays warm behind you for a while.', 'Everyone near you goes up as well, and comes down hard.'],
  },
  hold: {
    name: 'Hold', icon: 'pk_hold', rest: [16, 14, 12], col: [0.6, 0.85, 1],
    say: 'Everything around you stops: people, arrows, even deep water, which turns to ice ahead of you.',
    more: ['Longer, and further.', 'Longer and further again.'],
  },
  come: {
    name: 'Come', icon: 'pk_come', rest: [6, 5, 4], col: [1, 0.72, 0.42],
    say: 'What’s light flies to you. What’s heavy, you fly to: a brute, a lamp post, a lantern on a string.',
    more: ['It reaches further, and your breath comes back sooner.', 'Further again, and hardly any wait between lanterns.'],
  },
  hush: {
    name: 'Hush', icon: 'pk_hush', rest: [22, 19, 16], col: [0.72, 0.6, 1],
    say: 'Silence. Nobody hears you, hardly anybody sees you, and whoever was after you forgets why.',
    more: ['It lasts half as long again.', 'It lasts twice as long.'],
  },
  break: {
    name: 'Break', icon: 'pk_break', rest: [14, 12, 10], col: [1, 0.55, 0.42],
    say: 'What’s in front of you comes apart: shields, locks, cracked walls, people.',
    more: ['Harder and further.', 'Harder and further again.'],
  },
};
export const WORD_COST = [0, 6, 10]; // splinters for the second and third strength

// ------------------------------------------------------------- the workbench
export const RECIPES = [
  { id: 'pistol', name: 'Spell-pistol', icon: 'pistol', needs: { spring: 1, coil: 1, glass: 1 }, once: true, tinker: 0, say: 'It shoots light. Better than it shoots nothing.' },
  { id: 'blade1', name: 'Whetted blade', icon: 'blade', needs: { plate: 3, powder: 1 }, once: true, tinker: 0, say: 'Blade damage +25%.' },
  { id: 'blade2', name: 'Red-hot blade', icon: 'blade', needs: { plate: 5, coil: 2, powder: 2 }, once: true, tinker: 3, after: 'blade1', say: 'Another +30%, and it burns.' },
  { id: 'coil1', name: 'Double coil', icon: 'pistol', needs: { coil: 3, glass: 2 }, once: true, tinker: 1, after: 'pistol', say: 'Pistol damage +25%.' },
  { id: 'coil2', name: 'Shatter lens', icon: 'pistol', needs: { coil: 4, glass: 4, spring: 2 }, once: true, tinker: 3, after: 'coil1', say: 'Another +30%, and shots pass through.' },
  { id: 'lining', name: 'Plated lining', icon: 'coat', needs: { cloth: 4, plate: 3 }, once: true, tinker: 2, say: 'You take 12% less damage in any outfit.' },
  { id: 'tonic', name: 'Red tonic', icon: 'tonic', needs: { glass: 1, cloth: 1 }, gives: 'tonic', tinker: 0 },
  { id: 'bomb', name: 'Firepot', icon: 'bomb', needs: { powder: 1, plate: 1 }, gives: 'bomb', tinker: 0 },
  { id: 'lure', name: 'Clatterbox', icon: 'lure', needs: { spring: 1, coil: 1 }, gives: 'lure', tinker: 1 },
];

// ------------------------------------------------------------- shops
export const SHOPS = {
  odda: { name: 'Brass & Daughter', sells: ['spring', 'coil', 'glass', 'plate', 'cloth', 'powder'] },
  barley: { name: 'The Last Light', sells: ['tonic', 'meat'] },
  quarter: { name: 'Quartermain Goods', sells: ['tonic', 'bomb', 'lure', 'plate', 'cloth', 'glass'] },
  sorrel: { name: 'Sorrel’s pack', sells: ['tonic', 'lure', 'powder', 'glass'] },
  inkwell: { name: 'Inkwell’s wares', sells: ['outfit:silks', 'lure', 'bomb', 'tonic', 'coil'] },
  ladle: { name: 'Ladle’s Noodles', sells: ['noodles', 'tonic'] },
  pledge: { name: 'Pledge & Pledge', sells: ['bomb', 'lure', 'spring', 'coil', 'plate', 'powder'] },
  soboro: { name: 'The Patient Kettle', sells: ['tonic', 'noodles', 'glass'] },
};
export const OUTFIT_PRICE = 120;

// ------------------------------------------------------------- what's inside
// [item, fewest, most, chance]. chips are money
export const LOOT = {
  cell: [['chips', 6, 6], ['cloth', 1, 1], ['spring', 1, 1]],
  springs: [['spring', 2, 2], ['plate', 1, 1]],
  coils: [['coil', 2, 2], ['chips', 4, 4]],
  tonics: [['tonic', 2, 2]],
  tonics2: [['tonic', 1, 1], ['cloth', 1, 2], ['lure', 1, 1]],
  glass: [['glass', 2, 2], ['plate', 1, 1]],
  powder: [['powder', 2, 2], ['bomb', 1, 1]],
  records: [['chips', 18, 18], ['coil', 1, 1], ['glass', 1, 1]],
  lift: [['tonic', 1, 1], ['plate', 2, 2], ['chips', 5, 8]],
  junk: [['spring', 0, 2], ['coil', 0, 1], ['plate', 1, 2], ['cloth', 0, 2], ['glass', 0, 1], ['chips', 2, 7]],
  cart: [['tonic', 1, 1], ['cloth', 2, 3], ['chips', 12, 16], ['powder', 1, 1]],
  shard: [['glass', 2, 3], ['coil', 2, 3], ['chips', 8, 14]],
  crater: [['coil', 3, 3], ['glass', 3, 3], ['chips', 26, 26], ['bomb', 1, 1], ['tonic', 1, 1]],
  marsh: [['chips', 34, 34], ['tonic', 2, 2], ['powder', 2, 2]],
  pawn: [['chips', 40, 40], ['coil', 2, 2], ['glass', 2, 2]],
  darkhouse: [['tonic', 2, 2], ['chips', 20, 20], ['cloth', 3, 3]],
  counting: [['invite', 1, 1], ['chips', 60, 60], ['coil', 2, 2]],
  coats: [['chips', 14, 22], ['cloth', 2, 2], ['tonic', 1, 1]],
  house1: [['chips', 18, 30], ['coil', 1, 2], ['tonic', 0, 1], ['bomb', 0, 1]],
  house2: [['chips', 26, 26], ['tonic', 2, 2], ['powder', 2, 2]],
  vault2: [['chips', 90, 90], ['coil', 3, 3], ['glass', 3, 3]],
  larder: [['noodles', 2, 2], ['meat', 1, 1]],
  stairchest: [['chips', 24, 34], ['tonic', 1, 1], ['coil', 1, 2], ['bomb', 1, 1, 0.6]],
  cliff: [['chips', 45, 45], ['coil', 2, 2], ['glass', 2, 2], ['tonic', 2, 2]],
  islet: [['chips', 28, 28], ['powder', 2, 2], ['bomb', 2, 2]],
  arch: [['chips', 20, 20], ['cloth', 2, 2], ['lure', 2, 2]],
  rust: [['plate', 2, 3], ['powder', 1, 2], ['chips', 5, 12]],
  saw: [['chips', 45, 45], ['outfit:rags', 1, 1], ['tonic', 1, 1], ['plate', 3, 3]],
  cottage: [['tonic', 1, 1], ['cloth', 2, 2], ['book-tinker', 0, 0]],
  inn: [['chips', 22, 22], ['tonic', 1, 1]],
  shop: [['chips', 30, 30], ['bomb', 2, 2], ['coil', 2, 2]],
  broker: [['chips', 25, 25], ['lure', 2, 2]],
  order: [['gatekey', 1, 1], ['outfit:plate', 1, 1], ['chips', 15, 15]],
  ordercrate: [['tonic', 1, 1], ['cloth', 1, 2], ['plate', 1, 2]],
  court1: [['clerk-key', 1, 1], ['chips', 10, 10], ['tonic', 1, 1]],
  court2: [['coil', 1, 3], ['glass', 1, 2], ['chips', 8, 16], ['tonic', 1, 1, 0.5]],
  court3: [['warden-key', 1, 1], ['chips', 20, 20], ['powder', 2, 2]],
  vault: [['chips', 40, 40], ['coil', 3, 3], ['tonic', 2, 2]],
  ante: [['tonic', 2, 2], ['bomb', 2, 2]],
  // out of things you break. js/world/brittle.js says which
  b_crate: [['chips', 1, 4, 0.22], ['spring', 1, 1, 0.07], ['cloth', 1, 1, 0.07], ['plate', 1, 1, 0.07], ['powder', 1, 1, 0.05], ['tonic', 1, 1, 0.03]],
  b_barrel: [['chips', 1, 3, 0.18], ['tonic', 1, 1, 0.07], ['cloth', 1, 1, 0.07], ['meat', 1, 1, 0.03]],
  b_shelf: [['chips', 1, 3, 0.2], ['glass', 1, 1, 0.12], ['spring', 1, 1, 0.08], ['cloth', 1, 1, 0.08]],
  b_pot: [['chips', 1, 3, 0.4], ['glass', 1, 1, 0.05]],
  b_vase: [['chips', 2, 7, 0.45], ['coil', 1, 1, 0.05]],
  b_sack: [['chips', 1, 2, 0.2], ['noodles', 1, 1, 0.07], ['cloth', 1, 1, 0.2]],
  b_statue: [['chips', 3, 9, 0.5]],
  b_crystal: [['glass', 1, 1, 0.6]],
  b_lantern: [['glass', 1, 1, 0.25]],
  b_grass: [['chips', 1, 1]],
  // dropped by the fallen
  d_rust: [['chips', 3, 9], ['plate', 0, 1], ['cloth', 0, 1, 0.5], ['tonic', 1, 1, 0.16], ['powder', 1, 1, 0.2]],
  d_hand: [['chips', 6, 13], ['cloth', 0, 1], ['tonic', 1, 1, 0.24], ['lure', 1, 1, 0.12]],
  d_order: [['chips', 5, 11], ['cloth', 0, 1], ['tonic', 1, 1, 0.22]],
  d_beast: [['cloth', 0, 1, 0.4], ['glass', 0, 1, 0.4]],
  d_mite: [['glass', 1, 1, 0.45], ['coil', 1, 1, 0.3]],
  d_crab: [['meat', 1, 1], ['plate', 1, 2], ['chips', 4, 8]],
  d_machine: [['coil', 1, 2], ['spring', 1, 2], ['plate', 0, 2], ['glass', 0, 1]],
  d_saw: [['sawtooth', 1, 1], ['chips', 25, 25], ['bomb', 1, 1]],
  d_captain: [['writ', 1, 1], ['outfit:plate', 1, 1], ['chips', 30, 30]],
  d_warden: [['chips', 60, 60], ['coil', 3, 3]],
};

// ------------------------------------------------------------- foes
// wind: warning before the blow. rest: pause after it. reach: how close it must get
// moves: [kind, first frame, frame that hits, last frame]
export const FOES = {
  glowmite: {
    name: 'Glowmite', unit: 'glowmite', hp: 30, dmg: 9, speed: 2.5, r: 0.42, reach: 5.2, wind: 0.75, rest: 1.7, sight: 0.7, sound: 'mite',
    loot: 'd_mite', kind: 'beast', scale: 0.95, moves: [['spit', 1, 13, 18]], keep: 3.4,
  },
  pale: {
    name: 'Pale sleeper', unit: 'pale', hp: 130, dmg: 24, speed: 2.7, r: 0.42, reach: 2, wind: 0.95, rest: 1.5, sight: 0.85, sound: 'pale',
    loot: 'd_beast', kind: 'person', scale: 1, moves: [['burst', 0, 7, 16]], heavy: true,
  },
  eye: { name: 'Door eye', hp: 10, dmg: 0, speed: 0, r: 0.4, sight: 0, kind: 'machine', sound: 'golem', still: true, moves: [], loot: null, scale: 1 },
  rust1: {
    name: 'Rustjack', unit: 'rust1', hp: 52, dmg: 12, speed: 3.3, r: 0.34, reach: 1.45, wind: 0.55, rest: 1.15, sight: 1, sound: 'rust',
    loot: 'd_rust', kind: 'person', scale: 1.5, faction: 'rust', moves: [['cut', 0, 3, 5]],
  },
  rust2: {
    name: 'Rustjack', unit: 'rust2', hp: 46, dmg: 11, speed: 3.6, r: 0.34, reach: 1.6, wind: 0.5, rest: 1, sight: 1, sound: 'rust',
    loot: 'd_rust', kind: 'person', scale: 1.5, faction: 'rust', moves: [['cut', 0, 3, 6]],
  },
  rust4: {
    name: 'Rustjack basher', unit: 'rust4', hp: 90, dmg: 20, speed: 2.7, r: 0.4, reach: 1.55, wind: 0.8, rest: 1.5, sight: 0.95, sound: 'rust',
    loot: 'd_rust', kind: 'person', scale: 1.6, faction: 'rust', moves: [['cut', 0, 3, 4]], heavy: true,
  },
  rustbow: {
    name: 'Rustjack bow', unit: 'rustbow', hp: 36, dmg: 11, speed: 3, r: 0.32, reach: 8, wind: 0.85, rest: 1.6, sight: 1.1, sound: 'rust',
    loot: 'd_rust', kind: 'person', scale: 1.5, faction: 'rust', moves: [['shoot', 0, 2, 7]], keep: 5.4,
  },
  oldsaw: {
    name: 'Old Saw', unit: 'oldsaw', hp: 460, dmg: 26, speed: 2.9, r: 0.55, reach: 2.3, wind: 0.75, rest: 1.35, sight: 1, sound: 'saw', hurtSound: 'rust',
    loot: 'd_saw', kind: 'person', scale: 1.15, faction: 'rust', moves: [['cut', 1, 6, 14], ['wave', 9, 15, 24]], heavy: true, boss: true,
  },
  knight: {
    name: 'Sunward blade', unit: 'knight', hp: 72, dmg: 16, speed: 3.7, r: 0.34, reach: 1.7, wind: 0.6, rest: 1.05, sight: 1.05, sound: 'order',
    loot: 'd_order', kind: 'person', scale: 1.22, faction: 'order', moves: [['cut', 0, 9, 15]],
  },
  squire: {
    name: 'Sunward shield', unit: 'squire', hp: 105, dmg: 18, speed: 2.8, r: 0.4, reach: 1.5, wind: 0.75, rest: 1.35, sight: 0.95, sound: 'order',
    loot: 'd_order', kind: 'person', scale: 1.24, faction: 'order', moves: [['cut', 0, 8, 12]], shield: true, heavy: true,
  },
  archer: {
    name: 'Sunward archer', unit: 'archer', hp: 52, dmg: 15, speed: 3.1, r: 0.34, reach: 9, wind: 0.95, rest: 1.7, sight: 1.2, sound: 'order',
    loot: 'd_order', kind: 'person', scale: 1.1, faction: 'order', moves: [['shoot', 1, 11, 14]], keep: 5.6,
  },
  captain: {
    name: 'Captain Vance', unit: 'captain', hp: 560, dmg: 26, speed: 3.5, r: 0.44, reach: 2.1, wind: 0.6, rest: 1.1, sight: 1.1, sound: 'captain',
    loot: 'd_captain', kind: 'person', scale: 1.12, faction: 'order',
    moves: [['cut', 5, 7, 11], ['cut', 13, 17, 20], ['wave', 21, 27, 32]], heavy: true, boss: true,
  },
  hound: {
    name: 'Bloom hound', unit: 'hound', hp: 42, dmg: 12, speed: 4.6, r: 0.34, reach: 1.9, wind: 0.5, rest: 1.25, sight: 1, sound: 'beast',
    loot: 'd_beast', kind: 'beast', scale: 1.3, moves: [['leap', 0, 6, 10]],
  },
  hollow: {
    name: 'Hollow', unit: 'hollow', hp: 150, dmg: 22, speed: 3, r: 0.42, reach: 1.8, wind: 0.75, rest: 1.25, sight: 1, sound: 'hollow',
    loot: 'd_beast', kind: 'person', scale: 1.25, moves: [['cut', 0, 6, 9]], heavy: true,
  },
  crab: {
    name: 'Mirror crab', unit: 'crab', hp: 170, dmg: 9, speed: 2.4, r: 0.6, reach: 1.9, wind: 1, rest: 1.8, sight: 0.75, sound: 'crab',
    loot: 'd_crab', kind: 'beast', scale: 1.35, moves: [['snap', 3, 15, 30]], heavy: true, swims: true,
  },
  sentry: {
    name: 'Court sentry', unit: 'sentry', hp: 120, dmg: 19, speed: 2.7, r: 0.38, reach: 1.7, wind: 0.75, rest: 1.3, sight: 0.95, sound: 'golem',
    loot: 'd_machine', kind: 'machine', scale: 1.2, moves: [['cut', 0, 6, 9]], shield: true, heavy: true,
  },
  sentinel: {
    name: 'Court sentinel', unit: 'sentinel', hp: 135, dmg: 25, speed: 2.9, r: 0.38, reach: 1.85, wind: 1, rest: 1.3, sight: 1.05, sound: 'golem',
    loot: 'd_machine', kind: 'machine', scale: 1.2, moves: [['cut', 0, 10, 12]], heavy: true,
  },
  cutter: {
    name: 'Court cutter', unit: 'cutter', hp: 95, dmg: 18, speed: 3.4, r: 0.36, reach: 5, wind: 0.6, rest: 1.6, sight: 1, sound: 'cutter',
    loot: 'd_machine', kind: 'machine', scale: 1.2, moves: [['blink', 0, 24, 33]],
  },
  footpad: {
    name: 'Roof crew', unit: 'footpad', hp: 62, dmg: 15, speed: 3.9, r: 0.32, reach: 1.7, wind: 0.5, rest: 1, sight: 1, sound: 'hand',
    loot: 'd_hand', kind: 'person', scale: 1.5, faction: 'crew', moves: [['cut', 3, 7, 9]], leaps: true,
  },
  handblade: {
    name: 'Hand blade', unit: 'handblade', hp: 88, dmg: 18, speed: 4.3, r: 0.34, reach: 1.8, wind: 0.5, rest: 0.95, sight: 1.05, sound: 'hand',
    loot: 'd_hand', kind: 'person', scale: 1.1, faction: 'hand', moves: [['cut', 0, 5, 6], ['cut', 0, 5, 6], ['blink', 7, 12, 21]], leaps: true,
  },
  stars: {
    name: 'Star-thrower', unit: 'stars', hp: 58, dmg: 14, speed: 3.6, r: 0.32, reach: 9, wind: 0.75, rest: 1.35, sight: 1.15, sound: 'hand',
    loot: 'd_hand', kind: 'person', scale: 1.1, faction: 'hand', moves: [['stars', 1, 8, 13]], keep: 5, leaps: true,
  },
  naginata: {
    name: 'House guard', unit: 'naginata', hp: 130, dmg: 21, speed: 3.2, r: 0.36, reach: 2.3, wind: 0.7, rest: 1.2, sight: 1, sound: 'order',
    loot: 'd_hand', kind: 'person', scale: 1.14, faction: 'hand', moves: [['cut', 0, 3, 5], ['cut', 0, 3, 5], ['wave', 11, 15, 21]], heavy: true,
  },
  palaceguard: {
    name: 'Lacquer guard', unit: 'palaceguard', hp: 190, dmg: 24, speed: 2.8, r: 0.42, reach: 1.9, wind: 0.85, rest: 1.35, sight: 0.9, sound: 'golem',
    loot: 'd_machine', kind: 'machine', scale: 1.2, faction: 'hand', moves: [['cut', 0, 5, 9], ['cut', 0, 5, 9], ['burst', 14, 20, 27]], heavy: true, shield: true,
  },
  oni: {
    name: 'Doorman', unit: 'oni', hp: 300, dmg: 30, speed: 2.7, r: 0.6, reach: 2.2, wind: 0.95, rest: 1.5, sight: 0.8, sound: 'saw', hurtSound: 'rust',
    loot: 'd_hand', kind: 'person', scale: 1.3, faction: 'hand', moves: [['burst', 0, 4, 7], ['cut', 0, 4, 7]], heavy: true,
  },
  shade: {
    name: 'Shade', unit: 'shade', hp: 82, dmg: 19, speed: 4, r: 0.34, reach: 5.4, wind: 0.6, rest: 1.4, sight: 1.1, sound: 'hollow',
    loot: 'd_hand', kind: 'person', scale: 1.2, faction: 'hand', moves: [['blink', 2, 8, 13]], leaps: true,
  },
  cat: {
    name: 'Garden cat', unit: 'cat', hp: 70, dmg: 17, speed: 5, r: 0.4, reach: 2.2, wind: 0.5, rest: 1.15, sight: 0.95, sound: 'beast',
    loot: null, kind: 'beast', scale: 1.25, faction: 'hand', moves: [['leap', 4, 9, 14]], leaps: true,
  },
  cinnabar: {
    name: 'Lord Cinnabar', unit: 'cinnabar', hp: 2500, dmg: 33, speed: 5.2, r: 0.5, reach: 2.6, wind: 0.7, rest: 1, sight: 9, sound: 'cinnabar',
    loot: null, kind: 'person', scale: 1.24, boss: true, heavy: true, leaps: true, faction: 'hand', moves: [['cut', 0, 7, 17]],
  },
  warden: {
    name: 'The Last Warden', unit: 'warden', hp: 1200, dmg: 33, speed: 2.1, r: 1, reach: 3, wind: 0.95, rest: 1.25, sight: 2, sound: 'warden',
    loot: 'd_warden', kind: 'machine', scale: 1.75, moves: [], heavy: true, boss: true,
  },
};

// body parts you can pick in Focus: [name, odds, damage, where on the body, what it does]
export const PARTS = {
  person: {
    head: { name: 'Head', odds: 0.62, dmg: 2.1, at: 0.86, side: 0, does: 'stun', say: 'Dazes' },
    arms: { name: 'Arms', odds: 0.74, dmg: 0.9, at: 0.58, side: 1, does: 'weaken', say: 'Weakens their blows' },
    body: { name: 'Body', odds: 0.95, dmg: 1.15, at: 0.5, side: -1, does: null, say: 'Easy to hit' },
    legs: { name: 'Legs', odds: 0.8, dmg: 0.9, at: 0.14, side: 0, does: 'slow', say: 'Slows them' },
  },
  beast: {
    head: { name: 'Eyes', odds: 0.6, dmg: 2, at: 0.7, side: 1, does: 'stun', say: 'Dazes' },
    body: { name: 'Shell', odds: 0.95, dmg: 1.1, at: 0.45, side: -1, does: null, say: 'Easy to hit' },
    legs: { name: 'Legs', odds: 0.78, dmg: 0.9, at: 0.1, side: 0, does: 'slow', say: 'Slows it' },
  },
  machine: {
    head: { name: 'Lens', odds: 0.58, dmg: 1.7, at: 0.86, side: 0, does: 'stun', say: 'Blinds it' },
    core: { name: 'Core', odds: 0.52, dmg: 2.7, at: 0.52, side: -1, does: null, say: 'Hard to hit, hurts most' },
    arms: { name: 'Arm', odds: 0.75, dmg: 0.9, at: 0.55, side: 1, does: 'weaken', say: 'Weakens its blows' },
    legs: { name: 'Legs', odds: 0.8, dmg: 0.9, at: 0.12, side: 0, does: 'slow', say: 'Slows it' },
  },
};
