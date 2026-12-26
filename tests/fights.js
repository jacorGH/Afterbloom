// How fair are the fights? The robot plays three kinds of person against
// every kind of trouble, several times each. Loaded by tests/check.py.
(() => {
  const g = window.afterbloom;
  const R = window.robot;
  const TIMES = 6;
  // care: the share of blows they dodge. up: the share of the time they press on
  const PLAYERS = [
    { who: 'dodges most', care: 0.7, up: 0.7 },
    { who: 'dodges some', care: 0.3, up: 0.6 },
    { who: 'never dodges', care: 0, up: 0.6 },
  ];
  const EARLY = { skills: { blade: 2 }, built: {} };
  const MID = { skills: { blade: 3, pistol: 2 }, built: { blade1: true } };
  const LATE = { skills: { blade: 4, pistol: 3 }, built: { blade1: true } };
  const FIGHTS = [
    ['Glowmites', ['glowmite', 'glowmite'], EARLY],
    ['Rustjacks on the road', ['rust1', 'rust2', 'rustbow'], EARLY],
    ['Hounds and a hollow', ['hound', 'hound', 'hound', 'hollow'], EARLY],
    ['Old Saw and his yard', ['rust1', 'rust2', 'rustbow', 'rust4', 'oldsaw'], MID],
    ['An Order patrol', ['knight', 'squire', 'archer'], MID],
    ['Court machines', ['sentry', 'sentinel'], MID],
    ['A roof crew', ['footpad', 'stars', 'footpad'], LATE],
    ['House guards', ['naginata', 'handblade', 'shade'], LATE],
    ['A doorman and two cats', ['oni', 'cat', 'cat'], LATE],
    ['The Last Warden', 'warden', MID],
  ];

  function once(foes, kit, player) {
    g.newGame();
    const s = g.state;
    Object.assign(s.skills, kit.skills);
    s.built = { sword: true, pistol: true, ...kit.built };
    s.inv = { tonic: 3 };
    s.friends = ['toggle'];
    if (foes === 'warden') {
      s.flags.met_warden = true;
      g.enter('court', { x: 26.5, z: 24 });
      g.startTrial();
    } else {
      g.enter('range', 'start');
      g.foes = [];
      foes.forEach((type, i) => {
        const x = 20 + (i - (foes.length - 1) / 2) * 3;
        g.spawn({ type, x, z: 14.5, camp: 'yard', trial: true }, `fair${i}${Math.random()}`)?.alarm();
      });
    }
    g.hero.hp = g.hero.maxHp;
    g.mode = 'play';
    R.steps = 0;
    const from = s.time;
    const won = R.fight({ ...player, fightMax: 240 }) === 'won';
    const sec = s.time - from;
    g.timers = [];
    g.ui.quiet();
    R.forget();
    return { won, sec };
  }

  R.fairness = (difficulty) => {
    const was = g.settings.difficulty;
    g.settings.difficulty = difficulty;
    g.quietTips = true;
    const rows = FIGHTS.map(([fight, foes, kit]) => ({
      fight,
      players: PLAYERS.map((player) => {
        let won = 0;
        let sec = 0;
        const times = foes === 'warden' ? TIMES * 3 : TIMES; // the one that has to be right
        for (let n = 0; n < times; n++) {
          const r = once(foes, kit, player);
          if (r.won) won++;
          sec += r.sec;
        }
        return { who: player.who, won, of: times, sec: sec / times };
      }),
    }));
    g.settings.difficulty = was;
    g.quietTips = false;
    return rows;
  };
})();
