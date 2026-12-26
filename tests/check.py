"""Plays Afterbloom in a hidden Chrome and says what broke.

    python3 tests/check.py            everything (about ten minutes)
    python3 tests/check.py routes     only the parts you name

Parts: reach, camera, moves, words, smash, hands, routes, stair, lose, touch, ring, copies, sizes, fits, offline, fights
Needs: pip install playwright, and Google Chrome.
Pictures land in tests/shots/ (not part of the game: don't upload them).
"""
import asyncio
import functools
import http.server
import shutil
import sys
import tempfile
import threading
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / 'tests/shots'
CHROME = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
          '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio']
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
SILENT = "Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true })"
bad = []


def check(what, ok, more=''):
    print(('ok    ' if ok else 'WRONG ') + what, more)
    if not ok:
        bad.append(what)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


def serve(folder):
    make = functools.partial(Quiet, directory=str(folder))
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), make)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_address[1]}/'


async def open_game(p, url, w=390, h=844, robot=True, scale=1, query='?nosw', first='', **more):
    b = await p.chromium.launch(channel='chrome', args=CHROME)
    c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale, has_touch=True, is_mobile=True, accept_downloads=True, **more)
    if first:
        await c.add_init_script(first)
    pg = await c.new_page()
    pg.errors = []
    pg.on('pageerror', lambda e: pg.errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'accounts.google' not in m.text and pg.errors.append(m.text))
    await pg.goto(url + query)
    await ready(pg)
    if robot:
        await pg.add_script_tag(path=str(ROOT / 'tests/robot.js'))
        await pg.evaluate('robot.takeOver()')
    return b, c, pg


async def ready(pg):
    await pg.wait_for_function('window.afterbloom && !document.querySelector("#title").classList.contains("hidden")', timeout=60000)


# ------------------------------------------------------------- can you get to everything?
async def reach(p, url):
    b, c, pg = await open_game(p, url)
    js = (ROOT / 'tests/reachable.js').read_text()
    js = js[js.index('(place)'):]
    for place in ['shelter', 'reach', 'court', 'range', 'stair', 'house', 'roof']:
        out = [o for o in await pg.evaluate(js, place) if 'courtgate' not in o]
        check(f'everything in {place} can be reached', not out, out or '')
    await b.close()


# ------------------------------------------------------------- does the camera stay above the ground?
async def camera(p, url):
    js = (ROOT / 'tests/camera.js').read_text()
    js = js[js.index('(place)'):]
    for w, h, held in [(390, 844, 'upright'), (844, 390, 'sideways')]:
        b, c, pg = await open_game(p, url, w, h)
        for place in ['shelter', 'reach', 'court', 'range', 'stair', 'house', 'roof']:
            r = await pg.evaluate(js, place)
            check(f'camera, {held}: clear view from {r["spots"]} spots in {place}', not r['out'], r['out'][:6] or '')
        await b.close()


# ------------------------------------------------------------- jumping, climbing, gliding, swimming
async def moves(p, url):
    b, c, pg = await open_game(p, url)
    await pg.add_script_tag(path=str(ROOT / 'tests/moves.js'))
    m = await pg.evaluate('moves.basics()')
    check('a held jump goes well above a tapped one', m['high'] > 1.6 and m['tap'] < m['high'] * 0.6, f"{m['high']} and {m['tap']}")
    check('you can climb onto a roof', m['roof'] > 2.4 and m['outside'], m['roof'])
    check('and up a cliff', m['cliff'] > 3.5, m['cliff'])
    check('a glide carries you a long way', m['glide'] > 9, f"{m['glide']} steps in {m['aloft']}s")
    check('warm air lifts you', m['draft'] > 7, m['draft'])
    check('tents throw you back up', m['bounce'] > 2.4, m['bounce'])
    check('you can swim, dash in the air and hop a fence', m['swam'] and m['dash'] > 1.2 and m['hop'], m)
    f = await pg.evaluate('moves.blows()')
    check('a drop strike hurts', f['drop'] > 50, f['drop'])
    check('you can jump over a blow', f['over'] >= 11, f"{f['over']} of 14")
    check('foes fall off things', f['fell'] > 12, f['fell'])
    await pg.evaluate("robot.place('range', 20, 27), afterbloom.foes = []")
    r = await pg.evaluate("robot.run('yard')")
    check('the yard run can be finished', r['done'], r['time'] if r['done'] else r['each'])
    for place, n in [('reach', 50), ('range', 12), ('shelter', 12), ('court', 16), ('stair', 50), ('house', 24), ('roof', 10)]:
        r = await pg.evaluate(f"moves.monkey('{place}', {n}, 12, 7)")
        check(f'pressing everything at random never gets you stuck in {place}', not r['bad'], r['bad'][:6] or '')
    check('no errors while moving', not pg.errors, pg.errors[:3] or '')
    await b.close()


# ------------------------------------------------------------- the Words of the Crown
async def words(p, url):
    b, c, pg = await open_game(p, url)
    await pg.add_script_tag(path=str(ROOT / 'tests/words.js'))
    w = await pg.evaluate('wordTest()')
    check('RISE throws you up, and them', w['rise'] > 6 and w['tossed'] > 1.2 and w['tossHurt'] > 5, w)
    check('a word costs your breath', w['waits'])
    check('HOLD stops people and arrows', w['held'] and w['thawed'] and not w['shots'])
    check('and turns deep water to ice', w['ice'])
    check('COME brings light foes, and takes you to heavy ones and lamp posts', w['pulled'] and w['flew'] and w['lamp'], w)
    check('HUSH makes them forget you', w['forgot'] and w['unseen'])
    check('BREAK breaks', w['broke'] > 30, w['broke'])
    check('splinters make a word stronger', w['deeper'])
    check('no errors while speaking', not pg.errors, pg.errors[:3] or '')
    await b.close()


# ------------------------------------------------------------- the whole chapter, four ways
async def routes(p, url):
    b, c, pg = await open_game(p, url)
    # the last two close the game and continue after every single step
    for name, hard, forgetful in [('talk', 'normal', 0), ('sneak', 'normal', 0), ('fight', 'normal', 0), ('everything', 'gentle', 0), ('everything', 'gentle', 1), ('sneak', 'gentle', 1)]:
        for go in range(3):  # a lost fight is no bug: try again
            r = await pg.evaluate(f"robot.play('{name}', {{ difficulty: '{hard}', forgetful: {forgetful} }})")
            if r['done']:
                break
        s = r['state']
        check(f'route {name}' + (', closing the game all the time' if forgetful else ''), r['done'], r['log'][-1] if not r['done'] else f"{s['time']}s of play, level {s['level']}")
    check('no errors on the way', not pg.errors, pg.errors or '')
    await b.close()


# ------------------------------------------------------------- chapter two, five ways, and its duel
async def stair(p, url):
    b, c, pg = await open_game(p, url)
    await pg.add_script_tag(path=str(ROOT / 'tests/stair.js'))
    for name, forgetful in [('stairRoofs', 0), ('stairDoor', 0), ('stairWater', 0), ('stairLoud', 0), ('stairAll', 0), ('stairDoor', 1), ('stairAll', 1)]:
        for go in range(3):
            r = await pg.evaluate(f"robot.play('{name}', {{ difficulty: 'normal', forgetful: {forgetful} }})")
            if r['done']:
                break
        s = r['state']
        check(f'route {name}' + (', closing the game all the time' if forgetful else ''), r['done'], r['log'][-1] if not r['done'] else f"{s['time']}s of play, level {s['level']}")
    q = await pg.evaluate('robot.lanterns()')
    check('COME takes you up the mountain from lantern to lantern', q['n'] >= 5 and q['high'] > 12, q)
    r = await pg.evaluate("(robot.chapterTwo(), afterbloom.cheat = true, afterbloom.state.flags.letter = true, afterbloom.enter('stair', { x: 41, z: 101 }), afterbloom.mode = 'play', afterbloom.input.on = true, afterbloom.foes = [], afterbloom.timers = [], robot.step(0.3), robot.run('lunch'))")
    check('the Lunch Run can be finished', r['done'], r['time'] if r['done'] else r['each'])
    await pg.evaluate('afterbloom.cheat = false')
    rows = await pg.evaluate('robot.duels(8)')
    print('      Lord Cinnabar: ' + ''.join(f"{q['who']}: {q['won']}/{q['of']} in {q['sec']:.0f}s   " for q in rows))
    check('someone who dodges most of it beats Lord Cinnabar', rows[0]['won'] >= 6)
    check('someone who never dodges usually does not', rows[-1]['won'] <= 5)
    check('no errors on the Stair', not pg.errors, pg.errors[:3] or '')
    await b.close()


# ------------------------------------------------------------- being interrupted must never freeze you
async def hands(p, url):
    b, c, pg = await open_game(p, url)
    free = await pg.evaluate('''() => {
      const g = afterbloom, R = robot, out = {};
      const again = () => {
        R.place('range', 20, 18);
        g.foes = [];
        g.spawn({ type: 'rust1', x: 23, z: 18, camp: 'yard', trial: true }, `h${Math.random()}`).alarm();
        g.hero.hp = 9999;
      };
      const hit = () => {
        g.hero.safe = 0;
        g.hero.hurt(5, { x: 0, z: 0 });
      };
      again();
      R.tap('shoot');
      R.step(0.06);
      hit();
      R.step(1);
      out.shooting = !g.hero.acting;
      again();
      R.tap('attack');
      R.step(0.06);
      hit();
      R.step(1);
      out.cutting = !g.hero.acting;
      again();
      R.tap('attack');
      R.step(0.06);
      g.state.outfits.push('silks');
      g.dress('silks');
      R.step(1);
      out.dressing = !g.hero.acting;
      again();
      g.hero.focus = g.hero.maxFocus;
      R.tap('focus');
      R.step(0.2);
      document.querySelector('.part').click();
      document.querySelector('.part').click();
      document.querySelector('.fire').click();
      for (let n = 0; n < 8; n++) {
        hit();
        R.step(0.12);
      }
      R.step(4);
      out.focus = !g.aim.firing && g.input.on;
      return out;
    }''')
    for k, ok in free.items():
        check(f'hurt while {k}: you can still move', ok)
    await b.close()


# ------------------------------------------------------------- losing on purpose, saving, coming back
async def lose(p, url):
    b, c, pg = await open_game(p, url)
    r = await pg.evaluate("""() => {
      const g = afterbloom, R = robot;
      R.place('court', 26.5, 37, { greatOpen: true, beenInside: true });
      R.go(26.5, 24, { max: 20 });
      R.talk(['Not guilty']);
      let n = 0;
      while (g.mode !== 'dead' && n++ < 4000) R.step();
      R.step(4);
      const text = document.querySelector('#modal').innerText;
      document.querySelector('#modal .btn').click();
      R.step(1.6);
      const back = [g.mode, g.place, g.state.hp === g.hero.maxHp, g.trial];
      g.state.chips = 77;
      g.save();
      return { seconds: n / 30, text, back };
    }""")
    check('standing still in the trial gets you killed', r['seconds'] < 40, f"after {r['seconds']:.0f}s")
    check('you get up outside the courtroom', r['back'] == ['play', 'court', True, False], r['back'])
    await pg.reload()
    await ready(pg)
    await pg.wait_for_timeout(600)
    await pg.tap('#title .btn.hot')
    await pg.wait_for_timeout(2500)
    s = await pg.evaluate('[afterbloom.mode, afterbloom.state.chips, afterbloom.place]')
    check('Continue brings it all back', s == ['play', 77, 'court'], s)
    await pg.evaluate("afterbloom.R.gl.getExtension('WEBGL_lose_context').loseContext()")
    await pg.wait_for_timeout(1500)
    await pg.wait_for_function("window.afterbloom && afterbloom.mode === 'play'", timeout=30000)
    check('dropped graphics: it reloads and carries on', await pg.evaluate('afterbloom.state.chips') == 77)
    await pg.evaluate('''(() => {
      const draw = afterbloom.R.render.bind(afterbloom.R);
      let n = 0;
      afterbloom.R.render = (t) => {
        if (n++ < 2) throw new Error('a bad picture, on purpose');
        return draw(t);
      };
    })()''')
    await pg.wait_for_timeout(500)
    t = await pg.evaluate('afterbloom.time')
    await pg.wait_for_timeout(500)
    check('a bad picture never stops it', await pg.evaluate('afterbloom.time') > t)
    await b.close()


# ------------------------------------------------------------- real fingers
async def touch(p, url):
    b, c, pg = await open_game(p, url, robot=False)
    ev = pg.evaluate
    cdp = await c.new_cdp_session(pg)

    async def fingers(kind, pts):
        await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in pts.items()]})

    for panel in ['How to Play', 'Settings']:
        await pg.tap(f'text={panel}')
        await pg.wait_for_timeout(300)
        await pg.tap('#sheet .close', timeout=4000)
        await pg.wait_for_timeout(200)
    check('panels open and close over the title', await ev("afterbloom.mode === 'title' && !afterbloom.ui.sheet.on"))
    await pg.tap('text=New Game')
    await pg.wait_for_timeout(300)
    await pg.tap('#modal .btn:nth-of-type(1)')
    await pg.wait_for_timeout(500)
    await pg.tap('.skip')
    await pg.wait_for_timeout(1500)
    check('New Game starts', await ev("afterbloom.mode === 'play' && afterbloom.place === 'shelter'"))
    await ev('afterbloom.hero.x = 11.3')
    await pg.wait_for_timeout(400)
    await pg.tap('#btnUse')
    await pg.wait_for_timeout(700)
    for _ in range(3):
        await pg.touchscreen.tap(195, 200)
        await pg.wait_for_timeout(250)
    check('a tap anywhere moves a talk along', await ev("document.querySelectorAll('#talk .answers button').length === 3"))
    await ev('afterbloom.ui.talk.close()')
    await pg.wait_for_timeout(300)
    x0 = await ev('afterbloom.hero.x')
    await fingers('touchStart', {1: (90, 640)})
    for k in range(6):
        await fingers('touchMove', {1: (90 + k * 10, 640 + k * 6)})
        await pg.wait_for_timeout(40)
    await pg.wait_for_timeout(600)
    r = await ev("(() => { const r = document.querySelector('#btnAttack').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    await fingers('touchStart', {1: (140, 670), 2: tuple(r)})
    await pg.wait_for_timeout(120)
    check('walk and cut at the same time', await ev("afterbloom.hero.acting === 'cut' && afterbloom.hero.x") > x0)
    await fingers('touchEnd', {})
    await pg.wait_for_timeout(300)
    await fingers('touchStart', {1: (100, 600)})
    await fingers('touchStart', {1: (100, 600), 2: (260, 560)})
    for k in range(1, 8):
        await fingers('touchMove', {1: (100, 600 - k * 9), 2: (260, 560 - k * 9)})
        await pg.wait_for_timeout(20)
    await fingers('touchEnd', {})
    await pg.wait_for_timeout(400)
    check('two thumbs open the ring', await ev('afterbloom.ui.ring.on'))
    await pg.touchscreen.tap(195, 60)
    await pg.wait_for_timeout(300)
    await pg.tap('#btnRing')
    await pg.wait_for_timeout(400)
    check('so does the star', await ev('afterbloom.ui.ring.on'))
    await pg.tap('#ring .gear')
    await pg.wait_for_timeout(300)
    await pg.tap('text=Save and leave')
    await pg.wait_for_timeout(2500)
    await pg.tap('text=Practice Yard')
    await pg.wait_for_timeout(2500)
    check('the yard opens', await ev("afterbloom.place === 'range' && afterbloom.foes.length === 3"))
    check('and leaves your game alone', await ev("JSON.parse(localStorage['afterbloom.save']).place === 'shelter'"))
    check('no errors by touch', not pg.errors, pg.errors or '')
    await b.close()


# ------------------------------------------------------------- the ring menu, by thumb, stick and key
async def ring(p, url):
    for w, h, held in [(390, 844, 'upright'), (844, 390, 'sideways')]:
        b, c, pg = await open_game(p, url, w, h)
        ev = pg.evaluate
        # in real time, but drawing less often: a hidden Chrome is slow at that, and fingers are quick
        await ev("""(() => {
          const g = afterbloom, R = robot, draw = g.draw.bind(g);
          R.place('reach', 28, 74);
          R.closeAll();
          Object.assign(g.state, { words: { rise: 2, hold: 1, come: 1 }, word: 'rise', outfits: ['coat', 'plate', 'rags', 'silks'] });
          Object.assign(g.state.inv, { tonic: 4, bomb: 2, lure: 0, noodles: 1 });
          g.hero.hp = 60;
          g.foes = [];
          let n = 0;
          g.draw = () => { if (n++ % 12 === 0) draw(); };
          g.frozen = false;
        })()""")
        cdp = await c.new_cdp_session(pg)

        async def send(kind, pts):
            await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in pts.items()]})

        async def swipe(x0, y0, x1, y1, n=8, ms=12, wait=0):
            await send('touchStart', {1: (x0, y0)})
            for k in range(1, n + 1):
                await send('touchMove', {1: (x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n)})
                await pg.wait_for_timeout(ms)
            await pg.wait_for_timeout(wait)
            await send('touchEnd', {})
            await pg.wait_for_timeout(420)

        async def now():
            return await ev("(() => { const r = afterbloom.ui.ring; return r.on ? { at: r.at, sel: r.sel, id: r.items[r.sel]?.id, x: r.cx, y: r.cy, R: r.R, n: r.items.length } : null; })()")

        async def bead(i):
            r = await ev(f'(() => {{ const r = afterbloom.ui.ring.beads[{i}].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }})()')
            await pg.touchscreen.tap(*r)
            await pg.wait_for_timeout(420)

        def ok(what, good, more=''):
            check(f'ring, {held}: {what}', good, '' if good else more)

        await pg.wait_for_timeout(600)
        await pg.tap('#btnRing')
        await pg.wait_for_timeout(500)
        s = await now()
        ok('it opens at the satchel', bool(s) and s['at'] == 'satchel' and s['id'] == 'tonic', s)
        x, y = s['x'], s['y']
        await swipe(x + 30, y, x - 30, y)
        a = await now()
        await swipe(x - 30, y, x + 30, y)
        b0 = await now()
        ok('a swipe goes on by one, either way', a['sel'] == 1 and b0['sel'] == 0, [a, b0])
        await swipe(x + 8, y, x - 6, y, 3)
        ok('a nudge does nothing', (await now())['sel'] == 0)
        await swipe(x, y + 30, x, y - 40)
        a = await now()
        await swipe(x, y - 30, x, y + 40)
        b0 = await now()
        await swipe(x, y - 30, x, y + 40)
        d = await now()
        ok('up and down go through the rings, and round', [a['at'], b0['at'], d['at']] == ['words', 'satchel', 'pages'], [a, b0, d])
        await swipe(x, y + 30, x, y - 40)
        await swipe(x, y + 30, x, y - 40)
        a = await now()
        ok('words start with the one on the button', a['id'] == 'rise', a)
        await swipe(x + 60, y, x - 110, y, 14, 12, 120)
        a = await now()
        ok('a long swipe passes several', a['sel'] in (2, 3), a)
        # take hold of a piece and carry it round
        import math

        async def carry(a0, a1):
            at = lambda t: (a['x'] + math.cos(t) * a['R'], a['y'] + math.sin(t) * a['R'])
            await send('touchStart', {1: at(a0)})
            for k in range(1, 15):
                await send('touchMove', {1: at(a0 + (a1 - a0) * k / 14)})
                await pg.wait_for_timeout(12)
            await pg.wait_for_timeout(80)
            await send('touchEnd', {})
            await pg.wait_for_timeout(420)

        step = 2 * math.pi / a['n']
        await carry(-math.pi / 2 + step, -math.pi / 2)
        d = await now()
        await carry(-math.pi / 2, -math.pi / 2 + 2 * step)
        e = await now()
        ok('a piece goes round with your finger', d['sel'] == (a['sel'] + 1) % a['n'] and e['sel'] == (d['sel'] - 2) % a['n'], [a, d, e])
        await ev('afterbloom.ui.ring.change(1)')
        await pg.wait_for_timeout(420)
        await bead(3)
        a = await now()
        await bead(3)
        ok('a tap brings a piece to the top, another puts it on', a['id'] == 'silks' and await ev("afterbloom.state.outfit === 'silks' && afterbloom.ui.ring.on"), a)
        await bead(0)
        await pg.tap('#ring .btn.hot')
        await pg.wait_for_timeout(200)
        ok('so does the big button', await ev("afterbloom.state.outfit === 'coat' && afterbloom.ui.ring.on"))
        r = await ev("(() => { const r = document.querySelector('#ring .btn.hot').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
        await swipe(r[0] + 30, r[1], r[0] - 30, r[1])
        a = await now()
        ok('a swipe over the panel turns it and presses nothing', bool(a) and a['sel'] == 1 and await ev("afterbloom.state.outfit === 'coat'"), a)
        await pg.touchscreen.tap(a['x'], a['y'])
        await pg.wait_for_timeout(300)
        ok('a tap beside the pieces closes it', await ev("!afterbloom.ui.ring.on && afterbloom.mode === 'play' && afterbloom.input.on"))
        await pg.tap('#btnRing')
        await pg.wait_for_timeout(450)
        a = await now()
        await ev('afterbloom.ui.ring.change(-2)')
        await pg.wait_for_timeout(420)
        await bead(0)
        await pg.wait_for_timeout(500)
        ok('it remembers the ring, and the top piece drinks a tonic', a['at'] == 'outfits' and await ev("afterbloom.count('tonic') === 3 && afterbloom.hero.hp > 60 && !afterbloom.ui.ring.on"), a)
        await pg.keyboard.press('Tab')
        await pg.wait_for_timeout(420)
        a = await now()
        for key in ['ArrowRight', 'ArrowDown']:
            await pg.keyboard.down(key)
            await pg.wait_for_timeout(90)
            await pg.keyboard.up(key)
            await pg.wait_for_timeout(260)
            if key == 'ArrowRight':
                d = await now()
        e = await now()
        await pg.keyboard.press('Escape')
        await pg.wait_for_timeout(200)
        ok('stick and keys work it too', bool(a) and d['sel'] == 1 and e['at'] != a['at'] and not await now(), [a, d, e])
        ok('no errors', not pg.errors, pg.errors[:3])
        await b.close()


# ------------------------------------------------------------- breaking things
async def smash(p, url):
    b, c, pg = await open_game(p, url)
    await pg.add_script_tag(path=str(ROOT / 'tests/smash.js'))
    await pg.evaluate('afterbloom.draw = () => {}')
    for what, r in (await pg.evaluate('smashTest()')).items():
        check(what, r is True, '' if r is True else r)
    check('no errors while breaking things', not pg.errors, pg.errors[:3] or '')
    await b.close()


# ------------------------------------------------------------- copies of the save
async def copies(p, url):
    b, c, pg = await open_game(p, url)
    await pg.evaluate("delete Navigator.prototype.share, robot.place('reach', 32, 73), afterbloom.state.chips = 321, afterbloom.save(), afterbloom.ui.sheet.open('copy')")
    async with pg.expect_download() as d:
        await pg.tap('text=Save a copy')
    path = Path(tempfile.mkdtemp()) / 'copy.json'
    await (await d.value).save_as(path)
    await pg.evaluate("robot.closeAll(), afterbloom.state.chips = 1, afterbloom.save(), afterbloom.ui.sheet.open('copy')")
    async with pg.expect_file_chooser() as fc:
        await pg.tap('text=Choose the file')
    await (await fc.value).set_files(path)
    await pg.wait_for_timeout(500)
    await pg.tap('#modal .btn:nth-of-type(1)')
    await pg.wait_for_timeout(400)
    check('a saved copy loads', await pg.evaluate('robot.step(2), afterbloom.state.chips') == 321)
    await b.close()


# ------------------------------------------------------------- every shape of phone
async def sizes(p, url):
    SHOTS.mkdir(exist_ok=True)
    for name, w, h, left in [('phone', 390, 844, False), ('small', 375, 667, False), ('sideways', 844, 390, False), ('left', 390, 844, True)]:
        b, c, pg = await open_game(p, url, w, h, scale=2)
        await pg.evaluate(f"afterbloom.set('lefty', {str(left).lower()}), robot.place('reach', 82, 42), robot.step(4), afterbloom.draw()")
        out = await pg.evaluate("""() => {
          const out = [];
          for (const b of document.querySelectorAll('#hud button')) {
            const r = b.getBoundingClientRect();
            if (!r.width) continue;
            if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(b.id + ' is off the screen');
            if (r.width < 43.5 || r.height < 43.5) out.push(b.id + ' is too small');
          }
          return out;
        }""")
        await pg.wait_for_timeout(200)
        await pg.screenshot(path=SHOTS / f'{name}.png')
        await pg.evaluate("afterbloom.ui.pause()")
        await pg.wait_for_timeout(200)
        fits = await pg.evaluate("(() => { const r = document.querySelector('#modal .btn.hot').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()")
        check(f'layout: {name}', not out and fits, out or '')
        await b.close()


# ------------------------------------------------------------- is every button on the screen, whatever opens?
async def fits(p, url):
    for w, h in [(390, 844), (375, 667), (844, 390), (667, 375)]:
        b, c, pg = await open_game(p, url, w, h, user_agent=IPHONE, first=SILENT)
        await pg.add_script_tag(path=str(ROOT / 'tests/fits.js'))
        out = await pg.evaluate('robot.fits()')
        check(f'every pop-up, menu, talk, page and Focus target fits {w} x {h}', not out, out[:8] or '')
        await b.close()


# ------------------------------------------------------------- no signal, and a new version
async def offline(p, url):
    site = Path(tempfile.mkdtemp()) / 'site'
    shutil.copytree(ROOT, site, ignore=shutil.ignore_patterns('tests', 'tools'))
    home = serve(site)
    b, c, pg = await open_game(p, home, robot=False, query='')
    ev = pg.evaluate
    old = (await ev("document.querySelector('.credit').textContent")).split()[-1]
    await ev("caches.open('someone-elses-app-1')")
    await ev('navigator.serviceWorker.ready.then(() => 1)')
    await pg.wait_for_timeout(2500)
    await c.set_offline(True)
    await pg.reload()
    await ready(pg)
    check('opens with no signal', True)
    check('music plays with no signal', await ev("fetch('./assets/music/town.m4a').then((r) => r.status)") == 200)
    await c.set_offline(False)
    for f in ['js/config.js', 'sw.js']:
        t = (site / f).read_text()
        (site / f).write_text(t.replace(old, '9.9.9'))
    await ev('navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)')
    button = "[...document.querySelectorAll('#title .btn')].find((b) => b.textContent.includes('Update ready'))"
    await pg.wait_for_function(button, timeout=40000)
    check('a new version waits for your tap', old in await ev("document.querySelector('.credit').textContent"))
    await pg.tap('#title .btn:has-text("Update ready")')
    await pg.wait_for_timeout(1500)
    await ready(pg)
    check('and starts after it', '9.9.9' in await ev("document.querySelector('.credit').textContent"))
    names = await ev('caches.keys()')
    check('other apps keep their files', 'someone-elses-app-1' in names and len(names) == 2, names)
    await b.close()


# ------------------------------------------------------------- is it fair?
async def fights(p, url):
    b, c, pg = await open_game(p, url)
    await pg.add_script_tag(path=str(ROOT / 'tests/fights.js'))
    for hard in ['gentle', 'normal', 'fierce']:
        rows = await pg.evaluate(f"robot.fairness('{hard}')")
        print(f'      {hard}: how often each player wins, and what it costs')
        for r in rows:
            print(f"      {r['fight']:24}" + ''.join(f"{q['who']}: {q['won']}/{q['of']} in {q['sec']:.0f}s   " for q in r['players']))
        if hard == 'normal':
            boss = rows[-1]['players']
            check('someone who never dodges is in trouble with the Warden', boss[-1]['won'] < boss[-1]['of'] * 0.7)
            check('someone who dodges most of it wins', boss[0]['won'] >= boss[0]['of'] * 0.7)
    await b.close()


ALL = [reach, camera, moves, words, smash, hands, routes, stair, lose, touch, ring, copies, sizes, fits, offline, fights]


async def main():
    want = sys.argv[1:]
    url = serve(ROOT)
    async with async_playwright() as p:
        for part in ALL:
            if want and part.__name__ not in want:
                continue
            print(f'--- {part.__name__}')
            try:
                await part(p, url)
            except Exception as e:
                check(part.__name__, False, str(e)[:400])
    print('\nAll good.' if not bad else f'\n{len(bad)} wrong: ' + '; '.join(bad))
    sys.exit(1 if bad else 0)


asyncio.run(main())
