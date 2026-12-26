// The people of Lowlight.
const ended = (g) => g.state.flags.ended;
const q = (g, id) => g.state.quests[id];

export const wicket = {
  name: 'Wicket',
  voice: 0.8,
  start: (g) => {
    const f = g.state.flags;
    if (ended(g)) return `end_${ended(g)}`;
    if (g.outfitFaction() === 'rust' && !f.wicketRags) return 'rags';
    return f.met_wicket ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['Hold there. Hat, sword, small robot. You’re no Rustjack. They’d have thrown something by now.', 'Welcome to Lowlight. Mind the dark patches. There are more of them every night.'],
      do: (g) => g.flag('met_wicket'),
      opts: [
        { t: 'What’s wrong with the lights?', go: 'light' },
        { t: 'Who’s in charge?', go: 'boss' },
        { t: 'I came out of Shelter Nine.', go: 'nine' },
        { t: 'Just passing through.', end: true },
      ],
    },
    nine: {
      say: ['Nine? Nothing comes out of Nine. My gran used to put flowers on it.', '…Go and see Old Harrow. If anyone knows what to do with you, it’s him.'],
      opts: [{ t: 'Where do I find him?', go: 'boss' }],
    },
    light: {
      say: ['Our Lamp’s dying. It’s the one thing that keeps the Bloom outside the wall. When it goes, so do we.', 'Harrow’s got a plan. It needs somebody expendable. No offence.'],
      opts: [{ t: 'Where’s Harrow?', go: 'boss' }, { t: 'Some taken.', end: true }],
    },
    boss: { say: ['Old Harrow keeps the Lamp. Straight up the road to the square, look for the hat.'], opts: [{ t: 'Thanks.', end: true }] },
    again: {
      say: [(g) => (g.sky.dark > 0.5 ? 'Quiet night. I hate those.' : 'Still standing. Me and the gate both.')],
      opts: [
        { t: 'Any trouble on the road?', go: 'road' },
        { t: 'Stay safe.', end: true },
      ],
    },
    road: {
      say: ['Rustjacks in the yard to the east, under a brute called Old Saw. The Order’s camped north, at the old courthouse.', 'And don’t go down into Crownfall after dark. Or before it.'],
      opts: [{ t: 'Good to know.', end: true }],
    },
    rags: {
      say: ['HALT! …Oh, it’s you under there. Take that hood off before somebody helpful puts an arrow in it.'],
      do: (g) => g.flag('wicketRags'),
      opts: [{ t: 'How did you know?', go: 'smell' }],
    },
    smell: { say: ['You wiped your feet.'], opts: [{ t: 'Fair.', end: true }] },
    end_town: { say: ['Look at it. LOOK at it! I can see my own feet! I’d forgotten these boots were brown.'], opts: [{ t: 'They’re nice boots.', end: true }] },
    end_order: { say: ['There’s a shiny fellow standing where I stand. He says it’s “for our safety”. He’s in my spot.'], opts: [{ t: 'Sorry, Wicket.', end: true }] },
    end_hand: { say: ['Half the town’s packed. I’ll keep the gate till there’s nobody left to keep it for.', 'We heard what you got for it. I hope it’s heavy.'], opts: [{ t: '…', end: true }] },
  },
};

export const harrow = {
  name: 'Old Harrow',
  voice: 0.72,
  start: (g) => {
    const s = g.state;
    if (ended(g)) return `end_${ended(g)}`;
    if (g.count('core')) return 'core';
    if (!q(g, 'lamp') || q(g, 'lamp').stage === 'find') return 'hello';
    return s.flags.wardenDone ? 'inside' : 'again';
  },
  nodes: {
    hello: {
      say: [
        'You’re looking at the last forty hours of this town.',
        'That’s the Lamp. A splinter of the Crown, in a machine nobody can build any more. It keeps the Bloom off us: the lights in the fog, the dogs with too many eyes.',
        'It’s been fading since spring. Two more nights, I think. Then it’s a paperweight.',
      ],
      do: (g) => g.flag('met_harrow'),
      opts: [
        { t: 'Can it be fixed?', go: 'fix' },
        { t: 'Why are you telling me?', go: 'why' },
        { t: 'Sounds like a good time to leave.', go: 'leave' },
      ],
    },
    why: { say: ['Because you walked out of a tomb with a sword, and you stopped to listen. That’s two more things than my volunteers have done.'], opts: [{ t: 'So can it be fixed?', go: 'fix' }] },
    leave: { say: ['There are ninety-one of us. Four can’t walk. Nearest light is nine days west.', 'I’ve done the sum. I do it every night. It doesn’t get better.'], opts: [{ t: 'Then how do we fix it?', go: 'fix' }] },
    fix: {
      say: [
        'It needs a new heart. A brightstone core. There’s one left in walking distance, under the old courthouse to the north. The Undercourt.',
        'Trouble is, the Sunward Order’s sat on the doorstep. They say things like that belong locked up, for everyone’s good.',
      ],
      opts: [
        { t: 'I’ll get your core.', go: 'yes' },
        { t: 'What’s it worth to you?', need: ['talk', 2], fail: 'cheap', go: 'pay', do: (g) => g.flag('harrowPays') },
        { t: 'How would I get past the Order?', go: 'how' },
      ],
    },
    cheap: { say: ['Our lives. I’d hoped that would sound like more.'], opts: [{ t: '…I’ll do it.', go: 'yes' }, { t: 'How would I get past the Order?', go: 'how' }] },
    pay: { say: ['Ha! A professional. There’s a hundred chips in the Lamp fund. If there’s a Lamp, you can have it.'], opts: [{ t: 'Deal.', go: 'yes' }, { t: 'How do I get past the Order?', go: 'how' }] },
    how: {
      say: [
        'Captain Vance isn’t a monster. She’ll listen, if you give her something worth hearing.',
        'There’s an old drain west of her wall, if you’re quiet. And if you’re neither charming nor quiet… well. I see the sword.',
      ],
      opts: [{ t: 'I’ll get it done.', go: 'yes' }],
    },
    yes: {
      say: ['Then there’s a chance. North road, past the fallen piece of the Crown. You’ll see the pillars.', 'Take this. And talk to Odda in the workshop, she’ll sharpen that thing properly.'],
      do: (g) => g.story.takeJob(),
      opts: [{ t: 'Keep it lit till I’m back.', end: true }],
    },
    again: {
      say: ['Still burning. Just. Any luck with the courthouse?'],
      opts: [
        { t: 'Tell me again how to get in.', go: 'how2' },
        { t: 'What happened to the world?', go: 'world' },
        { t: 'Working on it.', end: true },
      ],
    },
    how2: { say: ['Talk Captain Vance round. Or creep down the drain, west of her camp. Or kick the front door in, and may you be lucky.'], opts: [{ t: 'Right.', end: true }] },
    world: {
      say: ['The Crown broke. You can see it did. What was inside got out, and it’s been growing ever since.', 'Some say war did it. Some say it was built wrong. My father said one person did it, on purpose, and that they had kind eyes.'],
      opts: [{ t: '…Kind eyes?', go: 'eyes' }, { t: 'I should go.', end: true }],
    },
    eyes: { say: ['He was four. He might have been thinking of a dog.'], opts: [{ t: 'Right.', end: true }] },
    inside: { say: ['You’ve been down there. I can smell the dust. Did you find it?'], opts: [{ t: 'Not yet.', end: true }] },
    core: {
      say: ['Is that… Oh. Oh, it’s warm. I’d forgotten they’re warm.', 'It’s yours to give. I won’t pretend otherwise. But the Lamp’s right there.'],
      opts: [
        { t: 'Set the core in the Lamp.', tag: 'Ends the chapter', go: 'sure' },
        { t: 'I need to think about it.', go: 'think' },
      ],
    },
    think: { say: ['Think, then. We’ve got till about Thursday.'], opts: [{ t: 'I’ll be back.', end: true }] },
    sure: {
      say: ['You’re certain? Once it’s in, it’s in. The Order won’t thank you, and the Hand won’t pay you.'],
      opts: [
        { t: 'Light it up.', do: (g) => g.story.finish('town'), end: true },
        { t: 'Not yet.', end: true },
      ],
    },
    end_town: { say: ['I slept last night. Eight hours. I thought I’d died.', 'A hundred years, friend. There’ll be children who never learn why we were afraid of the dark.'], opts: [{ t: 'Good.', end: true }] },
    end_order: { say: ['They let us have an hour of light each evening. They bring it in a box, with two guards, and then they take it away.', 'It’s more than nothing. I’ve decided to say that until I believe it.'], opts: [{ t: 'I did what I thought was right.', end: true }] },
    end_hand: { say: ['No. No, I don’t think I’ve got anything to say to you.'], opts: [{ t: '…', end: true }] },
  },
};

export const odda = {
  name: 'Odda Brass',
  voice: 1.05,
  start: (g) => {
    const f = g.state.flags;
    if (ended(g) === 'hand') return 'gone';
    if (f.helmAwake && !f.oddaHelm) return 'helm';
    return f.met_odda ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['Don’t touch that. Or that. That one you can touch, it only bites a bit.', 'Odda Brass. I mend things. Bench is yours if you bring your own bits. That sword’s a disgrace, by the way.'],
      do: (g) => g.flag('met_odda'),
      opts: [
        { t: 'What can I make here?', go: 'make' },
        { t: 'What’s the drawing on the wall?', go: 'five' },
        { t: 'Buy or sell parts.', do: (g) => g.ui.shop('odda'), end: true },
        { t: 'Later.', end: true },
      ],
    },
    make: { say: ['Sharper blade, stronger pistol, bottles that go bang. It’s all springs and bad ideas. The better you get at tinkering, the worse the ideas.'], opts: [{ t: 'And the drawing?', go: 'five' }, { t: 'Thanks.', end: true }] },
    five: {
      say: [
        'That’s Gran’s. Five little machines: helm, chassis, cannon, sword and wing. Put them together and you’d get one big one you could climb inside.',
        'She helped build it. The Crown got scared, took it to bits and locked the bits in five different holes. One hole’s under that courthouse.',
      ],
      opts: [
        { t: 'If I find it, what wakes it up?', go: 'cell' },
        { t: 'Nice story.', end: true },
      ],
    },
    cell: {
      say: ['A power cell, if you can find a live one. Old Saw’s lot dug one up last month. They use it to keep his bed warm.', 'Bring that machine up into the sun and I’ll love you till I die. Longer, if I can rig something.'],
      do: (g) => g.quest('five', 'cell'),
      opts: [{ t: 'I’ll keep an eye out.', end: true }],
    },
    again: {
      say: ['Bench is free. What do you need?'],
      opts: [
        { t: 'Buy or sell parts.', do: (g) => g.ui.shop('odda'), end: true },
        { t: 'Tell me about the five machines.', go: 'five', if: (g) => !q(g, 'five') },
        { t: 'Teach me something.', tag: '40 chips: Tinker up', if: (g) => !g.state.flags.oddaTaught, do: (g) => g.story.lesson('tinker', 40, 'oddaTaught'), end: true },
        { t: 'Just looking.', end: true },
      ],
    },
    helm: {
      say: ['That’s… that’s HER! That’s Gran’s helm! Look at the welds, you can see where she got bored!', 'One of five. You know what that means, don’t you? It means there’s four.'],
      do: (g) => {
        g.flag('oddaHelm');
        g.give('coil', 3);
        g.practice('tinker', 40);
      },
      opts: [{ t: 'One down.', end: true }],
    },
    gone: { say: ['I’m packing. Take what you like from the bench. Everybody else is going to.'], opts: [{ t: 'Odda…', end: true }] },
  },
};

export const barley = {
  name: 'Barley',
  voice: 0.62,
  start: (g) => {
    const f = g.state.flags;
    if (g.count('sawtooth') && q(g, 'saw') && !q(g, 'saw').done) return 'tooth';
    if (ended(g) === 'hand') return 'gone';
    return f.met_barley ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['Come in, come in, you’re letting the dark in. The Last Light. Best inn in the Reach. Only inn in the Reach. I choose to hear those as the same thing.'],
      do: (g) => g.flag('met_barley'),
      opts: [
        { t: 'Heard any news?', go: 'news' },
        { t: 'Something to drink.', do: (g) => g.ui.shop('barley'), end: true },
        { t: 'You’re a badger.', go: 'badger' },
        { t: 'Bye.', end: true },
      ],
    },
    badger: { say: ['And you’re pink all over with no fur, and I was too polite to mention it.'], opts: [{ t: 'Fair. Any news?', go: 'news' }] },
    news: {
      say: ['Old Saw’s Rustjacks took another cart. That’s five this season. We’ve put up eighty chips for the tooth off his blade, and nobody’s come to collect.', 'Also my cellar’s haunted, but that’s more of an ongoing thing.'],
      do: (g) => g.quest('saw', 'hunt'),
      opts: [
        { t: 'Where do I find him?', go: 'where' },
        { t: 'I’ll bring you a tooth.', end: true },
      ],
    },
    where: { say: ['Scrapyard, east of the fork. Big wall made of things that used to be carts. He won’t come out, he’s got a warm bed in there.', 'If you get hold of some of their rags, they might not look twice. They barely look once.'], opts: [{ t: 'Thanks, Barley.', end: true }] },
    again: {
      say: [(g) => (ended(g) === 'town' ? 'First one’s free. First one’s free for EVERYONE. I’m going to be ruined and I don’t care!' : 'Back again! In one piece! I’d bet against that, but only quietly.')],
      opts: [
        { t: 'Something to drink.', do: (g) => g.ui.shop('barley'), end: true },
        { t: 'Heard any news?', go: 'news', if: (g) => !q(g, 'saw') },
        { t: 'Just warming up.', end: true },
      ],
    },
    tooth: {
      say: ['Is that… it’s got HIS NAME on it. He engraved it. What kind of person engraves…', 'Eighty chips, and a bed whenever you want one. For the love of all that’s lit. Thank you.'],
      do: (g) => g.story.payTooth(),
      opts: [
        { t: 'He wasn’t using it.', end: true },
        { t: 'Keep the chips. Fix the road.', tag: 'Give back 80 chips', do: (g) => g.story.refuseTooth(), end: true },
      ],
    },
    gone: { say: ['Kitchen’s closed. Everything’s closed.'], opts: [{ t: '…', end: true }] },
  },
};

export const quarter = {
  name: 'Mistress Quarter',
  voice: 1.0,
  start: (g) => (ended(g) === 'hand' ? 'gone' : g.state.flags.met_quarter ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['You break it, you’ve bought it. You steal it, I’ve got four swords. Only two are for show.'],
      do: (g) => g.flag('met_quarter'),
      opts: [
        { t: 'Let’s see what you have.', do: (g) => g.ui.shop('quarter'), end: true },
        { t: 'Four swords?', go: 'swords' },
        { t: 'I’ll behave.', end: true },
      ],
    },
    swords: { say: ['It started as two. Then people kept being rude.'], opts: [{ t: 'Show me your goods. Politely.', do: (g) => g.ui.shop('quarter'), end: true }] },
    again: { say: ['Chips on the counter, hands where I can count them.'], opts: [{ t: 'Trade.', do: (g) => g.ui.shop('quarter'), end: true }, { t: 'Just looking.', end: true }] },
    gone: { say: ['Everything must go. So must I.'], opts: [{ t: 'Trade.', do: (g) => g.ui.shop('quarter'), end: true }, { t: '…', end: true }] },
  },
};

export const vellum = {
  name: 'Mother Vellum',
  voice: 0.9,
  start: (g) => {
    const f = g.state.flags;
    if (g.state.read.verdict && !q(g, 'verdict')?.done) return 'found';
    if (f.sentenced && !f.vellumTold) return 'truth';
    return f.met_vellum ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['Shh. …Oh, there’s nobody here. There’s never anybody here. Speak up, then!', 'Vellum. I keep the books. All sixty-one of them. We burned the rest the winter before last, and I’ve forgiven everyone but me.'],
      do: (g) => g.flag('met_vellum'),
      opts: [
        { t: 'What do your books say about the Crown?', go: 'crown' },
        { t: 'Can I read them?', go: 'read' },
        { t: 'Shh.', end: true },
      ],
    },
    read: { say: ['PLEASE. Read them all. People get better at things when they read, it’s a scandal nobody told them.'], opts: [{ t: 'About the Crown…', go: 'crown' }, { t: 'I will.', end: true }] },
    crown: {
      say: ['That it was built by kings, held up by brightstone, and paid for by everyone else. And that it broke on a clear evening with no wind.', 'There was a trial. The papers would be in the Undercourt. If you ever see a book called The Verdict, read it for me. I daren’t.'],
      do: (g) => g.quest('verdict', 'find'),
      opts: [{ t: 'A trial? For whom?', go: 'whom' }, { t: 'I’ll look for it.', end: true }],
    },
    whom: { say: ['For whoever did it. They had one person in the dock, and they never wrote down the name. Only a number.'], opts: [{ t: '…What number?', go: 'number' }] },
    number: { say: ['I’m told it began with a one.'], opts: [{ t: 'Lots of numbers do.', end: true }] },
    again: {
      say: ['Whisper, or shout, or sing. I’m just glad of the company.'],
      opts: [
        { t: 'Teach me to talk like you.', tag: '40 chips: Talk up', if: (g) => !g.state.flags.vellumTaught, do: (g) => g.story.lesson('talk', 40, 'vellumTaught'), end: true },
        { t: 'Goodbye.', end: true },
      ],
    },
    found: {
      say: ['You’ve got two-hundred-year-old dust on your sleeves. You found it.'],
      opts: [
        { t: 'I read The Verdict.', go: 'verdict' },
        { t: 'Not now.', end: true },
      ],
    },
    verdict: {
      say: ['And? …A hundred years’ sleep. For one person. For all of THIS.', 'Either that’s the kindest sentence ever passed, or somebody on that bench knew something they didn’t write down.'],
      do: (g) => g.story.verdictTold(),
      opts: [
        { t: 'It was my number.', if: (g) => g.state.flags.sentenced, go: 'truth' },
        { t: 'I keep wondering which.', end: true },
      ],
    },
    truth: {
      say: ['You’ve gone quiet. You found out whose number it was.', '…I see. Well. You were kind to an old owl, and you never folded a page. I’ll shelve it under “Unfinished”.'],
      do: (g) => g.flag('vellumTold'),
      opts: [{ t: 'Thank you.', end: true }],
    },
  },
};

export const pocket = {
  name: 'Pocket',
  voice: 1.6,
  start: (g) => {
    const f = g.state.flags;
    if (f.wolfFree && !f.pocketKnows) return 'found';
    if (f.pocketKnows) return ended(g) === 'hand' ? 'leaving' : 'happy';
    return f.met_pocket ? 'again' : 'hello';
  },
  nodes: {
    hello: {
      say: ['Is that robot REAL? Can it do a flip? Mine can. I mean my wolf. I had a wolf.', 'She’s called Bramble. She went out when the Lamp flickered, and she didn’t come back. She’s mostly good.'],
      do: (g) => {
        g.flag('met_pocket');
        g.quest('wolf', 'look');
      },
      opts: [
        { t: 'Mostly?', go: 'mostly' },
        { t: 'Where did she go?', go: 'where' },
        { t: 'I’ll look for her.', go: 'thanks' },
      ],
    },
    mostly: { say: ['She ate a door. It was a bad door, though.'], opts: [{ t: 'Where did she go?', go: 'where' }] },
    where: { say: ['Up past the north hill, where the big stones lean on each other. She likes it there. I’m not allowed.'], opts: [{ t: 'I’ll bring her back.', go: 'thanks' }] },
    thanks: { say: ['If she growls, say “biscuit”. Don’t have a biscuit? Say it anyway, but run after.'], opts: [{ t: 'Biscuit. Got it.', end: true }, { t: 'What do you do for fun here?', go: 'fun' }] },
    again: { say: ['Did you find Bramble? It’s past the hill, where the stones lean. Say “biscuit”!'], opts: [{ t: 'Not yet.', end: true }, { t: 'Race you across the roofs!', if: (g) => !g.fighting, do: (g) => g.race.begin('roofs'), end: true }] },
    fun: { say: ['Roofs! You go up on the Reading Room, over the Lamp, along the gate and all the way round. I’ve timed it. I’m the fastest, because nobody else will do it.'], opts: [{ t: 'Race you across the roofs!', if: (g) => !g.fighting, do: (g) => g.race.begin('roofs'), end: true }, { t: 'Another time.', end: true }] },
    found: {
      say: ['BRAMBLE! You’re so DIRTY! Who’s got all her eyes? You have! You have!', 'She likes you. She never leans on people. …You could borrow her. For adventures. But she’s still mine on Sundays.'],
      do: (g) => g.story.wolfHome(),
      opts: [{ t: 'It’s a deal.', end: true }],
    },
    happy: { say: ['It’s not Sunday yet. I checked. Go on an adventure!'], opts: [{ t: 'Yes, boss.', end: true }, { t: 'Race you across the roofs!', if: (g) => !g.fighting, do: (g) => g.race.begin('roofs'), end: true }] },
    leaving: { say: ['We have to go away. Mum says you should look after Bramble, because we can’t feed her on the road.', 'She likes her ears done. Both of them. She counts.'], opts: [{ t: 'I will. I promise.', end: true }] },
  },
};

export const mother = {
  name: 'Ada',
  voice: 1.15,
  start: (g) => (ended(g) === 'town' ? 'glad' : 'hello'),
  nodes: {
    hello: { say: ['If you see a small fox with a red scarf anywhere he shouldn’t be, he’s mine, and he’s grounded.'], opts: [{ t: 'I’ll pass it on.', end: true }] },
    glad: { say: ['He’s asleep. In the dark, in his own bed, not a bit afraid. You did that.'], opts: [{ t: 'Glad to hear it.', end: true }] },
  },
};
export const folkA = simple('Tam', 1.1, ['They say the Order’s got a whole museum of things that could have helped us.', 'I’m not afraid of the dark. I’m afraid of what isn’t afraid of the light.'], 'I keep walking round the square just to have a shadow!');
export const folkB = simple('Brother Ash', 0.7, ['I’ve prayed at that Lamp for thirty years. Lately it feels like the Lamp’s praying at me.', 'If you’re going to Crownfall, don’t answer the singing.'], 'It’s bright enough to read by. I’d better learn to read.');
export const folkC = simple('Nettie', 1.25, ['Grow anything but reeds in this light? You’d have better luck planting spoons.', 'The empty cottage down here’s yours if you want it. The last lot went looking for the dawn.'], 'BEANS! I’ve got BEANS coming up!');

function simple(name, voice, lines, glad) {
  return {
    name,
    voice,
    start: (g) => (ended(g) === 'town' ? 'glad' : ended(g) === 'hand' ? 'sad' : 'hi'),
    nodes: {
      hi: { say: [(g) => lines[Math.floor(g.state.time / 60) % lines.length]], opts: [{ t: 'Take care.', end: true }] },
      glad: { say: [glad], opts: [{ t: 'Wonderful.', end: true }] },
      sad: { say: ['Leave me be. I’m packing.'], opts: [{ t: '…', end: true }] },
    },
  };
}
