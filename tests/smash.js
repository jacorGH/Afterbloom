// Breaks things in every way there is, and looks at what happens. Loaded by tests/check.py after robot.js.
(() => {
  const g = window.afterbloom;
  const R = window.robot;
  const out = {};
  const note = (what, ok, more) => (out[what] = ok ? true : more ?? false);
  const tap = (n) => {
    g.input.press(n);
    g.input.held.delete(n);
  };
  const pieces = (kind, x, z, r = 3) => g.world.pieces
    .filter((p) => p.kind === kind && Math.hypot(p.x - x, p.z - z) < r)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  const gone = (list) => list.filter((p) => p.gone).length;
  // stands you somewhere, looking at something, with nobody around
  const at = (place, x, z, look, y) => {
    R.place(place, x, z);
    R.closeAll();
    g.foes = [];
    g.quietTips = true;
    if (y !== undefined) Object.assign(g.hero, { x, z, y, air: false });
    g.hero.lookAt(look);
    R.step(0.1);
    g.hero.lookAt(look);
  };
  const foe = (type, x, z) => {
    const f = g.spawn({ type, x, z, camp: 'test' }, `test:${Math.random()}`);
    f.y = g.world.floor(x, z, 99);
    return f;
  };
  // is there anything in the picture where this piece was
  const drawn = (p) => p.mesh[1] > p.mesh[0];

  window.smashTest = () => {
    // ----------------------------------------------------------- a blade
    at('reach', 42.2, 78.5, { x: 42.2, z: 77 });
    let [p] = pieces('crate', 42.2, 77, 1);
    note('a crate stands in the way', !g.world.free(42.2, 77, 0.3) && g.world.busy[g.world.i(42, 77)] === 1 && drawn(p));
    tap('attack');
    R.step(0.5);
    note('one cut breaks a crate', p.gone);
    note('and the way is clear', g.world.free(42.2, 77, 0.3) && g.world.busy[g.world.i(42, 76)] === 0, [g.world.free(42.2, 77, 0.3), g.world.busy[g.world.i(42, 76)]]);
    at('reach', 26.6, 61.6, { x: 26.6, z: 60.4 });
    [p] = pieces('table', 26.6, 60.4, 1);
    tap('attack');
    R.step(0.45);
    const once = p.gone;
    tap('attack');
    R.step(0.45);
    note('a table takes two', !once && p.gone, [once, p.gone, p.hurt]);
    // the pile comes down together
    at('reach', 12.7, 67.4, { x: 12.7, z: 66 });
    const pile = pieces('crate', 13, 66, 1.4);
    tap('attack');
    R.step(0.8);
    note('the crate on top comes down too', pile.length === 3 && pile.every((q) => q.gone), pile.map((q) => q.gone));

    // ----------------------------------------------------------- the solid things
    at('reach', 75.6, 22.6, { x: 75.6, z: 21.4 });
    [p] = pieces('statue', 75.6, 21.4, 1);
    for (let k = 0; k < 4; k++) {
      tap('attack');
      R.step(0.45);
    }
    const held = !p.gone;
    g.state.words.break = 1;
    g.words.rest = 0;
    g.hero.lookAt(p);
    g.words.speak('break', true);
    R.step(0.6);
    note('a blade does nothing to a statue, BREAK does', held && p.gone, [held, p.gone]);
    at('range', 12.4, 23.6, { x: 12.4, z: 22 });
    [p] = pieces('post', 12.4, 22, 1);
    const lamp = p.lamps[0];
    g.combat.explode(12.4, 22.6, 2.6, 10);
    R.step(0.3);
    note('a blast fells a lamp post, light and all', p.gone && lamp.gone && p.hooks[0].gone);
    // from high up
    at('reach', 88.4, 23.4, { x: 88.4, z: 21.4 });
    [p] = pieces('statue', 88.4, 21.4, 1);
    Object.assign(g.hero, { x: 88.4, z: 22.3, y: g.world.at(88.4, 22.3) + 7, air: true, vy: 0, fellFrom: g.world.at(88.4, 22.3) + 7 });
    g.hero.legs.jumped = true;
    R.step(0.1);
    tap('attack');
    R.step(1.2);
    note('so does a long drop', p.gone, g.hero.y);

    // ----------------------------------------------------------- red barrels
    at('reach', 90.6, 83.7, { x: 90.6, z: 82 });
    const kegs = pieces('keg', 91, 82.3, 1.5);
    const f = foe('rust1', 92.6, 83.4);
    const hp = f.hp;
    const mine = g.hero.hp;
    tap('attack');
    R.step(0.3);
    const waits = !kegs.some((k) => k.gone) && kegs.some((k) => k.lit);
    // out of the way in time
    Object.assign(g.hero, { x: 84, z: 86 });
    R.step(1.2);
    note('a cut barrel fizzes first', waits);
    note('then both go off', kegs.length === 2 && kegs.every((k) => k.gone), kegs.map((k) => k.gone));
    note('and hurt whoever is near', f.hp < hp - 30, [hp, f.hp]);
    note('but not you, if you ran', g.hero.hp >= mine - 1, [mine, g.hero.hp]);
    at('range', 20, 20, { x: 20, z: 12.8 });
    [p] = pieces('keg', 20, 12.8, 1);
    tap('shoot');
    R.step(1.2);
    note('a shot sets one off', p.gone);

    // ----------------------------------------------------------- shots
    at('reach', 42.2, 81, { x: 42.2, z: 77 });
    [p] = pieces('crate', 42.2, 77, 1);
    tap('shoot');
    R.step(1);
    note('with nobody about, a shot goes for a crate', p.gone);
    at('stair', 50, 95, { x: 50, z: 92 });
    [p] = pieces('lantern', 50, 92, 1);
    const under = foe('hand1' in {} ? 'hand1' : 'rust1', p.x, p.z);
    const was = under.hp;
    under.stunT = 9;
    g.smash.hit(p, 1, g.hero, { shot: true });
    R.step(1.4);
    note('a lantern falls on whoever is under it', p.gone && under.hp < was - 20 && p.hooks[0].gone, [p.gone, was, under.hp]);

    // ----------------------------------------------------------- bodies
    at('reach', 42.2, 78.7, { x: 42.2, z: 77 });
    [p] = pieces('crate', 42.2, 77, 1);
    g.hero.dodge({ push: 1, x: 0, z: -1 });
    R.step(0.5);
    note('you can roll through a crate', p.gone && g.hero.z < 77.2, [p.gone, g.hero.z]);
    at('range', 26.5, 30.4, { x: 30, z: 30.4 });
    const wall = pieces('crate', 30.6, 30.4, 1.6);
    const thrown = foe('rust1', 28.7, 30.4);
    const whole = thrown.hp;
    thrown.stunT = 3;
    thrown.push(1, 0, 17);
    R.step(0.6);
    note('knock someone into crates and both feel it', gone(wall) > 0 && thrown.hp < whole, [gone(wall), whole, thrown.hp]);
    at('range', 9.6, 32, { x: 9.6, z: 30.8 });
    const cover = pieces('crate', 9.6, 30.8, 1.6);
    const brute = foe('rust4', 9.7, 29.9);
    brute.alarm();
    for (let k = 0; k < 400 && !gone(cover); k++) {
      // both of you stay where you are, with the crates in between
      Object.assign(g.hero, { x: 9.6, z: 32, hp: 99 });
      if (!brute.striking) Object.assign(brute, { x: 9.7, z: 29.9 });
      R.step();
    }
    note('a brute goes through your cover', gone(cover) > 0, [brute.mood, brute.x, brute.z]);
    at('range', 30.6, 31.9, { x: 30.6, z: 30.4 });
    const light = pieces('crate', 30.6, 30.4, 1.6);
    g.state.words.rise = 1;
    g.words.speak('rise', true);
    R.step(0.4);
    note('RISE takes what stands next to you along', gone(light) > 0, gone(light));

    // ----------------------------------------------------------- what was standing on it
    at('reach', 42.2, 77, { x: 42.2, z: 78 }, g.world ? undefined : 0);
    [p] = pieces('crate', 42.2, 77, 1);
    const top = g.world.floor(42.2, 77, 99);
    Object.assign(g.hero, { x: 42.2, z: 77, y: top, air: false });
    g.world.things.push({ kind: 'item', item: 'spring', id: 'test-item', x: 42.3, z: 77.1, y: top, r: 1 });
    const t = g.world.things.at(-1);
    g.smash.hit(p, 9, { x: 42, z: 76 });
    R.step(0.8);
    note('you come down when it goes', g.hero.y < top - 0.6 && !g.hero.air, [top, g.hero.y]);
    note('and so does what lay on it', t.y < top - 0.6, [top, t.y]);

    // ----------------------------------------------------------- grass
    at('reach', 60, 100, { x: 61, z: 100 });
    const spot = [...g.world.grass.values()].flat().find((d) => d.x > 30 && d.x < 90 && d.z > 40 && d.z < 110 && g.world.free(d.x, d.z + 1, 0.4) && g.world.slope(d.x, d.z) < 0.2);
    Object.assign(g.hero, { x: spot.x, z: spot.z + 1, y: g.world.at(spot.x, spot.z + 1) });
    g.hero.lookAt(spot);
    tap('attack');
    R.step(0.4);
    note('a blade mows the grass', spot.gone === true);

    // ----------------------------------------------------------- what's inside
    at('reach', 63, 117.6, { x: 63, z: 116.2 });
    g.state.opened['yard-crate'] = false;
    const box = g.world.things.find((q) => q.id === 'yard-crate');
    box.empty = false;
    const purse = g.state.chips + Object.values(g.state.inv).reduce((s, n) => s + n, 0);
    tap('attack');
    R.step(0.5);
    const now = g.state.chips + Object.values(g.state.inv).reduce((s, n) => s + n, 0);
    note('smash a crate you could have searched, and you have what was in it', box.gone && now > purse && g.state.opened['yard-crate'], [box.gone, purse, now]);
    g.enter('reach', { x: 63, z: 117.6 });
    const again = g.world.things.find((q) => q.id === 'yard-crate');
    note('it is back later, and empty', !again.gone && again.empty === true);
    // ten thousand pots
    at('reach', 60, 100, { x: 61, z: 100 });
    let found = 0;
    for (let k = 0; k < 400; k++) {
      const a = g.state.finds;
      g.smash.find('b_pot', { x: 60, y: 0, z: 100, h: 1 });
      if (g.state.finds > a) found++;
    }
    note('there is only so much to find before you rest', found > 5 && found <= 22, found);

    // ----------------------------------------------------------- and it all comes back
    at('reach', 42.2, 78.5, { x: 42.2, z: 77 });
    [p] = pieces('crate', 42.2, 77, 1);
    tap('attack');
    R.step(0.5);
    const broke = p.gone;
    R.step(4);
    const stays = p.gone;
    Object.assign(g.hero, { x: 60, z: 117 });
    g.hero.y = g.world.at(60, 117);
    R.step(112);
    note('things are put back once you’re well away', broke && stays && !p.gone && g.world.busy[g.world.i(42, 77)] === 1, [broke, stays, p.gone]);
    at('stair', 38, 105.8, { x: 38, z: 104 });
    [p] = pieces('stall', 38, 104, 1);
    const deck = p.decks[0];
    for (let k = 0; k < 3; k++) {
      tap('attack');
      R.step(0.45);
    }
    const flat = p.gone && !g.world.decks.includes(deck);
    g.smash.tidy(true);
    note('a stall falls, and stands again', flat && !p.gone && g.world.decks.includes(deck), [flat, p.gone]);

    at('reach', 55.8, 87.4, { x: 55.8, z: 86 });
    [p] = pieces('sign', 55.8, 86, 1);
    const sign = g.world.things.find((q) => q.kind === 'sign' && Math.hypot(q.x - 55.8, q.z - 86) < 0.4);
    tap('attack');
    R.step(0.5);
    const mute = p.gone && sign.gone;
    g.smash.tidy(true);
    note('a broken sign says nothing, until it’s mended', mute && !p.gone && !sign.gone, [p.gone, sign.gone]);

    // ----------------------------------------------------------- Focus
    at('range', 20, 19, { x: 20, z: 12.8 });
    foe('rust1', 21.4, 12.6);
    g.hero.focus = g.hero.maxFocus;
    g.sureShots = true;
    g.aim.enter();
    const list = g.aim.list.map((q) => q.name);
    const i = g.aim.list.findIndex((q) => q.piece);
    if (i >= 0) {
      g.aim.next(i);
      g.aim.add('head');
      g.aim.fire();
      R.step(4);
    }
    g.sureShots = false;
    note('Focus can pick out a red barrel', i >= 0 && g.foes.every((q) => q.dead || q.hp < q.maxHp) && !g.aim.firing && g.input.on, [list, g.foes.map((q) => q.hp)]);
    return out;
  };
})();
