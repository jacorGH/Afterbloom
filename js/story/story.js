// What happens because of what you did. The people's lines are in the other
// files here; this one changes the world when those lines say so.
import * as shelterTalk from './shelter.js';
import * as town from './lowlight.js';
import * as road from './road.js';
import * as courtTalk from './court.js';
import { QUESTS } from './quests.js';
import { units } from '../engine/atlas.js';

const TALKS = {
  toggle: shelterTalk.toggle,
  wicket: town.wicket, harrow: town.harrow, odda: town.odda, barley: town.barley, quarter: town.quarter,
  vellum: town.vellum, pocket: town.pocket, mother: town.mother, folkA: town.folkA, folkB: town.folkB, folkC: town.folkC,
  vance: road.vance, sunpriest: road.sunpriest, inkwell: road.inkwell, sorrel: road.sorrel, moonman: road.moonman,
  choir: road.choir, bramble: road.bramble,
  warden: courtTalk.warden, terrace: courtTalk.terrace,
};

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

  // Pocket timed you
  raced(medal) {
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

  helmArt() {
    return units.helm.a.idle[0];
  }

  // who is standing in the world right now
  present(thing) {
    const s = this.g.state;
    const f = s.flags;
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
    if (g.state.flags[key] || !g.state.friends.includes('toggle')) return;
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
