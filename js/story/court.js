// The Undercourt: the Warden, the machine and what the terminals say.
export const warden = {
  name: 'The Last Warden',
  voice: 0.42,
  start: (g) => (g.state.flags.wardenSpared ? 'retired' : g.state.flags.met_warden ? 'again' : 'rise'),
  nodes: {
    retired: {
      say: [(g) => (g.state.flags.ended ? 'THE COURT HAS TAKEN UP WHITTLING. THE COURT IS NOT GOOD AT IT YET.' : 'THE COURT IS ON HOLIDAY. THE COURT IS NOT SURE WHAT ONE DOES ON A HOLIDAY.')],
      opts: [
        { t: 'Who spoke for me, at the trial?', go: 'who' },
        { t: 'Enjoy the quiet, Your Honor.', end: true },
      ],
    },
    who: {
      say: ['ONE OF SEVEN. SHE SPOKE FOR NINE HOURS. THE COURT KEPT A CHAIR WARM FOR HER.', 'SHE STILL SENDS LETTERS. THE COURT IS NOT PERMITTED TO SAY FROM WHERE.'],
      opts: [{ t: '…She’s alive?', go: 'alive' }],
    },
    alive: { say: ['THE COURT HAS SAID TOO MUCH. THE COURT IS ON HOLIDAY.'], do: (g) => g.flag('knowsLetters'), opts: [{ t: 'Thank you.', end: true }] },
    rise: {
      say: ['ALL RISE.', 'PRISONER ONE-ONE-FOUR. YOU ARE TWO HUNDRED AND SIX YEARS LATE FOR SENTENCING.'],
      do: (g) => g.flag('met_warden'),
      go: 'plea',
    },
    again: { say: ['THE COURT RESUMES. PRISONER ONE-ONE-FOUR. HOW DO YOU PLEAD?'], go: 'plea' },
    plea: {
      say: ['THE PRISONER MAY SPEAK. BRIEFLY.'],
      opts: [
        { t: 'What am I charged with?', go: 'charge' },
        { t: 'I was frozen for 206 years. I’d call that time served.', need: ['talk', 4], fail: 'denied', go: 'served', do: (g) => g.story.wardenYields('talk') },
        { t: 'Here’s my record. Read it.', tag: 'Record drum', if: (g) => g.count('drum'), do: (g) => g.story.wardenYields('drum'), go: 'drum' },
        { t: 'Toggle, get that panel open.', need: ['tinker', 4], fail: 'denied2', if: (g) => g.state.friends.includes('toggle'), go: 'panel', do: (g) => g.story.wardenYields('tinker') },
        { t: 'Not guilty. Draw.', do: (g) => g.story.wardenFight(), end: true },
      ],
    },
    charge: { say: ['THE RECORD WAS BURNED. THE COURT WILL ACCEPT A GUESS.', 'THE COURT NOTES THAT IT WAS LARGE.'], go: 'plea' },
    denied: { say: ['THE COURT IS NOT PERSUADED. THE COURT IS, HOWEVER, OFFENDED.'], do: (g) => g.story.wardenFight(), opts: [{ t: 'Worth a try.', end: true }] },
    denied2: { say: ['TAMPERING WITH AN OFFICER OF THE COURT. NOTED. TWICE.'], do: (g) => g.story.wardenFight(), opts: [{ t: 'Toggle! Run!', end: true }] },
    served: {
      say: ['…CALCULATING.', 'SENTENCE FOR ANY OFFENCE KNOWN TO THIS COURT: ONE HUNDRED YEARS. TIME SERVED: TWO HUNDRED AND SIX.', 'THE COURT… APOLOGIZES. THIS HAS NEVER HAPPENED BEFORE.'],
      go: 'dismissed',
    },
    panel: { say: ['WHAT IS THE SMALL ONE DOING. REMOVE THE SMALL ONE. REMOVE THE—', '…COURT IS IN RECESS. THE COURT FEELS MUCH BETTER, THANK YOU.'], go: 'dismissed' },
    drum: {
      say: ['READING.', 'CHARGE: THE BREAKING OF THE CROWN. PLEA: GUILTY, WITH THANKS.', 'SENTENCE: ONE HUNDRED YEARS’ SLEEP. SERVED, WITH INTEREST.'],
      opts: [{ t: '…The breaking of the WHAT?', go: 'what' }],
    },
    what: { say: ['THE CROWN. LARGE. FORMERLY OVERHEAD.', 'THE COURT RECOMMENDS THAT YOU TELL NO ONE.'], go: 'free' },
    dismissed: {
      say: ['ONE FORMALITY. FOR THE RECORD, THE CHARGE WAS: THE BREAKING OF THE CROWN.'],
      opts: [{ t: '…I broke the Crown?', go: 'yes' }],
    },
    yes: { say: ['ALONE. ON PURPOSE. THE COURT ASKED WHY. YOU SAID, “ASK ME WHEN IT’S QUIET.”', 'IT HAS BEEN VERY QUIET.'], go: 'free' },
    free: {
      say: ['THE EXHIBIT BEHIND THIS BENCH IS RELEASED TO THE PRISONER. WARM. ONE. BRIGHTSTONE.', 'YOU ARE FREE TO GO. COURT IS ADJOURNED. …WHAT DOES THE COURT DO NOW?'],
      opts: [
        { t: 'Rest. You’ve earned it.', go: 'rest' },
        { t: 'Whatever it likes.', go: 'likes' },
      ],
    },
    rest: { say: ['REST. …OBJECTION OVERRULED.'], do: (g) => g.story.wardenSleeps(), opts: [{ t: 'Goodbye, Your Honor.', end: true }] },
    likes: { say: ['THE COURT HAS ALWAYS WANTED TO SEE THE SEA.'], do: (g) => g.story.wardenSleeps(), opts: [{ t: 'It’s that way, I think.', end: true }] },
  },
};

// a scene when you come out of the front door carrying the core
export const terrace = {
  name: 'Captain Vance',
  voice: 0.95,
  unit: 'captain',
  start: () => 'out',
  nodes: {
    out: {
      say: ['You came out. The last four didn’t.', 'So. Lowlight’s Lamp, or our deepest shelf, or whoever pays you most. You know where to find all three of us.', 'Whatever you choose, choose it on purpose.'],
      opts: [{ t: 'That’s the plan.', end: true }],
    },
  },
};

export const terminals = {
  record: {
    title: 'Shelter Nine: Records',
    pages: [
      'SLEEPER 114\nName: [burned]\nOffence: [burned]\nSentence: 100 YEARS\nVisitors: 1',
      'Visitor’s note: “They wanted a hundred lifetimes. I talked them down to a hundred years. Sleep well, old friend. When you wake up it’ll be quiet.”',
      'STATUS: SENTENCE COMPLETE. Release: OVERDUE by 106 years. Staff to act on this: 0.',
    ],
  },
  docket: {
    title: 'The Undercourt: Docket',
    pages: [
      'DOORS\nThe Great Door is held shut by two feeds, WEST and EAST. Throw both breakers to open it. West is in this room. East is in the Engine Gallery.',
      'FEEDS\nFeed C runs from Seized Goods to the Warden. It is where the Warden finds its second wind. DO NOT CUT FEED C.',
      'NOTE TO CLERKS\nThe Warden must hear any prisoner’s plea before it passes sentence. It takes this very seriously. So should you.',
    ],
  },
};

export const books = {
  sleepers: { title: 'Care of the Sleeper', skill: 'sneak', pages: ['“Do not wake a sleeper who is standing. Walk, do not run. They hear a running foot through forty steps of steel, and a soft one not at all.”'] },
  crownfall: { title: 'The Evening It Fell', pages: ['“There was no wind. We were at supper. The light went out of every lamp in the city at once, and then, one by one, politely, the pieces came down.”', '“My brother says he saw a figure walk out along the high bridge, stop, and look at the view. Then the sky opened. He says they looked relieved.”'] },
  blades: { title: 'Three Cuts', skill: 'blade', pages: ['“The first cut asks. The second cut answers. The third cut ends the conversation. Most people stop at two, and most people are dead.”'] },
  softfeet: { title: 'On Not Being There', skill: 'sneak', pages: ['“A guard sees what moves, then what shines, then what shouldn’t be there. Be still, be dull, and look as if you belong.”'] },
  wardens: { title: 'Your Warden: A Handbook', skill: 'pistol', pages: ['“It cannot hear you behind it, but it does not need to. When the lamps on its shoulders brighten, stand somewhere else.”', '“If it must be stopped: legs first, then the arm. The core is well guarded, and gets offended.”'] },
  verdict: { title: 'The Verdict', skill: 'talk', pages: ['“The accused did not dispute the facts. Asked if they regretted it, they thought for some time, and said: ‘Ask me when it’s quiet.’”', '“The bench was divided. Six for the rope. One for sleep. The one spoke for nine hours, and the six gave way. Her name is struck from the record at her own request.”', '“Sentence: one hundred years. The prisoner thanked us.”'] },
};

export const notice = {
  title: 'Notice board',
  pages: [
    'WANTED: the tooth from Old Saw’s blade. 80 chips. See Barley at the inn. Do not bring the rest of him.',
    'LOST: one wolf. White. Six eyes (all hers). Answers to BRAMBLE and to snacks. Pocket, by the square.',
    'NOTICE: the Lamp will be dimmed again tonight. Bring your washing in. Bring your children in. Harrow.',
  ],
};
