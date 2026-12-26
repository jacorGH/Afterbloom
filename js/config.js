// Version, save names and the numbers worth tuning.
export const VERSION = '0.2.0';
export const APP = 'afterbloom';
export const SAVE_KEY = 'afterbloom.save';
export const SET_KEY = 'afterbloom.settings';
export const SAVE_FORMAT = 1;

// how the camera sees the world
export const CAMERA = {
  tall: { dist: 20, pitch: 0.58, fov: 0.6 }, // phone upright
  wide: { dist: 16.5, pitch: 0.5, fov: 0.62 }, // phone sideways
  indoor: { dist: 17.5, pitch: 0.76 }, // inside, looking further down
  follow: 5.5, // how quickly it catches up with you
  lead: 1.1, // how far it looks ahead of you
};

// the player
export const HERO = {
  walk: 2.9, // steps per second with a small push of the thumb
  run: 5.2, // with a full push
  sneak: 2.1,
  radius: 0.34,
  health: 100,
  focus: 60,
  dodgeSpeed: 11,
  dodgeTime: 0.26,
  dodgeSafe: 0.3, // seconds you can't be hurt
  dodgeRest: 0.55, // before the next dodge
};

// jumping, climbing, gliding and swimming. heights and speeds are in steps
export const MOVE = {
  gravity: 25,
  jump: 9.6, // push off the ground: about 1.8 steps high with the button held
  cut: 0.45, // let go early and this much of the push is left
  perLeg: 0.022, // more push for each level of Legs
  late: 0.12, // seconds after running off an edge when a jump still counts
  early: 0.16, // and before landing
  fall: 24, // as fast as you ever fall
  steer: 5, // how well you steer in the air
  climb: 4.7, // straight up, anything
  reach: 0.62, // pull yourself over an edge this far above your feet
  hop: 1.25, // run at something this low and you clear it without a button
  glide: 1.5, // how slowly you sink under Toggle
  glideSpeed: 6.6,
  updraft: 4.6, // how fast warm air lifts you
  swim: 3.5,
  sprint: 1.42, // running a while with nobody after you
  sprintAfter: 1.1,
  drop: 25, // the drop strike
  bounce: 13, // off a tent or an awning
};

// freeze-aim
export const FOCUS = {
  perSecond: 5, // refills while you fight
  perHit: 5, // refills with every blade hit
  shot: 20, // cost of one queued shot
  range: 9.5,
  slow: 0.02, // how fast the world runs while you aim
};

// how sneaking works
export const STEALTH = {
  range: 8.5, // how far a guard sees by day
  night: 0.68, // of that range after dark
  crouch: 0.52, // of that range while you sneak
  cone: 0.95, // half of the angle they see, in radians
  fill: 1.5, // how fast an eye fills when you're close
  drain: 0.35,
  backstab: 3.6, // damage of a blow nobody saw coming
  backstabSkill: 0.4, // more for each level of Sneak
};

// chosen in Settings, can be changed at any time. hurt: damage to you. deal: damage by you.
// sight: how well foes see. rest: how long they wait between blows. atOnce: how many strike together
export const DIFFICULTY = {
  gentle: { name: 'Gentle', hurt: 0.45, deal: 1.4, sight: 0.8, rest: 1.25, atOnce: 1 },
  normal: { name: 'Normal', hurt: 1, deal: 1, sight: 1, rest: 1, atOnce: 2 },
  fierce: { name: 'Fierce', hurt: 1.6, deal: 0.8, sight: 1.2, rest: 0.7, atOnce: 3 },
};

// one day in the wasteland, in real seconds
export const DAY = 780;
