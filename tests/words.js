// The Words of the Crown: does each of them do what it says?
(() => {
  const g = window.afterbloom;
  const R = window.robot;
  const learn = (words) => {
    g.state.words = words;
    g.state.word = Object.keys(words)[0];
    g.words.rest = 0;
  };
  const foe = (type, x, z) => {
    const f = g.spawn({ type, x, z, camp: 'w', post: true }, `w${Math.random()}`);
    return f;
  };
  window.wordTest = () => {
    const out = {};
    g.quietTips = true;
    g.cheat = false;
    R.place('range', 20, 24);
    g.foes = [];
    // rise
    learn({ rise: 1 });
    let h = g.hero;
    const y0 = h.y;
    const near = foe('rust1', h.x + 1.2, h.z);
    near.alarm();
    g.words.speak('rise');
    let top = 0;
    let up = 0;
    for (let i = 0; i < 70; i++) {
      R.step();
      top = Math.max(top, h.y - y0);
      up = Math.max(up, near.y - g.world.at(near.x, near.z));
    }
    out.rise = +top.toFixed(1);
    out.tossed = +up.toFixed(1);
    out.tossHurt = near.maxHp - near.hp;
    out.waits = g.words.speak('rise') === false;
    // hold
    R.step(2);
    g.foes = [];
    learn({ hold: 1 });
    const a = foe('rust1', h.x + 3, h.z);
    const b = foe('knight', h.x - 3, h.z + 1);
    g.state.flags.orderHostile = true;
    g.combat.shotFrom(a, h, { dmg: 5 });
    g.words.speak('hold');
    R.step(0.1);
    const ax = a.x;
    out.shots = g.combat.shots.length;
    a.push(-1, 0, 0);
    R.step(1.5);
    out.held = Math.abs(a.x - ax) < 0.3 && a.frozenT > 0 && b.frozenT > 0;
    R.step(3);
    out.thawed = !(a.frozenT > 0);
    // ice to stand on
    R.place('reach', 40, 100);
    h = g.hero;
    g.foes = [];
    Object.assign(h, { x: 32, z: 108.4, y: -1.22, air: false });
    h.legs.reset();
    h.dir = { x: -1, z: 0 };
    learn({ hold: 1 });
    g.words.speak('hold');
    R.step(0.3);
    out.ice = g.words.floes.length > 0 && h.y > -0.6;
    // come: a lamp post, a foe, a splinter
    R.place('reach', 27, 74.4);
    h = g.hero;
    learn({ come: 1 });
    h.dir = { x: 1, z: -0.4 };
    R.step(0.2);
    const t = g.words.find();
    g.words.speak('come');
    R.step(0.8);
    out.lamp = !!t?.hook && h.y > 2;
    R.place('range', 20, 24);
    h = g.hero;
    g.foes = [];
    learn({ come: 1 });
    const c = foe('rust2', h.x + 7, h.z);
    c.alarm();
    h.lookAt(c);
    g.words.speak('come');
    R.step(0.5);
    out.pulled = Math.hypot(c.x - h.x, c.z - h.z) < 2.2;
    g.foes = [];
    learn({ come: 1 });
    const d = foe('rust4', h.x - 7, h.z);
    d.alarm();
    h.lookAt(d);
    const hx = h.x;
    g.words.speak('come');
    R.step(0.7);
    out.flew = hx - h.x > 3 && d.hp < d.maxHp;
    // hush
    R.place('range', 20, 24);
    h = g.hero;
    g.foes = [];
    learn({ hush: 1 });
    const e = foe('rust1', h.x + 5, h.z);
    e.alarm();
    R.step(0.2);
    g.words.speak('hush');
    R.step(0.3);
    out.forgot = e.mood !== 'fight';
    R.step(3);
    out.unseen = e.mood !== 'fight';
    // break
    R.step(6);
    g.foes = [];
    learn({ break: 1 });
    const f = foe('squire', h.x + 3, h.z);
    f.alarm();
    f.lookAt(h);
    h.lookAt(f);
    g.words.speak('break');
    R.step(0.5);
    out.broke = f.maxHp - f.hp;
    // splinters
    g.state.splinters = 7;
    out.deeper = g.words.deepen('break') && g.words.level('break') === 2 && g.state.splinters === 1 && !g.words.deepen('break');
    return out;
  };
})();
