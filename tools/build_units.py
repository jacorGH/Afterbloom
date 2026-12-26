"""Packs the Duelyst characters and effects this game uses into one picture.

Run:  python3 tools/build_units.py <duelyst clone> 
Needs: pip install pillow

Every character gets a short name of its own here. The game only ever uses
the short name, so swapping a character is a one-line change in CAST.
"""
import json, plistlib, re, sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1]) / 'app/resources'
OUT = Path(__file__).resolve().parent.parent / 'assets/art'

FIGHT = ['breathing', 'idle', 'run', 'attack', 'hit', 'death']
WALK = ['breathing', 'idle', 'run']
STAND = ['breathing', 'idle']

# short name : (Duelyst sheet, animations to keep)
CAST = {
    # the player and the outfits
    'sleeper': ('neutral_hsuku', FIGHT),
    'plate': ('f1_friendsguard', FIGHT),
    'silks': ('f2_seenoevil', FIGHT),
    'machine': ('neutral_mechaz0rsuper', FIGHT + ['projectile']),
    # companions
    'toggle': ('neutral_z0r', FIGHT),
    'wolf': ('f6_spiritwolf', FIGHT),
    'helm': ('neutral_mechaz0rhelm', FIGHT),
    # Rustjacks
    'rust1': ('neutral_mercmelee1', FIGHT),
    'rust2': ('neutral_mercmelee2', FIGHT),
    'rust4': ('neutral_mercmelee4', FIGHT),
    'rustbow': ('neutral_mercranged1', FIGHT + ['projectile']),
    'oldsaw': ('neutral_contentiousbrute', FIGHT),
    # Sunward Order
    'knight': ('f1_melee', FIGHT),
    'archer': ('f1_ranged', FIGHT + ['projectile']),
    'squire': ('f1_silverguardsquire', FIGHT),
    'captain': ('f1_altgeneral', FIGHT),
    'sunpriest': ('neutral_mercsunseer', STAND),
    # things the Bloom left behind
    'glowmite': ('neutral_ion', FIGHT),
    'pale': ('neutral_ghoulie', FIGHT),
    'hound': ('neutral_shadow1', FIGHT),
    'hollow': ('neutral_shadow3', FIGHT),
    'crab': ('neutral_giantcrab', FIGHT),
    # Crown machines
    'sentry': ('neutral_golemsteel', FIGHT),
    'sentinel': ('neutral_golemstone', FIGHT),
    'cutter': ('neutral_metaltooth', FIGHT),
    'warden': ('neutral_ironclad', FIGHT),
    # people
    'lampkeeper': ('neutral_timekeeper', STAND),
    'tinker': ('neutral_artificer', STAND),
    'quarter': ('neutral_quartermastergauj', STAND),
    'innkeep': ('neutral_soboro', STAND),
    'owl': ('neutral_owlshadescholar', STAND),
    'kid': ('neutral_nip', WALK),
    'watch': ('neutral_primusshieldmaster', WALK),
    'broker': ('neutral_zenrui', STAND),
    'peddler': ('neutral_syvrel', WALK),
    'moonman': ('neutral_captainhankheart', WALK),
    'singer': ('neutral_mercmindwarper', STAND + ['attack']),
    'folk1': ('neutral_mercsightlessfarseer', WALK),
    'folk2': ('neutral_bloodstonealchemist', WALK),
    'folk3': ('neutral_merccaster1', WALK),
    'folk4': ('neutral_tribalcaster', WALK),
    # ---- the Lantern Stair: the Hand and its palace
    'footpad': ('f2_melee', FIGHT),
    'handblade': ('f2_synergyunit', FIGHT),
    'stars': ('f2_supekuta', FIGHT),
    'oni': ('f2_tank', FIGHT),
    'naginata': ('f2_onnabugeisha', FIGHT),
    'palaceguard': ('f2_mech', FIGHT),
    'shade': ('f2_deathphantom', FIGHT),
    'cat': ('f2_onyxjaguar', FIGHT),
    'cinnabar': ('f2_general', FIGHT),
    'cinnabar2': ('f2_tier2general', FIGHT),
    'panda': ('f2_pandabear', FIGHT),
    'wing': ('neutral_mechaz0rwing', FIGHT),
    'kiri': ('neutral_mercdaggerkiri', FIGHT),
    # ---- the people who live there
    'ochre': ('f2_eternitypainter', STAND),
    'tansy': ('f2_twilightfox', WALK),
    'ladle': ('f2_kindling', STAND),
    'pip': ('f2_panddo', WALK),
    'frog': ('neutral_goldenmantella', STAND),
    'pledge': ('f2_ace', STAND),
    'monkey': ('neutral_zukong', STAND),
    'koi': ('neutral_koi', STAND),
    'seven': ('f2_paperdropper', STAND),
    'guest1': ('neutral_chloroara', STAND),
    'guest2': ('neutral_gambler', STAND),
    'guest3': ('neutral_mrgoldmclover', WALK),
    'guest4': ('neutral_ladylocke', WALK),
    'guest5': ('neutral_highhand', STAND),
    'juggler': ('neutral_partyelf', STAND),
    'soboro': ('neutral_soboro', STAND),
    # small wildlife
    'critter1': ('neutral_critterc', WALK),
    'critter2': ('neutral_critterd', WALK),
}

# short name : Duelyst effect sheet
FX = {
    'hit': 'fx_impact',
    'hitblue': 'fx_impactblue',
    'hitred': 'fx_impactred',
    'cross': 'fx_crossslash',
    'claw': 'fx_clawslash',
    'pop': 'fx_explosionorangesmoke',
    'boom': 'fx_blood_explosion',
    'heal': 'fx_heal',
    'buff': 'fx_buff',
    'puff': 'fx_smoke2',
    'smoke': 'fx_smoke',
    'spark': 'fx_collisionsparkred',
    'zap': 'fx_explosionblueelectrical',
    'fireslash': 'fx_fireslash',
    'pillar': 'fx_f1_lionheartblessing',
    'plasma': 'fx_blueplasma_vertical',
    'blink': 'fx_f2_teleport',
    'purple': 'fx_explosionpurplesmoke',
    # the Words of the Crown
    'tornado': 'fx_tornadoswirl',
    'vortex': 'fx_vortexswirl',
    'frozen': 'fx_frozen',
    'dragonseal': 'fx_f2_mistdragonseal',
    'eclipse': 'fx_f2_heavenseclipse',
    'tremor': 'fx_f5_tremor',
    'whiteboom': 'fx_whiteexplosion',
}
SHEET = (4096, 3072)


def nums(text):
    return [int(float(x)) for x in re.findall(r'-?\d+\.?\d*', text)]


def sheet_frames(folder, name):
    """Returns {animation: [full-size frames]} with every frame back on its original canvas."""
    data = plistlib.load(open(SRC / folder / f'{name}.plist', 'rb'))['frames']
    image = Image.open(SRC / folder / f'{name}.png').convert('RGBA')
    out = {}
    for key in sorted(data):
        found = re.fullmatch(r'(.+?)_?(\d+)\.png', key)
        if not found:
            continue
        anim = found[1]
        if anim.startswith(name):
            anim = anim[len(name):].strip('_')
        x, y, w, h = nums(data[key]['frame'])
        if data[key].get('rotated'):
            frame = image.crop((x, y, x + h, y + w)).rotate(90, expand=True)
        else:
            frame = image.crop((x, y, x + w, y + h))
        sw, sh = nums(data[key]['sourceSize'])
        ox, oy = nums(data[key]['offset'])
        full = Image.new('RGBA', (sw, sh))
        full.paste(frame, ((sw - w) // 2 + ox, (sh - h) // 2 - oy))
        out.setdefault(anim, []).append(full)
    return out


def solid_box(image):
    return image.getchannel('A').point(lambda a: 255 if a > 160 else 0).getbbox()


def feet(frames):
    """Finds where a character stands: the middle of the feet and the ground line."""
    boxes = [b for b in map(solid_box, frames) if b]
    ground = max(b[3] for b in boxes)
    xs = []
    for f in frames:
        alpha = f.getchannel('A')
        for y in range(ground - 5, ground):
            row = [x for x in range(f.width) if alpha.getpixel((x, y)) > 160]
            if row:
                xs.append((min(row) + max(row)) / 2)
    xs.sort()
    return round(xs[len(xs) // 2]) if xs else frames[0].width // 2, ground


pieces = []   # [image, ox, oy] : trimmed picture and where it sits next to the anchor
lookup = {}
units = {}


def add_piece(full, ax, ay):
    box = full.getbbox()
    if not box:
        return -1
    cut = full.crop(box)
    key = (cut.size, cut.tobytes(), box[0] - ax, box[1] - ay)
    if key not in lookup:
        lookup[key] = len(pieces)
        pieces.append([cut, box[0] - ax, box[1] - ay])
    return lookup[key]


for short, (sheet, keep) in CAST.items():
    anims = sheet_frames('units', sheet)
    rest = anims.get('breathing') or anims['idle']
    ax, ay = feet(rest)
    box = solid_box(rest[0])
    entry = {'h': ay - box[1], 'w': box[2] - box[0], 'l': box[0] - ax, 'a': {}}
    for anim in keep:
        if anim in anims:
            entry['a'][anim] = [add_piece(f, ax, ay) for f in anims[anim]]
    units[short] = entry

effects = {}
for short, sheet in FX.items():
    frames = [f for group in sheet_frames('fx', sheet).values() for f in group]
    w, h = frames[0].size
    effects[short] = [add_piece(f, w // 2, h // 2) for f in frames]

# pack: tallest first, left to right in rows
order = sorted(range(len(pieces)), key=lambda i: (-pieces[i][0].height, -pieces[i][0].width))
page = Image.new('RGBA', SHEET)
x = y = 1
row = 0
rects = [None] * len(pieces)
for i in order:
    cut, ox, oy = pieces[i]
    if x + cut.width + 1 > SHEET[0]:
        x = 1
        y += row + 2
        row = 0
    assert y + cut.height < SHEET[1], 'sheet is full'
    page.paste(cut, (x, y))
    rects[i] = [x, y, cut.width, cut.height, ox, oy]
    x += cut.width + 2
    row = max(row, cut.height)
print('pieces', len(pieces), 'used rows', y + row, 'of', SHEET[1])
page.save(OUT / 'units.webp', lossless=True, quality=100, method=6, exact=False)
json.dump({'size': SHEET, 'frames': rects, 'units': units, 'fx': effects},
          open(OUT / 'units.json', 'w'), separators=(',', ':'))
for p in ('units.webp', 'units.json'):
    print(p, (OUT / p).stat().st_size // 1024, 'KB')
