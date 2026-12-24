// =====================================================================
//  GAME LIST  —  the only file you edit to put a game on the homepage.
//  Add one { ... } block per game, newest at the top. See README.md.
// =====================================================================

window.HUB = {
  title: "Anvesha's Learning World", // shown in the top bar and browser tab
  name: "Anvesha",                  // the main player: greeting, games, and the only one whose progress is sent
  playerPicker: true,               // "Who's playing?" on the homepage, so others can play under their own name
  backend: {                        // progress server; connect a device on grownups.html
    url: "https://anvesha-learn.duckdns.org",
    email: "anvesha@learning.home", // pre-filled on the connect form (the password is never stored in files)
  },
};

// SETTINGS — apply to every game. To change one game only, add
// `settings: { ... }` to that game's block below, e.g. settings: { unlockAllLevels: false }
window.SETTINGS = {
  unlockAllLevels: true,   // every level/trail open, so she can jump to any of them
  voice: true,             // read instructions aloud (Web Speech); text always stays on screen
  speechRate: 0.9,         // speech speed, 0.7 (slow) to 1.1 (quick)
  soundEffects: true,      // chimes, clicks and pops
};

window.GAMES = [
  {
    id: "mancala",
    title: "Mancala",
    description: "Drop seeds one by one. Fill your store!",
    emoji: "🌰",
    color: "#FDDCB0",
    category: "Board Games",
    added: "2026-12-23",
    status: "ready",
    settings: {
      landingHint: "path",     // "Where seeds land" to start with: "path" (All: numbered drops + ring), "last" (ring only) or "off"
      hintChoice: true,        // show the "Where seeds land" row on the start screen; false = hide it and always use landingHint
      countAloud: true,        // say "1, 2, 3…" as seeds drop on her moves (only when voice is on)
      sowSpeed: "normal",      // time per seed: "slow" 650 ms (Robot pauses ×1.5 too), "normal" 450 ms, "fast" 280 ms
      defaultSeeds: 3,         // seeds per cup on the first visit: 3 or 4
      defaultPits: 4,          // cups per side on the first visit: 4 or 6
      tips: true,              // at most one strategy tip per game (With Robot only)
    },
  },
  {
    id: "memory-match",
    title: "Memory Match",
    description: "Turn over two cards. Find the pairs!",
    emoji: "🃏",
    color: "#C7ECE8",
    category: "Board Games",
    added: "2026-12-22",
    status: "ready",
    settings: {
      peek: true,              // all cards face up for a few seconds at the start ("Peek! 👀")
      peekSeconds: "auto",     // "auto" = 4/5/6/7 s for 8/12/16/20 cards, or a number 2–10 for every size
      sayCardNames: true,      // say each card's name as it turns (only when voice is on)
      cardPace: "normal",      // "normal" (not-a-pair stays up 1.5 s) or "slow" (2.5 s, slower Robot)
      showWhereItWas: true,    // gold glow on the card she could have matched (Just me / With Robot)
      tips: true,              // at most one strategy tip per game
      defaultPairs: 6,         // board size on the first visit: 4, 6, 8 or 10 pairs
    },
  },
  {
    id: "dots-and-boxes",
    title: "Dots and Boxes",
    description: "Build fences in the garden. Close a box to grow a flower!",
    emoji: "🌼",
    color: "#BBF7D0",
    category: "Board Games",
    added: "2026-12-22",
    status: "ready",
  },
  {
    id: "tic-tac-toe",
    title: "Tic Tac Toe",
    description: "Get three in a row on the beach.",
    emoji: "⭕",
    color: "#FDE7B0",
    category: "Board Games",
    added: "2026-12-22",
    status: "ready",
  },
  {
    id: "pet-puzzle-pals",
    title: "Pet Puzzle Pals",
    description: "Watch, remember and spot the rule with Pip the puppy.",
    emoji: "🐶",
    color: "#FDE2C8",
    category: "Logic",
    added: "2026-10-22",
    status: "ready",
    settings: {
      roundsPerSession: 2,     // rounds before the Bedtime screen (1–3)
      itemsPerRound: 8,        // 6, 8 or 10 items per round (memory/logic alternate)
      petBreak: true,          // short Pet Break between rounds
      memoryPace: "normal",    // "normal" (1.1 s per pet) or "slow" (1.6 s)
      memoryLevelOffset: 0,    // -1, 0 or +1 added to every memory size
      adaptiveMemory: true,    // memory items grow/shrink by 1 within a round
      allowReplay: false,      // 🔊 replay button on memory items before she answers
      petLabels: true,         // pet names under pets in Who Peeked / Hide and Seek
      showDemos: true,         // "Watch me" demo the first time she meets an activity
      crossOff: true,          // ✕ buttons to cross out cards in Who Am I?
    },
  },
  {
    id: "snow-kingdom-stories",
    title: "Snow Kingdom Stories",
    description: "Every word problem is a little story.",
    emoji: "❄️",
    color: "#BAE6FD",
    category: "Math",
    added: "2026-10-21",
    status: "ready",
  },
  {
    id: "times-tables",          // folder name inside /games/ (lowercase-with-dashes)
    title: "Times Tables",
    description: "Practise tables 1 to 10 and collect stars.",
    emoji: "✖️",
    color: "#F9A8D4",            // tile colour (light colours look best)
    category: "Math",            // Math, Logic, Words, ... (makes the filter buttons)
    added: "2026-10-12",         // YYYY-MM-DD — shows a NEW sticker for 14 days
    status: "ready",             // "ready" | "coming-soon" | "hidden"
  },
  {
    id: "word-builder",
    title: "Word Builder",
    description: "Build new words from letter tiles.",
    emoji: "🔤",
    color: "#FDE68A",
    category: "Words",
    added: "2026-10-12",
    status: "coming-soon",
  },
  {
    id: "pattern-puzzles",
    title: "Pattern Puzzles",
    description: "Spot what comes next.",
    emoji: "🧩",
    color: "#99F6E4",
    category: "Logic",
    added: "2026-10-12",
    status: "coming-soon",
  },
];
