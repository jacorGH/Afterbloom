// The people of the Lantern Stair. Everybody here wears a mask, except the ones who can't help it.
const done = (g) => !!g.state.flags.stairEnd; // 'burn', 'open' or 'keep'
const way = (g) => g.state.flags.stairEnd;
const bare = (g) => !g.masked() && !done(g);
const trade = (id) => ({ t: 'Trade.', do: (g) => g.ui.shop(id), end: true });
const FACES = { t: 'Where do I get a mask?', go: 'mask' };

// ------------------------------------------------------------- the Bottom Gate
const gate = (name, other) => ({
  name,
  voice: 0.6,
  start: (g) => (done(g) ? 'after' : g.state.flags.fedPandas ? 'fed' : g.masked() ? 'worn' : g.state.flags.met_gate ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['Halt. No faces past this gate.', `That’s a face. ${other}, is that a face?`, 'It’s got all the parts.'],
      do: (g) => g.flag('met_gate'),
      opts: [
        { t: 'And if I just walk in?', go: 'walk' },
        FACES,
        { t: 'It’s a very convincing mask.', need: ['talk', 2], fail: 'nofool', go: 'fool' },
        { t: 'I’ll be back.', end: true },
      ],
    },
    walk: { say: ['Then we’d have to get up.', 'We’ve only just sat down.', 'So go on. But hardly anybody will sell you anything, and don’t say we didn’t say.'], opts: [{ t: 'Understood.', end: true }, FACES] },
    worn: { say: ['Lovely mask. In you go. Mind the steps, there’s four hundred.'], opts: [{ t: 'Is it always this strict?', go: 'strict' }, { t: 'Thank you.', end: true }] },
    strict: { say: ['Only since Lord Cinnabar. He says a face is a debt you haven’t signed.', 'We don’t know what it means. We think he doesn’t either.'], opts: [{ t: 'Good night.', end: true }] },
    fool: { say: ['…It IS convincing. The nose moves and everything.', 'Straight through. Ask for Ochre, she’ll want to know who made it.'], opts: [{ t: 'I’ll tell her.', end: true }] },
    nofool: { say: ['We’re pandas. We’re not stupid pandas.'], opts: [{ t: 'Fair.', end: true }, FACES] },
    mask: { say: ['Ochre does faces. First terrace, up against the cliff, left of the stairs.', 'She’s good. She did ours.'], opts: [{ t: 'You’re not wearing masks.', go: 'ours' }, { t: 'Thanks.', end: true }] },
    ours: { say: ['See? GOOD.'], opts: [{ t: '…She is good.', end: true }] },
    again: { say: ['Still a face.'], opts: [{ t: 'It’s attached.', end: true }, FACES] },
    fed: { say: ['Friend of the noodles! Go on through. Wear a bucket if you like.'], opts: [{ t: 'Enjoy your lunch.', end: true }] },
    after: {
      say: [(g) => ({
        burn: 'They say he owed more than anybody. They say you burned the page. We’ve put up a sign: FACES WELCOME. We spelled it ourselves.',
        open: 'Tansy reads the book out on the temple steps, evenings. Turns out we owed eleven chips. We’ve PAID it.',
        keep: 'Good evening, boss. Is it boss? We practised a bow. Did you see it? That was it.',
      })[way(g)]],
      opts: [{ t: 'As you were.', end: true }],
    },
  },
});
export const bao = gate('Bao', 'Bun');
export const bun = gate('Bun', 'Bao');

// ------------------------------------------------------------- the Lantern Market
export const ochre = {
  name: 'Ochre',
  voice: 1.15,
  start: (g) => (done(g) ? 'after' : g.state.outfits.includes('kiri') ? 'again' : g.state.flags.met_ochre ? 'back' : g.masked() ? 'silks' : 'hello'),
  nodes: {
    hello: {
      say: ['Oh, that’s your real one? Out in the weather like that?', 'Ochre. I make faces. I’ve made every face on this mountain, and I like about nine of them.'],
      do: (g) => g.flag('met_ochre'),
      opts: [
        { t: 'I need a mask.', go: 'price' },
        { t: 'Why does everybody wear one?', go: 'why' },
        { t: 'Where’s the house with no lantern?', go: 'dark' },
        { t: 'Just looking.', end: true },
      ],
    },
    silks: { say: ['Hand silks. My cousin’s work. Terrible stitching, very good shadows.', 'They’ll do for the market. For a party, you’d want a proper face.'], do: (g) => g.flag('met_ochre'), go: 'price' },
    back: { say: ['Changed your mind about your face?'], opts: [{ t: 'Let me see the mask.', go: 'price' }, { t: 'Why does everybody wear one?', go: 'why' }, { t: 'Not yet.', end: true }] },
    price: {
      say: ['This one. White lacquer, two coats. It comes with the robe and both swords, because I won’t have it seen without.', 'Fifty chips.'],
      opts: [
        { t: 'I’ll take it.', tag: '50 chips', do: (g) => g.story.buyMask(50), end: true },
        { t: 'You could paint mine, and call it even.', need: ['talk', 3], fail: 'nopaint', go: 'paint' },
        { t: 'Too much.', go: 'less' },
      ],
    },
    less: { say: ['Then go and dig on the roofs. Half this city’s wages fall out of its pockets up there.'], opts: [{ t: 'On the roofs?', go: 'roofs' }, { t: 'I’ll be back.', end: true }] },
    roofs: { say: ['Nobody in a hurry uses the stairs. Catch a lantern, or climb on somebody’s kitchen. They shout, but they’ve all done it.'], opts: [{ t: 'Let me see that mask again.', go: 'price' }, { t: 'Thanks.', end: true }] },
    nopaint: { say: ['I’ve seen better excuses on better faces. Fifty.'], opts: [{ t: 'Fine. Fifty.', tag: '50 chips', do: (g) => g.story.buyMask(50), end: true }, { t: 'Later.', end: true }] },
    paint: { say: ['…Hold still. Two hundred and six years old, and it’s hardly been used. Look at that. Not a line of worry on it.', 'There. That’s going on the wall where the good ones are. Take the mask. Take it, before I look at the bill.'], do: (g) => g.story.buyMask(0), opts: [{ t: 'Thank you, Ochre.', end: true }] },
    why: { say: ['Because of the Ledger. Everybody on the Stair owes the Hand, and the Hand writes down names. So we stopped having any.', 'You can’t collect from a face you’ve never seen. It worked for years. Then HE worked out that he could just wait outside the house.'], opts: [{ t: 'Who’s he?', go: 'he' }, { t: 'I need a mask.', go: 'price' }, { t: 'I see.', end: true }] },
    he: { say: ['Lord Cinnabar. Up in the High House. I made his too. Gold, very heavy. He asked for one that looked as if it was listening.'], opts: [{ t: 'I need a mask.', go: 'price' }, { t: 'Good night.', end: true }] },
    dark: { say: ['Second terrace, on the left. She never lit it. Said she liked to know who’d find her anyway.', 'There were lights in there three nights ago. The wrong kind.'], opts: [{ t: 'I need a mask.', go: 'price' }, { t: 'Thanks.', end: true }] },
    again: { say: ['It suits you. It’d suit anybody, that’s what’s so good about it.'], opts: [{ t: 'Where’s the house with no lantern?', go: 'dark' }, { t: 'Who’s Lord Cinnabar?', go: 'he' }, { t: 'Good night, Ochre.', end: true }] },
    after: { say: [(g) => (way(g) === 'keep' ? 'You’ll want a gold one now, I suppose. They always do. I’ll make it heavy.' : 'People keep coming in to have their masks altered. They want the front taken off. I’m going to have to learn to paint portraits.')], opts: [{ t: 'Good night, Ochre.', end: true }] },
  },
};

export const ladle = {
  name: 'Ladle',
  voice: 1.4,
  start: (g) => (bare(g) ? 'face' : done(g) ? 'after' : g.state.flags.lunchDone ? 'friend' : g.state.flags.met_ladle ? 'again' : 'hello'),
  nodes: {
    face: { say: ['Mask first, noodles after! I can’t serve that, I can see it CHEWING.', 'Ochre, by the cliff. Go on, go on, it’ll get cold.'], opts: [{ t: 'Is that a rule?', go: 'rule' }, { t: 'Going.', end: true }] },
    rule: { say: ['It’s HIS rule. I feed who I like after dark. It’s always after dark, mind you. So. Fine. Sit. Quickly.'], do: (g) => g.flag('met_ladle'), opts: [{ t: 'What’s good?', do: (g) => g.ui.shop('ladle'), end: true }, { t: 'Thank you.', end: true }] },
    hello: {
      say: ['Noodles! Hot! One kind! It’s the good kind!', 'I’m Ladle. I’m on fire a bit. It’s fine, it’s how I heat the pot.'],
      do: (g) => g.flag('met_ladle'),
      opts: [{ t: 'What’s good?', do: (g) => g.ui.shop('ladle'), end: true }, { t: 'You look short of hands.', go: 'job' }, { t: 'Not hungry.', end: true }],
    },
    job: { say: ['I’ve LOTS of hands. I’ve no feet! My runner’s hurt his. Pip, over there, sulking.', 'Ten bowls, all over the mountain, going cold. Talk to him. He knows the way. It isn’t the stairs.'], opts: [{ t: 'I’ll see what I can do.', end: true }, { t: 'What’s good?', do: (g) => g.ui.shop('ladle'), end: true }] },
    again: { say: ['Hot! Still hot! What’ll it be?'], opts: [{ t: 'One kind, please.', do: (g) => g.ui.shop('ladle'), end: true }, { t: 'About those deliveries…', go: 'job' }, { t: 'Nothing, thanks.', end: true }] },
    friend: { say: ['My FEET! Sit, sit. First one’s on the pot.'], opts: [{ t: 'The usual.', do: (g) => g.ui.shop('ladle'), end: true }, { t: 'A bowl for the road?', if: (g) => !g.state.flags.freeBowl, do: (g) => { g.flag('freeBowl'); g.give('noodles', 2); }, end: true }, { t: 'Just saying hello.', end: true }] },
    after: { say: ['Everybody’s eating with their faces OUT. It’s disgusting. I’ve never sold so much.'], opts: [{ t: 'One kind, please.', do: (g) => g.ui.shop('ladle'), end: true }, { t: 'Good night.', end: true }] },
  },
};

export const pip = {
  name: 'Pip',
  voice: 1.7,
  start: (g) => (g.state.best.lunch ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['I’m not sulking. I’m resting my foot.', 'I do the Lunch Run. Ten bowls, roof to roof, and it has to be HOT. My record’s fifty.'],
      opts: [
        { t: 'Fifty bowls?', go: 'bowls' },
        { t: 'I’ll do it.', go: 'rules' },
        { t: 'Rest it well.', end: true },
      ],
    },
    bowls: { say: ['Fifty SECONDS.'], opts: [{ t: 'Show me.', go: 'rules' }, { t: 'Good grief. No.', end: true }] },
    rules: { say: ['Follow the rings. Those are the windows they lean out of. Roofs, not streets. Streets have people in.', 'If you know how to catch a lantern, do that. If you don’t, there’s a piece of the Crown by the road that’ll teach you. It taught ME.'], opts: [{ t: 'Give me the bowls.', do: (g) => g.race.begin('lunch'), end: true }, { t: 'Let me look at the roofs first.', end: true }] },
    again: { say: [(g) => `Your best’s ${g.state.best.lunch} seconds. ${g.state.best.lunch <= 50 ? 'That’s MY record you’re standing on.' : 'Mine’s fifty. Just saying.'}`], opts: [{ t: 'Another ten bowls.', do: (g) => g.race.begin('lunch'), end: true }, { t: 'Later.', end: true }] },
  },
};

export const pledge = {
  name: 'Old Pledge',
  voice: 0.5,
  start: (g) => {
    const f = g.state.flags;
    if (bare(g)) return 'face';
    if (done(g)) return 'after';
    if (f.pledged) return 'friend';
    if (g.story.pledges() === 3) return 'all';
    return f.met_pledge ? 'again' : 'hello';
  },
  nodes: {
    face: { say: ['I can’t see you, young person.', 'I mean that. I shut my eyes when you came in. Get a mask, and I’ll open them.'], opts: [{ t: 'Where?', go: 'where' }, { t: 'Sorry.', end: true }] },
    where: { say: ['Two doors along. Follow the smell of varnish.'], opts: [{ t: 'Thank you.', end: true }] },
    hello: {
      say: ['Pledge and Pledge. The other one retired. That was me as well.', 'I lend against things. I give them back, too, which the Hand calls unprofessional.'],
      do: (g) => g.flag('met_pledge'),
      opts: [{ t: 'You look worried.', go: 'job' }, trade('pledge'), { t: 'Good night.', end: true }],
    },
    job: {
      say: ['I was robbed. By roof crews. They took three things and dropped them all over the mountain, laughing.', 'A copper kettle. A bone comb. A wooden leg. They’re worth nothing. I promised to look after them.'],
      do: (g) => g.quest('pledges', 'find'),
      opts: [{ t: 'I’ll keep an eye out. Up.', end: true }, { t: 'Why not tell the Hand?', go: 'hand' }],
    },
    hand: { say: ['They’d find them in an hour, and I’d owe them for forty years. I’m a tortoise. I’d still be paying.'], opts: [{ t: 'I’ll find them.', end: true }] },
    again: { say: [(g) => `${['None of my three things yet', 'One of three. Bless you', 'Two of three. My hearts are going. I have several'][g.story.pledges()]}.`], do: (g) => g.quest('pledges', 'find'), opts: [trade('pledge'), { t: 'Still looking.', end: true }] },
    all: {
      say: ['The kettle. The comb. …The LEG. She’ll be so pleased. She’s been going round in circles.', 'Now. I’ve ninety chips, or I’ve an invitation to the High House. Some lord pawned it for his cab home.'],
      opts: [
        { t: 'The invitation.', do: (g) => g.story.pledgePaid('invite'), end: true },
        { t: 'The chips.', do: (g) => g.story.pledgePaid('chips'), end: true },
        { t: 'Keep it. Buy her a better shoe.', do: (g) => g.story.pledgePaid('nothing'), go: 'kind' },
      ],
    },
    kind: { say: ['…Hm.', 'I’ve run a pawnshop for a hundred and ten years, and nobody has ever said that. Take the invitation. And learn this from me: how to wait. It’s most of talking.'], opts: [{ t: 'Thank you.', end: true }] },
    friend: { say: ['Come in, come in. Slowly.'], opts: [trade('pledge'), { t: 'Good night, Pledge.', end: true }] },
    after: { say: [(g) => (way(g) === 'keep' ? 'You hold the book now. I hope you hold it the way I hold a kettle.' : 'People are coming in to get their things back. All of them. I’ve never been so busy, or had so little left. It’s lovely.')], opts: [trade('pledge'), { t: 'Good night, Pledge.', end: true }] },
  },
};

export const frog = {
  name: 'Mother Mantle',
  voice: 0.45,
  start: (g) => (g.state.flags.bathed ? 'after' : g.state.flags.springOpen ? 'hot' : g.state.flags.met_frog ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['Bath’s closed. Bath’s COLD. I’m a frog and I say it’s cold.', 'The spring comes down from the terrace above. Three days ago it stopped. Somebody’s roof fell on it, or somebody’s sulking.'],
      do: (g) => { g.flag('met_frog'); g.quest('spring', 'find'); },
      opts: [
        { t: 'I’ll take a look.', go: 'where' },
        { t: 'What’s down that channel?', go: 'channel' },
        { t: 'I’ll come back warmer.', end: true },
      ],
    },
    where: { say: ['Straight up from here. There’s a little stone wellhouse. If it’s blocked, unblock it. Don’t be polite about it.', 'Pledge sells firepots. I didn’t say that.'], opts: [{ t: 'What’s down that channel?', go: 'channel' }, { t: 'On my way.', end: true }] },
    channel: { say: ['The High House takes its water from my bath. They’ve never once said thank you.', 'It’s a short swim, if you happen to be a frog. Comes up in his cellar, next to that horrible organ’s bellows.'], do: (g) => g.flag('knowsChannel'), opts: [{ t: 'Interesting.', end: true }] },
    again: { say: ['Still cold.'], opts: [{ t: 'Where does the spring come down?', go: 'where' }, { t: 'What’s down that channel?', go: 'channel' }, { t: 'Working on it.', end: true }] },
    hot: { say: ['Feel that? FEEL that? That’s what water’s for.', 'In you get. No charge. You’ve two hundred years of prison on you, and I can smell each one.'], opts: [{ t: 'Get in.', do: (g) => g.story.bathe(), end: true }] },
    after: { say: ['You’ve gone pink. Good. Come any time.'], opts: [{ t: 'What’s down that channel?', go: 'channel' }, { t: 'I might.', end: true }] },
  },
};

export const juggler = {
  name: 'Harlequin Fen',
  voice: 1.25,
  start: (g) => (done(g) ? 'after' : g.state.flags.met_fen ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['Five in the air, and I’ve never dropped one! …I had six this morning.', 'You’ve got the look of somebody going UP. Nobody goes up on Mask Night without paper.'],
      do: (g) => g.flag('met_fen'),
      opts: [{ t: 'What kind of paper?', go: 'paper' }, { t: 'What’s Mask Night?', go: 'night' }, { t: 'Nice juggling.', end: true }],
    },
    paper: { say: ['An invitation. Inkwell sells them in the tea house, and he’ll tell you they’re real. The Counting House keeps a drawer full. Old Pledge took one in for cab money.', 'Paper, mask, front door, done. Everyone else goes round the sides.'], opts: [{ t: 'And round the sides?', go: 'sides' }, { t: 'Thanks.', end: true }] },
    sides: { say: ['Kitchens, on the right. Roofs, on the top. And there’s the bath, if you can hold your breath. I dropped the sixth one down it.'], opts: [{ t: 'Good luck with the sixth.', end: true }] },
    night: { say: ['Lord Cinnabar’s party. Third in a row! He’s got the big organ going all night long. My ears are ringing in time to it.', 'I heard he’s got somebody upstairs who won’t come down.'], do: (g) => g.flag('knowsParty'), opts: [{ t: 'What kind of paper gets me in?', go: 'paper' }, { t: 'Poor you.', end: true }] },
    again: { say: ['Still five.'], opts: [{ t: 'Remind me how to get in up there.', go: 'paper' }, { t: 'Still impressive.', end: true }] },
    after: { say: ['Found the sixth! It was in a cellar. There was a man asleep on it.'], opts: [{ t: 'Six it is.', end: true }] },
  },
};

const folk = (name, voice, lines, after) => ({
  name,
  voice,
  start: (g) => (done(g) ? 'after' : bare(g) ? 'face' : 'a'),
  nodes: {
    face: { say: ['Goodness. Is that a NOSE?'], opts: [{ t: 'It’s the usual kind.', end: true }] },
    a: { say: [lines[0]], opts: [{ t: 'Go on.', go: 'b' }, { t: 'Good night.', end: true }] },
    b: { say: [lines[1]], opts: [{ t: 'Good night.', end: true }] },
    after: { say: [(g) => (typeof after === 'string' ? after : after[way(g)])], opts: [{ t: 'Good night.', end: true }] },
  },
});
export const stairA = folk('Lady in green', 1.2, ['I’m not anybody. That’s the whole point, darling.', 'You’re not anybody either. You’re doing it very well, but you stand like somebody who’s been in a box.'], { burn: 'I was nobody for eleven years. This morning I told the baker my name, and he said “bless you”.', open: 'I looked myself up in the book. I owed nine chips and I’m the third-best cook on the terrace. It SAID so.', keep: 'I’ve still got my mask on, darling. I’ll see how you turn out.' });
export const stairB = folk('Lamp-trimmer', 0.9, ['Four hundred lanterns on this mountain. I light all but one.', 'She asked me not to. The house on the second terrace. I leave a match on the step every night, in case. It’s always gone in the morning.'], 'Lit her lantern last night. She asked me to. My hand shook so much it took four matches.');
export const stairC = folk('Man with a parcel', 1, ['Is that your roof you came off? Is it MY roof?', 'The crews come over it every night. Clomp clomp clomp. If you’re going up there, take your boots off. Or throw them off. I don’t mind which.'], 'It’s gone very quiet up on the tiles. I can’t sleep.');
export const stairD = folk('Gambler', 0.95, ['Ten to one the lady upstairs never comes down.', 'Twenty to one somebody goes up and gets her. I’ll be honest with you, nobody’s taken it.'], 'YOU. Do you know what you’ve cost me? …Worth it, though. Did you see his face? He’s got a FACE!');

// ------------------------------------------------------------- the Middle Steps
export const tansy = {
  name: 'Tansy',
  voice: 1.3,
  start: (g) => (done(g) ? 'after' : g.state.flags.cinnabarDone ? 'won' : g.state.flags.met_tansy ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['Don’t come any closer. I bite. I’m a fox, it’s allowed.', '…That lantern. Where did you get that lantern?'],
      opts: [{ t: 'It came with a letter. It was addressed to One-One-Four.', go: 'you' }, { t: 'Who lives here?', go: 'who' }],
    },
    who: { say: ['Nobody. She doesn’t have a name. She had it taken off the record.', 'I call her Seven. Because there were seven of them, and she’s the only one worth calling.'], go: 'you' },
    you: {
      say: ['You’re HIM. Or her. She never said. You’re the one in the box.', 'She’s written to you every year. She couldn’t send them, you were asleep. So she kept them. They’re all over the floor now.'],
      do: (g) => { g.flag('met_tansy'); g.story.metTansy(); },
      opts: [{ t: 'What happened here?', go: 'took' }, { t: 'Every year? For two hundred years?', go: 'years' }],
    },
    years: { say: ['She sleeps. In a pod, like yours. One day a year she gets up, writes you a letter, tells me off, and goes back to bed.', 'My mother looked after her, and my grandmother. We’ve had about nine weeks of her altogether.'], opts: [{ t: 'What happened here?', go: 'took' }] },
    took: {
      say: ['Lord Cinnabar. He runs the Hand now. He came and asked her for a word. Just one. He was very polite about it.', 'She said she’d go up to his house and give him her answer. So she walked into his best room and SHUT THE DOOR.'],
      opts: [{ t: 'She locked herself in?', go: 'door' }],
    },
    door: {
      say: ['It’s an old Crown door. It’s got an ear in it. It hears everything, and it won’t open till it doesn’t.', 'He’s been shouting at it for three nights. With a band.'],
      do: (g) => g.flag('knowsEar'),
      opts: [{ t: 'So it opens when it’s quiet.', go: 'quiet' }],
    },
    quiet: { say: ['“Ask me when it’s quiet.” It was your line. She put it on her door.', 'She said you’d work it out. She also said you’d be late.'], opts: [{ t: 'How do I get in?', go: 'ways' }] },
    ways: {
      say: [
        'There’s the front door, if you’ve an invitation and a mask. There’s the kitchens, if you’re light on your feet.',
        'There’s a channel under the bathhouse, if you don’t mind wet socks. And there’s the roof. It’s a city of thieves. There’s ALWAYS the roof.',
      ],
      do: (g) => g.quest('quiet', 'house'),
      opts: [{ t: 'Where do I get an invitation?', go: 'paper' }, { t: 'How do I make a party quiet?', go: 'hush' }, { t: 'I’ll bring her back.', end: true }],
    },
    paper: { say: ['Inkwell sells them, in the Patient Kettle. Old Pledge might have one. There’s a drawer of them in the Counting House, and nobody counts THOSE.'], opts: [{ t: 'How do I make a party quiet?', go: 'hush' }, { t: 'I’ll bring her back.', end: true }] },
    hush: { say: ['A piece of the Crown fell in his garden, and nothing has made a sound round it since. Birds walk round it. Maybe it knows a word.', 'Or you could break his organ. I’d like it if you broke his organ.'], opts: [{ t: 'Where do I get an invitation?', go: 'paper' }, { t: 'I’ll bring her back.', end: true }] },
    again: { say: ['Is she out? She’s not out. Why are you here?'], opts: [{ t: 'Remind me of the ways in.', go: 'ways' }, { t: 'How do I make a party quiet?', go: 'hush' }, { t: 'I’m going, I’m going.', end: true }] },
    won: { say: ['I heard it from HERE. The whole mountain heard it. What did you SAY?'], opts: [{ t: 'Something I used to know.', end: true }] },
    after: {
      say: [(g) => ({
        burn: 'You burned it. The whole Hand, up the chimney in one go. I’ve got forty thieves out there asking me what they’re FOR now.',
        open: 'Four thousand names, read out loud, eleven a night. Some people cry. One man danced. I’m going to need more tea.',
        keep: 'So you’re the Hand now. She says to wait and see. I’m waiting. I’m seeing.',
      })[way(g)]],
      opts: [{ t: 'How is she?', go: 'she' }, { t: 'Look after them.', end: true }],
    },
    she: { say: ['Awake! Two days running! She’s cross about everything. It’s wonderful.'], opts: [{ t: 'Good night, Tansy.', end: true }] },
  },
};

export const koi = {
  name: 'The Pond',
  voice: 0.7,
  start: (g) => (g.state.flags.met_koi ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['I had a pond. It was up on the bridge, the evening it all came down. I came down with it.', 'You were on that bridge. You stopped to look at me. Everybody else was running.'],
      do: (g) => g.flag('met_koi'),
      opts: [{ t: 'Did I say anything?', go: 'say' }, { t: 'I’m sorry about the pond.', go: 'sorry' }],
    },
    say: { say: ['You said: “You’ll be all right.” I thought you meant me.', 'I’ve wondered since whether you were talking to yourself.'], opts: [{ t: 'And then?', go: 'then' }] },
    then: { say: ['Then you said one more word, not to me. It wasn’t loud. I felt it in the water.'], opts: [{ t: 'What word?', go: 'word' }] },
    word: { say: ['I’m a fish. I remember how it FELT. Like the ice going out in spring.'], opts: [{ t: 'Thank you.', end: true }] },
    sorry: { say: ['It was a small pond. I like the temple. The children bring me biscuits. I can’t eat them, but it’s kind.'], opts: [{ t: 'Did I say anything, on the bridge?', go: 'say' }, { t: 'Good night.', end: true }] },
    again: { say: ['Still falling, some nights. Not you?'], opts: [{ t: 'Some nights.', end: true }] },
  },
};

export const monkey = {
  name: 'Zu',
  voice: 0.85,
  start: (g) => (g.state.flags.zuTaught ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['You use the stairs. I saw you. I was embarrassed for both of us.', 'I teach falling. Up, down, sideways. Forty chips, and you’ll never be the same shape again.'],
      opts: [
        { t: 'Teach me.', tag: '40 chips: Legs up', do: (g) => g.story.lesson('legs', 40, 'zuTaught'), end: true },
        { t: 'Beat me up to the High House, then.', need: ['legs', 4], fail: 'slow', go: 'race' },
        { t: 'I like stairs.', end: true },
      ],
    },
    slow: { say: ['Your knees said that. I heard them.'], opts: [{ t: 'Fair.', end: true }] },
    race: { say: ['Ha! No need. I can see it in how you stand. You’ve been somewhere high and come down the quick way.', 'This one’s free. When you’re falling, look at where you want to be. Everybody looks at the ground. The ground isn’t going anywhere.'], do: (g) => { if (!g.state.flags.zuTaught) { g.flag('zuTaught'); g.skillUp('legs'); } }, opts: [{ t: 'Thank you, Zu.', end: true }] },
    again: { say: ['Better. You fell off that last roof nearly on purpose.'], opts: [{ t: 'High praise.', end: true }] },
  },
};

// ------------------------------------------------------------- the High Street
export const inkwell2 = {
  name: 'Mister Inkwell',
  voice: 0.85,
  start: (g) => (done(g) ? 'after' : g.count('invite') ? 'have' : g.state.flags.met_ink2 ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: [
        (g) => ({
          town: 'The sleeper. You gave a brightstone core away, for nothing, to people. I tell it as a ghost story now.',
          order: 'The sleeper. You handed three hundred chips’ worth of light to people who bury it. I had to lie down.',
          hand: 'My favourite sleeper. That core of yours has been sold six times now. It’s practically an antique.',
        })[g.state.flags.ended] || 'A sleeper, this far up? You do get about.',
        'Tea? You won’t like it. Nobody does. We come for the not being overheard.',
      ],
      do: (g) => g.flag('met_ink2'),
      opts: [{ t: 'I need to get into the High House.', go: 'paper' }, { t: 'What do you make of Lord Cinnabar?', go: 'cin' }, { t: 'What are you selling?', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Enjoy the tea.', end: true }],
    },
    cin: { say: ['My employer? Charming. Generous. He’s never raised his voice in his life, until this week. To a door.', 'Between you and me and the teapot: nobody liked owing the Hand. But the old lady only ever collected secrets. He collects people.'], opts: [{ t: 'I need to get into his house.', go: 'paper' }, { t: 'I see.', end: true }] },
    paper: {
      say: ['An invitation. Real vellum, wax seal, and it’s even spelled right. Ninety chips.'],
      opts: [
        { t: 'Ninety.', tag: '90 chips', do: (g) => g.story.buyInvite(90), end: true },
        { t: 'We’ve done business. Call it a loyalty scheme.', tag: 'You sold him the core', if: (g) => g.state.flags.ended === 'hand', go: 'loyal' },
        { t: 'And what happens to you, if he gets what he wants?', need: ['talk', 4], fail: 'nice', go: 'think' },
        { t: 'Too much.', end: true },
      ],
    },
    loyal: { say: ['…I walked into that. I walked into it with my eyes open. Here.'], do: (g) => g.story.buyInvite(0), opts: [{ t: 'Pleasure.', end: true }] },
    nice: { say: ['I sell out the winner’s enemies, and then I sell the winner. I’m always fine. Ninety.'], opts: [{ t: 'Fine. Ninety.', tag: '90 chips', do: (g) => g.story.buyInvite(90), end: true }, { t: 'No.', end: true }] },
    think: { say: ['If a man owns everybody… nobody’s left to sell to.', 'I’ve gone cold. Is it cold? Take it. TAKE it. And if anybody asks, you stole it from me. I have standards.'], do: (g) => g.story.buyInvite(0), opts: [{ t: 'I stole it from you.', end: true }] },
    have: { say: ['You’ve got your paper. Wear a face to match, and talk to him. He loves being talked to. It’s how you win, with him: let him explain.'], opts: [{ t: 'What are you selling?', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Good advice.', end: true }] },
    again: { say: ['The tea has not improved.'], opts: [{ t: 'About getting into the High House…', go: 'paper' }, { t: 'What are you selling?', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Good night.', end: true }] },
    after: {
      say: [(g) => ({
        burn: 'You BURNED it. Do you know what was IN there? …I was in there. Page ninety. …Thank you. Don’t tell anyone I said so.',
        open: 'They read my page out. On the steps. In FRONT of people. I got a round of applause. I’ve never been so insulted.',
        keep: 'Boss. I took the liberty of having your chair raised. And of having your chair priced.',
      })[way(g)]],
      opts: [{ t: 'What are you selling?', do: (g) => g.ui.shop('inkwell'), end: true }, { t: 'Good night, Inkwell.', end: true }],
    },
  },
};

export const soboro = {
  name: 'Soboro',
  voice: 0.75,
  start: () => 'hello',
  nodes: {
    hello: { say: ['The Patient Kettle. We have tea, we have stools, and we have not been listening.'], opts: [trade('soboro'), { t: 'What do people not say, up here?', go: 'talk' }, { t: 'Just the stool.', end: true }] },
    talk: { say: ['They don’t say that the band stopped for one minute, the first night. A string broke.', 'They don’t say that the door upstairs went “click”. And that then the band started again. So I don’t say it either.'], do: (g) => g.flag('knowsEar'), opts: [{ t: 'I didn’t hear a thing.', end: true }] },
  },
};

// ------------------------------------------------------------- the party
export const coats = {
  name: 'Cloakroom',
  voice: 1.05,
  start: (g) => (g.state.flags.cinnabarDone ? 'after' : g.guest() ? 'hello' : 'back'),
  nodes: {
    hello: { say: ['Coat? No? Sword? …I have to ask about the sword.'], opts: [{ t: 'It’s part of the costume.', go: 'ok' }, { t: 'What sword?', go: 'ok' }] },
    ok: { say: ['That’s what they all say. Ballroom’s straight ahead. Nobody goes up to the gallery unless his lordship says so.'], opts: [{ t: 'Thank you.', end: true }] },
    back: { say: ['You came in the OUT door. …I didn’t see you. I’m paid by the coat.'], opts: [{ t: 'I was never here.', end: true }] },
    after: { say: ['Everybody left in a hurry. I’ve ninety coats. Do you need a coat?'], opts: [{ t: 'I’ve got one.', end: true }] },
  },
};

export const organist = {
  name: 'The Organist',
  voice: 1.1,
  start: (g) => (g.state.flags.organOff ? 'off' : 'hello'),
  nodes: {
    hello: { say: ['Can’t STOP! His lordship’s orders! Three NIGHTS! I’ve run out of tunes, this is just my HANDS now!'], opts: [{ t: 'What if it broke?', go: 'broke' }, { t: 'Bravo.', end: true }] },
    broke: { say: ['Oh, if ONLY! The bellows are down in the cellar! There’s a VALVE! I’d never dream of telling you that!'], do: (g) => g.flag('knowsBellows'), opts: [{ t: 'You didn’t say a word.', end: true }] },
    off: { say: ['…', 'Oh, listen to that. Listen to all that nothing.'], opts: [{ t: 'Get some sleep.', end: true }] },
  },
};

export const cinnabar = {
  name: 'Lord Cinnabar',
  voice: 0.72,
  start: (g) => (g.state.flags.organOff ? 'quiet' : g.state.flags.met_cinnabar ? 'again' : 'hello'),
  nodes: {
    hello: {
      say: ['One-One-Four. You came. And you came MASKED. How very polite.', 'Please, don’t look so surprised. I’ve read all her letters. They’re addressed to you, but you weren’t using them.'],
      do: (g) => { g.flag('met_cinnabar'); g.rep('hand', 1); },
      opts: [
        { t: 'You’ve got a friend of mine upstairs.', go: 'friend' },
        { t: 'What do you want?', go: 'want' },
        { t: 'Nice party.', go: 'party' },
      ],
    },
    party: { say: ['Isn’t it loud? I find people say such interesting things when they think they can’t be heard.'], opts: [{ t: 'You’ve got a friend of mine upstairs.', go: 'friend' }, { t: 'What do you want?', go: 'want' }] },
    friend: { say: ['I have a DOOR upstairs. She’s behind it. She put herself there, and she’s welcome to come out.', 'I’d never lay a finger on her. I’ve only been knocking.'], opts: [{ t: 'For three nights. With an organ.', go: 'want' }, { t: 'Let me talk to her.', go: 'up' }] },
    want: {
      say: ['One word. The Crown had four, and I’ve bought all four. There was a fifth. You said it once, on a bridge, and a city fell down.', 'I’d never USE it. Good heavens. I’d just like everyone to know I could.'],
      opts: [{ t: 'I don’t remember it.', go: 'forget' }, { t: 'Let me talk to her.', go: 'up' }],
    },
    forget: { say: ['I know. It’s in the letters. “They won’t remember. Don’t tell them till they ask.” It’s all rather moving.', 'So you see, we both need her to open that door.'], opts: [{ t: 'Then let me go up.', go: 'up' }] },
    up: {
      say: ['But of course! She won’t speak to me. She’ll speak to YOU.', 'Doormen, my guest is going upstairs. Do give her my love. And do leave the door open.'],
      do: (g) => g.story.sentUp(),
      opts: [
        { t: 'It’s a listening door. It wants quiet.', if: (g) => g.state.flags.knowsEar, go: 'tell' },
        { t: 'I’ll see what I can do.', end: true },
      ],
    },
    tell: {
      say: ['It wants…', 'QUIET?', 'Three nights. I have had a man play the organ for THREE. NIGHTS. …Stop. Stop! Everybody STOP!'],
      do: (g) => g.story.stopOrgan('cinnabar'),
      opts: [{ t: '…You could have asked.', end: true }],
    },
    again: { say: ['She’s still up there. I’m still down here. It’s like a marriage.'], opts: [{ t: 'Let me talk to her.', if: (g) => !g.state.flags.upstairs, go: 'up' }, { t: 'It’s a listening door. It wants quiet.', if: (g) => g.state.flags.knowsEar, go: 'tell' }, { t: 'Excuse me.', end: true }] },
    quiet: { say: ['Ssh. Go on. Go UP. Before somebody coughs.'], do: (g) => g.flag('upstairs'), opts: [{ t: '…', end: true }] },
  },
};

const guest = (name, voice, loud, hush) => ({
  name,
  voice,
  start: (g) => (g.state.flags.organOff ? 'hush' : 'loud'),
  nodes: { loud: { say: [loud], opts: [{ t: 'WHAT?', go: 'loud2' }, { t: 'Excuse me.', end: true }] }, loud2: { say: ['I SAID… oh, never mind.'], opts: [{ t: 'WHAT?', end: true }] }, hush: { say: [hush], opts: [{ t: '…', end: true }] } },
});
export const partyA = guest('A lady with antlers', 1.2, 'ISN’T IT DREADFUL? I’VE BEEN HERE SINCE TUESDAY! I’M AFRAID TO BE THE FIRST TO LEAVE!', 'It’s stopped. Has it stopped? I can hear my own shoes. I don’t like them.');
export const partyB = guest('Mr. Goldmane', 0.7, 'HE’S A MARVELLOUS HOST! I OWE HIM MY HOUSE! I MEAN THAT! HE’S GOT THE PAPERS!', '…I just said something about our host. Rather loudly. Did you hear what I said? Did HE?');
export const partyC = guest('A dancer', 1.35, 'DANCE WITH ME! IF WE KEEP MOVING, HE CAN’T COUNT US!', 'Don’t stop. Just… dance quieter.');
export const partyD = guest('A duke, probably', 0.6, 'THE TRICK IS THE LITTLE BALCONIES! NOBODY EVER LOOKS UP! I’VE BEEN HIDING FROM MY WIFE SINCE NINE!', 'Oh, no. She’ll hear me breathing.');

export const secondcook = {
  name: 'Second Cook',
  voice: 1,
  start: (g) => (g.state.flags.cinnabarDone ? 'after' : 'hello'),
  nodes: {
    hello: { say: ['If you’re the noodles, you’re late. If you’re a thief, you’re early. The thieves come at ten.'], opts: [{ t: 'I’m the noodles.', go: 'noodles' }, { t: 'I’m a thief.', go: 'thief' }, { t: 'Which way’s the gallery?', go: 'up' }] },
    noodles: { say: ['Where are the noodles?', '…You’re a thief. It’s all right. We’re all thieves, it’s that sort of city. Back stairs are there. Mind Sergeant Post at the top, she knows everybody’s feet.'], opts: [{ t: 'Thank you.', end: true }] },
    thief: { say: ['Refreshing. Back stairs are there. If anybody asks, I was chopping.'], opts: [{ t: 'Chop loudly.', end: true }] },
    up: { say: ['Back stairs, that way. Or take the platter through the ballroom and look tired. Nobody ever stops you if you look tired.'], opts: [{ t: 'I am tired.', end: true }] },
    after: { say: ['Two hundred canapés left over. I’m having the time of my life.'], opts: [{ t: 'Enjoy.', end: true }] },
  },
};

// ------------------------------------------------------------- Seven
export const seven = {
  name: 'Seven',
  voice: 1.02,
  start: (g) => (done(g) ? 'home' : g.state.flags.cinnabarDone ? 'sulk' : g.state.flags.met_seven ? 'roof' : 'hello'),
  nodes: {
    hello: {
      say: [(g) => (g.state.outfit === 'coat' ? 'You kept the hat.' : 'You’ve lost the hat. …No, I’d still have known you. Nobody else stands like that, as if the floor might be a trick.'), 'Sit down. No, don’t. We’ve got about as long as it takes a vain man to climb a staircase.'],
      do: (g) => g.story.metSeven(),
      opts: [{ t: 'You’re the one who spoke for nine hours.', go: 'nine' }, { t: 'What did I do?', go: 'what' }],
    },
    nine: { say: ['Nine hours and ten minutes. I ran out of law by the third. After that I just talked about you.', 'The other six gave in at midnight. I think they wanted their supper.'], opts: [{ t: 'What did I do?', go: 'what' }] },
    what: { say: ['You walked out along the high bridge, and you said a word. The Crown needed four to hold it up. You’d brought a fifth.', 'And down it came. You looked so relieved. That’s what hanged you, nearly. The face.'], opts: [{ t: 'Why would I do that?', go: 'why' }] },
    why: {
      say: ['Everybody thought the Crown was holding itself UP. All that brightstone, all that noise.', 'It wasn’t, love. It was holding something DOWN. It was a lid.', 'And that last year, very gently, it had started to feed it.'],
      opts: [{ t: 'Feed what?', go: 'feed' }],
    },
    feed: {
      say: ['We never gave it a name. That was your rule. “Names are how it counts.”', 'So I had mine struck out. And you had yours burned. And then we waited, to see if it would lose count.'],
      opts: [{ t: 'And did it?', go: 'did' }],
    },
    did: {
      say: ['For two hundred and six years. That’s what the quiet was.', 'Then a man in a gold mask started writing everyone’s names in a book.'],
      opts: [{ t: 'The Ledger.', go: 'ledger' }],
    },
    ledger: {
      say: ['Four thousand of them, in one place, in good ink. You might as well ring a dinner bell.', 'The pieces have started humming, haven’t they? That isn’t them talking to you. That’s them talking to IT.'],
      opts: [{ t: 'What’s the fifth word?', go: 'word' }],
    },
    word: { say: ['You don’t know? Oh, good. Then neither does—'], go: 'he' },
    he: {
      say: ['“—Neither do I,” says a voice behind you. “Yet.”', 'Lord Cinnabar has taken his shoes off, to be quiet on the stairs. He’s holding them.'],
      opts: [{ t: 'You heard all that.', go: 'heard' }, { t: 'You talk too much. And you listen worse.', go: 'heard' }],
    },
    heard: {
      say: ['“Every word. There’s something UNDER it. Something that can be fed, and counted for, and presumably thanked.” He sounds happy.', 'Seven: “Outside. Both of you. These are my LETTERS.”'],
      opts: [{ t: 'After you, my lord.', do: (g) => g.story.toTheRoof(), end: true }],
    },
    sulk: { say: ['He’s still up there, sitting on the roof with no mask on. He’s got the book with him. Somebody ought to have that book.'], opts: [{ t: 'I’ll fetch it.', do: (g) => g.story.toTheRoof(), end: true }, { t: 'In a minute.', end: true }] },
    roof: { say: ['He’s out on the tiles, being dramatic. Go on. I’ll put the kettle on.'], opts: [{ t: 'Onto the roof.', do: (g) => g.story.toTheRoof(), end: true }, { t: 'Give me a moment.', end: true }] },
    home: {
      say: [(g) => ({
        burn: 'You burned it. Four thousand names, and it’s lost count again. That buys us… I don’t know. A winter?',
        open: 'They read them out loud, and people answer. I’d never thought of that. It counts names. It can’t count somebody saying “here”.',
        keep: 'It’s in your coat, isn’t it? The book. I can hear it from here. So can It. You’ll want to decide about that, before it does.',
      })[way(g)], 'So. You asked me to ask you when it was quiet. It’s quiet.'],
      opts: [
        { t: 'What’s under the Crown?', go: 'under' },
        { t: 'The small machines. The five.', go: 'five' },
        { t: 'Who was I?', go: 'me' },
        { t: 'Later. Get some sleep.', end: true },
      ],
    },
    under: { say: ['Something that was here first. It isn’t wicked. It’s just hungry, and very, very good at sums.', 'The haze is its breath. Have you noticed it’s warmer this year?'], opts: [{ t: 'What do we do?', go: 'next' }, { t: 'The five machines…', go: 'five' }] },
    five: { say: ['Not five machines. Five fingers. It was one hand, and it held the lid shut. You built it.', (g) => (g.state.flags.wingFree ? 'You’ve two already. Three left: one north under the ice, one in the green dark, and one I’m not going to tell you about tonight.' : 'There’s one in the strongroom at the High House, with wings. The others are further. One’s under the ice, in the north.')], opts: [{ t: 'What do we do?', go: 'next' }, { t: 'Who was I?', go: 'me' }] },
    me: { say: ['The Crown’s engineer. The best they ever had. You could have been rich.', 'You were my friend. You still owe me a hat, by the way. That one’s mine.'], opts: [{ t: '…You can have it back.', go: 'hat' }, { t: 'What do we do now?', go: 'next' }] },
    hat: { say: ['Don’t you dare. It took me nine hours to win it.'], opts: [{ t: 'What do we do now?', go: 'next' }, { t: 'Good night, Seven.', end: true }] },
    next: { say: ['We put the hand back together before it wakes up. North first, I think, where the haze has frozen solid. They say there’s a light under it.', 'But not tonight. Tonight it’s quiet. I’ve waited two hundred years for it, and I’m going to sit in it.'], do: (g) => g.flag('knowsNorth'), opts: [{ t: 'Budge up, then.', end: true }] },
  },
};

// ------------------------------------------------------------- on the roof, before and after
export const cinnabarRoof = {
  name: 'Lord Cinnabar',
  voice: 0.72,
  unit: 'cinnabar',
  start: () => 'hello',
  nodes: {
    hello: {
      say: ['I bought the first word from a widow. The second from a priest. The third and fourth I stole, so nobody would think I was made of money.', 'I’ll ask you once, nicely. The fifth?'],
      opts: [
        { t: 'Your name’s Osk. It’s on page one.', tag: 'You read the Ledger', if: (g) => g.state.read.ledger, go: 'osk' },
        { t: 'I’ve forgotten it. Come and remind me.', do: (g) => g.story.duel(), end: true },
        { t: 'No.', do: (g) => g.story.duel(), end: true },
      ],
    },
    osk: {
      say: ['…What did you say?', 'Nobody has… I crossed that OUT. I crossed it out TWICE.'],
      opts: [{ t: 'Osk, the tinker’s boy. Owes: one mask. Never paid.', do: (g) => g.story.duel(true), end: true }],
    },
  },
};

export const cinnabarDown = {
  name: 'Lord Cinnabar',
  voice: 0.9,
  unit: 'cinnabar2',
  start: () => 'down',
  nodes: {
    down: {
      say: ['…So that’s what it sounds like.', 'I had a speech, for when I heard it. It was about gratitude.'],
      opts: [{ t: 'Give me the book.', go: 'book' }],
    },
    book: {
      say: ['The Ledger? Four thousand people, every one of them mine. Take it. It’s HEAVY, you know. Nobody tells you that.', 'Seven steps out onto the tiles, with a teacup. Tansy’s behind her, out of breath. They look at the book, and then at you.'],
      do: (g) => !g.count('ledger') && g.give('ledger', 1),
      opts: [
        { t: 'Burn it.', tag: 'Ends the chapter', go: 'burn' },
        { t: 'Give it to Tansy. Read it out. Let them answer.', tag: 'Ends the chapter', go: 'open' },
        { t: 'Keep it.', tag: 'Ends the chapter', go: 'keep' },
      ],
    },
    burn: { say: ['Nobody would owe anybody anything. No one would ever know who had been here. Burn it?'], opts: [{ t: 'Burn it.', do: (g) => g.story.finishStair('burn'), end: true }, { t: 'Wait.', go: 'choose' }] },
    open: { say: ['“ALL of it?” says Tansy. “Out LOUD?” Give it to her?'], opts: [{ t: 'All of it. Out loud.', do: (g) => g.story.finishStair('open'), end: true }, { t: 'Wait.', go: 'choose' }] },
    keep: { say: ['The whole Hand, in your coat pocket. Seven says nothing at all, and stirs her tea. Keep it?'], opts: [{ t: 'It’s safest with me.', do: (g) => g.story.finishStair('keep'), end: true }, { t: 'Wait.', go: 'choose' }] },
    choose: {
      say: ['The wind turns a page. Somebody’s name, somebody’s name, somebody’s name.'],
      opts: [
        { t: 'Burn it.', go: 'burn' },
        { t: 'Give it to Tansy.', go: 'open' },
        { t: 'Keep it.', go: 'keep' },
      ],
    },
  },
};

// ------------------------------------------------------------- things to read
export const stairBooks = {
  seven: {
    title: 'Letter 61',
    skill: 'talk',
    pages: [
      '“One-One-Four. Year sixty-one. It rained. Tansy’s grandmother has had a daughter, and has named her, and I’ve asked her please not to tell anyone what.”',
      '“People have started building again. Little towns, with one light in the middle. I’d forgotten how good we are at that.”',
      '“I went and stood by your box. You’re snoring. I didn’t think you could, in there. I found it very cheering.”',
    ],
  },
  debts: {
    title: 'Day book, the Counting House',
    skill: 'tinker',
    pages: [
      '“Paid out: organist, third night. Paid out: earplugs, ninety pairs. Paid out: one locksmith. Says it ISN’T A LOCK. Says it’s LISTENING. Sent him home.”',
      '“Received from his lordship: one winged machine, for safe keeping. It has bitten two of us and the strongroom door.”',
    ],
  },
  ledger: {
    title: 'The Ledger of Names',
    skill: 'sneak',
    pages: [
      'It’s as wide as your arms. Four thousand names, each in the same careful hand, and next to each one, what they owe.',
      'The first line has been crossed out, twice, hard enough to tear the page. You can still read it from the back: “Osk, the tinker’s boy. Owes: one mask.”',
      'You look for yourself. Under One-One-Four it says: “Owes: nothing.” And under that, in fresher ink: “Owed: EVERYTHING. Find out why.”',
    ],
  },
};
