// Free movement, checked by hand and by a monkey that presses everything.
(() => {
  const g = window.afterbloom;
  const R = window.robot;
  const S = 1 / 30;
  const M = {
    put(x, z, y) {
      const h = g.hero;
      Object.assign(h, { x, z, y: y ?? g.world.at(x, z), air: false, vy: 0, kx: 0, kz: 0, dodgeT: 0, acting: null, clip: null });
      h.legs.reset();
      R.letGo();
      g.input.clear();
    },
    // holds jump and the stick for a while. says how high you got
    hold(sec, x, z, jump = true) {
      const h = g.hero;
      let top = h.y;
      if (x || z) R.stick(x, z);
      else R.letGo();
      if (jump) g.input.press('jump');
      for (let i = 0; i < sec / S; i++) {
        R.step();
        top = Math.max(top, h.y);
      }
      g.input.held.delete('jump');
      R.letGo();
      return top;
    },
    // the moves one by one
    basics() {
      const out = {};
      g.cheat = g.quietTips = true;
      R.place('reach', 28, 75.4);
      const y0 = g.hero.y;
      out.high = +(M.hold(0.5, 0, 0) - y0).toFixed(2);
      R.step(0.8);
      g.input.press('jump');
      R.step(0.05);
      g.input.held.delete('jump');
      let top = 0;
      for (let i = 0; i < 30; i++) {
        R.step();
        top = Math.max(top, g.hero.y - y0);
      }
      out.tap = +top.toFixed(2);
      // up the front of the inn and onto its roof
      M.put(31, 63.6);
      M.hold(1.1, 0, -1);
      R.step(0.2);
      out.roof = +(g.hero.y - y0).toFixed(2);
      out.outside = !g.world.indoorsAt(g.hero.x, g.hero.z, g.hero.y);
      // up the cliff over the courthouse
      M.put(97.6, 18.6);
      M.hold(2.6, 0, -1);
      R.step(0.3);
      out.cliff = +(g.hero.y - g.world.at(97.6, 18.6)).toFixed(2);
      // a glide from up there
      M.put(97.6, 14.6, g.world.at(97.6, 14.6));
      const from = { x: g.hero.x, z: g.hero.z };
      R.stick(1, 0.25);
      R.step(0.6);
      g.input.press('jump');
      let air = 0;
      for (let i = 0; i < 260 && (g.hero.air || i < 5); i++) {
        R.step();
        if (g.hero.legs.gliding) air += S;
      }
      g.input.held.delete('jump');
      out.glide = +Math.hypot(g.hero.x - from.x, g.hero.z - from.z).toFixed(1);
      out.aloft = +air.toFixed(1);
      // warm air
      M.put(63.4, 119);
      out.draft = +(M.hold(4, 0, 0) - g.world.at(63.4, 119)).toFixed(1);
      R.step(2);
      // off a tent
      M.put(78.6, 98.2);
      M.hold(0.55, 0, 1);
      let bounce = 0;
      for (let i = 0; i < 40; i++) {
        R.step();
        bounce = Math.max(bounce, g.hero.y);
      }
      out.bounce = +(bounce - g.world.at(78.6, 98.2)).toFixed(1);
      // across deep water
      M.put(30.5, 99.6);
      R.stick(-1, 0.1);
      let wet = 0;
      for (let i = 0; i < 90; i++) {
        R.step();
        if (g.hero.legs.wet) wet++;
      }
      out.swam = wet > 40;
      R.letGo();
      // a dash in the air
      M.put(28, 76);
      g.input.press('jump');
      R.step(0.25);
      const x0 = g.hero.x;
      R.stick(1, 0);
      g.input.update();
      R.tap('dodge');
      R.step(0.3);
      out.dash = +(g.hero.x - x0).toFixed(1);
      R.letGo();
      g.input.held.delete('jump');
      R.step(1.5);
      // over a fence without a button
      R.place('range', 20, 27);
      g.foes = [];
      M.put(17, 34.6);
      R.stick(0, 1);
      R.step(1.4);
      out.hop = g.hero.z > 37.8;
      R.letGo();
      return out;
    },
    // lands on somebody from a roof, and jumps a blow
    blows() {
      const out = {};
      g.cheat = false;
      R.place('reach', 98, 60, { }, {});
      for (const f of g.foes) f.dead = f.deadT = 9;
      g.foes = [];
      const at = { x: 98, z: 62 };
      const f = g.spawn({ type: 'rust4', ...at, camp: 'x', post: true, face: -1 }, 'x1');
      f.dir = { x: 0, z: 1 };
      M.put(98, 61.8, g.world.at(98, 61.8) + 6);
      g.hero.air = true;
      R.step(0.2);
      g.input.press('attack');
      R.step(1);
      out.drop = f.maxHp - Math.max(0, f.hp);
      out.killed = f.dead;
      // a knight's cut passes under you
      g.foes = [];
      const k = g.spawn({ type: 'knight', x: 98, z: 62, camp: 'x', trial: true }, 'x2');
      let hit = 0;
      let over = 0;
      g.state.flags.orderHostile = true;
      for (let n = 0; n < 14; n++) {
        M.put(98, 63.2);
        g.hero.hp = 9999;
        k.x = 98;
        k.z = 62;
        k.y = g.world.at(98, 62);
        k.stop();
        k.mood = 'fight';
        k.rest = 0;
        k.lookAt(g.hero);
        g.lastBlow = -9;
        const hp = g.hero.hp;
        let jumped = false;
        for (let i = 0; i < 60; i++) {
          R.step();
          const s = k.sign;
          if (k.striking && s && !jumped && s.life - s.t < 0.26) {
            jumped = true;
            g.input.press('jump');
          }
          if (jumped && !k.striking) break;
        }
        g.input.held.delete('jump');
        R.step(0.9);
        if (g.hero.hp < hp) hit++;
        else over++;
      }
      out.over = over;
      out.hit = hit;
      // knocked off a cliff
      g.foes = [];
      const c = g.spawn({ type: 'rust1', x: 97.6, z: 16.2, camp: 'x', post: true }, 'x3');
      c.y = g.world.at(97.6, 15.4);
      c.z = 15.4;
      const was = c.hp;
      c.push(0, 1, 16);
      R.step(1.6);
      out.fell = was - c.hp;
      return out;
    },
    // presses everything at random, all over the place, and looks for trouble
    monkey(place, runs, sec, seed = 1) {
      g.cheat = g.quietTips = true;
      let n = seed;
      const rnd = () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
      const bad = [];
      const seen = { air: 0, climb: 0, glide: 0, wet: 0, high: 0, roof: 0 };
      R.place(place, place === 'court' ? 26 : 30, place === 'court' ? 68 : 40, { orderHostile: false });
      const w = g.world;
      g.foes = [];
      const h = g.hero;
      for (let k = 0; k < runs; k++) {
        let x;
        let z;
        do {
          x = 2 + rnd() * (w.W - 4);
          z = 2 + rnd() * (w.H - 4);
        } while (!w.free(x, z, 0.36));
        M.put(x, z, rnd() < 0.5 ? w.floor(x, z) : w.at(x, z));
        let dir = 0;
        let turn = 0;
        for (let i = 0; i < sec / S; i++) {
          if (--turn < 0) {
            dir = rnd() * 6.283;
            turn = 10 + rnd() * 50;
          }
          if (rnd() < 0.85) R.stick(Math.cos(dir), Math.sin(dir));
          else R.letGo();
          const q = rnd();
          if (q < 0.05) g.input.press('jump');
          else if (q < 0.08) g.input.held.delete('jump');
          else if (q < 0.09) R.tap('dodge');
          else if (q < 0.1) R.tap('attack');
          else if (q < 0.103) R.tap('sneak');
          R.step();
          if (g.mode !== 'play') {
            g.mode = 'play';
            g.input.on = true;
          }
          if (g.world !== w) return { bad, seen }; // out through a door
          const l = h.legs;
          if (h.air) seen.air++;
          if (l.grip) seen.climb++;
          if (l.gliding) seen.glide++;
          if (l.wet) seen.wet++;
          if (h.y > w.at(h.x, h.z) + 2) seen.high++;
          if (!Number.isFinite(h.x + h.y + h.z + h.vy)) return { bad: [...bad, 'lost its numbers'], seen };
          if (h.y < w.at(h.x, h.z) - 0.5 && !l.wet) bad.push(`under the ground at ${h.x.toFixed(1)}, ${h.z.toFixed(1)}`);
          if (h.x < 0 || h.z < 0 || h.x > w.W || h.z > w.H) bad.push(`off the map at ${h.x.toFixed(1)}, ${h.z.toFixed(1)}`);
          if (bad.length > 5) return { bad, seen };
        }
        // wherever it ended up, there must be a way on
        g.input.clear();
        let best = 0;
        const at = { x: h.x, y: h.y, z: h.z };
        for (let a = 0; a < 8 && best < 1.6; a++) {
          M.put(at.x, at.z, at.y);
          for (let t = 0; t < 3; t++) M.hold(0.6, Math.cos(a * 0.785), Math.sin(a * 0.785));
          best = Math.max(best, Math.hypot(h.x - at.x, h.z - at.z));
        }
        if (best < 1.6) bad.push(`stuck at ${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)}`);
      }
      return { bad, seen };
    },
  };
  window.moves = M;
})();
