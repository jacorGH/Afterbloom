// People you meet outside the walls.
const ended = (g) => g.state.flags.ended;

export const vance = {
  name: 'Captain Vance',
  voice: 0.95,
  start: (g) => {
    const f = g.state.flags;
    if (ended(g)) return `end_${ended(g)}`;
    if (g.count('core')) return 'core';
    if (g.disguised('order')) return f.vanceFooled ? 'fooled2' : 'plate';
    if (g.count('writ') || f.gateOpen) return 'go';
    if (g.count('sawtooth') && f.vanceDeal) return 'tooth';
    return f.met_vance ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['You smell of cold storage. You’re one of the sleepers.', 'Captain Vance, Sunward Order. You may warm your hands at my fire. You may not go near that door.'],
      do: (g) => g.story.metVance(),
      opts: [
        { t: 'I need what’s behind it. A town is dying.', go: 'town' },
        { t: 'What does the Order do?', go: 'order' },
        { t: 'I’ll just warm my hands, then.', end: true },
      ],
    },
    order: {
      say: ['We find the things that broke the world, and we put them where nobody can use them again.', 'I’ve buried eleven cores. I’ve also buried the people who fought over the first three. That’s how we learned to do it quietly.'],
      opts: [
        { t: 'Lowlight will go dark without one.', go: 'town' },
        { t: 'How do I join?', go: 'join' },
        { t: 'I see.', end: true },
      ],
    },
    join: { say: ['You bring something you could have kept, and you give it to us instead. That’s the whole test. Most people fail it.'], opts: [{ t: 'I’ll remember that.', end: true }] },
    town: {
      say: ['Lowlight. Ninety-one people. I know. I count them every time we ride past.', 'Light that Lamp, and in a year everyone with a sword knows it’s there. I’ve seen that year. The answer is no.'],
      opts: [
        { t: 'How many towns went dark because you locked the lamp away?', need: ['talk', 3], fail: 'nofail', go: 'moved' },
        { t: 'What would change your mind?', go: 'deal' },
        { t: 'Then I’ll find another way.', go: 'warn' },
      ],
    },
    nofail: { say: ['You’ve practised that. It needs more practice.'], opts: [{ t: 'What would change your mind?', go: 'deal' }, { t: 'I’ll be back.', end: true }] },
    moved: {
      say: ['…Four.', 'Four towns. I have their names in the back of this book, where my officers won’t see them.', 'Here. My writ. Go in, bring it out, and look me in the eye when you decide where it goes. That’s all I’m asking for.'],
      do: (g) => g.story.getWrit('talk'),
      opts: [{ t: 'I will.', end: true }],
    },
    deal: {
      say: ['Old Saw has killed six of mine this winter. I’m not allowed to leave this door to go and thank him.', 'Bring me the tooth off his blade, and I’ll know you’re someone who finishes things. Then we’ll talk about doors.'],
      do: (g) => {
        g.flag('vanceDeal');
        g.quest('saw', 'hunt');
      },
      opts: [{ t: 'One tooth. Got it.', end: true }],
    },
    warn: { say: ['I’d sooner you didn’t. My people are good, and they’re bored, and that’s a bad mixture to creep past.'], opts: [
        { t: 'Understood.', end: true },
        { t: 'Then I’ll go through you.', tag: 'Attack', do: (g) => g.story.attackOrder(), end: true },
      ] },
    again: {
      say: ['Still here, sleeper. So is the door.'],
      opts: [
        { t: 'How many towns went dark because you locked the lamp away?', need: ['talk', 3], fail: 'nofail', go: 'moved' },
        { t: 'What would change your mind?', go: 'deal', if: (g) => !g.state.flags.vanceDeal },
        { t: 'Tell me about the Order.', go: 'order' },
        { t: 'I’m done asking nicely.', go: 'warn' },
        { t: 'Never mind.', end: true },
      ],
    },
    tooth: {
      say: ['That’s his. …Six candles tonight, then, and I can finally light them.', 'You finish things. Here’s my writ. Go in with my blessing, for what it’s worth down there. And bring it to me first.'],
      do: (g) => g.story.getWrit('tooth'),
      opts: [{ t: 'We’ll see.', end: true }],
    },
    go: { say: ['The door’s yours. Whatever’s down there still thinks the Crown is standing. Be polite to it.'], opts: [{ t: 'I’m always polite.', end: true }] },
    plate: {
      say: ['You’re not one of my twelve. Where did you come from, soldier?'],
      opts: [
        { t: 'Highmont. I’m the relief for the inner door.', need: ['talk', 2], fail: 'platefail', go: 'fooled' },
        { t: 'I’m new.', go: 'new' },
        { t: 'Wrong tent. Sorry, Captain.', end: true },
      ],
    },
    new: { say: ['So new that nobody told you we lost Highmont in the spring? …Walk away from my door, whoever you are. Slowly.'], opts: [{ t: 'Yes, Captain.', end: true }] },
    platefail: { say: ['Highmont fell in the spring. I carried the colours out myself.', 'You’re wearing a dead friend of mine. Take it off, or I will.'], do: (g) => g.story.unmasked(), opts: [{ t: 'Ah.', end: true }] },
    fooled: {
      say: ['Highmont? I thought… no. If anyone got out, I’m glad of it.', 'Take the key, then. Two hours on the inner door. Don’t touch anything that hums.'],
      do: (g) => {
        g.flag('vanceFooled');
        g.story.getWrit('disguise');
      },
      opts: [{ t: 'Yes, Captain.', end: true }],
    },
    fooled2: { say: ['Two hours, soldier. And stand up straight.'], opts: [{ t: 'Captain.', end: true }] },
    core: {
      say: ['So it’s true. Warm, isn’t it? They always are. That’s how they get you.', 'Give it to me and it goes where no army will ever find it. Or carry it to your town, and I’ll put a guard on the road and pray. I won’t draw on you. I’m tired.'],
      opts: [
        { t: 'Take it. Lock it away for good.', tag: 'Ends the chapter', go: 'sure' },
        { t: 'Lowlight needs it more.', go: 'letgo' },
        { t: 'I haven’t decided.', end: true },
      ],
    },
    letgo: { say: ['Then put it somewhere high, and teach their children to be quiet about it.', 'I hope you’re right. I’ve been waiting eleven cores for somebody to be right.'], opts: [{ t: 'So do I.', end: true }] },
    sure: {
      say: ['You could have kept it. You know that’s the test?', 'Say it plainly, so I can write it down. You’re giving it to the Order.'],
      opts: [
        { t: 'I’m giving it to the Order.', do: (g) => g.story.finish('order'), end: true },
        { t: 'Wait. Not yet.', end: true },
      ],
    },
    end_order: { say: ['Twelve. I’ve written your name next to it. You’re one of us now, if you want to be.', 'We’re giving Lowlight an hour a night. It’s against the rules. I’ve decided the rules can be tired too.'], opts: [{ t: 'Captain.', end: true }] },
    end_town: { say: ['I can see it from here, you know. At night. Your Lamp.', 'I should hate it. I’ve moved my chair so I can see it better.'], opts: [{ t: 'It suits you.', end: true }] },
    end_hand: { say: ['You sold it. To THEM. I’d have let you give it to the town.', 'Get out of my camp.'], opts: [{ t: '…', end: true }] },
  },
};

export const sunpriest = {
  name: 'Brother Corwin',
  voice: 1.3,
  start: (g) => (g.state.flags.met_corwin ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['Sun’s blessing on you! Are you here to be good? It’s very quiet work.', 'I mind the lamps and the prayers, and I do NOT mind the captain’s white chest, where she keeps the gate key. I’m not meant to say that part.'],
      do: (g) => g.flag('met_corwin'),
      opts: [
        { t: 'What white chest?', go: 'chest' },
        { t: 'What’s behind the door?', go: 'door' },
        { t: 'Sun’s blessing.', end: true },
      ],
    },
    chest: { say: ['The one beside her tent. Oh no. I did it again.'], opts: [{ t: 'I didn’t hear a thing.', end: true }] },
    door: { say: ['A courtroom that never stopped. We sent in four. It tried them. For trespass, loitering and hats.'], opts: [{ t: 'Hats?', end: true }] },
    again: { say: ['I’m not talking to you. I say things.'], opts: [{ t: 'Good man.', end: true }] },
  },
};

export const inkwell = {
  name: 'Mister Inkwell',
  voice: 0.85,
  start: (g) => {
    if (ended(g)) return ended(g) === 'hand' ? 'end_hand' : 'end_other';
    if (g.count('core')) return 'core';
    return g.state.flags.met_inkwell ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['A sleeper, a robot and a very fine hat. My evening improves.', 'Inkwell. I represent the Lacquer Hand, in the sense that a fishhook represents a fisherman. Sit. I buy things people haven’t stolen yet.'],
      do: (g) => g.flag('met_inkwell'),
      opts: [
        { t: 'What are you buying?', go: 'offer' },
        { t: 'What are you selling?', do: (g) => g.ui.shop('inkwell'), end: true },
        { t: 'Not interested.', end: true },
      ],
    },
    offer: {
      say: ['There’s a brightstone core under the courthouse. I’ll give you three hundred chips for it.', 'Three hundred. For a light bulb. You could buy a town with that, and I happen to know one that’ll be going cheap.'],
      do: (g) => g.quest('hand', 'offer'),
      opts: [
        { t: 'Make it four hundred.', need: ['talk', 3], fail: 'nomore', go: 'more', do: (g) => g.flag('inkwellMore') },
        { t: 'What would the Hand do with it?', go: 'use' },
        { t: 'How do I get in?', go: 'in' },
        { t: 'I’ll think about it.', end: true },
      ],
    },
    nomore: { say: ['Adorable. Three hundred.'], opts: [{ t: 'How do I get in?', go: 'in' }, { t: 'I’ll think about it.', end: true }] },
    more: { say: ['…I had a speech ready about how you’d never get four hundred. It was a good speech. Fine.'], opts: [{ t: 'How do I get in?', go: 'in' }, { t: 'Pleasure.', end: true }] },
    use: { say: ['Sell it to someone worse. Who’ll sell it to someone worse than that. It’s called an economy.'], opts: [{ t: 'How do I get in?', go: 'in' }, { t: 'I’ll think about it.', end: true }] },
    in: {
      say: ['There’s a drain, west of their wall. There’s always a drain. One archer walks the gully above it, and she’s blind as a boot after dark.', 'My silks would help. My silks always help.'],
      do: (g) => g.flag('knowsDrain'),
      opts: [{ t: 'Show me the silks.', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Thanks.', end: true }],
    },
    again: {
      say: ['The fire’s warm and the offer stands.'],
      opts: [
        { t: 'Trade.', do: (g) => g.ui.shop('inkwell'), end: true },
        { t: 'Remind me about the offer.', go: 'offer' },
        { t: 'Teach me to move like you.', tag: '40 chips: Sneak up', if: (g) => !g.state.flags.inkwellTaught, do: (g) => g.story.lesson('sneak', 40, 'inkwellTaught'), end: true },
        { t: 'Goodnight.', end: true },
      ],
    },
    core: {
      say: ['Is that a core in your coat, or have you swallowed the sun?', (g) => `${g.state.flags.inkwellMore ? 'Four' : 'Three'} hundred chips. Right here, right now. No speeches about towns. We both know there’s a town.`],
      opts: [
        { t: 'Sold.', tag: 'Ends the chapter', go: 'sure' },
        { t: 'No.', go: 'no' },
      ],
    },
    no: { say: ['Ah. You’re going to do something noble. I’ll leave the lamp on till you get over it.'], opts: [{ t: 'Goodbye, Inkwell.', end: true }] },
    sure: {
      say: ['No second thoughts, no refunds. Ninety-one people will know your name. Hand it over?'],
      opts: [
        { t: 'Hand it over.', do: (g) => g.story.finish('hand'), end: true },
        { t: 'No. I’m keeping it.', end: true },
      ],
    },
    end_hand: { say: ['It’s already changed hands twice. Beautiful. You have a talent for this, and I mean that as a warning.'], opts: [{ t: 'Trade.', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Goodnight.', end: true }] },
    end_other: { say: ['You gave it AWAY. I’ve told everyone. They think I’m making it up.'], opts: [{ t: 'Trade.', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Goodnight.', end: true }] },
  },
};

export const sorrel = {
  name: 'Sorrel',
  voice: 1.2,
  start: (g) => (g.state.flags.met_sorrel ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['Mushroom? It’s only a bit singing. No? More for me.', 'Sorrel. I walk, I sell, I mind my own business. For instance, I haven’t noticed there’s a drain up that gully.'],
      do: (g) => {
        g.flag('met_sorrel');
        g.flag('knowsDrain');
      },
      opts: [
        { t: 'What else haven’t you noticed?', go: 'tips' },
        { t: 'Let’s trade.', do: (g) => g.ui.shop('sorrel'), end: true },
        { t: 'Safe travels.', end: true },
      ],
    },
    tips: { say: ['That the archer turns her back for a slow count of five at each end. That a clatterbox thrown the other way buys you ten.', 'And that they see a third less at night. Rest at the fire till dark, if you’re the creeping sort.'], opts: [{ t: 'Let’s trade.', do: (g) => g.ui.shop('sorrel'), end: true }, { t: 'You’re a friend.', end: true }] },
    again: { say: ['Still walking, still selling. You?'], opts: [{ t: 'Trade.', do: (g) => g.ui.shop('sorrel'), end: true }, { t: 'About that gully…', go: 'tips' }, { t: 'Still walking.', end: true }] },
  },
};

export const moonman = {
  name: 'Captain Halloway',
  voice: 0.9,
  start: (g) => {
    const f = g.state.flags;
    if (f.moonHelped) return 'friend';
    return f.met_moon ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['Halt, Earthling! I claim this puddle for the Moon!', '…Sorry. I’ve been practising that for eleven years, and you’re the first one to turn up.'],
      do: (g) => g.flag('met_moon'),
      opts: [
        { t: 'You’re from the MOON?', go: 'moon' },
        { t: 'It’s a nice puddle.', go: 'puddle' },
        { t: 'I’m going to back away now.', end: true },
      ],
    },
    puddle: { say: ['It is! I’ve named the crabs. That one’s Trevor. Trevor hates me.'], opts: [{ t: 'And you’re from the Moon.', go: 'moon' }] },
    moon: {
      say: ['Top of the Crown, really. The very last room. We called it the Moon because it was cold and nobody visited. I came down in a lifeboat with a cracked helmet.', 'If you could spare three pieces of clear glass, I could fix it. I miss breathing.'],
      do: (g) => g.quest('moon', 'glass'),
      opts: [
        { t: 'Here’s your glass.', if: (g) => g.count('glass') >= 3, do: (g) => g.story.helpMoon(), go: 'thanks' },
        { t: 'You were UP there when it broke?', go: 'broke' },
        { t: 'I’ll keep an eye out.', end: true },
      ],
    },
    broke: { say: ['Not when. My grandmother was. She said everything fell, except one light. One light went UP.', 'I’ve watched for it every night since. Nobody ever asks me about that part.'], do: (g) => g.flag('lightUp'), opts: [{ t: 'I’m asking.', go: 'asking' }] },
    asking: { say: ['Then you’re the second interesting thing to happen to me. The first was Trevor.'], opts: [{ t: 'I’ll find you some glass.', end: true }] },
    again: {
      say: ['Mission log: the sleeper returns. Trevor remains hostile.'],
      opts: [
        { t: 'Three pieces of glass, as ordered.', if: (g) => g.count('glass') >= 3, do: (g) => g.story.helpMoon(), go: 'thanks' },
        { t: 'You were there when it broke?', go: 'broke' },
        { t: 'At ease, Captain.', end: true },
      ],
    },
    thanks: { say: ['Oh, that’s GOOD. That’s real, dusty, swamp-flavoured AIR.', 'Take what’s in the chest. And this: the last thing my grandmother taught me. Never aim at the middle. Aim at what it can’t do without.'], opts: [{ t: 'Good advice.', end: true }] },
    friend: { say: ['Sleeper! The Moon salutes you! Trevor doesn’t, but Trevor’s a crab.'], opts: [{ t: 'Captain. Trevor.', end: true }] },
  },
};

export const choir = {
  name: 'A singer in violet',
  voice: 1.35,
  start: (g) => (g.state.flags.sentenced ? 'knows' : g.state.flags.met_choir ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['♪ …one, one, four… ♪', 'Oh. You heard that. It’s only what the stones are singing. The Violet Choir just hums along.'],
      do: (g) => g.flag('met_choir'),
      opts: [
        { t: 'Why that number?', go: 'number' },
        { t: 'What’s the Violet Choir?', go: 'who' },
        { t: 'I’m leaving.', end: true },
      ],
    },
    number: { say: ['I don’t know. They started a week ago. They sound so happy, as if somebody’s coming home.'], opts: [{ t: 'That’s not comforting.', go: 'who' }] },
    who: { say: ['Everyone says the Crown broke. We say it opened. What came out is still coming out, and it isn’t angry. It’s only new.', 'There are teeth down there, by the way. Mind the dogs.'], opts: [{ t: 'I’ll mind them.', end: true }] },
    again: { say: ['♪ …one, one, four… ♪ They’re louder when you’re near. Isn’t that funny?'], opts: [{ t: 'Hilarious.', end: true }] },
    knows: { say: ['There you are. We’d wondered what you would look like.', 'Don’t look so sad. You opened the door. Somebody had to.'], opts: [{ t: 'Stay away from me.', end: true }, { t: '…What came out?', go: 'out' }] },
    out: { say: ['Ask us again. In the next verse.'], opts: [{ t: '…', end: true }] },
  },
};

export const bramble = {
  name: 'Bramble',
  voice: 0.5,
  start: (g) => (g.campAlive('arch') ? 'danger' : 'hello'),
  nodes: {
    danger: { say: ['The wolf is backed against the stones with her hackles up. She isn’t looking at you. She’s looking behind you.'], opts: [{ t: 'Turn round.', end: true }] },
    hello: {
      say: ['A white wolf, with four small eyes floating beside the two she was born with. She growls. It isn’t a very sure growl.'],
      opts: [
        { t: '“Biscuit.”', if: (g) => g.state.flags.met_pocket, do: (g) => g.story.wolfJoins(), go: 'good' },
        { t: 'Hold out a hand.', need: ['sneak', 3], fail: 'nip', do: (g) => g.story.wolfJoins(), go: 'good' },
        { t: 'Offer the crab leg.', if: (g) => g.count('meat'), do: (g) => { g.take('meat', 1); g.story.wolfJoins(); }, go: 'good' },
        { t: 'Back away.', end: true },
      ],
    },
    nip: { say: ['She nips you, lightly, as you’d swat a fly. Somebody must know the right word.'], opts: [{ t: 'Ow.', end: true }] },
    good: { say: ['The growl stops. She leans on your leg, all of her at once, and sighs.'], opts: [{ t: 'Good girl.', end: true }] },
  },
};
