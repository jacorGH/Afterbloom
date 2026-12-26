// What happens because of what you did. The people's lines are in the other
// files here; this one changes the world when those lines say so.
import * as shelterTalk from './shelter.js';
import * as town from './lowlight.js';
import * as road from './road.js';
import * as courtTalk from './court.js';
import * as stair from './stair.js';
import { QUESTS } from './quests.js';
import { units } from '../engine/atlas.js';

const TALKS = {
  toggle: shelterTalk.toggle,
  wicket: town.wicket, harrow: town.harrow, odda: town.odda, barley: town.barley, quarter: town.quarter,
  vellum: town.vellum, pocket: town.pocket, mother: town.mother, folkA: town.folkA, folkB: town.folkB, folkC: town.folkC,
  vance: road.vance, sunpriest: road.sunpriest, inkwell: road.inkwell, sorrel: road.sorrel, moonman: road.moonman,
  choir: road.choir, bramble: road.bramble,
  warden: courtTalk.warden, terrace: courtTalk.terrace,
  ...stair,
};
const SEVEN_AT_HOME = { x: 16, z: 76.4 };

export class Story {
  constructor(g) {
    this.g = g;
    this.said = new Set();
  }

  talkFor(id) {
    return TALKS[id];
  }

  nameOf(id) {
    return TALKS[id]?.name || 'Somebody';
  }

  // you've learned a word: on to the next piece
  learned(id) {
    const g = this.g;
    const said = {
      rise: 'You said something, and then you were UP THERE. Please say it again. Please warn me first.',
      hold: 'Everything stopped. Even the dust stopped! I did not stop. I think I am not on the list.',
      come: 'You called a lantern and then you were AT the lantern. I would like to be called something, please.',
      hush: '…',
      break: 'That one was yours. The others were the Crown’s. You had it in your pocket the whole time!',
    };
    if (said[id] && g.state.friends.includes('toggle')) g.later(1.8, () => g.ui.say('Toggle', said[id], 5));
    const has = g.state.words;
    if (g.state.quests.words?.done) return;
    if (!g.state.quests.words) g.quest('words', 'rise', true);
    const next = !has.rise ? 'rise' : !has.hold ? 'hold' : !has.come ? 'west' : !has.hush ? 'hush' : !has.break ? 'last' : null;
    if (next) g.quest('words', next);
    else g.questDone('words');
    // back to what you were doing
    const main = Object.keys(g.state.quests).find((q) => QUESTS[q].main && !g.state.quests[q].done);
    if (main) g.state.track = main;
  }

  // you've arrived somewhere
  arrived(id) {
    const g = this.g;
    const f = g.state.flags;
    if (id === 'reach' && f.ended && !f.letter) g.later(g.mode === 'scene' ? 3 : 5, () => this.letterFalls());
    if (id === 'stair') {
      if (g.state.quests.quiet) g.quest('quiet', 'dark');
      if (f.helmAwake && !f.wingFree && !g.state.quests.two) {
        g.later(24, () => {
          if (g.place !== 'stair' || g.state.quests.two) return;
          g.quest('two', 'find');
          g.ui.say('Toggle', 'Helm keeps looking up at the big house. Helm never looks up. I think there is another one.', 5);
        });
      }
      if (f.springOpen) this.springRuns(true);
      const l = g.world.lamps.find((q) => q.id === 'seven');
      if (l) l.i = l.base = f.stairEnd ? 1.1 : 0;
    }
    if (id === 'house') {
      if (f.organOff) this.bellowsStill();
      if (g.state.quests.quiet && !f.cinnabarDone) g.quest('quiet', 'door');
    }
    if (id === 'roof') {
      g.input.on = false;
      g.later(0.7, () => {
        const c = g.rival();
        if (c && g.place === 'roof') g.talk(f.cinnabarDone ? 'cinnabarDown' : 'cinnabarRoof', c);
      });
    }
  }

  // which way to a place that isn't this one
  wayTo(place) {
    const g = this.g;
    const at = g.place;
    if (place === 'roof' && at === 'house') return { x: 31.6, z: 12.6 };
    if (at === 'reach' && ['stair', 'house', 'roof'].includes(place)) return { x: 3, z: 92.6 };
    if (at === 'stair') return place === 'house' || place === 'roof' ? { x: 50, z: 21.6 } : { x: 49, z: 129.6 };
    if (at === 'house') return { x: 30, z: 62.4 };
    return null;
  }

  // with the right lantern, the haze lets you through
  throughHaze(h, w) {
    const g = this.g;
    if (g.place === 'reach' && h.x < 3 && g.count('hazelamp')) {
      const first = !g.state.found.stairfoot;
      return ['stair', 'road', () => first && this.firstStair()];
    }
    if (g.place === 'stair' && h.z > w.H - 3) return ['reach', 'west'];
    return null;
  }

  // you've walked into part of a place
  zone(z) {
    const g = this.g;
    const f = g.state.flags;
    if (z.id === 'stairmarket' && !g.masked() && !f.sawNose && !f.stairEnd) {
      f.sawNose = true;
      g.later(0.6, () => g.ui.say('Somebody', 'Don’t look now. That one’s got its FACE out.', 4));
    }
    if (z.id === 'sevenroom' && !f.cinnabarDone) {
      const p = g.people.find((q) => q.id === 'seven');
      if (p && !f.met_seven && !g.fighting) g.later(0.5, () => g.mode === 'play' && g.talk('seven', p));
    }
  }

  // the pieces start humming the first time you're near one
  humming() {
    const g = this.g;
    if (g.state.quests.words) return;
    g.quest('words', 'rise');
    g.ui.say('Toggle', 'That piece of the Crown is humming. It was not humming yesterday. I think it can hear you.', 5);
  }

  // somebody timed you
  raced(id, medal, best) {
    if (id === 'lunch') this.lunchRun(medal, best);
    if (id !== 'roofs') return;
    const g = this.g;
    const f = g.state.flags;
    const said = { Gold: 'WHAT. You’re made of springs! Teach me. Teach me NOW.', Silver: 'That was nearly fast! The gate’s the slow bit. Go off it, not down it.', Done: 'You did it! I’ve seen Mum do it quicker, though.' };
    g.later(0.8, () => g.ui.say('Pocket', said[medal], 5));
    if (medal === 'Gold' && !f.raceGold) {
      f.raceGold = true;
      g.skillUp('legs');
      g.chips(30);
    } else if (!f.raced) g.chips(15);
    f.raced = true;
  }

  // you walked into the haze, and it walked you out again
  haze() {
    const g = this.g;
    const n = (g.state.flags.hazed = (g.state.flags.hazed || 0) + 1);
    if (!g.state.friends.includes('toggle')) return;
    const lines = [
      'We walked in. We walked out. It is the same side. I counted.',
      'The haze again! It goes all the way round. You would need a very good lantern.',
      'I left a bolt on the ground in there. I have just found it. Out here.',
    ];
    if (n <= 3) g.ui.say('Toggle', lines[n - 1], 4.5);
  }

  machineArt(id) {
    return (units[id].a.idle || units[id].a.breathing)[0];
  }

  // who is standing in the world right now
  present(thing) {
    const s = this.g.state;
    const f = s.flags;
    // some come, some go: unless and hide name a flag that sends them home, only one that brings them
    if ((thing.unless && f[thing.unless]) || (thing.hide && f[thing.hide]) || (thing.only && !f[thing.only])) return false;
    switch (thing.id) {
      case 'toggle': return !s.friends.includes('toggle');
      case 'bramble': return !f.wolfFree;
      case 'vance': return !f.orderHostile && !f.vanceDead;
      case 'sunpriest': return !f.orderHostile;
      case 'choir': return true;
      default: return true;
    }
  }

  // ------------------------------------------------------------- the shelter
  begin() {
    const g = this.g;
    g.quest('wake', 'talk', true);
    g.later(1.2, () => g.tips.show('move'));
  }

  toggleJoins() {
    const g = this.g;
    g.flag('door_celldoor');
    g.unlock('celldoor');
    g.addFriend('toggle');
    g.quest('wake', 'parts');
    g.sound.play('chirp2');
    g.later(4, () => g.tips.show('jump'));
  }

  bark(id) {
    const g = this.g;
    const key = `bark_${id}`;
    if (g.state.flags[key] || !shelterTalk.barks[id] || !g.state.friends.includes('toggle')) return;
    g.state.flags[key] = true;
    g.ui.say('Toggle', shelterTalk.barks[id], 0, true);
    g.sound.play(Math.random() < 0.5 ? 'chirp1' : 'chirp2');
  }

  toggleSays() {
    const s = this.g.state;
    if (s.flags.ended === 'town') return 'It is very bright now! I have a shadow. I have named it Toggle.';
    if (s.flags.ended === 'hand') return 'I counted ninety-one people packing. I did not like counting it.';
    if (s.flags.ended === 'order') return 'They gave you a cloak! Do I get a cloak? I would like a small cloak.';
    if (this.g.hero.hp < this.g.hero.maxHp * 0.4) return 'You are leaking. I would drink a tonic. I would, if I had a mouth.';
    return 'I am operating within tolerances! How are your tolerances?';
  }

  toggleHint() {
    const g = this.g;
    const id = g.state.track;
    const quest = QUESTS[id];
    const st = g.state.quests[id];
    if (g.count('core')) return 'You have the core! Old Harrow wants it, Captain Vance wants it, and Mister Inkwell wants it for money. I would like us to still like ourselves afterwards.';
    if (id === 'lamp' && st.stage === 'gate') return 'Captain Vance might listen, if you talk well or bring her something. There is a drain to the west of her wall. Or there is the loud way.';
    if (quest && st && quest.steps[st.stage]) return `I have it written down! “${quest.steps[st.stage][0]}.” I underlined it.`;
    return 'We could look around. I like looking around. I have two hundred years of it saved up.';
  }

  // ------------------------------------------------------------- Lowlight
  takeJob() {
    const g = this.g;
    if (g.count('core')) return;
    const f = g.state.flags;
    g.quest('lamp', f.wardenDone ? 'core' : f.met_warden ? 'warden' : f.greatOpen ? 'warden' : f.beenInside ? 'breakers' : 'gate');
    g.give('tonic', 2);
    g.practice('talk', 8);
  }

  lesson(skill, cost, flag) {
    const g = this.g;
    if (g.state.chips < cost) {
      g.ui.toast(`That lesson costs ${cost} chips.`, 'i_chips');
      return;
    }
    g.chips(-cost);
    g.flag(flag);
    g.skillUp(skill);
  }

  payTooth() {
    const g = this.g;
    g.take('sawtooth', 1);
    g.chips(80);
    g.flag('freeBed');
    g.rep('town', 2);
    g.questDone('saw');
  }

  refuseTooth() {
    const g = this.g;
    g.chips(-80);
    g.flag('paidRoad');
    g.rep('town', 2);
  }

  verdictTold() {
    const g = this.g;
    g.questDone('verdict');
    g.skillUp('talk');
  }

  wolfJoins() {
    const g = this.g;
    g.flag('wolfFree');
    g.joins('bramble');
    g.quest('wolf', 'home');
    g.sound.play('wolf_swing', { vol: 0.6 });
    g.later(0.1, () => {
      g.removePerson('bramble');
      g.addFriend('bramble');
    });
  }

  wolfHome() {
    const g = this.g;
    g.flag('pocketKnows');
    g.rep('town', 2);
    g.questDone('wolf');
  }

  // ------------------------------------------------------------- the Order
  metVance() {
    const g = this.g;
    g.flag('met_vance');
    if (!g.state.quests.lamp || g.state.quests.lamp.stage === 'find') g.quest('lamp', 'gate');
  }

  getWrit(how) {
    const g = this.g;
    const f = g.state.flags;
    f.wayIn = how;
    if (g.count('sawtooth') && how === 'tooth') {
      g.take('sawtooth', 1);
      g.questDone('saw');
    }
    g.give('writ', 1);
    g.rep('order', 2);
  }

  attackOrder() {
    const g = this.g;
    g.later(0.2, () => g.angerOrder());
  }

  unmasked() {
    const g = this.g;
    g.blown = true;
    g.ui.toast('Your disguise is blown.', 'i_mask');
  }

  helpMoon() {
    const g = this.g;
    g.take('glass', 3);
    g.flag('moonHelped');
    g.give('tonic', 1);
    g.questDone('moon');
    g.skillUp('pistol');
  }

  // ------------------------------------------------------------- the Undercourt
  wardenYields(how) {
    const g = this.g;
    g.flag('sentenced');
    g.state.flags.wardenWay = how;
  }

  wardenFight() {
    const g = this.g;
    g.later(0.35, () => g.startTrial());
  }

  wardenSleeps() {
    const g = this.g;
    g.flag('wardenDone');
    g.flag('wardenSpared');
    const w = g.foes.find((f) => f.kind === 'warden');
    if (w) w.asleepForGood = true;
    g.sound.play('powerdown');
    g.quest('lamp', 'core');
    g.openTrial();
  }

  wardenFell() {
    const g = this.g;
    g.flag('wardenDone');
    g.flag('sentenced');
    g.state.flags.wardenWay = 'fight';
    g.quest('lamp', 'core');
    g.later(1.6, () => {
      g.ui.say('The Warden', 'CASE ONE-ONE-FOUR. CHARGE: THE BREAKING OF THE CROWN. VERDICT… CASE… CLOSED.', 7);
      g.openTrial();
    });
    g.later(9.5, () => g.state.friends.includes('toggle') && g.ui.say('Toggle', 'The breaking of the… Was that YOU? …We will talk about this later.', 5));
  }

  takeCore() {
    const g = this.g;
    g.give('core', 1);
    g.flag('haveCore');
    g.quest('lamp', 'choose');
  }

  // ------------------------------------------------------------- a letter from the west
  // it floats down in front of you, wherever you are
  letterFalls() {
    const g = this.g;
    const f = g.state.flags;
    if (g.place !== 'reach' || f.letter || g.world.things.some((t) => t.kind === 'letter')) return;
    if (g.fighting || g.mode !== 'play' || g.hero.air) {
      g.later(3, () => this.letterFalls());
      return;
    }
    const h = g.hero;
    const p = g.world.findFree(h.x + h.dir.x * 1.8, h.z + h.dir.z * 1.8 + 0.4, 0.3);
    const y = g.world.floor(p.x, p.z, h.y + 0.5);
    g.world.thing({ kind: 'letter', x: p.x, z: p.z, y, r: 1.7, label: 'Read the letter', from: 7 });
    g.sound.play('ui_page', { rate: 0.7 });
    g.quest('quiet', 'letter');
    g.later(1.6, () => g.ui.say('Toggle', 'A letter fell out of the sky. It has a lantern tied to it. It is addressed to a number!', 5));
  }

  readLetter() {
    const g = this.g;
    g.ui.reader.open('To One-One-Four', [
      '“If you’re reading this, you’re up, and it’s been a loud few days. Sorry. I’d have come myself, but I’m asleep.”',
      '“You asked them to burn your record, and you asked me not to tell you why until you asked. You’ll be wanting to ask.”',
      '“Come to the Lantern Stair. Walk into the haze in the west and keep this lit: it’s been there before, it knows the way. Look for the house with no lantern.”',
      '“Bring a mask. They’re funny about faces. And don’t dawdle. Somebody up here has started listening at my door. Seven.”',
    ], 'note', () => {
      g.flag('letter');
      g.give('hazelamp', 1);
      g.quest('quiet', 'west');
      g.world.things = g.world.things.filter((t) => t.kind !== 'letter');
      g.save();
      g.later(1.2, () => g.ui.say('Toggle', 'Into the haze? On purpose? …I will hold the back of your coat.', 5));
    });
  }

  // the first time the haze opens, and there's a mountain of lanterns on the other side
  firstStair() {
    const g = this.g;
    g.later(0.1, () => {
      g.mode = 'scene';
      g.input.on = false;
      g.ui.slides.reveal(() => {
        g.mode = 'play';
        g.input.on = true;
        g.later(1, () => g.ui.say('Toggle', 'Four hundred lanterns. I counted while you were looking at it.', 4));
        g.later(9, () => !g.state.words.come && g.ui.say('Toggle', 'There is a piece of the Crown by the road. It is humming at us.', 4));
      }, { art: 'red', big: 'The Lantern Stair', small: 'Chapter Two' });
    }, true);
  }

  // ------------------------------------------------------------- the Lantern Stair
  buyMask(cost) {
    const g = this.g;
    if (g.state.chips < cost) {
      g.ui.toast(`That’s ${cost} chips. You have ${g.state.chips}.`, 'i_chips');
      return;
    }
    if (cost) g.chips(-cost);
    g.giveOutfit('kiri');
    g.dress('kiri');
    g.save();
  }

  buyInvite(cost) {
    const g = this.g;
    if (g.state.chips < cost) {
      g.ui.toast(`That’s ${cost} chips. You have ${g.state.chips}.`, 'i_chips');
      return;
    }
    if (cost) g.chips(-cost);
    g.give('invite', 1);
    g.save();
  }

  pledges() {
    return ['kettle', 'comb', 'leg'].filter((i) => this.g.count(i)).length;
  }

  pledgePaid(what) {
    const g = this.g;
    for (const i of ['kettle', 'comb', 'leg']) g.take(i, 1);
    g.flag('pledged');
    if (what === 'chips') g.chips(90);
    else g.give('invite', 1);
    if (what === 'nothing') g.skillUp('talk');
    g.rep('town', 1);
    g.questDone('pledges');
  }

  // a wall came down somewhere
  crumbled(id) {
    if (id !== 'springwall') return;
    const g = this.g;
    g.flag('springOpen');
    this.springRuns();
    g.quest('spring', 'tell');
    g.later(1, () => g.ui.say('Toggle', 'The water is warm! I put my foot in it. Both feet. All my feet.', 4));
  }

  springRuns(quiet = false) {
    const g = this.g;
    const w = g.world;
    w.sources.push({ kind: 'steam', x: 91.4, z: 82, y: w.at(91, 82) + 0.6 }, { kind: 'steam', x: 90.6, z: 86.8, y: 3 });
    for (const [x, z] of [[86.4, 93], [92.4, 94], [88, 97], [91, 91]]) w.sources.push({ kind: 'steam', x, z, y: -0.3 });
    if (!quiet) g.sound.play('splash', { x: 91, z: 83 });
  }

  // two hundred years of prison, down the drain
  bathe() {
    const g = this.g;
    g.fadeOut(() => {
      g.flag('bathed');
      g.questDone('spring');
      g.hero.hp = g.hero.maxHp;
      g.fadeIn();
      g.ui.toast('You feel new. 15 more health, for good.', 'i_tonic', 'skill');
      g.sound.play('levelup');
      g.save();
    });
  }

  lunchRun(medal, best) {
    const g = this.g;
    const f = g.state.flags;
    const said = { Gold: 'It was still BUBBLING! You’ve done this before. Have you done this before?', Silver: 'Still hot! I’d eat that. I DID eat one of them.', Done: 'They got their lunch. They’re calling it “soup” now.' };
    g.later(0.8, () => g.ui.say('Pip', said[medal], 5));
    if (!f.lunchDone) {
      f.lunchDone = f.fedPandas = true;
      g.give('noodles', 2);
      g.chips(25);
    }
    if (medal === 'Gold' && !f.lunchGold) {
      f.lunchGold = true;
      g.skillUp('legs');
      g.chips(40);
    }
    if (best) g.save();
  }

  metTansy() {
    const g = this.g;
    g.quest('quiet', 'house');
  }

  // Lord Cinnabar is a generous host
  sentUp() {
    const g = this.g;
    g.flag('upstairs');
    g.warned = false;
  }

  stopOrgan(how) {
    const g = this.g;
    if (g.state.flags.organOff) return;
    g.state.flags.organOff = how || true;
    g.sound.play('powerdown', { rate: 0.8 });
    this.bellowsStill();
    g.later(1.8, () => g.ui.say('Everybody', '…?', 3));
    g.save();
  }

  bellowsStill() {
    const w = this.g.world;
    w.sources = w.sources.filter((s) => !(s.kind === 'steam' && (s.x === 41.2 || s.x === 54.8)));
  }

  // the guests make for the door
  panic() {
    const g = this.g;
    if (g.place !== 'house') return;
    const leave = g.people.filter((p) => p.thing.unless === 'houseHostile');
    for (const p of leave) {
      g.fx.burst('puff', p.x, p.y + 0.5, p.z + 0.2, { s: 1.2 });
      g.removePerson(p.id);
    }
    if (leave.length > 2) g.ui.say('Everybody', 'AAAAH!', 2);
  }

  earOpens(hush) {
    const g = this.g;
    g.shake(0.15);
    g.quest('quiet', 'seven');
    g.later(0.7, () => g.ui.say('Toggle', hush ? '(It opened.)' : 'It is open. I am whispering. Can you hear that I am whispering?', 4));
  }

  metSeven() {
    const g = this.g;
    g.flag('met_seven');
    g.quest('quiet', 'roof');
    g.safeSpot({ place: 'house', at: { x: 30, z: 14.6 } });
  }

  toTheRoof() {
    const g = this.g;
    g.save();
    g.later(0.05, () => g.travel('roof', 'start'));
  }

  // rattled: you knew his name, and he comes at you half undone
  duel(rattled = false) {
    const g = this.g;
    g.later(0.35, () => {
      g.startTrial();
      const c = g.rival();
      if (c && rattled) c.rattle();
    });
  }

  cinnabarFell() {
    const g = this.g;
    g.flag('cinnabarDone');
    g.take('invite', g.count('invite'));
    g.openTrial();
    g.state.quests.quiet = { stage: 'roof', done: false };
    g.safeSpot({ place: 'house', at: { x: 30, z: 14.6 } });
    g.later(1.8, () => {
      const c = g.rival();
      if (c) g.talk('cinnabarDown', c);
    });
  }

  // ------------------------------------------------------------- how chapter two ends
  finishStair(choice) {
    const g = this.g;
    const s = g.state;
    s.flags.stairEnd = choice;
    if (choice !== 'keep') g.take('ledger', 1);
    if (choice === 'burn') {
      g.rep('hand', -6);
      g.rep('town', 4);
    } else if (choice === 'open') {
      g.rep('town', 8);
      g.rep('hand', 2);
    } else {
      g.rep('hand', 12);
      g.rep('town', -4);
      g.chips(200);
    }
    s.quests.quiet = { stage: 'done', done: true };
    g.ending(choice, { slides: this.stairSlides(choice), card: 'stairEnd', place: 'stair', at: SEVEN_AT_HOME });
  }

  stairSlides(choice) {
    const f = this.g.state.flags;
    const out = [];
    const add = (art, text) => out.push({ art, text });
    if (choice === 'burn') {
      add('fire', 'The Ledger burned for an hour and ten minutes. Four thousand debts, and nobody left to owe them to.');
      add('red', 'In the morning people stood about on the Stair in their own faces, not sure what to do with their hands. Then somebody opened a bakery.');
    } else if (choice === 'open') {
      add('red', 'Tansy read it out on the temple steps, eleven names a night. For the first few nights nobody came. Then somebody shouted “HERE!”');
      add('red', 'After that they queued. It turned out most of them only owed for the ink.');
    } else {
      add('red', 'You kept the Ledger. By noon there was a chair at the top of the High House with your shape in it, and a queue.');
      add('red', 'You told them nothing would change. They bowed very low, and agreed with you, and that was how you knew it had.');
    }
    add('study', 'Lord Cinnabar went back to being Osk. He mends pots at the Bottom Gate. He’s rather good. He still talks while people are trying to eat.');
    if (f.lunchDone) add('market', 'The noodles got there hot. They always do now. A small boy with a mended foot says he taught you everything you know.');
    if (f.pledged) add('market', 'And on the first terrace, a woman walked into a pawnshop in a circle, and out of it in a straight line.');
    if (f.wingFree) add('crystals', 'Wing found Helm, and Helm found Wing. They stood with their foreheads together for a long time. Something on the inside went “click”.');
    else add('crystals', 'In the dark behind a strongroom door, something with wings went on listening for the others.');
    add('study', 'Seven lit her lantern. She stayed up a second day, and then a third. “You asked me to ask you when it was quiet,” she said. “It’s quiet.”');
    add('tower', 'And under the place where the Crown had stood, something very old, and very good at sums, turned over in its sleep, and began again from one.');
    return out;
  }

  // ------------------------------------------------------------- how it ends
  finish(way) {
    const g = this.g;
    const s = g.state;
    s.flags.ended = way;
    g.take('core', 1);
    if (way === 'town') {
      g.rep('town', 10);
      if (s.flags.harrowPays) g.chips(100);
    } else if (way === 'order') {
      g.rep('order', 10);
      if (!s.outfits.includes('plate')) s.outfits.push('plate');
      g.chips(60);
    } else {
      g.rep('hand', 10);
      g.rep('town', -10);
      g.chips(s.flags.inkwellMore ? 400 : 300);
    }
    s.quests.lamp = { stage: 'done', done: true };
    if (s.quests.hand && !s.quests.hand.done) s.quests.hand = { stage: 'done', done: true };
    g.ending(way);
  }

  // the slides at the end of the chapter, picked by what you did
  endingSlides(way) {
    const s = this.g.state;
    const f = s.flags;
    const out = [];
    const add = (art, text) => out.push({ art, text });
    if (way === 'town') {
      add('market', 'You set the core in the Lamp, and for the first time in a year nobody in Lowlight went to bed early.');
      add('market', 'Children who had never seen their own shadows chased them round the square until morning.');
      if (f.orderHostile || f.vanceDead) add('hall', 'At the courthouse, what was left of the Sunward Order buried its dead and wrote your name in its book. Not in the good column.');
      else add('hall', 'Captain Vance moved her chair to the south side of the camp. She told her officers it was for the breeze.');
    } else if (way === 'order') {
      add('hall', 'You gave the core to the Sunward Order. They carried it west in a box with no markings, by a road they did not name.');
      add('market', 'Lowlight got its hour of light each evening, under guard. Some called it mercy. Some stopped coming out to look.');
      add('hall', 'Your own name went into the Order’s book, next to a number: twelve.');
    } else {
      add('red', `You sold the core for ${f.inkwellMore ? 'four' : 'three'} hundred chips. By the end of the week it had been sold four more times.`);
      add('desert', 'Lowlight’s Lamp went out on a Thursday. The people who could walk set off west. Wicket held the gate until there was nobody left to hold it for.');
      if (!(f.orderHostile || f.vanceDead)) add('hall', 'Captain Vance counted the walkers as they passed her camp. Then she took out a list, and wrote down a fifth town.');
    }
    if (this.g.state.dead.oldsaw) add('desert', f.paidRoad ? 'The chips you turned down mended the eastern road. Without Old Saw, the carts came through whole.' : 'Without Old Saw, the Rustjacks argued about who was in charge until there weren’t enough of them left to argue.');
    else add('desert', 'Out east, Old Saw slept in his warm bed, and the carts kept not arriving.');
    if (f.pocketKnows) add('tower', way === 'hand' ? 'Pocket walked west with the others. He left you his wolf, and a list of her favourite ears.' : 'Bramble spent her Sundays asleep across Pocket’s feet, with all six eyes shut.');
    if (f.helmAwake) add('crystals', 'And under the open sky, for the first time in two centuries, a small yellow machine turned slowly on the spot, looking for the other four.');
    add('study', 'As for you: one line of an old court record followed you out of the dark. “The breaking of the Crown. Alone. On purpose.”');
    add('tower', 'You did it, whatever it was. You must have had a reason. “Ask me when it’s quiet,” you’d said. And far up in the broken tower, one small light came on.');
    return out;
  }
}

// ------------------------------------------------------------- how it all began
export const PROLOGUE = [
  { art: 'city', text: 'They called it the Crown: a city’s worth of tower, hung in the sky on brightstone and nerve.' },
  { art: 'crystals', text: 'Brightstone lit the lamps, turned the mills and won the wars. There was never quite enough of it.' },
  { art: 'comets', text: 'Then, one clear evening, the Crown broke. Nobody agrees on why. Everybody agrees on the noise.' },
  { art: 'fire', text: 'What leaked out of it changed whatever it touched. People called it the Bloom, because “the end” turned out to be wrong.' },
  { art: 'tower', text: 'That was two hundred and six years ago. The world has grown back since. It’s mostly red now.' },
  { art: 'bloom', text: 'You slept through all of it. You were in prison.' },
];
