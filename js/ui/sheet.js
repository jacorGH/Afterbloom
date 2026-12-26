// The big panel: pack, outfits, skills, journal, map, workbench, shops and settings.
import { $, el, img, isApple, safe, tap } from './dom.js';
import { icon } from './icons.js';
import { units, picture } from '../engine/atlas.js';
import { Sound } from '../engine/sound.js';
import { paintUnit } from './hud.js';
import { ITEMS, OUTFITS, OUTFIT_PRICE, PERKS, RECIPES, SHOPS, SKILLS, SKILL_MAX, WORDS, skillCost } from '../game/data.js';
import { QUESTS } from '../story/quests.js';
import { DIFFICULTY, VERSION } from '../config.js';
import * as Save from '../game/state.js';

const TABS = { pack: 'Pack', outfits: 'Outfits', skills: 'Skills', journal: 'Journal', map: 'Map' };

export class Sheet {
  constructor(g) {
    this.g = g;
    this.root = $('#sheet');
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
  }

  get on() {
    return !this.root.classList.contains('hidden');
  }

  open(tab, data) {
    const g = this.g;
    if (!this.on) {
      this.back = g.mode;
      g.mode = 'menu';
      g.input.on = false;
      g.input.clear();
      g.sound.play('ui_open');
      g.ui.hud.show(false);
    }
    this.tab = tab;
    this.data = data;
    this.root.classList.remove('hidden');
    this.draw();
  }

  close() {
    const g = this.g;
    if (!this.on) return;
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
    g.sound.play('ui_close');
    g.mode = this.back || 'play';
    this.back = null;
    if (g.mode === 'title') return;
    g.input.on = g.mode === 'play';
    g.ui.hud.show(g.mode === 'play');
    g.ui.hud.refresh();
    g.save();
  }

  draw() {
    const g = this.g;
    const s = g.state;
    const tabs = TABS[this.tab];
    const titles = { bench: 'Workbench', settings: 'Settings', howto: 'How to Play', copy: 'Save copies' };
    const title = tabs ? safe(s.name) : this.tab === 'shop' ? SHOPS[this.data].name : titles[this.tab];
    const old = $('.body', this.root);
    const keep = old && this.last === this.tab ? old.scrollTop : 0;
    this.last = this.tab;
    const purse = this.tab === 'settings' || this.tab === 'howto' || this.tab === 'copy' ? '' : `<span class="purse">${img('i_chips', 3)}${s.chips}</span>`;
    this.root.innerHTML = `
      <div class="panel sheet">
        <div class="sheethead"><h2>${title}</h2>${purse}<button class="close" aria-label="Close">${icon('close')}</button></div>
        ${tabs ? `<div class="tabs">${Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" class="${k === this.tab ? 'on' : ''}">${v}${k === 'skills' && s.picks ? '<u></u>' : ''}</button>`).join('')}</div>` : ''}
        <div class="body scroll"></div>
        <div class="foot"></div>
      </div>`;
    tap($('.close', this.root), () => this.close());
    this.root.querySelectorAll('[data-tab]').forEach((b) => tap(b, () => {
      g.sound.play('ui_tab');
      this.open(b.dataset.tab);
    }));
    this.body = $('.body', this.root);
    this.foot = $('.foot', this.root);
    this[`tab_${this.tab}`]();
    if (!this.foot.children.length) this.foot.remove();
    this.body.scrollTop = keep;
  }

  button(text, fn, cls = '') {
    const b = el(`<button class="btn ${cls}">${text}</button>`);
    tap(b, fn);
    this.foot.append(b);
    return b;
  }

  // ------------------------------------------------------------- pack
  tab_pack() {
    const g = this.g;
    const s = g.state;
    const order = { use: 0, junk: 1, key: 2 };
    const list = Object.keys(s.inv).filter((i) => ITEMS[i]).sort((a, b) => order[ITEMS[a].kind] - order[ITEMS[b].kind]);
    if (!list.includes(this.item)) this.item = list[0];
    const grid = el('<div class="slots"></div>');
    for (const id of list) {
      const b = el(`<button class="slot ${id === this.item ? 'on' : ''}" aria-label="${ITEMS[id].name}">${img(`i_${ITEMS[id].icon}`, 4)}${s.inv[id] > 1 ? `<b>${s.inv[id]}</b>` : ''}</button>`);
      tap(b, () => {
        this.item = id;
        g.sound.play('ui_tab');
        this.draw();
      });
      grid.append(b);
    }
    this.body.append(grid);
    const it = ITEMS[this.item];
    if (!it) {
      this.body.append(el('<p class="hint" style="margin-top:14px">Nothing in here but lint. Search crates, lockers and anything that looks like junk.</p>'));
      return;
    }
    this.body.append(el(`<div class="about"><h3>${it.name}</h3><p>${it.say}</p></div>`));
    if (this.item === 'tonic') this.button('Drink', () => {
      g.drinkTonic();
      this.draw();
    }, 'hot').disabled = g.hero.hp >= g.hero.maxHp;
    if (this.item === 'noodles') this.button('Eat', () => {
      g.eatNoodles();
      this.close();
    }, 'hot');
    if (this.item === 'bomb' || this.item === 'lure') this.button('Throw it', () => {
      const id = this.item;
      this.close();
      g.ui.ring.toss(id);
    }, 'hot');
  }

  // ------------------------------------------------------------- outfits
  tab_outfits() {
    const g = this.g;
    const s = g.state;
    this.faces = [];
    for (const [id, o] of Object.entries(OUTFITS)) {
      if (!s.outfits.includes(id)) continue;
      const on = s.outfit === id;
      const u = units[o.unit];
      const row = el(`
        <button class="row ${on ? 'on' : ''}">
          <canvas class="pic" width="192" height="192" style="width:72px;height:72px"></canvas>
          <div><strong>${o.name}</strong><p>${o.say}</p>
          <p class="hint">Armor ${Math.round((o.armor + (s.built.lining ? 0.12 : 0)) * 100)}%. ${o.sneak < 1 ? 'Quiet.' : o.sneak > 1 ? 'Loud.' : ''}${on ? ' <b style="color:var(--teal)">Wearing this.</b>' : ''}</p></div>
        </button>`);
      tap(row, () => {
        g.dress(id);
        this.draw();
      });
      this.faces.push([$('canvas', row), u, u.h > 30 ? 3.4 : 4.4]);
      this.body.append(row);
    }
    const left = Object.keys(OUTFITS).length - s.outfits.length;
    this.body.append(el(`<p class="hint">${left ? `Each outfit changes your whole look, and who takes you for a friend. ${left} more to find.` : 'Every outfit in the Reach is yours.'}</p>`));
  }

  // ------------------------------------------------------------- skills and perks
  tab_skills() {
    const g = this.g;
    const s = g.state;
    this.body.append(el(`<p class="hint" style="margin-bottom:8px">Level ${s.level}. Skills grow when you use them. Every third time one grows, you pick a perk.</p>`));
    if (s.picks > 0) {
      this.body.append(el(`<h3 class="sub">Choose a perk${s.picks > 1 ? ` (${s.picks})` : ''}</h3>`));
      for (const id of g.perkOffer()) {
        const p = PERKS[id];
        const row = el(`<button class="row on">${img(p.icon, 3)}<div><strong>${p.name}</strong><p>${p.say}</p></div></button>`);
        tap(row, () => {
          g.takePerk(id);
          this.draw();
        });
        this.body.append(row);
      }
      this.body.append(el('<h3 class="sub">Skills</h3>'));
    }
    if (g.words.known.length) {
      if (!s.picks) this.body.append(el('<h3 class="sub">Words of the Crown</h3>'));
      this.body.append(el(`<p class="hint" style="margin-bottom:6px">You carry ${s.splinters} splinter${s.splinters === 1 ? '' : 's'}. They make a word stronger.</p>`));
      for (const id of g.words.known) {
        const w = WORDS[id];
        const n = g.words.level(id);
        const c = g.words.cost(id);
        const row = el(`<div class="row">${img(w.icon, 3)}<div><strong>${w.name} ${'<u class="pip on"></u>'.repeat(n)}${'<u class="pip"></u>'.repeat(3 - n)}</strong><p>${n < 3 ? `Next: ${w.more[n - 1].toLowerCase().replace(/^./, (a) => a.toUpperCase())}` : w.say}</p></div></div>`);
        if (c) {
          const b = el(`<button class="btn small ${s.splinters >= c ? 'hot' : ''}">${img('i_shardlet', 1)}${c}</button>`);
          b.disabled = s.splinters < c;
          tap(b, () => {
            if (g.words.deepen(id)) this.draw();
          });
          row.append(b);
        }
        this.body.append(row);
      }
      this.body.append(el('<h3 class="sub">Skills</h3>'));
    }
    for (const [id, k] of Object.entries(SKILLS)) {
      const n = s.skills[id];
      const part = n >= SKILL_MAX ? 1 : s.practice[id] / skillCost(n);
      this.body.append(el(`
        <div class="row">${img(k.icon, 3)}
          <div><strong>${k.name}</strong><p>${k.say}</p><div class="skillbar"><i style="width:${Math.round(part * 100)}%"></i></div></div>
          <span class="level">${g.skill(id)}</span>
        </div>`));
    }
    if (s.perks.length) {
      this.body.append(el('<h3 class="sub">Your perks</h3>'));
      for (const id of s.perks) this.body.append(el(`<div class="row">${img(PERKS[id].icon, 3)}<div><strong>${PERKS[id].name}</strong><p>${PERKS[id].say}</p></div></div>`));
    }
  }

  // ------------------------------------------------------------- journal
  tab_journal() {
    const g = this.g;
    const s = g.state;
    const ids = Object.keys(s.quests).sort((a, b) => s.quests[a].done - s.quests[b].done);
    for (const id of ids) {
      const q = QUESTS[id];
      const st = s.quests[id];
      const on = s.track === id && !st.done;
      const row = el(`
        <button class="row ${on ? 'on' : ''} ${st.done ? 'done' : ''}">
          <div><strong>${q.name}</strong><p>${st.done ? q.steps.done?.[0] || 'Done.' : q.about}</p>
          ${st.done ? '' : `<p style="color:var(--teal);margin-top:4px">${q.steps[st.stage][0]}</p>`}</div>
        </button>`);
      if (!st.done) {
        tap(row, () => {
          s.track = id;
          g.sound.play('ui_tab');
          this.draw();
        });
      }
      this.body.append(row);
    }
    this.body.append(el('<p class="hint">Tap a quest to follow its marker.</p>'));
    const met = [
      ['bannertown', 'Lowlight', s.rep.town, s.found.lowlight],
      ['bannerorder', 'Sunward Order', s.flags.orderHostile ? -20 : s.rep.order, s.flags.met_vance || s.found.ordercamp],
      ['bannerhand', 'The Lacquer Hand', s.rep.hand, s.flags.met_inkwell],
      ['bannerrust', 'Rustjacks', -20, s.found.rustyard],
    ].filter((m) => m[3]);
    if (!met.length) return;
    this.body.append(el('<h3 class="sub">Who thinks what of you</h3>'));
    const word = (n) => (n <= -10 ? 'Enemy' : n < 0 ? 'Wary' : n < 2 ? 'Stranger' : n < 6 ? 'Friend' : 'Hero');
    for (const [art, name, n] of met) this.body.append(el(`<div class="row">${img(art, 2)}<div><strong>${name}</strong></div><span class="hint" style="margin-right:6px">${word(n)}</span></div>`));
  }

  tab_map() {
    this.g.ui.map.fill(this.body);
  }

  // ------------------------------------------------------------- workbench
  tab_bench() {
    const g = this.g;
    const s = g.state;
    const skill = g.skill('tinker');
    // the way out needs a pistol, so nothing else may use up its parts
    const first = !s.built.pistol;
    this.body.append(el(`<p class="hint" style="margin-bottom:8px">${first ? 'First things first. The bench will make plenty more once you’re armed.' : `Your Tinker is ${skill}. Junk in, good things out.`}</p>`));
    for (const r of RECIPES) {
      if (first && r.id !== 'pistol') continue;
      if (r.once && s.built[r.id]) continue;
      if (r.after && !s.built[r.after]) continue;
      const needs = Object.entries(r.needs).map(([i, n]) => `<span class="${g.count(i) < n ? 'short' : ''}">${img(`i_${ITEMS[i].icon}`, 2)}${g.count(i)}/${n}</span>`).join('');
      const able = skill >= r.tinker && Object.entries(r.needs).every(([i, n]) => g.count(i) >= n);
      const row = el(`<div class="row">${img(`i_${r.icon}`, 4)}<div><strong>${r.name}</strong><p>${r.say || ITEMS[r.gives].say}</p><div class="needs">${needs}${skill < r.tinker ? `<span class="short">Tinker ${r.tinker}</span>` : ''}</div></div></div>`);
      const b = el(`<button class="btn ${able ? 'hot' : ''}">Make</button>`);
      b.disabled = !able;
      tap(b, () => this.make(r));
      row.append(b);
      this.body.append(row);
    }
  }

  make(r) {
    const g = this.g;
    for (const [i, n] of Object.entries(r.needs)) g.take(i, n);
    g.sound.play('craft');
    g.buzz(20);
    g.practice('tinker', r.once ? 18 : 6);
    if (r.gives) g.give(r.gives);
    else {
      g.state.built[r.id] = true;
      g.ui.toast(r.name, `i_${r.icon}`, 'item');
      if (r.id === 'pistol') {
        g.quest('wake', 'eye');
        this.close();
        g.later(0.6, () => g.tips.show('shoot'));
        return;
      }
    }
    this.draw();
  }

  // ------------------------------------------------------------- shops
  price(id, buying) {
    const g = this.g;
    if (id.startsWith('outfit:')) return Math.round(OUTFIT_PRICE * (1 - g.skill('talk') * 0.03) * (g.has('haggler') ? 0.8 : 1));
    const v = ITEMS[id].value || 5;
    const deal = g.skill('talk') * 0.03;
    const k = buying ? 1.35 * (1 - deal) * (g.has('haggler') ? 0.8 : 1) : 0.5 * (1 + deal) * (g.has('haggler') ? 1.2 : 1);
    return Math.max(1, Math.round(v * k));
  }

  tab_shop() {
    const g = this.g;
    const s = g.state;
    const selling = this.side === 'sell';
    const seg = el('<div class="tabs"><button>Buy</button><button>Sell junk</button></div>');
    [...seg.children].forEach((b, i) => {
      b.classList.toggle('on', selling === !!i);
      tap(b, () => {
        this.side = i ? 'sell' : 'buy';
        this.draw();
      });
    });
    this.body.append(seg);
    const list = selling ? Object.keys(s.inv).filter((i) => ITEMS[i]?.kind === 'junk' || i === 'meat') : SHOPS[this.data].sells.filter((i) => !(i.startsWith('outfit:') && s.outfits.includes(i.slice(7))));
    if (!list.length) this.body.append(el('<p class="hint">You’ve nothing they want.</p>'));
    for (const id of list) {
      const fit = id.startsWith('outfit:') ? OUTFITS[id.slice(7)] : ITEMS[id];
      const cost = this.price(id, !selling);
      const have = id.startsWith('outfit:') ? '' : ` <span class="hint">you have ${g.count(id)}</span>`;
      const row = el(`<div class="row">${img(`i_${fit.icon}`, 4)}<div><strong>${fit.name}</strong>${have}<p>${fit.say}</p></div></div>`);
      const b = el(`<button class="btn ${selling || s.chips >= cost ? 'hot' : ''}">${selling ? '+' : ''}${cost}</button>`);
      b.disabled = !selling && s.chips < cost;
      tap(b, () => {
        if (selling) {
          g.take(id);
          g.chips(cost);
        } else {
          g.chips(-cost);
          if (id.startsWith('outfit:')) g.giveOutfit(id.slice(7));
          else g.give(id);
        }
        g.practice('talk', 1.5);
        this.draw();
      });
      row.append(b);
      this.body.append(row);
    }
  }

  // ------------------------------------------------------------- settings
  tab_settings() {
    const g = this.g;
    const s = g.settings;
    const line = (name, note = '') => {
      const r = el(`<div class="set"><label>${name}${note ? `<small>${note}</small>` : ''}</label></div>`);
      this.body.append(r);
      return r;
    };
    const slide = (name, key, lo, hi, note) => {
      const r = line(name, note);
      const i = el(`<input type="range" min="${lo}" max="${hi}" step="0.05" value="${s[key]}" aria-label="${name}">`);
      i.addEventListener('input', () => g.set(key, +i.value));
      i.addEventListener('change', () => g.sound.play('cut1'));
      r.append(i);
    };
    const choose = (name, key, options, note) => {
      const r = line(name, note);
      const seg = el(`<div class="seg">${options.map(([v, t]) => `<button class="${s[key] === v ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div>`);
      [...seg.children].forEach((b, i) => tap(b, () => {
        g.set(key, options[i][0]);
        g.sound.play('ui_tab');
        [...seg.children].forEach((c) => c.classList.toggle('on', c === b));
      }));
      r.append(seg);
    };
    slide('Music', 'music', 0, 1, isApple() && !Sound.canBeLoud ? 'No sound? Check that your phone isn’t on silent.' : '');
    slide('Effects', 'fx', 0, 1);
    if (isApple() && Sound.canBeLoud) choose('Phone on silent', 'loud', [[false, 'Hush'], [true, 'Play']], 'What the game does while your phone is on silent.');
    choose('Difficulty', 'difficulty', Object.entries(DIFFICULTY).map(([k, d]) => [k, d.name]), 'Change it any time.');
    choose('Buttons on the', 'lefty', [[true, 'Left'], [false, 'Right']]);
    slide('Button size', 'buttons', 0.8, 1.2);
    slide('How solid they look', 'fade', 0.4, 1);
    choose('Vibration', 'buzz', [[true, 'On'], [false, 'Off']], 'Android only. iPhones don’t let web games buzz.');
    choose('Picture', 'detail', [['auto', 'Auto'], ['high', 'High'], ['low', 'Low']], 'Low runs smoother on older phones.');
    choose('Tips', 'tips', [[true, 'On'], [false, 'Off']]);
    const r = line('Save copies', 'Keep a copy of your game somewhere safe.');
    const b = el('<button class="btn">Open</button>');
    tap(b, () => this.open('copy'));
    r.append(b);
    this.body.append(el(`<p class="hint" style="margin-top:12px;text-align:center">Afterbloom ${VERSION}<br>© Jacob Cooper · JustForFunGames<br>Characters, paintings and music from Duelyst, set free under CC0 by Counterplay Games. Thank you.</p>`));
  }

  // ------------------------------------------------------------- copies of your save
  tab_copy() {
    const g = this.g;
    const state = this.back === 'title' ? Save.loadState() : g.state;
    this.body.append(el('<p>Safari can clear a game you haven’t opened for a while, and the Home Screen app keeps its own separate save. A copy protects you from both.</p>'));
    if (state) {
      if (this.back !== 'title') g.save();
      const save = el('<button class="btn hot" style="width:100%;margin-top:10px">Save a copy</button>');
      tap(save, () => this.shareCopy(state));
      this.body.append(save);
    }
    this.body.append(el('<h3 class="sub">Load a copy</h3>'));
    const pick = el('<label class="btn" style="display:flex;align-items:center;justify-content:center">Choose the file<input type="file" accept=".json,.txt,application/json,text/plain" style="display:none"></label>');
    $('input', pick).addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (f) this.loadCopy(await f.text());
    });
    this.body.append(pick);
    this.body.append(el('<p class="hint" style="margin-top:8px">Or paste the text of a copy here:</p>'));
    const box = el('<textarea class="copytext" aria-label="Copy text"></textarea>');
    this.body.append(box);
    const go = el('<button class="btn" style="width:100%">Load the pasted copy</button>');
    tap(go, () => this.loadCopy(box.value));
    this.body.append(go);
  }

  async shareCopy(state) {
    const g = this.g;
    const text = Save.packCopy(state);
    const day = new Date().toISOString().slice(0, 10);
    const file = new File([text], `afterbloom-${day}.json`, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        g.ui.toast('Copy saved.');
        return;
      }
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    g.ui.toast('Copy saved to your downloads.');
  }

  loadCopy(text) {
    const g = this.g;
    const s = Save.readCopy(text);
    if (!s) {
      g.ui.toast('That isn’t an Afterbloom copy.');
      g.sound.play('ui_error');
      return;
    }
    g.ui.confirm('Load this copy?', `${safe(s.name)}, level ${s.level}. It replaces the game saved on this phone.`, 'Load it', () => {
      Save.saveState(s);
      this.back = 'title';
      this.close();
      g.ui.title.start(() => g.resume());
    });
  }

  // ------------------------------------------------------------- how to play
  tab_howto() {
    const pic = (n) => `<img class="pix" src="${picture(n, 4)}" alt="">`;
    const lefty = this.g.settings.lefty;
    const walk = lefty ? 'right' : 'left';
    this.body.append(el(`
      <div class="howto">
        <h3>Walking</h3>
        <p>Put a thumb down anywhere on the ${walk} side and push. A small push walks, a full push runs. When something can be used, a gold button appears by your other thumb.</p>
        <h3>Getting around</h3>
        <div class="pics">${icon('jump')}${pic('toggle')}${pic('splinter')}</div>
        <p>The blue button jumps; hold it to go higher. Jump at anything and keep pushing, and you climb it: walls, cliffs, trees, roofs. On the way down, hold jump and Toggle glides with you. You can swim, dash once in the air, bounce off tents, and cut on the way down to land on somebody blade first.</p>
        <p>Splinters of the Crown hang in high places. Each one makes your legs a little lighter.</p>
        <h3>The Words of the Crown</h3>
        <div class="pics">${pic('pk_rise')}${pic('pk_hold')}${pic('pk_come')}</div>
        <p>The big fallen pieces of the Crown hum. Listen to one and it teaches you a word. Tap the word button to say it. Once you know two, hold the button, slide to the one you want and let go. Every word costs your breath, which takes a moment to come back. Splinters make words stronger, under Skills.</p>
        <h3>Fighting</h3>
        <div class="pics">${pic('sleeper')}${pic('rust1')}${pic('rustbow')}</div>
        <p>The big button cuts, and turns you to whoever’s closest. Three cuts in a row end with a hard one, which can stop a blow that’s on its way. Red marks on the ground are blows about to land: dodge, and nothing can touch you. Most of them you can jump over, too.</p>
        <h3>Focus</h3>
        <div class="pics">${icon('focus')}</div>
        <p>Tap Focus and time stops. Pick a part of a foe, see the odds, line up as many shots as your blue bar allows, then let them go. Heads daze, arms weaken their blows, legs slow them. Machines have a core: hard to hit, and it hurts most.</p>
        <h3>Breaking things</h3>
        <div class="pics">${pic('pot1')}${pic('pot2')}${pic('pot3')}${pic('lanternred')}</div>
        <p>Crates, barrels, pots, tables, fences, market stalls: cut them, shoot them, roll through them, land on them, or knock somebody into them. Now and then there’s something inside. Red barrels go off, so be elsewhere. A lantern you shoot down lands on whoever is under it. Statues, pillars and lamp posts only give way to something big: the word BREAK, a firepot, a long drop. It all makes a noise, and the people who live there do mind. They tidy up when you’ve gone.</p>
        <h3>Sneaking</h3>
        <div class="pics">${pic('silks')}${pic('squire')}</div>
        <p>Tap Sneak and stay out of sight. A bar fills over anyone who’s noticing you. Strike before it’s full and the blow hits more than three times as hard. It’s easier at night, and behind people.</p>
        <h3>Outfits</h3>
        <div class="pics">${pic('plate')}${pic('rust2')}</div>
        <p>Each outfit changes your whole look. Wear a faction’s colors and its people take you for one of their own, until you hit one or stand too close to somebody clever. Some outfits come with a mask, and some places insist on one.</p>
        <h3>Growing</h3>
        <p>Skills grow by being used: cut to get better at cutting, talk to get better at talking. Every third time one grows, you choose a perk.</p>
        <h3>Scavenging</h3>
        <div class="pics">${pic('i_spring')}${pic('i_coil')}${pic('i_glass')}${pic('i_plate')}</div>
        <p>Junk is worth keeping. At a workbench it becomes a sharper blade, a stronger pistol, tonics and things that go bang.</p>
        <h3>If you fall</h3>
        <p>You wake up at the last safe spot with everything you had. Falling costs time, never what you’ve earned.</p>
        <h3>The ring</h3>
        <div class="pics">${icon('ring')}</div>
        <p>Tap the star under the map, or slide two thumbs the same way. The world waits while it’s open. Swipe left and right to go around the ring, and up and down for the next one: Satchel, Words, Outfits, Quests and Pages. Tap whatever’s at the top to use it. Tap beside the ring to close it.</p>
      </div>`));
  }

  update(dt) {
    if (!this.on || this.tab !== 'outfits' || !this.faces) return;
    this.time = (this.time || 0) + dt;
    for (const [c, u, k] of this.faces) paintUnit(c, u, this.time, k);
  }
}
