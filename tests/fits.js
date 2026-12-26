// Is every button on the screen, and big enough for a thumb? Opens every
// pop-up, menu, talk, page and Focus target. Loaded by tests/check.py.
(() => {
  const g = window.afterbloom;
  const R = window.robot;
  const { ui } = g;
  const FROM = new URL('./js/', document.baseURI).href;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const name = (b) => b.textContent.trim().slice(0, 18) || b.className;
  let wrong = [];

  const inside = (r) => r.left > -1 && r.top > -1 && r.right < innerWidth + 1 && r.bottom < innerHeight + 1;

  // every button that matches must be on the screen and at least 44 points big
  function look(what, pick) {
    const list = [...document.querySelectorAll(pick)].filter((b) => b.getClientRects().length);
    if (!list.length) wrong.push(`${what}: no buttons`);
    for (const b of list) {
      const r = b.getBoundingClientRect();
      if (!inside(r)) wrong.push(`${what}: “${name(b)}” is off the screen`);
      if (r.height < 43.5 || r.width < 43.5) wrong.push(`${what}: “${name(b)}” is too small`);
    }
    return list;
  }

  // the title at its fullest: a game to continue and an update waiting
  async function title() {
    R.place('reach', 82, 42);
    g.save();
    ui.restart = () => {};
    ui.title.open();
    await wait(20);
    if (look('title', '#title .btn').length < 6) wrong.push('title: a button is missing');
    look('title', '#title .nosound');
    for (const e of document.querySelectorAll('#title h1, #title .credit')) {
      if (!inside(e.getBoundingClientRect())) wrong.push(`title: “${name(e)}” is off the screen`);
    }
    ui.title.root.classList.add('hidden');
  }

  async function popups() {
    const { homeHint } = await import(`${FROM}ui/title.js`);
    const all = {
      pause: () => ui.pause(),
      rest: () => ui.rest({ name: 'The Last Light' }),
      fallen: () => ui.fallen(),
      'chapter end': () => ui.chapterEnd('hand', () => {}),
      'end of chapter two': () => ui.stairEnd('open', () => {}),
      'the front door': () => g.uses.frontDoor({ id: 'palacedoor' }),
      'the shutters': () => {
        g.state.words.come = 1;
        g.state.skills.tinker = 5;
        g.uses.shutters({ id: 'balcony' });
      },
      'start again': () => ui.title.fresh(true),
      'how hard': () => ui.title.fresh(false),
      'practice yard': () => ui.range.open(),
      'home screen hint': () => {
        localStorage.removeItem('afterbloom.homehint');
        homeHint(g);
      },
    };
    const clear = () => {
      ui.asks = [];
      ui.held = null;
      ui.modal.classList.add('hidden');
      ui.modal.innerHTML = '';
      g.mode = 'play';
    };
    for (const [what, open] of Object.entries(all)) {
      clear();
      open();
      await wait(20);
      look(what, '#modal .boxfoot .btn');
    }
    clear();
  }

  // the ring: every piece of every ring at the top once, with nothing on top of anything else
  async function ring() {
    const cross = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    for (const [place, x, z] of [['reach', 28, 74], ['reach', 2, 60], ['reach', 60, 126], ['court', 9, 50], ['range', 20, 27]]) {
      R.place(place, x, z);
      const s = g.state;
      s.words = { rise: 1, hold: 2, come: 3 };
      s.word = 'hold';
      s.outfits = ['coat', 'plate', 'rags', 'silks', 'kiri'];
      s.inv.noodles = 2;
      s.picks = 2;
      g.hero.hp = 40;
      for (const [k, stage] of Object.entries({ saw: 'claim', quiet: 'west', five: 'cell', verdict: 'find', words: 'west', moon: 'glass', wolf: 'look', hand: 'offer', pledges: 'find' })) s.quests[k] = { stage, done: false };
      R.closeAll();
      g.draw();
      ui.ring.open();
      let top = null;
      for (let r = 0; r < ui.ring.rings.length; r++) {
        for (let i = 0; i < ui.ring.items.length; i++) {
          for (let k = 0; k < 40; k++) {
            R.step(0.05);
            if (k % 13 === 12) g.draw();
          }
          const what = `${place}: ${ui.ring.at}, ${ui.ring.items[ui.ring.sel].id}`;
          look(what, '#ring .bead:not([style*="opacity: 0.000"]), #ring .btn, .which button, .spin, .corner');
          const info = box('.ringinfo');
          for (const q of ['.which', '.beadname', '.spin.next', '.corner.gear', '.corner.shut']) if (cross(info, box(q))) wrong.push(`${what}: ${q} is under the panel`);
          for (const q of ['.corner.gear', '.corner.shut']) if (cross(box('.beadname'), box(q))) wrong.push(`${what}: the name is under ${q}`);
          for (const q of ['.beadname', '.which']) if (!inside(box(q))) wrong.push(`${what}: ${q} is off the screen`);
          if (ui.ring.info.scrollHeight > ui.ring.info.clientHeight + 1) wrong.push(`${what}: the words don't fit the panel`);
          top = Math.min(top ?? 1e9, ui.ring.cy);
          ui.ring.turn(1);
        }
        ui.ring.change(1);
      }
      ui.ring.close();
    }
  }

  async function menus() {
    for (const tab of ['pack', 'outfits', 'skills', 'journal', 'map', 'settings', 'howto', 'copy', 'bench', 'shop']) {
      ui.sheet.open(tab, tab === 'shop' ? 'barley' : undefined);
      await wait(20);
      look(tab, '#sheet .close, #sheet .tabs button');
      if (document.querySelector('#sheet .foot .btn')) look(tab, '#sheet .foot .btn');
      const room = document.querySelector('#sheet .body').clientHeight;
      if (room < 120) wrong.push(`${tab}: only ${room} points for the list`);
      ui.sheet.close();
    }
  }

  // every line of every talk, with all its answers at once
  async function talks() {
    const files = ['shelter', 'road', 'court', 'lowlight', 'stair'];
    g.state.flags.stairEnd = 'burn'; // the longest of the three
    g.state.best.lunch = 48.5;
    const people = [];
    for (const f of files) people.push(...Object.values(await import(`${FROM}story/${f}.js`)).filter((t) => t.nodes));
    const t = ui.talk;
    g.mode = 'talk';
    for (const p of people) {
      const last = { say: [''], opts: [] };
      t.open({ ...p, start: () => 'none', nodes: { none: last } }, null, 'fits');
      for (const [id, node] of Object.entries(p.nodes)) {
        const lines = node.say.map((l) => (typeof l === 'function' ? l(g) : l));
        t.offer((node.opts || []).map((o) => ({ ...o, if: undefined })));
        t.text.textContent = lines.reduce((a, b) => (b.length > a.length ? b : a), '');
        const where = `${p.name}, ${id}`;
        if (document.querySelector('.talkbox').getBoundingClientRect().top < 0) wrong.push(`${where}: the words don’t fit`);
        if (t.answers.children.length) look(where, '#talk .answers button');
      }
      t.close();
    }
  }

  async function pages() {
    const court = await import(`${FROM}story/court.js`);
    const { stairBooks } = await import(`${FROM}story/stair.js`);
    const all = [...Object.values(court.books), ...Object.values(stairBooks), ...Object.values(court.terminals), court.notice];
    for (const b of all) {
      ui.reader.open(b.title, b.pages, 'book');
      for (const p of b.pages) {
        look(`${b.title}: ${p.slice(0, 12)}`, '#reader .btn');
        const s = document.querySelector('#reader .scroll');
        if (s.scrollHeight > s.clientHeight + 2 && s.clientHeight < 90) wrong.push(`${b.title}: hardly any room to read`);
        ui.reader.turn();
      }
    }
  }

  // Focus on every kind of foe, near and far, on every side, at once and after a moment
  async function aims() {
    const { FOES } = await import(`${FROM}game/data.js`);
    for (const type of Object.keys(FOES)) {
      for (const [dx, dz] of [[2, -1], [-5, -3], [6, 0], [0, -7], [0, 4]]) {
        R.place('range', 20, 18);
        g.foes = [];
        const f = g.spawn({ type, x: 20 + dx, z: 18 + dz, camp: 'yard', trial: true }, `fits${Math.random()}`);
        if (!f) continue;
        R.step(0.4);
        g.hero.focus = 99;
        f.x = 20 + dx;
        f.z = 18 + dz;
        f.rest = 9;
        R.tap('focus');
        for (const time of [0.05, 1.2]) {
          R.step(time);
          g.draw();
          R.step(0.03);
          const list = look(`Focus on ${type}`, '#aim .part, #aim .aimrow .btn');
          const boxes = list.map((b) => b.getBoundingClientRect());
          boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b, k) => {
            const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (w > 2 && h > 2) wrong.push(`Focus on ${type}: “${name(list[i])}” covers “${name(list[i + 1 + k])}”`);
          }));
        }
        g.aim.leave();
        R.step(0.1);
      }
    }
  }

  R.fits = async () => {
    wrong = [];
    g.quietTips = true;
    for (const part of [title, popups, ring, menus, talks, pages, aims]) await part();
    g.quietTips = false;
    return [...new Set(wrong)];
  };
})();
