// The journal: what each job is, what to do next, and where the marker points.
const at = (place, x, z) => ({ place, x, z });

export const QUESTS = {
  wake: {
    name: 'Wake Up',
    about: 'Two hundred and six years is long enough. Get out of Shelter Nine.',
    steps: {
      talk: ['Talk to the robot', () => at('shelter', 12.4, 6)],
      parts: ['Search the stores for a spring, a coil and glass', () => at('shelter', 22.5, 5)],
      bench: ['Build a pistol at the workbench', () => at('shelter', 20.4, 4.2)],
      eye: ['Shoot out the door’s eye, using Focus', () => at('shelter', 23, 20)],
      ward: ['Get past the ward without being eaten', () => at('shelter', 21.8, 37)],
      lift: ['Ride the lift up', () => at('shelter', 22, 43.5)],
    },
  },
  lamp: {
    main: true,
    name: 'Keep the Lamp Lit',
    about: 'Lowlight’s Lamp is dying. There’s a brightstone core under the old courthouse, and the Sunward Order is camped on the doorstep.',
    steps: {
      find: ['Find people. There’s smoke to the west', () => at('reach', 28, 72)],
      gate: ['Get into the Undercourt: talk, sneak or fight', (g) => (g.count('writ') || g.count('gatekey') || g.state.flags.gateOpen ? at('reach', 82, 19) : g.state.flags.knowsDrain && !g.state.flags.met_vance ? at('reach', 64, 24) : at('reach', 85, 36))],
      breakers: ['Throw the two breakers to open the Great Door', (g) => (g.state.flags.breaker_east ? at('court', 5.6, 55) : at('court', 48, 46))],
      warden: ['Face the Last Warden', () => at('court', 26.5, 22)],
      core: ['Take the core from behind the bench', () => at('court', 26.5, 8)],
      choose: ['Decide who gets the core: Harrow, Vance or Inkwell', () => at('reach', 30, 72)],
      done: ['You chose.', () => null],
    },
  },
  quiet: {
    main: true,
    name: 'Ask Me When It’s Quiet',
    about: 'Somebody has written to you every year for two hundred and six years. She lives on the Lantern Stair, past the western haze, in a house with no lantern.',
    steps: {
      letter: ['Read the letter that fell out of the sky', (g) => { const t = g.world.things.find((q) => q.kind === 'letter'); return t ? at('reach', t.x, t.z) : null; }],
      west: ['Walk into the western haze with the lantern', () => at('reach', 3, 92.6)],
      dark: ['Find the house with no lantern, two terraces up', () => at('stair', 16, 75.4)],
      house: ['Get into the High House: door, kitchens, water or roofs', (g) => (g.count('invite') && g.masked() ? at('stair', 50, 21.6) : at('stair', 50, 40))],
      door: ['Open the door that listens. It wants quiet', () => at('house', 30.5, 23)],
      seven: ['Talk to Seven', () => at('house', 31.6, 13)],
      roof: ['Face Lord Cinnabar on the roof', () => at('roof', 23, 18.4)],
      done: ['It’s quiet.', () => null],
    },
  },
  two: {
    name: 'Two of Five',
    about: 'Helm keeps looking up. There’s a second small machine in the strongroom of the High House, and this one has wings.',
    steps: {
      find: ['Get into the High House strongroom', () => at('house', 12, 22.6)],
      done: ['Wing is awake. Three to go.', () => null],
    },
  },
  pledges: {
    name: 'Kettle, Comb, Leg',
    about: 'Roof crews robbed Old Pledge and dropped what they took all over the mountain. None of it’s worth anything. He promised to look after it.',
    steps: {
      find: ['Search the rooftops for a kettle, a comb and a leg', (g) => {
        if (g.story.pledges() === 3) return at('stair', 64.4, 92);
        const t = g.place === 'stair' && g.world.things.find((q) => !q.gone && /^pledge\d/.test(q.id || ''));
        return t ? at('stair', t.x, t.z) : at('stair', 64.4, 92);
      }],
      done: ['He’ll look after them properly now.', () => null],
    },
  },
  spring: {
    name: 'Cold Feet',
    about: 'The hot spring that feeds the bathhouse has stopped. Its wellhouse stands on the terrace above.',
    steps: {
      find: ['Clear the wellhouse above the bath. Firepots help', () => at('stair', 91.4, 83.6)],
      tell: ['Go and feel the water', () => at('stair', 84, 99)],
      done: ['Two hundred years of prison, down the drain.', () => null],
    },
  },
  words: {
    name: 'What the Crown Said',
    about: 'The fallen pieces of the Crown hum when you come near. Four words held a city up in the sky. Each big piece still knows one.',
    steps: {
      rise: ['Listen to the fallen piece by the shelter', () => at('reach', 65, 119.6)],
      hold: ['Listen to the great piece at Crownfall', () => at('reach', 58.4, 59)],
      west: ['Another piece fell in the west, past the haze', (g) => (g.state.flags.letter ? at('stair', 56.8, 122.4) : null)],
      hush: ['Something in the palace garden makes no sound at all', () => at('stair', 19.2, 34.6)],
      last: ['One word left, and it isn’t in any of the stones', () => null],
      done: ['You know every word it had left.', () => null],
    },
  },
  saw: {
    name: 'The Saw’s Teeth',
    about: 'Old Saw’s Rustjacks prey on the eastern road. Lowlight will pay for the tooth off his blade. So, in her way, will Captain Vance.',
    steps: {
      hunt: ['Beat Old Saw in the Rustjack Yard', () => at('reach', 88, 84)],
      claim: ['Take the tooth to Barley, or to Captain Vance', (g) => (g.state.flags.vanceDeal && !g.count('writ') ? at('reach', 86, 36) : at('reach', 27, 59))],
      done: ['The road is safer.', () => null],
    },
  },
  wolf: {
    name: 'Biscuit',
    about: 'Pocket’s wolf ran off when the Lamp flickered. She’s mostly good.',
    steps: {
      look: ['Look for Bramble where the big stones lean', () => at('reach', 22, 30)],
      home: ['Tell Pocket that Bramble is safe', () => at('reach', 22.4, 74)],
      done: ['Bramble is yours, except on Sundays.', () => null],
    },
  },
  five: {
    name: 'One of Five',
    about: 'Five small machines once made one great one. The Crown locked them in five different holes.',
    steps: {
      cell: ['Find a power cell. Old Saw has one', () => at('reach', 101, 76)],
      helm: ['Find the first machine, under the courthouse', () => at('court', 43, 35)],
      done: ['Helm is awake. Four to go.', () => null],
    },
  },
  verdict: {
    name: 'The Verdict',
    about: 'Mother Vellum wants to know what the old court decided, and daren’t read it herself.',
    steps: {
      find: ['Read The Verdict in the Undercourt’s records', () => at('court', 12, 48)],
      tell: ['Tell Mother Vellum what it said', () => at('reach', 18.4, 80)],
      done: ['She filed it under “Unfinished”.', () => null],
    },
  },
  hand: {
    name: 'The Hand’s Offer',
    about: 'Mister Inkwell pays three hundred chips for the core, and doesn’t mind what happens to Lowlight.',
    steps: {
      offer: ['Sell the core to Inkwell, or don’t', () => at('reach', 78, 104)],
      done: ['Settled.', () => null],
    },
  },
  moon: {
    name: 'A Man from the Moon',
    about: 'Captain Halloway fell out of the sky with a cracked helmet and named the crabs.',
    steps: {
      glass: ['Bring Halloway three pieces of clear glass', () => at('reach', 25.4, 108)],
      done: ['He can breathe. Trevor is still a crab.', () => null],
    },
  },
};

// places that show on the map once you've been there, or been told
export const PLACES = [
  { id: 'yard', name: 'Shelter Nine', x: 58.5, z: 117, rest: 'yard' },
  { id: 'lowlight', name: 'Lowlight', x: 28, z: 72, rest: 'inn' },
  { id: 'ordercamp', name: 'Order Camp', x: 82, z: 36 },
  { id: 'rustyard', name: 'Rustjack Yard', x: 96, z: 83 },
  { id: 'crater', name: 'Crownfall', x: 58, z: 57 },
  { id: 'marsh', name: 'Mirror Marsh', x: 25, z: 107 },
  { id: 'arch', name: 'The Leaning Arch', x: 22, z: 28 },
  { id: 'redtent', name: 'The Red Tent', x: 78, z: 102, rest: 'broker' },
  { id: 'fork', name: 'The Fork', x: 58, z: 90, rest: 'fork' },
  { id: 'gully', name: 'Gully Camp', x: 57, z: 42, rest: 'gully' },
  { id: 'stairfoot', name: 'The Foot of the Stair', x: 42, z: 121, rest: 'foot', in: 'stair' },
  { id: 'stairmarket', name: 'Lantern Market', x: 50, z: 99, in: 'stair' },
  { id: 'middlesteps', name: 'The Middle Steps', x: 72.6, z: 78, rest: 'steps', in: 'stair' },
  { id: 'highstreet', name: 'The Patient Kettle', x: 65, z: 57, rest: 'kettle', in: 'stair' },
  { id: 'grounds', name: 'The Palace Grounds', x: 50, z: 34, in: 'stair' },
];
