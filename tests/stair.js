// The robot's play-throughs of chapter two, and how fair Lord Cinnabar is.
// Loaded by tests/check.py after robot.js.
(() => {
  const g = window.afterbloom;
  const R = window.robot;

  // somebody who has just finished chapter one
  const GROWN = {
    level: 5,
    skills: { blade: 4, pistol: 3, sneak: 3, talk: 4, tinker: 2, legs: 3 },
    built: { sword: true, pistol: true, blade1: true },
    inv: { tonic: 4, bomb: 1, lure: 2, coil: 3, glass: 3 },
    chips: 90,
    friends: ['toggle'],
    quests: { wake: { stage: 'done', done: true }, lamp: { stage: 'done', done: true } },
  };

  R.chapterTwo = (ended = 'town', more = {}) => {
    g.newGame();
    const s = g.state;
    Object.assign(s, structuredClone({ ...GROWN, ...more }));
    s.name = 'Robo';
    s.past = 'talk';
    s.skills = { ...GROWN.skills, ...(more.skills || {}) };
    s.track = 'lamp';
    s.flags.ended = ended;
    s.flags.beenInside = s.flags.haveCore = s.flags.wardenDone = true;
    g.enter('reach', { x: 28, z: 74.6 });
    g.mode = 'play';
    g.input.on = true;
    g.hero.hp = 9999;
    g.fade = g.fadeTo = 1;
  };

  // stands in front of Cinnabar with a sword. o: care, up (see fights.js), words, state
  R.duel = (o = {}) => {
    R.chapterTwo('town', o.state || {});
    const s = g.state;
    s.words = { come: 1, rise: 1, ...(o.words || {}) };
    s.word = 'rise';
    Object.assign(s.flags, { letter: true, met_seven: true });
    s.quests.quiet = { stage: 'roof', done: false };
    g.enter('roof', 'start');
    g.mode = 'play';
    g.timers = [];
    g.input.on = true;
    g.story.duel(o.rattled);
    R.steps = 0;
    const from = s.time;
    const marks = [];
    let how = 'slow';
    let asked = false;
    for (let n = 0; n < 60 && how === 'slow'; n++) {
      const r = R.fight({ care: o.care ?? 0.7, up: o.up ?? 0.7, fightMax: 12, focus: o.focus });
      if (g.mode === 'scene') {
        asked = true;
        marks.push(`BREAK at ${(s.time - from).toFixed(0)}s, ${Math.round(s.hp)} health`);
        document.querySelector('#learn .btn').click();
        R.step(0.1);
      } else if (r === 'dead') how = 'dead';
      else if (g.mode === 'talk' || s.flags.cinnabarDone) how = 'won';
    }
    const c = g.rival();
    const out = { how, asked, sec: +(s.time - from).toFixed(1), hp: Math.round(s.hp), foe: c ? Math.round(c.hp) : 0, tonics: g.count('tonic'), marks };
    if (!o.keep) {
      g.timers = [];
      g.ui.quiet();
      R.forget();
    }
    return out;
  };

  R.duels = (times = 6) => [['dodges most', 0.7, 0.7], ['dodges some', 0.3, 0.6], ['never dodges', 0, 0.6]].map(([who, care, up]) => {
    let won = 0;
    let sec = 0;
    let left = 0;
    for (let n = 0; n < times; n++) {
      const r = R.duel({ care, up });
      if (r.how === 'won') won++;
      sec += r.sec;
      left += r.foe;
    }
    return { who, won, of: times, sec: +(sec / times).toFixed(1), left: Math.round(left / times) };
  });

  // from lantern to lantern, up the whole mountain, on one word
  R.lanterns = () => {
    R.chapterTwo();
    g.quietTips = true;
    Object.assign(g.state, { words: { come: 1 }, word: 'come' });
    g.state.flags.letter = true;
    g.enter('stair', { x: 50, z: 117 });
    g.mode = 'play';
    g.input.on = true;
    g.foes = [];
    g.timers = [];
    let n = 0;
    let t = 0;
    R.stick(0, -1);
    while (t < 12 && g.hero.z > 40) {
      const q = g.words.find();
      if (g.words.rest <= 0 && q && q.hang && !g.hero.arc && g.words.speak('come')) {
        n++;
        g.input.press('jump');
      }
      R.step();
      t += 1 / 30;
    }
    g.input.clear();
    R.letGo();
    return { n, sec: +t.toFixed(1), high: +g.hero.y.toFixed(1) };
  };

  // ------------------------------------------------------------- the pieces of a play-through
  const done = (id) => R.must(`quest ${id}`, !!(g.state.quests[id] && g.state.quests[id].done), true);
  // up, over, or straight across: jumps at whatever is in the way. y: where it should end up
  R.up = (x, z, y, o = {}) => {
    const r = R.leap(x, y ?? g.world.floor(x, z), z, { tol: 0.9, max: 30, ...o });
    R.step(0.5); // feet on the ground first, then the last few steps
    for (let n = 0; n < 40 && Math.hypot(x - g.hero.x, z - g.hero.z) > 0.6 && !o.done; n++) {
      R.stick(x - g.hero.x, z - g.hero.z);
      R.step();
    }
    R.letGo();
    R.step(0.2);
    return R.must(`up to ${x}, ${z}`, r, 'there');
  };
  R.reads = () => {
    R.step(0.2);
    R.closeAll();
    R.step(0.2);
  };
  R.word = (id) => {
    const s = R.find((t) => t.kind === 'shard' && t.id === id);
    R.walk(s.x, s.z, { tol: 1.6 });
    R.fight({ fightMax: 200 });
    R.must(`the piece that knows ${id}`, R.visit((t) => t.kind === 'shard' && t.id === id, { rush: true }), 'Listen');
    R.step(0.2);
    document.querySelector('#learn .btn').click();
    R.step(2.5);
    R.must(`you know ${id}`, !!g.state.words[id], true);
  };

  // a letter falls out of the sky, and the haze lets you through
  R.toStair = () => {
    R.step(9);
    R.must('a letter fell', !!R.find((t) => t.kind === 'letter'), true);
    for (let n = 0; n < 20 && !R.find((t) => t.kind === 'letter'); n++) R.step(0.7); // closed and opened: it falls again
    R.must('read it', R.visit((t) => t.kind === 'letter'), 'Read the letter');
    R.reads();
    R.must('a lantern came with it', !!g.count('hazelamp'), true);
    R.must('into the haze', R.go(0.2, 92.6, { tol: 0.2 }), 'moved');
    R.step(0.6);
    R.outside();
    R.step(1);
    R.must('the Stair', g.place, 'stair');
  };

  R.findTansy = () => {
    R.walk(16, 77);
    R.say('tansy', ['a letter', 'What happened', 'locked herself', 'opens when', 'How do I get in', 'bring her back']);
    R.must('now for the High House', g.state.quests.quiet.stage, 'house');
  };

  // from her room to the end
  R.withSeven = () => {
    for (let n = 0; n < 20 && g.mode === 'play'; n++) {
      R.go(31, 14.6, { tol: 0.5, max: 4, rush: true });
      R.step(0.3);
    }
    R.must('Seven speaks first', g.mode, 'talk');
    R.note(`said: ${R.talk(['What did I do', 'Why would', 'Feed what', 'did it?', 'The Ledger', 'fifth word', 'You heard', 'After you']).join(' / ')}`);
    R.step(2.4);
    R.must('on the roof', g.place, 'roof');
    R.must('he has something to say', g.mode, 'talk');
    R.note(`said: ${R.talk(['Osk', 'forgotten']).join(' / ')}`);
    R.step(0.6);
    R.must('a duel', !!g.trial, true);
  };

  R.beatHim = (o = {}) => {
    for (let n = 0; n < 60 && !g.state.flags.cinnabarDone; n++) {
      const r = R.fight({ care: 0.85, fightMax: 15, ...o });
      if (g.mode === 'scene') {
        document.querySelector('#learn .btn').click();
        R.step(0.1);
      } else if (r === 'dead') R.must('the duel', 'dead', 'won');
    }
    R.must('he sits down', !!g.state.flags.cinnabarDone, true);
    R.note(`beaten with ${Math.round(g.state.hp)} health and ${g.count('tonic')} tonics left`);
  };

  R.theLedger = (choice) => {
    R.step(3);
    if (g.mode === 'play') {
      // closed the game right after he fell: she sends you back up for the book
      R.say('seven', ['fetch it']);
      R.step(3);
    }
    R.must('he talks', g.mode, 'talk');
    const words = { burn: ['Give me', 'Burn it'], open: ['Give me', 'Tansy', 'All of it'], keep: ['Give me', 'Keep it', 'safest'] }[choice];
    R.note(`said: ${R.talk(words).join(' / ')}`);
    R.step(2);
    R.slidesThrough();
    R.must('ended', g.state.flags.stairEnd, choice);
    R.must('back on the Stair', g.place, 'stair');
    done('quiet');
    R.say('seven', ['under the Crown', 'What do we do', 'Budge up']);
  };

  Object.assign(R.routes, {
    // over the roofs: no mask, no invitation, no stairs
    stairRoofs() {
      R.chapterTwo('town');
      R.toStair();
      R.word('come');
      R.findTansy();
      // up the west end of the garden wall, where nobody walks, and round the back
      R.walk(5.6, 48.4, { max: 60 });
      R.up(5.6, 44.5, 16.4, { max: 40 });
      R.up(6, 41, 13);
      R.must('past the garden', R.go(6.4, 26, { creep: true, max: 90 }), 'there');
      R.up(8, 21, 15);
      R.up(24, 15, 15);
      R.up(29, 15, 21, { tol: 1.2 });
      R.up(50, 18.4, 21.2, { max: 40, done: () => g.uses.offer?.label === 'Try the shutters' });
      R.must('the shutters', R.use(), 'Try the shutters');
      R.closeAll();
      R.step(3);
      R.must('in by the window', g.place, 'house');
      R.withSeven();
      R.beatHim();
      R.must('BREAK remembered', !!g.state.words.break, true);
      R.theLedger('burn');
      return true;
    },
    // a mask, an invitation and very nice manners
    stairDoor() {
      R.chapterTwo('hand', { chips: 160 });
      R.toStair();
      R.say('bao', ['Where do I get', 'Thanks']);
      R.say('ochre', ['need a mask', 'paint mine', 'Thank you', 'take it']);
      R.must('a mask', g.state.outfit, 'kiri');
      R.findTansy();
      R.say('inkwell2', ['High House', 'loyalty', 'Pleasure']);
      R.must('an invitation', !!g.count('invite'), true);
      R.must('the front door', R.visit((t) => t.id === 'palacedoor'), 'The High House');
      R.step(1.6);
      R.must('inside', g.place, 'house');
      R.must('as a guest', g.guest(), true);
      R.say('coats', ['costume', 'Thank you']);
      R.say('cinnabar', ['friend of mine', 'Let me talk', 'listening door', 'could have asked']);
      R.must('the organ stopped', !!g.state.flags.organOff, true);
      R.walk(30.5, 24);
      R.letGo();
      R.step(4);
      R.must('the ear heard nothing', !!g.state.flags.door_eardoor, true);
      R.must('nobody minds', !g.state.flags.houseHostile, true);
      R.withSeven();
      R.beatHim();
      R.theLedger('open');
      return true;
    },
    // under the hill, and quietly up the back stairs
    stairWater() {
      R.chapterTwo('order');
      R.toStair();
      R.findTansy();
      R.say('frog', ['channel', 'Interesting']);
      R.go(89.5, 92, { max: 30 });
      R.must('the channel', R.visit((t) => t.id === 'channel'), 'Swim into the channel');
      R.step(1.6);
      R.must('the cellar', g.place, 'house');
      const o = { creep: true, max: 160 };
      R.must('the valve', R.visit((t) => t.id === 'bellows', { sneak: true }), 'Shut the valve');
      R.step(1);
      R.must('no more organ', !!g.state.flags.organOff, true);
      R.must('up the back stairs', R.go(30.5, 23.6, o), 'there');
      R.letGo();
      R.step(4);
      R.must('the ear heard nothing', !!g.state.flags.door_eardoor, true);
      R.withSeven();
      R.beatHim();
      R.theLedger('keep');
      return true;
    },
    // through the gate, the garden, the front door and everybody
    stairLoud() {
      R.chapterTwo('town', { inv: { tonic: 9, bomb: 2 }, skills: { blade: 6 } });
      R.toStair();
      R.findTansy();
      R.word('come');
      R.go(50, 42);
      R.fight({ fightMax: 200 });
      R.word('hush');
      R.walk(50, 24);
      R.fight({ fightMax: 200 });
      R.must('the front door', R.visit((t) => t.id === 'palacedoor'), 'The High House');
      R.step(0.2);
      [...document.querySelectorAll('#modal .btn')].find((q) => q.textContent.includes('Kick')).click();
      R.step(1.8);
      R.must('inside', g.place, 'house');
      R.walk(30, 40);
      R.fight({ fightMax: 260 });
      R.walk(30.5, 25);
      R.fight({ fightMax: 260 });
      R.letGo();
      g.words.rest = 0;
      g.words.speak('hush');
      R.step(2.5);
      R.must('the ear heard nothing', !!g.state.flags.door_eardoor, true);
      R.withSeven();
      R.beatHim();
      R.theLedger('burn');
      return true;
    },
    // every side job on the mountain, then the front door
    stairAll() {
      R.chapterTwo('town', { chips: 400, friends: ['toggle', 'helm'] });
      g.state.flags.helmAwake = true;
      R.toStair();
      R.word('come');
      R.say('ochre', ['need a mask', 'paint mine', 'Thank you', 'take it']);
      // the spring
      R.say('frog', ['take a look', 'On my way']);
      R.walk(91.5, 85.4);
      g.hero.dir = { x: 0, z: -1 };
      g.combat.toss(g.hero, 91.5, 83.4, 'bomb', 5);
      R.step(1.5);
      R.must('the wellhouse is clear', !!g.state.flags.springOpen, true);
      R.say('frog', ['Get in']);
      R.step(1.5);
      done('spring');
      // three things on three roofs
      R.say('pledge', ['worried', 'keep an eye']);
      for (const id of ['pledge1', 'pledge2', 'pledge3']) {
        const t = R.find((q) => q.id === id);
        const [ax, az] = { pledge1: [22.4, 96.4], pledge2: [84, 78], pledge3: [90, 59] }[id];
        R.walk(ax, az);
        R.up(t.x, t.z, t.y, { max: 60, tol: 1 });
        R.must(`found ${id}`, R.use(), 'Take');
      }
      R.say('pledge', ['better shoe', 'Thank you']);
      done('pledges');
      R.say('ladle', ['short of hands', 'see what I can do']);
      R.say('monkey', ['Beat me', 'Thank you', 'Teach me']);
      R.say('koi', ['say anything', 'And then', 'What word', 'Thank you']);
      R.findTansy();
      for (const id of ['seven', 'debts']) {
        R.must(`read ${id}`, R.visit((t) => t.id === id && t.kind === 'book'), 'Read');
        R.reads();
      }
      R.must('the front door', R.visit((t) => t.id === 'palacedoor'), 'The High House');
      R.step(1.6);
      R.say('cinnabar', ['friend of mine', 'Let me talk', 'listening door', 'could have asked']);
      R.walk(47, 21);
      R.must('the Ledger', R.visit((t) => t.id === 'ledger'), 'Read');
      R.reads();
      R.must('the key', R.visit((t) => t.id === 'housekey'), 'Take');
      R.must('the strongroom', R.visit((t) => t.id === 'housevault'), ['Unlock', 'Pick the lock']);
      R.step(0.6);
      R.must('Wing', R.visit((t) => t.id === 'wing'), 'Cut it loose');
      R.step(2);
      R.must('Wing flies with you', g.state.friends.includes('wing'), true);
      done('two');
      R.walk(30.5, 24);
      R.letGo();
      R.step(4);
      R.withSeven();
      R.beatHim();
      R.theLedger('open');
      return true;
    },
  });
})();
