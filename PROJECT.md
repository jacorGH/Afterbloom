# Afterbloom: project notes

Read this first in a new chat, then carry on. Version **0.4.0**, December 26, 2026.

## This project

- **Name and repository:** Afterbloom, repository `afterbloom`, meant for `https://jacorgh.github.io/afterbloom/` (the share picture in `index.html` uses that address, so change it there if it moves).
- **What it is:** a pocket open-world RPG. Fallout's junk, odds and choices meet The Elder Scrolls' "walk anywhere, get better at what you do", told with the public-domain characters of Duelyst.
- **Size:** two chapters, start to finish.
- **Should feel like:** Fallout (freeze time and pick a body part, scrap into weapons, talking your way out) and The Elder Scrolls (skills grow with use, waking as a prisoner, factions, readable books).
- **Modes:** solo, plus a Practice Yard on the title screen.
- **Look:** HD-2D. Pixel characters in a small 3D world, with Duelyst's paintings as sky and story pictures.
- **Store-bound:** not yet. The name would be `com.jacobcooper.afterbloom`.

Those two games are only named in this file. Never put them in the game or on a store page.

## Chapter One: Keep the Lamp Lit

1. **Shelter Nine.** Wake up, meet Toggle, build a pistol from junk, shoot out a door's eye with Focus, get past a sleeper who woke up wrong.
2. **The Reach.** Open country with the broken Crown over it. The town of Lowlight has two nights of light left.
3. **The Undercourt.** An old courthouse with the last core in it, and the Sunward Order camped outside.
   - **Talk:** win over Captain Vance (Talk 3), bring her Old Saw's tooth, or fool her in her own colors (Talk 2 in Order plate).
   - **Sneak:** the drain west of her wall, or steal the gate key from her white chest.
   - **Fight:** through the front.
   - **Climb:** up the cliff behind it and down the light shaft, which lands you past the Great Door.
4. **The Last Warden**, a judge who has waited 206 years to sentence you. Reason with it (Talk 4), show it your record drum, let Toggle at its panel (Tinker 4), or fight. Cutting Feed C ruins its second wind.
5. **The core** goes to the town, the Order or the Lacquer Hand. The Reach stays open and changes to match.

Side jobs: Old Saw, Pocket's wolf, the man from the Moon, The Verdict, and Helm, the first of five small machines that will one day make one big one. Two bricked-up hollows in the Reach and one behind Helm's vault open for BREAK or a firepot. The last one says who moved the other four machines.

## Chapter Two: Ask Me When It's Quiet

1. **A letter** falls out of the sky as soon as Chapter One is over (old saves get it too). It comes with a lantern that opens the western haze.
2. **The Lantern Stair.** The Lacquer Hand's city: five terraces up a mountain, every roof a road, lanterns on strings from top to bottom. Everybody wears a mask. Without one, shops won't serve you, but nobody stops you.
3. **The house with no lantern.** The fox Tansy says what happened: Seven, the judge who spoke for you for nine hours, has locked herself in the best room of Lord Cinnabar's house.
4. **The High House**, on the third Mask Night running. Four ways in:
   - **Front door:** a mask and an invitation (Inkwell, Old Pledge or the Counting House), or kick it in.
   - **Kitchens:** past the garden patrols.
   - **Water:** the channel under the bathhouse, up into the cellar.
   - **Roofs:** the shutters at the top, which go straight to Seven. COME slides the bolt, and so do Tinker 4 or a firepot.
5. **The door that listens** opens only when it hears nothing: say HUSH, shut the bellows in the cellar, or tell Cinnabar what his own door wants. Then stand still.
6. **Seven** says what the Crown was for, and then **Lord Cinnabar** settles it on the roof. He says the Words at you. Halfway through you remember the fifth.
7. **The Ledger of Names:** burn it, have Tansy read it out, or keep it. The Stair changes to match, and Seven is home to talk to.

Side jobs: Pip's Lunch Run over the roofs, Old Pledge's kettle, comb and leg, the blocked spring (a bath is 15 health for good), and Wing, the second machine, who gives you one more jump in mid-air.

What the story is heading for: the Crown was a lid, and something under it counts names. The five machines are the fingers of one hand that held it shut, and you built it. Seven thinks the next one is north, under the ice.

## What's done

- One renderer, seven places, 72 animated characters, 28 kinds of foe with every blow marked on the ground first.
- **The Words of the Crown.** RISE, HOLD, COME, HUSH and BREAK. One breath for all of them. Tap the word button to say one, hold it to pick another. Splinters make them stronger.
- **Nearly everything breaks.** Crates, barrels, pots, vases, tables, stools, benches, shelves, counters, fences, signs, sacks, banners and whole market stalls give way to a blade, a shot, a roll, a landing, a foe's swing or somebody thrown into them. Statues, pillars, columns, lamp posts, rocks and dead trees need something big: BREAK, a firepot, a long drop, or a boss. Red barrels fizz, then go off, and set off their neighbors. Lanterns can be shot down onto people. Blades mow the grass.
- What breaks makes a noise guards come to look at, sometimes has something in it, and gets remarks from whoever lives there. Smash things in front of your hosts at the High House and you're no longer a guest.
- **The ring** turns around you like the one in Quill and Bone: swipe left and right through its pieces, up and down through the rings (Satchel, Words, Outfits, Quests, Pages), or take hold of a piece and carry it round. The piece at the top is the one you use.
- Blade combos, pistol, dodge, sneaking with sight and sound, stabs from hiding, thrown firepots and clatterboxes.
- **Free movement.** Jump (hold for higher), climb anything, pull yourself over edges, run and fight on roofs, swim, dash in the air, glide under Toggle, ride warm air, bounce off tents, and drop on people blade first. Low fences are cleared just by running at them. A run turns into a sprint when nobody's after you.
- Foes follow: light ones jump up after you, heavy ones throw stones, and anyone can be knocked off an edge. Most blows can be jumped over.
- 64 splinters of the Crown in high places, hidden chests, Pocket's roof race, Pip's Lunch Run, and a timed ring run in the yard.
- Focus (foes, red barrels and hanging lanterns), 6 skills, 17 perks, 9 recipes, 5 outfits that are also disguises, 8 shops, 9 books, 13 quests, 45 characters to talk to, 4 friends who walk with you.
- Day and night (guards see a third less in the dark), resting, travel between fires you've rested at.
- Autosave, Save a copy, Load a copy, three difficulties you can change at any time.
- Touch, keyboard and gamepad. Upright, sideways, left-handed, button size and see-through.
- Works offline. New versions wait behind an "Update ready" button on the title and in the pause menu.

## Where to change things

| To change | Open |
|---|---|
| Version, camera, your speed and health, Focus, sneaking, difficulty, day length | `js/config.js` |
| Items, outfits, perks, recipes, shops, loot, foes' health and damage, body parts | `js/game/data.js` |
| What people say | `js/story/lowlight.js`, `road.js`, `shelter.js`, `court.js`, and `stair.js` for all of chapter two |
| Quests and where their markers point | `js/story/quests.js` |
| What choices do, the prologue and the endings | `js/story/story.js` |
| The maps | `js/world/places/` (houses, doors and furniture come from `js/world/kit.js`, lacquered halls, stairs and lantern strings from `js/world/city.js`) |
| How foes notice, walk and strike | `js/game/foes.js`, and `warden.js` and `cinnabar.js` for the bosses |
| What can be smashed, how hard it is, what flies out of it and what's inside | `js/world/brittle.js`, loot under `b_…` in `js/game/data.js` |
| How things break, red barrels, falling lanterns, grass, who minds and what they say | `js/game/smash.js` |
| Where the pots, barrels and benches stand | `clutter(w)` in each file of `js/world/places/` |
| What's on the ring | `js/ui/rings.js` |
| How the ring turns, swipes and is laid out | `js/ui/ring.js`, looks in `css/panels.css` |
| What each Word does | `js/game/words.js`, its breath and pictures in `WORDS` in `js/game/data.js` |
| The word button, and the moment you learn one | `js/ui/wheel.js` |
| Jump height, climbing, gliding and swimming speed | `MOVE` in `js/config.js` |
| How you get around | `js/game/legs.js` |
| Your blade, pistol, dodge and drop strike | `js/game/hero.js` |
| Ring runs: rings and medal times | `js/game/race.js` |
| How high things are, what you can stand on, who sees whom | `js/world/world.js` |
| First-time tips | `js/game/tips.js` |
| Colors, frames and buttons | `css/style.css`, `css/panels.css` |
| Light, water, haze and shadows | `js/engine/shaders.js`, and the time of day in `js/game/sky.js` |

**With every release:** change `VERSION` in `js/config.js`, then run `python3 tools/build_files.py`. It copies the version into `sw.js` and lists every file for offline play. A chat can do that; it can't be done from the phone. If only a file's contents changed, editing the version by hand in both `js/config.js` and `sw.js` is enough.

The art and sound are made by the scripts in `tools/` from a copy of the Duelyst repository. The finished files are already here, so those scripts are only needed to add characters or music.

## What I decided, and why

- **A new game, not a part of Pixelwright.** The renderer grew out of Quill and Bone's, which already suited pixel characters. Nothing in either of those games was changed.
- **New names for everyone.** Duelyst's art is free to use, but its name may still belong to somebody, so no Duelyst names, places or logos appear outside the credits.
- **Focus only for the door's eye.** Plain shots bounce off, so everybody learns the game's main idea in the first room that needs it.
- **Nothing is lost when you fall.** You wake at the last safe place with everything you had. The boss's safe place is right outside its door.
- **Nothing may simply stop you.** Jacob's rule. Every wall outdoors can be climbed, deep water can be swum, and every locked thing has at least two ways past: a skill, a key, a firepot, a talk, a fight, or going over the top. The edge of the map is haze you can walk into; it walks you back out.
- **A mask is manners, not a key.** It gets you served and invited. Nothing on the Stair needs one if you'd rather climb.
- **The High House forgets by morning.** The Order stays angry for good; the Hand doesn't, so one mistake at the party never closes a way in. Resting, or being knocked out, clears it.
- **Whose ground is whose.** A place lists its private ground in `w.closed`, each with a `faction`. `welcome()` in `js/game/game.js` says who's allowed. Guards warn once, then mean it.
- **Things that come and go.** Anything in a map can have `only`, `unless` or `hide` with the name of a flag. That's how people leave the party and how Seven gets home.
- **Heights.** Walls and round things have a top (`tops`, `block(..., h)`), roofs and platforms are `deck`s. A deck with `full` is solid underneath, `shut` is the lid of a room, `bounce` throws you back up. Leave out the top of a wall and nobody can climb it: only for indoor walls.
- **Breakable things are pieces.** Anything built inside `w.piece(kind, x, z, {...}, () => {...})` can be smashed: whatever that adds to the world (walls, roofs, lamps, pictures) is remembered and goes when it breaks. The furniture in `kit.js` and `city.js` does that already, and pictures listed under `STANDING` in `brittle.js` do it by themselves. Put new ones down inside `w.clutter(...)`, so nothing that grows has to move.
- **It all comes back.** Rest, leave, or be gone for a couple of minutes and people have tidied up. Nothing you need can be broken for good, and no quest needs a thing that breaks.
- **Barrels wait.** One you cut fizzes for half a second first, so you can be somewhere else. One you shoot goes off at once.
- **The ring follows Quill and Bone,** so both games feel the same under your thumb: a swipe left is the next piece, a swipe up is the next ring, a tap beside it closes it. New here: the ring moves with your finger, a long swipe passes several pieces, and you're moved into its middle when the phone is held sideways.
- **No fall damage and no climbing stamina.** They'd only punish people for exploring.
- **Legs** grow by moving, and each splinter helps them along.
- **You have to dodge the Warden, and Lord Cinnabar.** On Normal, someone who dodges most of their blows wins, and someone who never dodges usually loses. Lose to Cinnabar after BREAK comes back to you, and he starts the next round half beaten. Once a blow is on its way, only a hard hit (your third cut, a firepot) or a shot that dazes or weakens can stop it.
- **Important changes are saved at once,** before their animation plays, so closing the app never costs you a friend or a quest. Keep it that way when you add new ones.
- **The camera tips over hills.** It sits south of you, so a hill to the south would hide you or swallow the camera. `clearTilt` in `js/game/game.js` looks further down until the view is clear. Even so, keep southern edges low: the Reach ends in a lake, the yard in a fence.
- **Quiet on silent, until you ask.** An iPhone on silent also silences web games. The title offers "No sound? Tap here", which plays anyway from then on. It's under Settings too.
- **The name.** I found no game called exactly Afterbloom. There is one called Underbloom. Search again before a store release.

## Not tested

- It has been played on Jacob's iPhone up to 0.3.0. Not yet: swiping the ring with a real thumb, and how the phone keeps up when a dozen things break at once. Speed, heat and battery over a long session still need a look. The game lowers its own sharpness if pictures come slowly.
- Safari itself. All checks ran in Chrome at iPhone size.
- The sound by ear. Loudness was measured: music sits between -15 and -20 LUFS, and effects are level with one another.
- How the buttons feel under real thumbs, and the balance with a real person. The robot is quicker than people are.

## Checking it

`python3 tests/check.py` plays it in a hidden Chrome in about fifteen minutes: both chapters, nine ways through and all six endings, again while closing the game after every step, every Word, being hit in the middle of every move, the camera's view from every spot you can stand on, every way of moving, every way of breaking things, the ring by thumb, stick and key, a monkey that presses everything at random and must never get stuck, losing on purpose, saving and coming back, real touches, every button of every pop-up, menu, ring, talk and Focus target on four phone shapes, no signal, updating, and how often careful and careless players win. Each part can be run by name.

## What's next: from slice to full game

1. **Your verdict on the feel** of the ring, of breaking things, and of Lord Cinnabar: too hard, too easy or about right?
2. **Chapter Three: Under the Ice.** North, where the haze has frozen solid and there's a light underneath. The third machine.
3. **What Helm can do** that nobody else can, the way Toggle glides and Wing lifts.
4. **More to grow into:** weapons that change how you fight, armor to go with outfits, 10 more perks.
5. **A living Reach and Stair:** people with daily routines, and small events on the road.
6. **Chapters Four and Five**, one machine and one region each, then the climb up what's left of the Crown.
7. **Store release:** pick the app ID, repeat the name search, store pictures and text.
