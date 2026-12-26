// A robot player. It walks, talks, fights and sneaks through the real game,
// stepping time by hand so a whole chapter takes seconds.
// Loaded by the Python tests, which call window.robot.* in the page.
(() => {
  const g = window.afterbloom;
  const STEP = 1 / 30;
  const R = {
    log: [],
    // stops the clock and starts a new game that only the robot moves
    takeOver() {
      g.frozen = true;
      document.querySelector('#title').classList.add('hidden');
      g.newGame();
      g.input.on = true;
      g.ui.hud.show(true);
      g.fade = g.fadeTo = 1;
    },
    // drops a half-grown character anywhere, to look at one thing quickly
    place(place, x, z, flags = {}, state = {}) {
      g.newGame();
      const s = g.state;
      s.friends = ['toggle'];
      s.past = 'talk';
      s.built = { sword: true, pistol: true };
      s.skills = { blade: 3, pistol: 3, sneak: 2, talk: 4, tinker: 3, legs: 2 };
      s.level = 3;
      s.chips = 164;
      s.inv = { tonic: 4, bomb: 2, lure: 3, spring: 5, coil: 4, glass: 3, plate: 6, cloth: 4, powder: 2, drum: 1 };
      s.quests = { wake: { stage: 'done', done: true }, lamp: { stage: 'gate', done: false } };
      s.track = 'lamp';
      Object.assign(s, state);
      Object.assign(s.flags, flags);
      g.enter(place, { x, z });
      g.fade = g.fadeTo = 1;
      g.mode = 'play';
      g.input.on = true;
      g.hero.hp = 9999;
      R.step(0.5);
    },
    // closes the game and continues, as if the phone had thrown it away
    reopen() {
      g.save();
      g.resume();
      g.input.on = true;
      R.step(0.3);
    },
    // clears questions left on the screen after losing
    forget() {
      g.ui.asks = [];
      g.ui.held = null;
      document.querySelector('#modal').classList.add('hidden');
    },
    note(t) {
      R.log.push(`${g.state.time.toFixed(0)}s ${t}`);
    },
    // run the game for some seconds without drawing it
    step(sec = STEP) {
      const n = Math.max(1, Math.round(sec / STEP));
      R.steps = (R.steps || 0) + n;
      if (R.steps > 60 * 60 * 30) throw new Error(`an hour has gone by (${g.mode})`);
      for (let i = 0; i < n; i++) g.update(STEP);
    },
    stick(x, z) {
      const l = Math.hypot(x, z) || 1;
      g.input.stick = { id: -1, ox: 0, oy: 0, x: x / l, y: z / l };
    },
    letGo() {
      g.input.stick = null;
    },
    // a quick tap on a button
    tap(name) {
      g.input.press(name);
      g.input.held.delete(name);
    },
    near(o, d) {
      return Math.hypot(o.x - g.hero.x, o.z - g.hero.z) < d;
    },
    nextStep(x, z) {
      const w = g.world;
      const h = g.hero;
      if (Math.hypot(x - h.x, z - h.z) < 1.2) return { x, z };
      const way = w.path(h.x, h.z, x, z, 9000);
      if (!way || !way.length) return { x, z };
      let k = 0;
      while (k < way.length - 1 && Math.hypot(way[k].x - h.x, way[k].z - h.z) < 0.9) k++;
      return way[k];
    },
    // walks somewhere, fighting whatever attacks. sneak: creep, and never fight
    go(x, z, o = {}) {
      if (o.creep) return R.creep(x, z, o);
      const tol = o.tol || 0.7;
      let t = 0;
      let plan = null;
      let planT = 0;
      let stuck = 0;
      const start = g.place;
      while (t < (o.max || 90)) {
        if (g.place !== start) return 'moved';
        if (g.mode === 'dead') return 'dead';
        if (g.mode === 'talk') return 'talk';
        if (g.mode === 'scene') return 'scene';
        if (g.mode === 'menu') return 'menu';
        if (Math.hypot(x - g.hero.x, z - g.hero.z) < tol) {
          R.letGo();
          return 'there';
        }
        if (g.fighting && !o.sneak && !o.rush) {
          const r = R.fight(o);
          if (r !== 'won') return r;
          continue;
        }
        if (o.sneak && !g.hero.sneaking) R.tap('sneak');
        if (!o.sneak && g.hero.sneaking) R.tap('sneak');
        planT -= STEP;
        if (planT <= 0 || !plan) {
          plan = R.nextStep(x, z);
          planT = 0.25;
        }
        const was = { x: g.hero.x, z: g.hero.z };
        R.stick(plan.x - g.hero.x, plan.z - g.hero.z);
        R.step();
        if (Math.hypot(was.x - g.hero.x, was.z - g.hero.z) < 0.01) stuck += STEP;
        else stuck = 0;
        if (stuck > 1.2) {
          R.stick(Math.random() - 0.5, Math.random() - 0.5);
          R.step(0.4);
          stuck = 0;
        }
        t += STEP;
      }
      R.letGo();
      return 'late';
    },
    // ------------------------------------------------------------- creeping
    // like a careful person: plans round everything that can see, and waits for backs to turn
    danger() {
      const w = g.world;
      const map = new Float32Array(w.W * w.H);
      for (const f of g.foes) {
        if (f.dead || f.type.still || f.asleepForGood || !g.hostile(f)) continue;
        const r = f.asleep ? 1.3 : f.range() * 1.12 + 0.4;
        const face = Math.atan2(f.dir.z, f.dir.x);
        for (let z = Math.max(0, Math.floor(f.z - r)); z <= Math.min(w.H - 1, f.z + r); z++) {
          for (let x = Math.max(0, Math.floor(f.x - r)); x <= Math.min(w.W - 1, f.x + r); x++) {
            const dx = x + 0.5 - f.x;
            const dz = z + 0.5 - f.z;
            const d = Math.hypot(dx, dz);
            if (d > r) continue;
            let off = Math.abs(Math.atan2(dz, dx) - face);
            if (off > Math.PI) off = Math.PI * 2 - off;
            if (d > 1.5 && (f.asleep || off > 1.15 || !w.sees(f.x, f.z, x + 0.5, z + 0.5))) continue;
            map[w.i(x, z)] += 30 * (1.5 - d / r);
          }
        }
      }
      return map;
    },
    route(x, z, map) {
      const w = g.world;
      const n = w.W * w.H;
      const cost = new Float64Array(n).fill(1e9);
      const from = new Int32Array(n).fill(-1);
      const start = w.i(Math.floor(g.hero.x), Math.floor(g.hero.z));
      const goal = w.i(Math.floor(x), Math.floor(z));
      cost[start] = 0;
      // buckets by whole steps are quicker here than keeping a sorted list
      const heap = [[[0, start]]];
      for (let b = 0; b < heap.length; b++) {
       while (heap[b] && heap[b].length) {
        const [c, at] = heap[b].pop();
        if (at === goal) {
          b = heap.length;
          break;
        }
        if (c > cost[at]) continue;
        const ax = at % w.W;
        const az = (at - ax) / w.W;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const nx = ax + dx;
          const nz = az + dz;
          if (!w.in(nx, nz)) continue;
          const i = w.i(nx, nz);
          if (i !== goal && w.blocked(nx, nz)) continue;
          if (dx && dz && (w.blocked(ax + dx, az) || w.blocked(ax, az + dz))) continue;
          if (!w.walkable(ax + 0.5, az + 0.5, nx + 0.5, nz + 0.5, Math.hypot(dx, dz))) continue;
          const q = c + Math.hypot(dx, dz) * (1 + map[i]);
          if (q >= cost[i]) continue;
          cost[i] = q;
          from[i] = at;
          const slot = Math.max(b, Math.floor(q * 2));
          (heap[slot] = heap[slot] || []).push([q, i]);
        }
       }
      }
      const way = [];
      for (let c = goal; c !== start && c >= 0; c = from[c]) way.push({ x: (c % w.W) + 0.5, z: Math.floor(c / w.W) + 0.5, i: c });
      return way.reverse();
    },
    creep(x, z, o = {}) {
      const w = g.world;
      let t = 0;
      let waited = 0;
      let brave = 0;
      let way = [];
      let map = null;
      let plan = 0;
      const start = g.place;
      while (t < (o.max || 200)) {
        if (g.place !== start) return 'moved';
        if (g.mode !== 'play') return g.mode;
        if (Math.hypot(x - g.hero.x, z - g.hero.z) < (o.tol || 0.6)) {
          R.letGo();
          return 'there';
        }
        if (g.fighting) {
          R.caught = (R.caught || 0) + 1;
          R.note(`caught by ${g.foes.filter((f) => f.mood === 'fight').map((f) => f.name).join(', ')} at ${g.hero.x.toFixed(1)}, ${g.hero.z.toFixed(1)}`);
          const r = R.fight(o);
          if (r !== 'won') return r;
        }
        if (!g.hero.sneaking) R.tap('sneak');
        plan -= STEP;
        if (plan <= 0) {
          plan = 0.2;
          map = R.danger();
          way = R.route(x, z, map);
        }
        const h = g.hero;
        while (way.length > 1 && Math.hypot(way[0].x - h.x, way[0].z - h.z) < 0.5) way.shift();
        const next = way[0] || { x, z, i: w.i(Math.floor(x), Math.floor(z)) };
        const here = map[w.i(Math.floor(h.x), Math.floor(h.z))];
        const ahead = Math.max(map[next.i], way[1] ? map[way[1].i] : 0, way[2] ? map[way[2].i] * 0.8 : 0);
        brave -= STEP;
        if (ahead > 4 && here < 2 && brave < 0) {
          R.letGo();
          waited += STEP;
          if (waited > 14) {
            waited = 0;
            brave = 3;
          }
        } else {
          R.stick(next.x - h.x, next.z - h.z);
          if (ahead < 4) waited = 0;
        }
        R.step();
        t += STEP;
      }
      R.letGo();
      return 'late';
    },
    // ------------------------------------------------------------- jumping and climbing
    // straight for a spot in the air, on a roof or up a cliff: jumps at whatever is in the way.
    // done: stops as soon as this says so
    leap(x, y, z, o = {}) {
      const h = g.hero;
      const w = g.world;
      const start = g.place;
      let t = 0;
      let still = 0;
      let rest = 0;
      let side = 1;
      while (t < (o.max || 25)) {
        if (g.place !== start) return 'moved';
        if (g.mode !== 'play') return g.mode;
        const d = Math.hypot(x - h.x, z - h.z);
        const up = y - h.y;
        if (o.done ? o.done() : d < (o.tol || 0.6) && Math.abs(up) < 0.7) {
          R.letGo();
          g.input.held.delete('jump');
          return 'there';
        }
        const draft = w.drafts.find((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.4);
        const l = d || 1;
        let sx = (x - h.x) / l;
        let sz = (z - h.z) / l;
        // round the side of whatever won't let go
        if (still > 1.6) {
          sx += -((z - h.z) / l) * side * 1.4;
          sz += ((x - h.x) / l) * side * 1.4;
          if (still > 3) {
            still = 0;
            side = -side;
          }
        }
        if (d > 0.25) R.stick(sx, sz);
        else R.letGo();
        const was = { x: h.x, y: h.y, z: h.z };
        rest -= STEP;
        const low = up > 0.5 || still > 0.25;
        const hold = h.vy > 0.5 || (draft && up > 0.3) || (h.air && d > 3 && up < 1.5);
        if (!h.air && low && rest <= 0 && (d < 3.4 || still > 0.1)) {
          g.input.press('jump');
          rest = 0.2;
        } else if (!hold && h.air && !h.legs.grip) g.input.held.delete('jump');
        R.step();
        const went = Math.hypot(h.x - was.x, h.z - was.z) + Math.max(0, h.y - was.y);
        still = went < 0.03 ? still + STEP : Math.max(0, still - STEP * 0.5);
        t += STEP;
      }
      R.letGo();
      g.input.held.delete('jump');
      return 'late';
    },
    // where a person would run up from, before each ring it can't see its way to
    WAYS: {
      roofs: { 2: [37.5, 85.6], 3: [47.5, 68.6], 4: [36.4, 69.4], 5: [41.8, 64.2], 6: [30.4, 64], 7: [18, 64] },
      yard: { 3: [20, 12], 4: [27.8, 14.4], 7: [20, 24.4] },
      lunch: { 1: [34.6, 97], 3: [27, 80], 5: [53, 75], 6: [82, 77], 7: [82.6, 98], 8: [66, 97] },
    },
    // a whole ring run. says how long it took
    run(id) {
      g.race.begin(id);
      R.letGo();
      while (g.race.on && g.race.on.wait > 0) R.step();
      const r = g.race.on;
      const each = [];
      while (g.race.on && r.i < r.rings.length) {
        const q = r.rings[r.i];
        const i = r.i;
        const via = R.WAYS[id][i];
        if (via) R.leap(via[0], g.world.at(...via), via[1], { tol: 0.9, max: 8, done: () => Math.hypot(via[0] - g.hero.x, via[1] - g.hero.z) < 0.9 });
        const said = R.leap(q.x, q.y - 0.8, q.z, { done: () => !g.race.on || r.i > i, max: 20 });
        each.push(`${i + 1}:${r.t.toFixed(1)}${said === 'there' ? '' : ' ' + said}`);
        if (said !== 'there') break;
      }
      const done = r.i >= r.rings.length;
      g.race.stop();
      return { done, time: +r.t.toFixed(1), each };
    },
    use(max = 1.5) {
      R.letGo();
      R.step(0.1);
      const label = g.uses.offer && g.uses.offer.label;
      if (!label) return null;
      R.tap('use');
      R.step(0.1);
      return label;
    },
    // walks to a thing and uses it
    find(test) {
      return g.world.things.find((t) => !t.gone && test(t));
    },
    visit(test, o = {}) {
      const t = R.find(test);
      if (!t) return 'missing';
      // stand on whichever side is reachable
      const want = Math.max(0.5, t.r - 0.35);
      let best = null;
      for (let a = 0; a < 16; a++) {
        const x = t.x + Math.cos((a / 16) * 6.283) * want;
        const z = t.z + Math.sin((a / 16) * 6.283) * want;
        if (!g.world.free(x, z, 0.36)) continue;
        const k = Math.min(1, Math.max(0, (want - 0.85) / want));
        if (!g.world.sees(x, z, x + (t.x - x) * k, z + (t.z - z) * k)) continue;
        const d = Math.hypot(x - g.hero.x, z - g.hero.z) - (z > t.z ? 0.8 : 0);
        if (!best || d < best.d) best = { x, z, d };
      }
      if (!best) return 'no room';
      const r = R.go(best.x, best.z, { tol: 0.3, ...o });
      if (r !== 'there') return r;
      // somebody strolling past can be closer: wait for them to move on
      for (let n = 0; n < 30; n++) {
        g.hero.lookAt(t);
        R.letGo();
        R.step(0.1);
        if (g.uses.near === t || !g.uses.near) break;
        R.step(0.4);
      }
      return R.use() || 'nothing to use';
    },
    // ------------------------------------------------------------- fighting
    // style: how careful it is. careful 1 dodges everything, 0 never dodges
    fight(o = {}) {
      const care = o.care ?? 0.8;
      let t = 0;
      while (t < (o.fightMax || 150)) {
        if (g.mode === 'dead') return 'dead';
        if (g.mode !== 'play' || g.place === undefined) return g.mode;
        const h = g.hero;
        const foes = g.foes.filter((f) => !f.dead && f.mood === 'fight' && !f.type.still);
        if (!foes.length && !g.trial) {
          R.letGo();
          R.step();
          return 'won';
        }
        const f = foes.sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
        if (h.hp < h.maxHp * 0.45 && g.count('tonic') && h.healing < 5) R.tap('tonic');
        // danger: a warning on the ground that covers us and is nearly done
        const hot = g.fx.signs.find((s) => {
          const at = s.follow || s;
          const d = Math.hypot(at.x - h.x, at.z - h.z);
          return s.life - s.t < 0.2 && s.t > 0 && d < s.reach + 0.5;
        });
        const shot = g.combat.shots.find((s) => !s.mine && Math.hypot(s.x - h.x, s.z - h.z) < 1.6 && (h.x - s.x) * s.dx + (h.z - s.z) * s.dz > 0);
        if ((hot || shot) && !R.rolled) {
          R.rolled = true;
          if (Math.random() < care) {
            const s = hot || shot;
            const at = s.follow || s;
            R.stick(-(at.z - h.z) || 0.3, at.x - h.x || 0.3);
            g.input.update();
            R.tap('dodge');
          }
        } else if (!hot && !shot) R.rolled = false;
        if (f) {
          const d = Math.hypot(f.x - h.x, f.z - h.z) - f.r;
          if (g.state.built.pistol && o.focus !== false && h.focus >= g.aim.cost * 2 && d < 8.5 && !h.busy && g.world.sees(h.x, h.z, f.x, f.z) && Math.random() < 0.08) {
            R.letGo();
            g.aim.enter();
            if (g.aim.on) {
              g.aim.i = Math.max(0, g.aim.list.indexOf(f));
              const parts = Object.entries(g.aim.partsOf(f));
              let best = parts[0];
              for (const p of parts) if (g.aim.odds(f, p[1]) * p[1].dmg > g.aim.odds(f, best[1]) * best[1].dmg) best = p;
              while (g.aim.left >= 1 && g.aim.queue.length < 3) g.aim.add(best[0]);
              g.aim.fire();
              let q = 0;
              while (g.aim.firing && q++ < 400) R.step();
            }
          }
          if (d > 1.5) {
            if (d < 7 && h.charges > 0 && Math.random() < 0.2 && g.state.built.pistol) R.tap('shoot');
            const p = R.nextStep(f.x, f.z);
            R.stick(p.x - h.x, p.z - h.z);
          } else {
            R.stick(f.x - h.x, f.z - h.z);
            if (!h.busy && !(o.up !== undefined && R.lull > 0)) R.tap('attack');
          }
        } else R.letGo();
        // people hesitate. up: the share of the time spent pressing forward
        if (o.up !== undefined) {
          R.lull = (R.lull || 0) - STEP;
          if (R.lull < -0.8 * o.up / (1.01 - o.up)) R.lull = 0.8;
          if (R.lull > 0 && !h.busy) R.letGo();
        }
        R.step();
        t += STEP;
      }
      return 'slow';
    },
    // ------------------------------------------------------------- talking
    // picks answers whose text contains one of the words, else the last one
    talk(words = [], max = 60) {
      const T = g.ui.talk;
      const said = [];
      let n = 0;
      while (g.mode === 'talk' && n++ < max) {
        let q = 0;
        while (T.t && !T.answers.children.length && q++ < 60) {
          T.next();
          R.step(0.05);
        }
        if (!T.t || g.mode !== 'talk') break;
        const input = T.answers.querySelector('input');
        if (input) {
          input.value = 'Robo';
          T.answers.querySelector('button').click();
          continue;
        }
        const list = [...T.answers.querySelectorAll('button')];
        const pick = words.map((w) => list.find((b) => b.textContent.includes(w))).find(Boolean) || list[list.length - 1];
        said.push(pick.textContent);
        pick.click();
        R.step(0.05);
      }
      return said;
    },
    // ------------------------------------------------------------- whole chapters
    // each returns true, or says where it got stuck
    must(what, got, want) {
      R.note(`${what}: ${got}`);
      const ok = Array.isArray(want) ? want.includes(got) : got === want;
      if (!ok) throw new Error(`${what} gave ${got} at ${g.place} ${g.hero.x.toFixed(1)}, ${g.hero.z.toFixed(1)} (${g.mode})`);
      if (R.forgetful && g.mode === 'play' && !g.fighting && !g.trial) R.reopen();
      return got;
    },
    walk(x, z, o = {}) {
      return R.must(`walk to ${x}, ${z}`, R.go(x, z, o), 'there');
    },
    say(id, words) {
      const r = R.visit((t) => t.kind === 'npc' && t.id === id);
      R.must(`talk to ${id}`, r, 'Talk');
      R.step(0.3);
      const said = R.talk(words);
      R.note(`said: ${said.join(' / ')}`);
      R.step(0.3);
      return said;
    },
    // picks up what the fallen dropped
    gather() {
      for (let n = 0; n < 12; n++) {
        const bags = g.world.things.filter((t) => t.kind === 'bag' && !t.gone && Math.hypot(t.x - g.hero.x, t.z - g.hero.z) < 25);
        if (!bags.length) return;
        const r = R.go(bags[0].x, bags[0].z, { tol: 0.8, max: 30 });
        if (r !== 'there') return;
        R.step(0.2);
      }
    },
    loot(id, o = {}) {
      const r = R.visit((t) => t.id === id, o);
      R.note(`${id}: ${r}`);
      R.step(0.3);
      R.closeAll();
      return r;
    },
    shelter(past, quiet = true) {
      R.step(1.5);
      R.say('toggle', ['What did I do', past, 'thumb']);
      for (const id of ['cell-locker', 'stores-a', 'stores-b', 'stores-junk', 'stores-c']) R.loot(id);
      R.must('bench', R.visit((t) => t.kind === 'bench'), 'Workbench');
      R.step(0.2);
      document.querySelector('#sheet .row .btn').click();
      R.closeAll();
      R.must('pistol built', !!g.state.built.pistol, true);
      R.walk(11, 18);
      R.fight();
      R.loot('boiler-crate');
      R.walk(23, 22);
      R.loot('shutter-crate');
      R.walk(23, 22);
      for (let i = 0; i < 9 && !g.state.flags.door_shutter; i++) {
        while (g.hero.focus < g.aim.cost && g.mode === 'play') R.step(1);
        R.tap('focus');
        R.step(0.2);
        document.querySelector('.part').click();
        document.querySelector('.fire').click();
        R.step(5);
      }
      R.must('shutter open', !!g.state.flags.door_shutter, true);
      const o = quiet ? { sneak: true } : {};
      R.walk(9.5, 41, o);
      R.must('drum', R.visit((t) => t.item === 'drum', o), 'Take');
      R.loot('records-chest', o);
      R.walk(22, 41, o);
      R.must('lift', R.visit((t) => t.id === 'lift'), 'Ride the lift up');
      R.step(1.5);
      R.outside();
    },
    // the title card under the open sky waits for a real tap
    outside() {
      if (g.ui.slides.finish) g.ui.slides.finish();
      R.step(1);
    },
    slidesThrough() {
      const S = g.ui.slides;
      let n = 0;
      while (S.done && n++ < 40) {
        S.last = 0;
        S.next();
      }
      R.step(0.4);
      R.closeAll();
      R.step(1.2);
    },
    // both breakers, then the Great Door
    undercourt(o = {}) {
      R.must('in the Undercourt', g.place, 'court');
      if (!g.state.flags.usedDrain) R.loot('gate-chest', o);
      const west = () => R.must('west breaker', R.visit((t) => t.kind === 'breaker' && t.id === 'west', o), 'Throw the switch');
      const door = R.find((t) => t.id === 'recordsdoor');
      if (door && door.locked) R.must('records door', R.visit((t) => t.id === 'recordsdoor', o), ['Unlock', 'Pick the lock', 'Unbolt']);
      west();
      R.step(1);
      R.must('east breaker', R.visit((t) => t.kind === 'breaker' && t.id === 'east', o), 'Throw the switch');
      R.step(2.4);
      R.must('great door', !!g.state.flags.greatOpen, true);
      R.loot('ante-chest', o);
    },
    warden(words) {
      const r = R.go(26.5, 24, { max: 60 });
      R.must('the Warden speaks', r, 'talk');
      R.note(`said: ${R.talk(words).join(' / ')}`);
      R.step(1);
      if (g.trial) R.must('trial', R.fight({ fightMax: 400 }), 'won');
      R.step(3);
      R.must('core', R.visit((t) => t.kind === 'core'), 'Take the core');
      R.step(1);
    },
    routes: {
      // charm the captain, reason with the judge, light the Lamp
      talk() {
        R.shelter('I said things');
        R.walk(45.4, 71);
        R.say('wicket', ['Nine', 'find him', 'Thanks']);
        R.say('harrow', ['fixed', 'worth', 'Deal', 'Keep it lit']);
        R.say('barley', ['news', 'tooth']);
        R.say('vellum', ['Crown', 'look for it']);
        R.say('pocket', ['look for her', 'Got it']);
        R.say('odda', ['drawing', 'wakes it up', 'eye out']);
        R.walk(82, 41);
        R.say('vance', ['A town is dying', 'How many towns', 'I will']);
        R.must('writ', !!g.count('writ'), true);
        R.must('front door', R.visit((t) => t.id === 'courtgate'), 'Unlock');
        R.step(0.6);
        R.go(82, 16.6);
        R.step(1.4);
        R.undercourt();
        R.warden(['served', 'broke the Crown', 'Rest', 'Goodbye']);
        R.go(26.5, 75, { tol: 0.2 });
        R.step(2.4);
        if (g.mode === 'talk') R.note(`terrace: ${R.talk([])}`);
        R.walk(33, 72.4);
        R.say('harrow', ['Set the core', 'Light it up']);
        R.step(2);
        R.slidesThrough();
        R.must('ended', g.state.flags.ended, 'town');
        return true;
      },
      // down the drain, past everyone, a record for the judge, the core for the Order
      sneak() {
        R.shelter('I took things');
        R.walk(45.4, 71);
        R.say('harrow', ['fixed', 'get past', 'get it done', 'Keep it lit']);
        R.walk(64, 28);
        R.walk(64, 23.6, { sneak: true });
        R.must('the drain', R.visit((t) => t.id === 'drain', { sneak: true }), 'Crawl into the drain');
        R.step(1.4);
        const o = { creep: true, max: 200 };
        R.caught = 0;
        R.undercourt(o);
        R.note(`caught ${R.caught} times`);
        R.warden(['record', 'breaking of the WHAT', 'likes', 'that way']);
        R.go(26.5, 75, { tol: 0.2 });
        R.step(2.4);
        if (g.mode === 'talk') R.note(`terrace: ${R.talk([])}`);
        R.walk(83, 38);
        R.say('vance', ['Lock it away', 'giving it']);
        R.step(2);
        R.slidesThrough();
        R.must('ended', g.state.flags.ended, 'order');
        return true;
      },
      // the loud way, everywhere
      fight() {
        R.shelter('I broke things', false);
        R.walk(45.4, 71);
        R.say('harrow', ['fixed', 'get your core', 'Keep it lit']);
        R.say('barley', ['news', 'tooth']);
        R.walk(82, 82);
        R.walk(92, 84);
        R.walk(98, 80);
        R.fight();
        R.step(1);
        R.gather();
        R.loot('saw-chest');
        R.must('power cell', R.visit((t) => t.item === 'cell'), 'Take');
        R.must('tooth', !!g.count('sawtooth'), true);
        R.walk(82, 41);
        R.say('vance', ['A town is dying', 'another way', 'through you']);
        R.step(0.5);
        R.fight({ fightMax: 300 });
        R.step(2);
        R.gather();
        R.must('writ or key', !!(g.count('writ') || g.count('gatekey')), true);
        R.must('front door', R.visit((t) => t.id === 'courtgate'), 'Unlock');
        R.step(0.6);
        R.go(82, 16.6);
        R.step(1.4);
        R.undercourt();
        R.warden(['Not guilty']);
        R.go(26.5, 75, { tol: 0.2 });
        R.step(2.4);
        R.walk(78.4, 106);
        R.say('inkwell', ['Sold', 'Hand it over']);
        R.step(2);
        R.slidesThrough();
        R.must('ended', g.state.flags.ended, 'hand');
        return true;
      },
      // every side job there is, then the Lamp
      everything() {
        const done = (id) => R.must(`quest ${id}`, !!(g.state.quests[id] && g.state.quests[id].done), true);
        R.shelter('I built things');
        R.walk(45.4, 71);
        R.say('harrow', ['fixed', 'get your core', 'Keep it lit']);
        R.say('barley', ['news', 'tooth']);
        R.say('vellum', ['Crown', 'look for it']);
        for (const id of ['crownfall', 'blades', 'softfeet']) R.loot(id);
        R.say('pocket', ['look for her', 'Got it']);
        R.say('odda', ['drawing', 'wakes it up', 'eye out']);
        // the wolf
        R.walk(24, 33);
        R.fight();
        R.must('Bramble', R.visit((t) => t.id === 'bramble'), 'Talk');
        R.step(0.3);
        R.talk(['Biscuit', 'Good girl']);
        R.step(1);
        R.must('wolf walks with you', g.state.friends.includes('bramble'), true);
        R.loot('arch-chest');
        R.say('pocket', ['deal']);
        done('wolf');
        // the man from the Moon
        R.walk(38, 103);
        R.fight();
        while (g.count('glass') < 3) g.state.inv.glass = 3;
        R.say('moonman', ['from the MOON', 'your glass', 'Good advice']);
        done('moon');
        R.loot('marsh-chest');
        // Old Saw, his cell and his tooth
        R.walk(92, 84);
        R.walk(98, 80);
        R.fight();
        R.step(1);
        R.gather();
        R.loot('saw-chest');
        R.must('power cell', R.visit((t) => t.item === 'cell'), 'Take');
        R.say('barley', ['Keep the chips']);
        done('saw');
        // in with the gate key: wearing their colours, nobody minds
        R.walk(82, 41);
        g.giveOutfit('plate');
        g.dress('plate');
        R.say('vance', ['relief', 'Yes, Captain']);
        R.note(`writ ${g.count('writ')}, blown ${g.blown}`);
        if (!g.count('writ')) {
          R.fight({ fightMax: 300 });
          R.step(2);
          R.gather();
        }
        R.must('front door', R.visit((t) => t.id === 'courtgate'), 'Unlock');
        R.step(0.6);
        R.go(82, 16.6);
        R.step(1.4);
        R.undercourt();
        R.loot('verdict');
        R.must('vault', R.visit((t) => t.id === 'vaultdoor'), ['Unlock', 'Pick the lock']);
        R.step(0.6);
        R.must('Helm', R.visit((t) => t.kind === 'machine'), 'Fit the power cell');
        R.step(3);
        done('five');
        R.must('Helm walks with you', g.state.friends.includes('helm'), true);
        R.must('feed C', R.visit((t) => t.kind === 'breaker' && t.id === 'feed'), 'Throw the switch');
        R.step(1);
        R.warden(['panel', 'broke the Crown', 'Rest', 'Goodbye']);
        R.go(26.5, 75, { tol: 0.2 });
        R.step(2.4);
        if (g.mode === 'talk') R.note(`terrace: ${R.talk([])}`);
        R.say('vellum', ['read The Verdict', 'my number', 'Thank you']);
        done('verdict');
        R.say('odda', ['One down']);
        R.walk(33, 72.4);
        R.say('harrow', ['Set the core', 'Light it up']);
        R.step(2);
        R.slidesThrough();
        R.must('ended', g.state.flags.ended, 'town');
        return true;
      },
    },
    play(name, o = {}) {
      R.log = [];
      R.steps = 0;
      R.forgetful = !!o.forgetful;
      if (o.difficulty) g.settings.difficulty = o.difficulty;
      const from = performance.now();
      let done = false;
      R.forget();
      g.newGame();
      g.input.on = true;
      try {
        done = R.routes[name]();
      } catch (e) {
        R.note(`STOPPED: ${e.message}`);
      }
      return { done, log: R.log, state: R.state(), took: Math.round(performance.now() - from) };
    },
    closeAll() {
      const seen = (q) => {
        const b = document.querySelector(q);
        return b && b.offsetParent !== null ? b : null;
      };
      for (let n = 0; n < 9; n++) {
        const b = seen('#modal .btn.hot') || seen('#reader .btn') || seen('#sheet .close');
        if (!b) break;
        b.click();
        R.step(0.1);
      }
      return g.mode;
    },
    state() {
      const s = g.state;
      return { mode: g.mode, place: g.place, x: +g.hero.x.toFixed(1), z: +g.hero.z.toFixed(1), hp: Math.round(s.hp), max: g.hero.maxHp, level: s.level, skills: s.skills, chips: s.chips, inv: s.inv, quests: Object.fromEntries(Object.entries(s.quests).map(([k, v]) => [k, v.stage])), track: s.track, friends: s.friends, time: Math.round(s.time) };
    },
  };
  window.robot = R;
})();
