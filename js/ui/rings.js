// What's on each ring of the ring menu, and what every piece of it does.
// A piece: { id, art, name, say, extra, badge, none, lock, on, act, more }
// act and more are buttons: { text, fn, off, stay }. stay: the ring stays open afterwards
import { icon } from './icons.js';
import { img } from './dom.js';
import { ITEMS, OUTFITS, WORDS } from '../game/data.js';
import { QUESTS } from '../story/quests.js';
import { Sky } from '../game/sky.js';

// a picture for each quest
const QUEST_ART = {
  wake: 'i_spring', lamp: 'i_corepic', quiet: 'i_letter', two: 'i_drum', pledges: 'i_charm', spring: 'i_boot', words: 'i_shardlet',
  saw: 'i_blade', wolf: 'pk_pack', five: 'i_cell', verdict: 'i_ledger', hand: 'i_chips', moon: 'i_glass',
};
const HIDDEN = icon('lock');
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function ringsFor(g) {
  const yard = g.place === 'range';
  const list = [{ id: 'satchel', name: 'Satchel', items: () => satchel(g) }];
  if (g.words.known.length) list.push({ id: 'words', name: 'Words', items: () => words(g) });
  list.push({ id: 'outfits', name: 'Outfits', items: () => outfits(g) });
  if (!yard) list.push({ id: 'quests', name: 'Quests', items: () => quests(g) });
  // news: something's waiting for you there
  list.push({ id: 'pages', name: yard ? 'The Yard' : 'Pages', news: g.state.picks > 0, items: () => (yard ? yardPages(g) : pages(g)) });
  return list;
}

// ------------------------------------------------------------- things you use up
function satchel(g) {
  const h = g.hero;
  const piece = (id, text, fn, extra = '', off = false) => {
    const n = g.count(id);
    return {
      id, art: img(`i_${ITEMS[id].icon}`, 4), name: ITEMS[id].name, say: ITEMS[id].say, badge: n, none: !n,
      extra: n ? extra : 'None left. A workbench can make more.',
      act: { text: n ? text : 'None left', off: !n || off, fn },
    };
  };
  const well = h.hp >= h.maxHp - 1;
  const list = [
    piece('tonic', well ? 'You’re not hurt' : 'Drink it', () => g.drinkTonic(), `Health ${Math.ceil(h.hp)} of ${Math.round(h.maxHp)}.`, well),
    piece('bomb', 'Throw it', () => g.ui.ring.toss('bomb'), 'Lands on the nearest foe you can see, or well ahead of you.'),
    piece('lure', 'Throw it', () => g.ui.ring.toss('lure'), 'Lands well ahead of you.'),
  ];
  if (g.count('noodles')) list.push(piece('noodles', 'Eat them', () => g.eatNoodles()));
  return list;
}

// ------------------------------------------------------------- Words of the Crown
function words(g) {
  const now = g.words.current;
  const pips = (n) => `<u class="pip on"></u>`.repeat(n) + `<u class="pip"></u>`.repeat(3 - n);
  return Object.entries(WORDS).map(([id, w]) => {
    const n = g.words.level(id);
    if (!n) return { id, art: HIDDEN, name: '???', lock: true, say: 'A word you haven’t heard yet. Somewhere, a fallen piece of the Crown is still saying it.' };
    const tired = g.words.rest > 0;
    return {
      id, art: img(w.icon, 3), name: w.name, say: w.say, on: now === id,
      extra: `${pips(n)} ${w.rest[n - 1]} seconds to catch your breath.`,
      act: { text: tired ? 'Out of breath' : 'Say it', off: tired, fn: () => g.words.speak(id) },
      more: {
        text: now === id ? 'On your button' : 'Set on button', off: now === id, stay: true,
        fn: () => {
          g.state.word = id;
          g.sound.play('equip');
        },
      },
    };
  });
}

// ------------------------------------------------------------- clothes
function outfits(g) {
  const s = g.state;
  return Object.entries(OUTFITS).map(([id, o]) => {
    if (!s.outfits.includes(id)) return { id, art: HIDDEN, name: '???', lock: true, say: 'Somebody out there is still wearing this one.' };
    const on = s.outfit === id;
    const armor = Math.round((o.armor + (s.built.lining ? 0.12 : 0)) * 100);
    const noise = o.sneak < 1 ? ' Quiet.' : o.sneak > 1 ? ' Loud.' : '';
    return {
      id, art: img(`i_${o.icon}`, 4), name: o.name, say: o.say, on,
      extra: `Armor ${armor}%.${noise}${o.mask ? ' Comes with a mask.' : ''}`,
      act: { text: on ? 'Wearing it' : 'Put it on', off: on, stay: true, fn: () => g.dress(id) },
    };
  });
}

// ------------------------------------------------------------- what you're in the middle of
function quests(g) {
  const s = g.state;
  return Object.keys(s.quests).filter((id) => !s.quests[id].done).map((id) => {
    const q = QUESTS[id];
    const on = s.track === id;
    return {
      id, art: img(QUEST_ART[id] || 'i_letter', 4), name: q.name, on,
      say: q.steps[s.quests[id].stage][0],
      extra: q.about,
      act: {
        text: on ? 'Following' : 'Follow it', off: on, stay: true,
        fn: () => {
          s.track = id;
          g.sound.play('equip');
          g.ui.hud.refresh();
        },
      },
      more: { text: 'The map', fn: () => g.ui.sheet.open('map') },
    };
  });
}

// ------------------------------------------------------------- the bigger pages behind it all
function pages(g) {
  const s = g.state;
  const w = g.world;
  const things = Object.keys(s.inv).filter((i) => ITEMS[i]).length;
  const going = Object.values(s.quests).filter((q) => !q.done).length;
  const page = (id, art, name, say, extra, badge = '') => ({
    id, art: icon(art), name, say, extra, badge, act: { text: 'Open it', fn: () => g.ui.sheet.open(id) },
  });
  return [
    page('pack', 'pack', 'Pack', 'Everything you carry, and what it’s good for.', `${plural(things, 'kind')} of things, ${plural(s.chips, 'chip')}.`),
    page('skills', 'star', 'Skills', 'What you’re getting better at, your perks, and how strong your words are.', `Level ${s.level}.${s.picks ? ` ${plural(s.picks, 'perk')} to choose.` : ''}`, s.picks || ''),
    page('map', 'map', 'Map', 'Where you are and where you’ve been. Tap a place you’ve rested at to travel there.', w.outdoors ? `${w.def.name}, ${Sky.words(s.clock)}.` : `${w.def.name}.`),
    page('journal', 'quill', 'Journal', 'Every quest, done or not, and who thinks what of you.', `${plural(going, 'quest')} on the go.`),
    {
      id: 'menu', art: icon('gear'), name: 'Menu', say: 'Settings, How to Play, and the way out.', extra: '',
      act: { text: 'Open it', fn: () => g.ui.pause() },
    },
  ];
}

function yardPages(g) {
  return [
    {
      id: 'foes', art: icon('sword'), name: 'Choose foes', say: 'Pick who comes at you next. The big ones unlock as you beat them.', extra: '',
      act: { text: 'Choose', fn: () => g.ui.range.open() },
    },
    {
      id: 'menu', art: icon('gear'), name: 'Menu', say: 'Settings, How to Play, and the way out of the yard.', extra: '',
      act: { text: 'Open it', fn: () => g.ui.pause() },
    },
  ];
}
