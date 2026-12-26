"""Makes assets/music/*.m4a (seamless loops) and assets/sfx/sfx.m4a (every effect in one file).

Run:  python3 tools/build_sound.py <duelyst clone> [effects]
With the word effects at the end, the music that's already there is kept.
Needs ffmpeg and numpy. Music and most effects are Duelyst's (CC0). The small
ones (pistol, steps, clicks, robot chirps) are made here with plain math.
"""
import json
import math
import subprocess
import sys
from pathlib import Path
import numpy as np

SRC = Path(sys.argv[1]) / 'app/resources'
OUT = Path(__file__).resolve().parent.parent / 'assets'
SR = 32000

# name : (file, look for the loop start after, loop length between, target loudness)
MUSIC = {
    'title': ('mainmenu_v2c_looping', 0.0, (80, 96.5), -17),
    'intro': ('music_ageofdisjunction', 0.0, (95, 125), -18),
    'shelter': ('music_codex', 5.4, (49, 56), -23),
    'reach': ('music_battlemap_bluemonolith', 0.0, (85, 125), -18),
    'town': ('music_collection', 49.0, (58, 60), -20),
    'fight': ('music_battlemap02', 54.5, (48, 82), -17),
    'court': ('music_battlemap_vanar', 55.0, (85, 88), -21),
    'boss': ('music_battlemap_firesofvictory', 26.8, (110, 113), -16),
    'stair': ('music_mainmenu_songhai', 0.0, (60, 125), -20),
    'house': ('music_battlemap_songhai', 0.0, (80, 125), -21),
    'mask': ('music_battlemap_risensun2', 0.0, (80, 125), -16),
}

# name : (file, longest it may be in seconds, loudness)
SFX = {
    'swing1': ('sfx_f2melee_attack_swing_1', 0.5, -21), 'swing2': ('sfx_f2melee_attack_swing_2', 0.5, -21),
    'swing3': ('sfx_f2melee_attack_swing_3', 0.6, -20),
    'cut1': ('sfx_f2melee_attack_impact_1', 0.6, -17), 'cut2': ('sfx_f2melee_attack_impact_2', 0.6, -17),
    'cut3': ('sfx_f2melee_attack_impact_3', 0.7, -16),
    'hurt1': ('sfx_unit_physical_1', 0.6, -17), 'hurt2': ('sfx_unit_physical_2', 0.6, -17), 'hurt3': ('sfx_unit_physical_3', 0.6, -17),
    'rust_swing': ('sfx_neutral_crossbones_attack_swing', 0.6, -21), 'rust_hit': ('sfx_neutral_crossbones_hit', 0.6, -19),
    'rust_death': ('sfx_neutral_crossbones_death', 1.2, -18),
    'beast_swing': ('sfx_neutral_beastphasehound_attack_swing', 0.7, -20), 'beast_hit': ('sfx_neutral_beastphasehound_hit', 0.6, -19),
    'beast_death': ('sfx_neutral_beastphasehound_death', 1.2, -18),
    'mite_swing': ('sfx_f6_icebeetle_attack_swing', 0.7, -20), 'mite_hit': ('sfx_f6_icebeetle_hit', 0.6, -19),
    'mite_death': ('sfx_f6_icebeetle_death', 1.1, -18),
    'crab_swing': ('sfx_neutral_bluetipscorpion_attack_swing', 0.8, -20), 'crab_hit': ('sfx_neutral_bluetipscorpion_hit', 0.6, -19),
    'crab_death': ('sfx_neutral_bluetipscorpion_death', 1.3, -18),
    'pale_swing': ('sfx_neutral_reaperninemoons_attack_swing', 0.9, -20), 'pale_hit': ('sfx_neutral_reaperninemoons_hit', 0.7, -19),
    'pale_death': ('sfx_neutral_reaperninemoons_death', 1.6, -18),
    'hollow_swing': ('sfx_neutral_darkharbinger_attack_swing', 0.8, -20), 'hollow_hit': ('sfx_neutral_darkharbinger_hit', 0.6, -19),
    'hollow_death': ('sfx_neutral_darkharbinger_death', 1.3, -18),
    'golem_swing': ('sfx_neutral_stormmetalgolem_attack_swing', 0.9, -19), 'golem_hit': ('sfx_neutral_stormmetalgolem_hit', 0.6, -18),
    'golem_death': ('sfx_neutral_stormmetalgolem_death', 1.5, -17),
    'cutter_swing': ('sfx_neutral_swordmechaz0r_attack_swing', 0.8, -19), 'cutter_hit': ('sfx_neutral_swordmechaz0r_hit', 0.6, -18),
    'cutter_death': ('sfx_neutral_swordmechaz0r_death', 1.4, -17),
    'order_swing': ('sfx_f1_silverguardsquire_attack_swing', 0.7, -20), 'order_hit': ('sfx_f1_silverguardsquire_hit', 0.6, -19),
    'order_death': ('sfx_f1_silverguardsquire_death', 1.3, -18),
    'archer_shot': ('sfx_neutral_arakiheadhunter_attack_swing', 0.8, -19),
    'captain_swing': ('sfx_f1_elyxstormblade_attack_swing', 0.9, -18), 'captain_hit': ('sfx_f1_elyxstormblade_hit', 0.6, -18),
    'captain_death': ('sfx_f1_elyxstormblade_death', 1.6, -17),
    'warden_swing': ('sfx_f1_ironcliffeguardian_attack_swing', 1.2, -17), 'warden_hit': ('sfx_f1_ironcliffeguardian_hit', 0.7, -18),
    'warden_slam': ('sfx_f1_ironcliffeguardian_attack_impact', 1.2, -14), 'warden_death': ('sfx_f1_ironcliffeguardian_death', 2.4, -15),
    'wolf_swing': ('sfx_f6_ghostwolf_attack_swing', 0.8, -20), 'wolf_hit': ('sfx_f6_ghostwolf_hit', 0.6, -19),
    'saw_swing': ('sfx_neutral_makantorwarbeast_attack_swing', 1.0, -18), 'saw_death': ('sfx_neutral_makantorwarbeast_death', 1.8, -17),
    'blast': ('sfx_neutral_rook_attack_impact', 1.3, -15), 'boom': ('sfx_ui_explosion', 1.6, -14),
    'heal': ('sfx_spell_heal', 1.5, -18), 'levelup': ('sfx_spell_lionheartblessing', 2.4, -16),
    'focusin': ('sfx_spell_innerfocus', 1.3, -18), 'focusout': ('sfx_spell_voidwalk', 1.0, -20),
    'zap': ('sfx_spell_ghostlightning', 1.0, -18), 'blink': ('sfx_spell_mistdragonseal', 1.0, -19),
    'quest': ('sfx_ui_yourturn', 1.8, -17), 'questdone': ('sfx_victory_reward', 3.0, -16),
    'reveal': ('sfx_summonlegendary', 3.6, -15), 'coregrab': ('sfx_spell_sunbloom', 2.4, -16),
    'wake': ('sfx_neutral_wingsmechaz0r_attack_swing', 1.6, -17), 'equip': ('sfx_artifact_equip01', 1.1, -19),
    'ui_select': ('sfx_ui_select', 0.4, -24), 'ui_open': ('sfx_ui_modalwindow_swoosh_enter', 0.7, -25),
    'ui_close': ('sfx_ui_modalwindow_swoosh_exit', 0.7, -25), 'ui_tab': ('sfx_ui_tab_in', 0.5, -25),
    'ui_error': ('sfx_ui_error', 0.6, -23), 'ui_page': ('sfx_ui_nextpage', 0.7, -23), 'gold': ('sfx_gold_reward_1', 1.0, -20),
    'mana': ('sfx_tile_mana', 1.0, -20),
    'hand_swing': ('sfx_f2_kaidoassassin_attack_swing', 0.7, -20), 'hand_hit': ('sfx_f2_kaidoassassin_hit', 0.6, -19),
    'hand_death': ('sfx_f2_kaidoassassin_death', 1.2, -18),
    'cinnabar_swing': ('sfx_f2general_attack_swing', 0.9, -18), 'cinnabar_hit': ('sfx_f2general_hit_1', 0.6, -18),
    'cinnabar_death': ('sfx_f2general_death', 2.0, -16),
}


def load(path, channels, rate):
    cmd = ['ffmpeg', '-v', 'error', '-i', str(path), '-ac', str(channels), '-ar', str(rate), '-f', 'f32le', '-']
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).copy()
    return a.reshape(-1, channels)


def save(path, a, rate, bitrate):
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ac', str(a.shape[1]), '-ar', str(rate), '-i', '-',
           '-c:a', 'aac', '-b:a', bitrate, '-movflags', '+faststart', str(path)]
    subprocess.run(cmd, input=a.astype(np.float32).tobytes(), check=True)


def db(x):
    return 20 * math.log10(max(1e-9, x))


# ------------------------------------------------------------------ music
def features(mono, rate, hop):
    win = 4096
    frames = np.lib.stride_tricks.sliding_window_view(mono, win)[::hop] * np.hanning(win)
    mag = np.abs(np.fft.rfft(frames, axis=1))
    edges = np.geomspace(60, rate / 2.2, 41)
    f = np.fft.rfftfreq(win, 1 / rate)
    bands = np.stack([mag[:, (f >= a) & (f < b)].sum(1) for a, b in zip(edges, edges[1:])], 1)
    bands = np.log1p(bands)
    return (bands - bands.mean(0)) / (bands.std(0) + 1e-6)


def make_loop(name, file, after, span, loud):
    rate = 32000
    a = load(SRC / 'music' / f'{file}.m4a', 2, rate)
    mono = a.mean(1)
    hop = 800
    ft = features(mono, rate, hop)
    sec = rate / hop
    look = int(1.6 * sec)
    best = (1e9, 0, 0)
    last = len(ft) - look - 2
    for s in range(int(after * sec), max(int(after * sec) + 1, int(min(after + (3 if span[1] - span[0] < 9 else 45), len(a) / rate - span[0] - 3) * sec)), 2):
        lo, hi = s + int(span[0] * sec), min(last, s + int(span[1] * sec))
        if hi <= lo:
            continue
        ref = ft[s:s + look]
        ends = np.arange(lo, hi, 1)
        idx = ends[:, None] + np.arange(look)[None]
        d = ((ft[idx] - ref[None]) ** 2).mean((1, 2))
        k = int(np.argmin(d))
        if d[k] < best[0]:
            best = (float(d[k]), s, int(ends[k]))
    score, s, e = best
    s, e = s * hop, e * hop
    # line the two ends up to the sample
    n = 6000
    ref = mono[s:s + n]
    area = mono[e - 900:e + 900 + n]
    corr = np.correlate(area, ref, 'valid')
    e += int(np.argmax(corr)) - 900
    length = e - s
    fade = int(0.9 * rate)
    loop = a[s:e].copy()
    t = np.linspace(0, 1, fade)[:, None]
    tail = a[e:e + fade]
    m = min(len(tail), fade)
    loop[:m] = a[s:s + m] * np.sin(t[:m] * math.pi / 2) + tail[:m] * np.cos(t[:m] * math.pi / 2) if m else loop[:m]
    rms = math.sqrt(float((loop ** 2).mean()))
    loop *= 10 ** ((loud - db(rms)) / 20)
    peak = float(np.abs(loop).max())
    if peak > 0.94:
        loop = np.tanh(loop / 0.94 * 1.1) * 0.86
    # a little of the loop before and after, so any stretch of the right length is seamless
    pre, post = int(0.1 * rate), int(0.4 * rate)
    whole = np.concatenate([loop[-pre:], loop, loop[:post]])
    save(OUT / 'music' / f'{name}.m4a', whole, rate, '72k')
    kb = (OUT / 'music' / f'{name}.m4a').stat().st_size // 1024
    print(f'{name:8s} {length / rate:6.1f}s from {s / rate:5.1f}s  seam {score:.3f}  rms {db(rms):.1f}->{loud}  {kb} KB')
    return round(length / rate, 5)


# ------------------------------------------------------------------ small sounds made with math
def tone(freq, dur, kind='sine', a=0.004, d=None):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.interp(t, np.linspace(0, dur, len(freq)), freq) if isinstance(freq, (list, tuple)) else np.full(n, freq)
    ph = np.cumsum(f) / SR * 2 * math.pi
    w = {'sine': np.sin(ph), 'square': np.sign(np.sin(ph)) * 0.6, 'tri': 2 / math.pi * np.arcsin(np.sin(ph)),
         'saw': 2 * ((ph / (2 * math.pi)) % 1) - 1}[kind]
    env = np.minimum(1, t / a) * np.exp(-t / (d or dur / 4))
    return w * env


def noise(dur, lo, hi, d=None, a=0.002, seed=1):
    n = int(dur * SR)
    x = np.random.RandomState(seed).randn(n)
    sp = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    sp *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4)
    x = np.fft.irfft(sp, n)
    x /= np.abs(x).max() + 1e-9
    t = np.arange(n) / SR
    return x * np.minimum(1, t / a) * np.exp(-t / (d or dur / 4))


def lay(*parts):
    n = max(int(at * SR) + len(p) for at, p, _ in parts)
    out = np.zeros(n)
    for at, p, g in parts:
        i = int(at * SR)
        out[i:i + len(p)] += p * g
    return out


def voice(vowels, dur, base=86, breath=0.12, seed=40):
    """The Crown speaks: three deep voices, each vowel shaped by the hollow of a mouth."""
    F = {'a': (730, 1090, 2440), 'o': (460, 800, 2400), 'u': (320, 800, 2240), 'i': (290, 2150, 2900), 'e': (520, 1800, 2500), 'sh': (2600, 3800, 5200)}
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    src = np.zeros(n)
    for k, (cents, lag) in enumerate(((0, 0), (-9, 0.013), (702, 0.02), (-1200, 0.0))):
        f = base * 2 ** (cents / 1200) * (1 + 0.004 * np.sin(2 * math.pi * 5.1 * t + k)) * np.interp(t, [0, dur * 0.2, dur], [0.94, 1, 0.97])
        ph = np.cumsum(f) / SR
        src += (2 * (ph % 1) - 1) * (0.5 if cents > 0 else 1)
    src += np.random.RandomState(seed).randn(n) * breath * 4
    win, hop = 2048, 512
    w = np.hanning(win)
    pad = np.concatenate([np.zeros(win), src, np.zeros(win)])
    acc = np.zeros(len(pad))
    freq = np.fft.rfftfreq(win, 1 / SR)
    for s in range(0, len(pad) - win, hop):
        pos = max(0, min(0.9999, (s - win / 2) / n)) * (len(vowels) - 1) if len(vowels) > 1 else 0
        i = int(pos)
        a, b = F[vowels[i]], F[vowels[min(i + 1, len(vowels) - 1)]]
        gain = np.zeros(len(freq)) + 0.02
        for j, amp in enumerate((1, 0.62, 0.3)):
            c = a[j] + (b[j] - a[j]) * (pos - i)
            bw = 90 + c * 0.07
            gain += amp / (1 + ((freq - c) / bw) ** 2)
        acc[s:s + win] += np.fft.irfft(np.fft.rfft(pad[s:s + win] * w) * gain, win) * w
    out = acc[win:win + n]
    out *= np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / (dur * 0.45))
    out /= np.abs(out).max() + 1e-9
    # a big empty room around it
    wet = np.zeros(n + int(0.9 * SR))
    wet[:n] = out
    rnd = np.random.RandomState(7)
    for _ in range(26):
        d = int(rnd.uniform(0.03, 0.8) * SR)
        g = 0.34 * math.exp(-d / SR * 3.4) * rnd.choice([-1, 1])
        wet[d:d + n] += out[:len(wet) - d][:n] * g if d + n <= len(wet) else np.pad(out[:len(wet) - d], (0, 0)) * g
    return wet


# ------------------------------------------------------------------ things breaking
def crack_wood(seed, size=1.0):
    """A crate gives way: a run of splitting, the hollow box behind it, then planks coming down."""
    r = np.random.RandomState(seed)
    parts = [(0, tone([140, 64], 0.2, 'sine', 0.001, 0.05), 0.9)]
    at = 0
    for i in range(6):
        parts.append((at, noise(0.12, 240 / size, 4200, 0.014 + r.rand() * 0.02, 0.0008, seed * 10 + i), 1 - i * 0.12))
        at += r.uniform(0.007, 0.024)
    for f in (176, 288, 431, 702, 1130):
        f *= r.uniform(0.93, 1.09) / size
        parts.append((0, tone([f * 1.07, f], 0.24, 'sine', 0.001, 0.03 + 7 / f), 0.42))
    for i in range(7):
        t = 0.1 + r.rand() * 0.46
        f = r.uniform(300, 860)
        plank = lay((0, noise(0.05, 280, 3000, 0.008, 0.0006, seed * 20 + i), 0.9), (0, tone(f, 0.09, 'sine', 0.0008, 0.016), 0.7), (0, tone(f * 2.31, 0.06, 'sine', 0.0008, 0.009), 0.35))
        parts.append((t, plank, 0.62 * (1 - t)))
    return lay(*parts)


def crack_pot(seed, pitch=1.0):
    """Fired clay: a sharp high burst, then shards skipping over the floor."""
    r = np.random.RandomState(seed)
    parts = [(0, noise(0.16, 900 * pitch, 9000, 0.022, 0.0006, seed), 1), (0, tone([420 * pitch, 210 * pitch], 0.12, 'tri', 0.0008, 0.03), 0.6)]
    for i in range(12):
        t = (r.rand() ** 1.6) * 0.42
        f = r.uniform(1500, 4300) * pitch
        shard = lay((0, tone(f, 0.12, 'sine', 0.0006, 0.018 + r.rand() * 0.02), 1), (0, tone(f * 1.52, 0.08, 'sine', 0.0006, 0.012), 0.5), (0, noise(0.03, 2500, 10000, 0.004, 0.0005, seed * 9 + i), 0.7))
        parts.append((t, shard, 0.5 * (1 - t * 1.6)))
    return lay(*parts)


def crack_stone(seed):
    r = np.random.RandomState(seed)
    parts = [(0, tone([105, 38], 0.4, 'sine', 0.001, 0.1), 1.1), (0, noise(0.5, 70, 1500, 0.09, 0.001, seed), 1), (0, noise(0.1, 900, 5200, 0.016, 0.0008, seed + 1), 0.55)]
    for i in range(10):
        t = 0.08 + r.rand() * 0.6
        parts.append((t, noise(0.09, 160, 1700, 0.018, 0.001, seed * 7 + i), 0.55 * (1 - t)))
    return lay(*parts)


def rip(seed):
    """Cloth, quickly."""
    r = np.random.RandomState(seed)
    parts, t = [], 0
    while t < 0.24:
        parts.append((t, noise(0.03, 900 + t * 5200, 7500, 0.007, 0.001, seed * 5 + len(parts)), 0.5 + r.rand() * 0.5))
        t += r.uniform(0.006, 0.013)
    return lay(*parts)


def made():
    return {
        'smashwood1': (crack_wood(61), -16), 'smashwood2': (crack_wood(62, 0.86), -16), 'smashwood3': (crack_wood(63, 1.18), -16),
        'smashpot1': (crack_pot(64), -17), 'smashpot2': (crack_pot(65, 1.16), -17),
        'smashstone': (crack_stone(66), -14), 'rip': (rip(67), -21),
        'snip1': (lay((0, noise(0.1, 2300, 9500, 0.018, 0.004, 68), 1), (0.028, noise(0.1, 1800, 8000, 0.024, 0.006, 69), 0.7)), -28),
        'snip2': (lay((0, noise(0.12, 1700, 8000, 0.022, 0.005, 70), 1), (0.034, noise(0.12, 2400, 9500, 0.026, 0.006, 71), 0.7)), -28),
        'knock': (lay((0, noise(0.08, 260, 3200, 0.012, 0.0008, 72), 0.9), (0, tone([262, 236], 0.14, 'sine', 0.001, 0.03), 0.8), (0, tone(498, 0.1, 'sine', 0.001, 0.018), 0.45)), -20),
        'fuse': (lay((0, noise(0.75, 3200, 11000, 0.6, 0.02, 73), 0.55), *[(i * 0.052 + (i * 37 % 7) * 0.004, noise(0.02, 2500, 10000, 0.003, 0.0004, 74 + i), 1) for i in range(12)]), -24),
        'word_rise': (lay((0, voice(['a', 'i', 'i'], 0.95, 92), 1), (0, noise(0.9, 300, 2600, 0.4, 0.2, 31), 0.4)), -14),
        'word_hold': (lay((0, voice(['o', 'o', 'u'], 1.1, 74), 1), (0.1, tone([1900, 2600, 2100], 0.9, 'sine', 0.05, 0.4), 0.14), (0.16, noise(0.5, 3000, 9000, 0.12, 0.01, 32), 0.25)), -14),
        'word_come': (lay((0, voice(['u', 'a', 'u'], 0.75, 98), 1), (0, tone([900, 240], 0.4, 'saw', 0.02, 0.2), 0.12)), -15),
        'word_hush': (lay((0, voice(['a', 'sh', 'sh'], 1.2, 82, 0.5), 0.8), (0.12, noise(1.1, 1800, 7000, 0.5, 0.2, 33), 0.5)), -19),
        'word_break': (lay((0, voice(['e', 'a', 'e'], 0.8, 66), 1), (0, noise(0.7, 50, 900, 0.16, 0.002, 34), 1), (0, tone([110, 34], 0.7, 'sine', 0.002, 0.2), 0.9)), -13),
        'shatter': (lay(*[(i * 0.021, tone(2100 + (i * 733 % 2900), 0.2, 'tri', 0.001, 0.035), 0.5) for i in range(9)], (0, noise(0.3, 2500, 9000, 0.05, 0.001, 35), 0.9)), -19),
        'shot': (lay((0, noise(0.22, 300, 7000, 0.035), 1), (0, tone([1900, 420, 160], 0.24, 'tri', 0.001, 0.06), 0.9),
                     (0.01, tone([3200, 900], 0.12, 'sine', 0.001, 0.03), 0.4)), -16),
        'shotheavy': (lay((0, noise(0.4, 90, 4200, 0.07), 1), (0, tone([900, 160, 60], 0.45, 'tri', 0.001, 0.12), 1.1)), -14),
        'dodge': (noise(0.26, 500, 2600, 0.09, 0.05, 3), -24),
        'step1': (noise(0.09, 120, 1100, 0.018, 0.002, 4), -31), 'step2': (noise(0.09, 150, 1300, 0.016, 0.002, 5), -31),
        'steel1': (lay((0, noise(0.1, 300, 2600, 0.016, 0.001, 6), 1), (0, tone(520, 0.12, 'sine', 0.001, 0.03), 0.3)), -30),
        'steel2': (lay((0, noise(0.1, 300, 2300, 0.016, 0.001, 7), 1), (0, tone(470, 0.12, 'sine', 0.001, 0.03), 0.3)), -30),
        'pick': (lay((0, tone(880, 0.09, 'tri', 0.002, 0.03), 0.7), (0.06, tone(1320, 0.16, 'tri', 0.002, 0.05), 0.7)), -22),
        'craft': (lay((0, noise(0.1, 700, 5200, 0.02), 1), (0, tone(1250, 0.3, 'tri', 0.001, 0.07), 0.6), (0.22, noise(0.1, 700, 5200, 0.02, seed=8), 1),
                      (0.22, tone(1400, 0.3, 'tri', 0.001, 0.07), 0.6), (0.44, noise(0.1, 700, 6000, 0.03, seed=9), 1),
                      (0.44, tone(1870, 0.5, 'tri', 0.001, 0.14), 0.7)), -18),
        'lock': (lay((0, noise(0.04, 900, 6000, 0.008), 1), (0.09, noise(0.05, 500, 4000, 0.012, seed=5), 1)), -22),
        'open': (lay((0, noise(0.3, 160, 1500, 0.09, 0.03, 11), 1), (0.05, tone([210, 330], 0.25, 'saw', 0.02, 0.08), 0.15)), -23),
        'doorslide': (lay((0, noise(0.9, 90, 900, 0.5, 0.05, 12), 1), (0, tone([70, 110, 90], 0.9, 'saw', 0.05, 0.6), 0.3),
                          (0.84, noise(0.3, 60, 700, 0.07, 0.001, 13), 1.6)), -17),
        'alert': (lay((0, tone([620, 940], 0.12, 'square', 0.002, 0.08), 0.6), (0.1, tone(1180, 0.32, 'square', 0.002, 0.1), 0.6)), -21),
        'spotted': (lay((0, tone(300, 0.2, 'square', 0.002, 0.08), 0.6), (0.12, tone(230, 0.4, 'square', 0.002, 0.14), 0.7)), -20),
        'chirp1': (lay((0, tone([900, 1500], 0.08, 'square', 0.003, 0.05), 0.5), (0.09, tone([1500, 1150], 0.1, 'square', 0.003, 0.05), 0.5)), -24),
        'chirp2': (lay((0, tone([1200, 800], 0.1, 'square', 0.003, 0.06), 0.5), (0.11, tone([800, 1700], 0.12, 'square', 0.003, 0.06), 0.5)), -24),
        'chirpsad': (tone([900, 700, 420], 0.4, 'square', 0.01, 0.22) * 0.5, -25),
        'blip': (tone(440, 0.05, 'tri', 0.004, 0.022), -27),
        'lure': (lay(*[(i * 0.16, tone(1560, 0.14, 'tri', 0.002, 0.05), 0.7) for i in range(5)]), -21),
        'empty': (noise(0.05, 1200, 6000, 0.01, 0.001, 14), -26),
        'thud': (lay((0, tone([120, 45], 0.3, 'sine', 0.002, 0.08), 1), (0, noise(0.1, 60, 600, 0.03, 0.001, 15), 0.6)), -17),
        'shield': (lay((0, tone(980, 0.35, 'tri', 0.001, 0.08), 0.7), (0, tone(1470, 0.3, 'sine', 0.001, 0.07), 0.5), (0, noise(0.06, 900, 6000, 0.01), 0.8)), -19),
        'terminal': (lay(*[(i * 0.045, tone(1500 + (i * 37 % 5) * 90, 0.03, 'square', 0.001, 0.01), 0.5) for i in range(6)]), -26),
        'jump': (lay((0, noise(0.16, 260, 1900, 0.05, 0.012, 21), 0.9), (0, tone([230, 430], 0.13, 'tri', 0.004, 0.05), 0.35)), -25),
        'boing': (lay((0, tone([150, 330, 250, 420], 0.42, 'tri', 0.003, 0.14), 1), (0, noise(0.08, 200, 1600, 0.02, 0.001, 22), 0.6)), -20),
        'splash': (lay((0, noise(0.6, 300, 3400, 0.13, 0.008, 23), 1), (0.05, noise(0.5, 700, 5200, 0.12, 0.05, 24), 0.5), (0, tone([170, 70], 0.2, 'sine', 0.003, 0.06), 0.5)), -20),
        'rotor': (lay(*[(i * 0.045, noise(0.045, 240, 1500, 0.02, 0.004, 25 + i % 3), 0.8) for i in range(9)],
                      (0, tone([92, 100, 96], 0.42, 'saw', 0.05, 0.4), 0.16)), -27),
        'splinter': (lay((0, tone(1318, 0.5, 'sine', 0.002, 0.14), 0.7), (0.06, tone(1976, 0.6, 'sine', 0.002, 0.18), 0.6), (0.13, tone(2637, 0.9, 'sine', 0.002, 0.26), 0.45),
                         (0, noise(0.05, 2500, 9000, 0.012, 0.001, 29), 0.25)), -21),
        'power': (lay((0, tone([60, 220, 440], 1.1, 'saw', 0.1, 0.8), 0.4), (0.7, tone(660, 0.6, 'tri', 0.01, 0.2), 0.5), (0.7, tone(990, 0.6, 'tri', 0.01, 0.2), 0.4)), -18),
        'powerdown': (tone([440, 200, 50], 1.0, 'saw', 0.02, 0.6) * 0.5, -19),
    }


def tidy(a, longest, loud):
    a = a.reshape(-1)
    env = np.abs(a)
    start = int(np.argmax(env > env.max() * 0.03))
    a = a[max(0, start - 60):]
    a = a[:int(longest * SR)].copy()
    env = np.convolve(np.abs(a), np.ones(400) / 400, 'same')
    alive = np.nonzero(env > env.max() * 0.012)[0]
    a = a[:min(len(a), alive[-1] + 800)] if len(alive) else a
    k = min(len(a) // 3, int(0.12 * SR))
    a[-k:] *= np.linspace(1, 0, k) ** 1.5
    w = int(0.08 * SR)
    p = np.convolve(a ** 2, np.ones(w) / w, 'same').max() if len(a) > w else (a ** 2).mean()
    a *= 10 ** ((loud - db(math.sqrt(p))) / 20)
    top = np.abs(a).max()
    return a * (0.89 / top) if top > 0.89 else a


def main():
    # effects: one long file, with a click near the start that tells the game how late its decoder runs
    gap = int(0.1 * SR)
    strip = [np.zeros(int(0.2 * SR)), np.r_[0.9, -0.9, 0.9, -0.9], np.zeros(int(0.3 * SR))]
    at = sum(map(len, strip))
    table = {}
    todo = [(n, load(SRC / 'sfx' / f'{f}.m4a', 1, SR), longest, loud) for n, (f, longest, loud) in SFX.items()]
    todo += [(n, a.astype(np.float32), 9, loud) for n, (a, loud) in made().items()]
    for name, a, longest, loud in todo:
        a = tidy(a, longest, loud)
        table[name] = [round(at / SR, 4), round(len(a) / SR, 4)]
        strip += [a, np.zeros(gap)]
        at += len(a) + gap
    save(OUT / 'sfx/sfx.m4a', np.concatenate(strip)[:, None], SR, '64k')
    print(len(table), 'effects', round(at / SR, 1), 's', (OUT / 'sfx/sfx.m4a').stat().st_size // 1024, 'KB')
    old = json.load(open(OUT / 'sfx/sound.json'))['music'] if 'effects' in sys.argv else {}
    loops = {n: old.get(n) or make_loop(n, *v) for n, v in MUSIC.items()}
    json.dump({'mark': 0.2, 'sfx': table, 'music': loops}, open(OUT / 'sfx/sound.json', 'w'), separators=(',', ':'))


main()
