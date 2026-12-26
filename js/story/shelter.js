// Shelter Nine: Toggle wakes you up.
// In every file here:  say = what they say (one bubble each)
//   opts = what you can answer:  t text, go next part, end stops the talk,
//   need [skill, level] a check, fail where a failed check goes, if when it shows, do what happens

export const toggle = {
  name: 'Toggle',
  voice: 1.9,
  start: (g) => (g.state.past ? (g.state.friends.includes('toggle') ? 'chat' : 'thumb') : 'wake'),
  nodes: {
    wake: {
      say: [
        'Good morning! It is morning somewhere. Please do not bite.',
        'You are Sleeper One-One-Four. You have been asleep for two hundred and six years, one month and a bit. The bit was my fault.',
      ],
      opts: [
        { t: 'Where am I?', go: 'where' },
        { t: 'What are you?', go: 'who' },
        { t: 'What did I do?', go: 'crime' },
      ],
    },
    where: {
      say: ['Shelter Nine. It is a prison, but we do not say so, because of morale.', 'The world ended while you were out. It has grown back since. I have only heard it through the door.'],
      opts: [
        { t: 'And what are you?', go: 'who' },
        { t: 'Why was I in prison?', go: 'crime' },
      ],
    },
    who: {
      say: ['Toggle! I look after the sleepers. There were forty of you.', 'Now there is a you.'],
      opts: [
        { t: 'Where is this place?', go: 'where' },
        { t: 'Why was I locked up?', go: 'crime' },
      ],
    },
    crime: {
      say: ['I do not know. Your record was burned. On purpose, I think: it has thumbprints.', 'So I have to ask, and you have to be honest. What were you in for?'],
      opts: [
        { t: 'I broke things.', tag: 'Blade +2', do: (g) => g.setPast('blade'), go: 'name' },
        { t: 'I shot first.', tag: 'Pistol +2', do: (g) => g.setPast('pistol'), go: 'name' },
        { t: 'I took things.', tag: 'Sneak +2', do: (g) => g.setPast('sneak'), go: 'name' },
        { t: 'I said things.', tag: 'Talk +2', do: (g) => g.setPast('talk'), go: 'name' },
        { t: 'I built things.', tag: 'Tinker +2', do: (g) => g.setPast('tinker'), go: 'name' },
        { t: 'I got away. Usually.', tag: 'Legs +2', do: (g) => g.setPast('legs'), go: 'name' },
      ],
    },
    name: {
      say: ['Noted! In pencil.', 'And what do people call you, when they are not calling you One-One-Four?'],
      ask: { hint: 'Your name', value: 'Wren', save: (g, v) => g.setName(v) },
      go: 'thumb',
    },
    thumb: {
      say: [
        (g) => `Hello, ${g.state.name}. Here is your sword. They buried you with it. Regulations are strange.`,
        'The door to the hall is jammed, but I can open it. I have a thumb. Shall I come with you? I have finished all my other jobs.',
      ],
      opts: [
        { t: 'Toggle, the thumb.', do: (g) => g.story.toggleJoins(), end: true },
        { t: 'You’re coming with me?', go: 'coming' },
      ],
    },
    coming: {
      say: ['You are my only sleeper, and you are awake. If I stay, I am a robot looking at a wall.'],
      opts: [{ t: 'Then let’s go. The thumb, please.', do: (g) => g.story.toggleJoins(), end: true }],
    },
    chat: {
      say: [(g) => g.story.toggleSays()],
      opts: [
        { t: 'What should we do next?', go: 'next' },
        { t: 'What do you make of all this?', go: 'think' },
        { t: 'Nothing. Carry on.', end: true },
      ],
    },
    next: { say: [(g) => g.story.toggleHint()], opts: [{ t: 'Good point.', end: true }] },
    think: {
      say: [
        (g) => {
          const f = g.state.flags;
          if (f.sentenced) return 'You broke the Crown? The WHOLE Crown? …Did you have a good reason? I will assume it was a good reason.';
          if (g.state.place === 'court') return 'I do not like it here. The sentries have my cousin’s eyes.';
          if (g.state.place === 'reach') return 'It is so big! And red. I had a picture of outside. In the picture it was green.';
          return 'I dusted this place for two hundred and six years. I will not miss it. I might miss the dusting.';
        },
      ],
      opts: [{ t: 'Come on.', end: true }],
    },
  },
};

// what Toggle says out loud as you walk into a place, once each
export const barks = {
  stores: 'Spare parts! Take what you like. The owners are past minding.',
  bench: 'A spring, a coil and some glass make a pistol. I read that on a poster telling people not to.',
  boiler: 'Careful. Glowmites. They drink the pipes and spit it back.',
  eye: 'That door only opens for its eye. I would never suggest shooting it. I would look the other way, though.',
  ward: 'Shh. That is Sleeper Sixty. He woke up early, and wrong. We could tiptoe.',
  records: 'Your file was in here. The paper is ash, but the drum underneath survived. Only a Crown machine could read it.',
  lift: 'I have never been up. Is it big?',
  town: 'People! Lots of them! They have hats!',
  camp: 'Those are the Sunward Order. They collect dangerous old things. I am going to stand behind you.',
  crater: 'That fell off the Crown. Do not lick the crystals. I am told people try.',
  rust: 'Rustjacks. They would take me apart to see if there is a smaller me inside. There is not. I checked.',
  arch: 'Something is crying under that arch.',
  draft: 'Warm air! The broken pieces still push it up. If we jump in and I hold on to you, it will push us up as well.',
  stairfoot: 'Lanterns! All the way up! I have started counting. I may have to start again.',
  market: 'Everybody here has a mask on. I have checked mine. I do not have one. I have this.',
  steps: 'The roofs are very close together. I believe somebody planned that.',
  gardens: 'We are not supposed to be here. I can tell, because it is so tidy.',
  party: 'It is a party! I am told you stand near the food.',
  court: 'A courthouse! Your courthouse, I think. How nostalgic.',
};
