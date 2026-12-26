// First-time tips. Each shows once, at the moment it's useful.
const TIPS = {
  move: ['Put a thumb down on the LEFT side and push to walk. Push further to run.', 'stick'],
  jump: ['Tap the blue button to jump. Hold it to go higher.', 'jump'],
  climb: ['Nothing here can stop you. Jump at a wall, a cliff or a tree and keep pushing: you climb it.', 'jump'],
  glidehint: ['Up high? Jump off and hold the button. Toggle catches you.', 'jump'],
  glide: ['Toggle has you! Hold jump to glide, let go to drop.', 'jump'],
  swim: ['You can swim. Jump to climb out, anywhere.', 'jump'],
  bounce: ['Tight cloth! Tents and awnings throw you a long way up.', 'jump'],
  above: ['Somebody’s right below you. Jump, then cut on the way down.', 'attack'],
  dropped: ['A drop strike. The further you fall, the harder it lands.', 'attack'],
  word: ['Tap the button to say the word again. It costs you your breath, which takes a moment to come back.', 'word'],
  wheel: ['Slide to the word you want and let go.', null],
  words2: ['You know two words now. Hold the button, slide to one, and let go.', 'word'],
  splinter: ['A splinter of the Crown. They hang in high places. Each one makes your legs lighter, and a handful makes a word stronger: see Skills.', 'jump'],
  use: ['When something can be used, a button appears by your RIGHT thumb.', 'use'],
  attack: ['The big button cuts. Tap it three times for a finishing blow. You turn to face whoever is closest.', 'attack'],
  dodge: ['Red marks on the ground are blows about to land. Dodge through them: nothing can touch you mid-dodge.', 'dodge'],
  shoot: ['Tap the pistol to shoot. The small lights show how many shots are ready.', 'shoot'],
  focus: ['Tap Focus to stop time. Pick a part, line up your shots, then let them go.', 'focus'],
  sneak: ['Sneaking hides you, most of all behind people. A blow nobody sees coming hits more than three times as hard.', 'sneak'],
  asleep: ['It’s asleep. Tap Sneak and creep past, or creep up on it.', 'sneak'],
  tonic: ['You’re hurt. Tap the red bottle to drink a tonic.', 'tonic'],
  ring: ['Tap the star, or slide two thumbs the same way, for the ring. Swipe left and right to go around it, up and down for the next one.', 'ring'],
  bench: ['Junk becomes better gear at a workbench. Search every crate.', null],
  smash: ['Most things break: cut them, shoot them, roll through them. Some of them had something in them.', 'attack'],
  keg: ['A red barrel. Cut it or shoot it, and be somewhere else when it goes off.', 'shoot'],
  shield: ['Shields stop blows from the front. Get round behind, use Focus, or land your third cut.', 'attack'],
  steal: ['This belongs to somebody. If anyone sees you take it, they’ll mind.', null],
  outfit: ['Wear a faction’s outfit and its people take you for one of their own, until you hit one.', 'ring'],
  perk: ['You’ve levelled up, and there’s a perk to choose. Open the ring, swipe to Pages, and pick Skills.', 'ring'],
  night: ['It’s dark. Guards see a third less, and so does everything with too many eyes.', null],
  trespass: ['You’re not supposed to be here. Get seen, and you’ll be warned once.', null],
  flap: ['Wing can lift you. In mid-air, tap jump again.', 'jump'],
  frozen: ['Frozen! Tap jump, over and over, to crack the ice. Or BREAK it, once you can.', 'jump'],
  warden: ['Watch the ground. When the lamps on its shoulders brighten, be somewhere else.', 'dodge'],
};

// these can't wait: they're about what is happening right now
const URGENT = new Set(['glide', 'above', 'swim', 'attack', 'dodge', 'shoot', 'shield', 'tonic', 'focus', 'asleep', 'warden', 'trespass', 'frozen']);

export class Tips {
  constructor(g) {
    this.g = g;
  }

  show(id) {
    const g = this.g;
    if (!g.state || g.state.tips[id] || g.settings.tips === false || g.quietTips) return;
    g.state.tips[id] = true;
    let [text, button] = TIPS[id];
    if (g.settings.lefty) {
      text = text.replace('LEFT', '\u0001').replace('RIGHT', 'LEFT').replace('\u0001', 'RIGHT');
    }
    text = text.replace('LEFT', 'left').replace('RIGHT', 'right');
    g.ui.tip(text, button, URGENT.has(id), () => delete g.state.tips[id]);
  }
}
