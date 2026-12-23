/* Memory match: cards, rules, flip labels and the Robot player. No page code, so
   the same file runs in the game page (window.MemoryRules), in Node tests and,
   later, on a server.

   A board is a list of card names in reading order (two of each). A game is
   { deck, first, moves, solo }: `moves` are the positions turned over, in order.
   replay() rebuilds everything else from it (turn, pairs, labels, counts).
   A turn is two flips. A pair stays face up and the same player goes again;
   two different cards turn back and the turn passes (in solo there is no other player).

   The Robot only knows what is in its memory list [{ pos, name }, …] (newest first).
   The page adds to it with observe() each time a card turns face up during play
   (never during the peek) and removes pairs with forget(). choose() is given only
   that list and the face-down positions, never the deck. */
(function (root) {
  "use strict";
  const SHY = "­"; // soft hyphen: lets long names wrap on small cards
  const C = (e, name, cat, show) => ({ e, name, cat, show: show || name });

  // Every card: { e: emoji, name: spoken (and the id), cat, show: name with soft hyphens }
  const BANK = [
    C("🍎", "apple", "fruit"), C("🍌", "banana", "fruit"), C("🍇", "grapes", "fruit"),
    C("🍓", "strawberry", "fruit", `straw${SHY}ber${SHY}ry`), C("🍉", "watermelon", "fruit", `wa${SHY}ter${SHY}mel${SHY}on`),
    C("🍊", "orange", "fruit"), C("🍍", "pineapple", "fruit", `pine${SHY}ap${SHY}ple`),

    C("🍕", "pizza", "food"), C("🍔", "burger", "food"), C("🍪", "cookie", "food"), C("🍩", "donut", "food"),
    C("🧁", "cupcake", "food", `cup${SHY}cake`), C("🍦", "ice cream", "food"), C("🥕", "carrot", "food"), C("🌽", "corn", "food"),

    C("🚗", "car", "vehicles"), C("🚌", "bus", "vehicles"), C("🚂", "train", "vehicles"), C("✈️", "plane", "vehicles"),
    C("🚀", "rocket", "vehicles"), C("🚲", "bike", "vehicles"), C("⛵", "boat", "vehicles"), C("🚒", "fire truck", "vehicles"),
    C("🚁", "helicopter", "vehicles", `heli${SHY}cop${SHY}ter`), C("🚜", "tractor", "vehicles", `trac${SHY}tor`),

    C("⚽", "ball", "toys"), C("🧸", "teddy", "toys"), C("🎈", "balloon", "toys", `bal${SHY}loon`), C("🎁", "present", "toys", `pre${SHY}sent`),
    C("🥁", "drum", "toys"), C("🎸", "guitar", "toys"), C("🧩", "puzzle", "toys"), C("🎺", "trumpet", "toys", `trum${SHY}pet`),

    C("🐶", "dog", "animals"), C("🐱", "cat", "animals"), C("🐰", "bunny", "animals"), C("🐸", "frog", "animals"),
    C("🐵", "monkey", "animals"), C("🐘", "elephant", "animals", `ele${SHY}phant`), C("🦒", "giraffe", "animals", `gi${SHY}raffe`),
    C("🐧", "penguin", "animals", `pen${SHY}guin`), C("🐢", "turtle", "animals"), C("🦋", "butterfly", "animals", `but${SHY}ter${SHY}fly`),
    C("🐠", "fish", "animals"), C("🐷", "pig", "animals"), C("🦁", "lion", "animals"), C("🐯", "tiger", "animals"),
    C("🐻", "bear", "animals"), C("🐝", "bee", "animals"), C("🦄", "unicorn", "animals", `uni${SHY}corn`),

    C("🌞", "sun", "around"), C("🌙", "moon", "around"), C("🌈", "rainbow", "around", `rain${SHY}bow`), C("🌳", "tree", "around"),
    C("🌸", "flower", "around"), C("☔", "umbrella", "around", `um${SHY}brel${SHY}la`), C("👟", "shoe", "around"), C("🧦", "socks", "around"),
    C("✏️", "pencil", "around"), C("🔑", "key", "around"), C("🎩", "hat", "around"), C("🔔", "bell", "around"),
    C("⛄", "snowman", "around", `snow${SHY}man`),
  ];
  const CATS = ["fruit", "food", "vehicles", "toys", "animals", "around"];
  const BY_NAME = {}; BANK.forEach(c => { BY_NAME[c.name] = c; });
  const card = name => BY_NAME[name] || null;
  const PLURAL = { grapes: true, socks: true }; // "The other grapes were here!"

  // Cards in one group look or sound alike, so never two of them on one board.
  const LOOKALIKE = [
    ["dog", "bear", "monkey", "teddy"], ["banana", "moon", "corn"], ["cookie", "donut"], ["car", "fire truck"],
    ["lion", "tiger"], ["watermelon", "pizza"], ["carrot", "pencil"], ["apple", "balloon"], ["ice cream", "cupcake"],
    ["cat", "hat"], ["bee", "key", "tree"], ["dog", "frog"], ["moon", "balloon"], ["train", "plane"],
  ];
  const clash = (a, b) => a === b || LOOKALIKE.some(g => g.indexOf(a) >= 0 && g.indexOf(b) >= 0);

  // Board sizes ("levels"), keyed by pairs.
  const SIZES = [4, 6, 8, 10];
  const COLS = { 4: 4, 6: 4, 8: 4, 10: 5 };          // same columns in every orientation
  const PEEK = { 4: 4, 6: 5, 8: 6, 10: 7 };          // auto peek, seconds
  const STARS = { 4: [14, 20], 6: [22, 32], 8: [30, 44], 10: [38, 56] }; // most flips for ★★★, ★★
  const level = pairs => SIZES.indexOf(pairs) + 1;   // 1–4 for tracking
  function stars(pairs, flips) { const t = STARS[pairs]; return !t ? 0 : flips <= t[0] ? 3 : flips <= t[1] ? 2 : 1; }

  // Seeded random numbers for tests (and for a server that wants repeatable games).
  function seeded(seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rnd = rng => typeof rng === "function" ? rng : Math.random;
  const pick = (a, rng) => a[Math.floor(rnd(rng)() * a.length)];
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(rng)() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // Pick `pairs` different cards: go round the shuffled categories taking one card each,
  // skipping look-alikes and (if possible) cards from the previous board (at most 2 repeats).
  function pickCards(pairs, previousNames, rng) {
    const prev = new Set(previousNames || []), cats = shuffle(CATS, rng), chosen = [];
    let repeats = 0, i = 0, idle = 0;
    const ok = c => !chosen.some(x => clash(x.name, c.name));
    while (chosen.length < pairs) {
      const cat = cats[i++ % cats.length];
      const pool = BANK.filter(c => c.cat === cat && !prev.has(c.name) && ok(c));
      if (pool.length) { chosen.push(pick(pool, rng)); idle = 0; continue; }
      if (++idle < cats.length) continue;
      // No category has a fresh card left: allow a repeat from the last board, then anything that fits.
      let spare = repeats < 2 ? BANK.filter(c => prev.has(c.name) && ok(c)) : [];
      if (spare.length) repeats++; else spare = BANK.filter(c => !prev.has(c.name) && ok(c));
      if (!spare.length) throw new Error("Not enough cards for " + pairs + " pairs");
      chosen.push(pick(spare, rng)); idle = 0;
    }
    return chosen.map(c => c.name);
  }
  // A dealt board: two of each card, shuffled, as names in reading order.
  function buildDeck(pairs, previousNames, rng) {
    const names = pickCards(pairs, previousNames, rng);
    return shuffle(names.concat(names), rng);
  }
  // Does this look like a board we dealt? (used when resuming a saved game)
  function validDeck(deck) {
    if (!Array.isArray(deck) || SIZES.indexOf(deck.length / 2) < 0) return false;
    const n = {};
    for (const x of deck) { if (!card(x)) return false; n[x] = (n[x] || 0) + 1; }
    const names = Object.keys(n);
    return names.every(x => n[x] === 2) && names.every((a, i) => names.every((b, j) => i === j || !clash(a, b)));
  }

  const matchOf = (deck, pos) => { for (let i = 0; i < deck.length; i++) if (i !== pos && deck[i] === deck[pos]) return i; return -1; };
  const near = (a, b, cols) => a !== b && Math.abs((a / cols | 0) - (b / cols | 0)) <= 1 && Math.abs(a % cols - b % cols) <= 1;
  const blank = () => ({ flips: 0, chances: 0, remembered: 0, missedMatch: 0, nearMiss: 0, reflips: 0, startReflips: 0, wasted: 0, firstWaste: "" });

  // Rebuild a game from its moves. Each flip gets exactly one label:
  //   match        second flip completes a pair
  //   missed-match second flip, the first card's match had been seen, a different card turned (wasted, "seen-before")
  //   new          the card had never been seen
  //   known-start  first flip on a seen card whose match has been seen too
  //   reflip       any other flip of a seen card that isn't a pair (wasted)
  // "Seen" = face up at some point during play (the peek doesn't count).
  function replay(game) {
    const deck = game.deck, n = deck.length, cols = COLS[n / 2] || 4, solo = !!game.solo;
    const owner = Array(n).fill(-1), seen = Array(n).fill(false), stats = [blank(), blank()], labels = [];
    const score = [0, 0];
    let turn = solo ? 0 : game.first ? 1 : 0, up = [], chance = false, last = null;
    for (const pos of game.moves) {
      const p = turn, st = stats[p], was = seen[pos], m = matchOf(deck, pos);
      let label;
      st.flips++;
      if (!up.length) {
        chance = seen[m];
        label = !was ? "new" : chance ? "known-start" : "reflip";
        if (chance) st.chances++;
        if (label === "reflip") { st.reflips++; st.startReflips++; }
        seen[pos] = true; up = [pos];
        labels.push({ p, pos, label, chance });
        last = null;
        continue;
      }
      const a = up[0], pair = deck[a] === deck[pos], m1 = matchOf(deck, a);
      let isNear = false;
      if (pair) { label = "match"; if (chance) st.remembered++; }
      else if (chance) { label = "missed-match"; st.missedMatch++; isNear = near(pos, m1, cols); if (isNear) st.nearMiss++; }
      else label = !was ? "new" : "reflip";
      if (label === "reflip") st.reflips++;
      seen[pos] = true;
      labels.push({ p, pos, label, chance, near: isNear });
      if (pair) { owner[a] = owner[pos] = p; score[p]++; }
      else if (!solo) turn = 1 - p;
      last = { p, a, b: pos, pair, memory: pair && chance, label, other: m1 };
      up = [];
    }
    stats.forEach(s => { s.wasted = s.missedMatch + s.reflips; });
    // error code for tracking: the type of each player's first wasted flip
    for (const l of labels) { const s = stats[l.p]; if (!s.firstWaste && (l.label === "reflip" || l.label === "missed-match")) s.firstWaste = l.label === "reflip" ? "reflip" : "seen-before"; }
    const found = score[0] + score[1];
    return { n, cols, pairs: n / 2, owner, seen, up, turn, score, stats, labels, last, over: found === n / 2, found };
  }
  // Positions that are face down right now (not matched and not the card that is up).
  const faceDown = g => g.owner.flatMap((o, i) => o < 0 && g.up.indexOf(i) < 0 ? [i] : []);
  // Is `pos` a legal next flip? (used by the page now, the server later)
  function legal(game, pos) {
    if (!Number.isInteger(pos) || pos < 0 || pos >= game.deck.length) return false;
    const g = replay(game);
    return !g.over && g.owner[pos] < 0 && g.up.indexOf(pos) < 0;
  }

  // ---- the Robot -----------------------------------------------------------
  // memory: how many cards it can hold; notice: chance it notices a card that turns up;
  // newFirst: turn a card it doesn't know first (Easy just picks any card).
  // Tuned with the seeded test in tests/rules.test.js against a "child" player
  // (memory 4, notice 0.8, new card first, no peek, 12 cards): she wins or ties about
  // 87% vs Easy, 58% vs Medium, 37% vs Hard. The design's first values (Easy 2 / 0.5,
  // Medium 4 / 0.75) gave 95% and 62–64%, so Medium's notice went up and Easy holds 3 cards.
  const ROBOT = {
    easy: { memory: 3, notice: 0.6, newFirst: false },
    medium: { memory: 4, notice: 0.85, newFirst: true },
    hard: { memory: 6, notice: 0.9, newFirst: true },
  };
  const lv = l => typeof l === "string" ? ROBOT[l] || ROBOT.easy : l;
  // A card turned face up (by anyone, during play). Returns the new list; the old one is not changed.
  function observe(mem, pos, name, levelName, rng) {
    const L = lv(levelName);
    if (rnd(rng)() >= L.notice) return mem.slice();
    const out = [{ pos, name }].concat(mem.filter(m => m.pos !== pos));
    return out.slice(0, L.memory);
  }
  // A pair was found: those cards leave the list.
  const forget = (mem, positions) => mem.filter(m => positions.indexOf(m.pos) < 0);
  // Where the list says the other `name` is (not at notPos), or -1.
  function recall(mem, name, notPos, down) {
    const m = mem.find(x => x.name === name && x.pos !== notPos && (!down || down.indexOf(x.pos) >= 0));
    return m ? m.pos : -1;
  }
  // The Robot's next card. `down` = face-down positions; `first` = { pos, name } of the card
  // it already turned this turn (face up, so it can see it), or null for the first flip.
  function choose(mem, down, levelName, rng, first) {
    const L = lv(levelName), pool = down.filter(p => !first || p !== first.pos);
    const known = mem.filter(m => pool.indexOf(m.pos) >= 0);
    if (first) {
      const r = recall(known, first.name, first.pos);
      if (r >= 0) return r;
    } else {
      for (let i = 0; i < known.length; i++) for (let j = i + 1; j < known.length; j++)
        if (known[i].name === known[j].name) return known[i].pos;
    }
    if (L.newFirst) {
      const fresh = pool.filter(p => !known.some(k => k.pos === p));
      if (fresh.length) return pick(fresh, rng);
    }
    return pick(pool, rng);
  }

  // Play a whole game between two memory players (used by the tuning test).
  // players: [level, level] (a name or { memory, notice, newFirst }). No peek.
  function simulate(pairs, players, first, rng, previousNames) {
    const deck = buildDeck(pairs, previousNames, rng), game = { deck, first, moves: [], solo: false };
    const mems = [[], []];
    const see = pos => { for (const q of [0, 1]) mems[q] = observe(mems[q], pos, deck[pos], players[q], rng); };
    for (let guard = 0; guard < 2000; guard++) {
      const g = replay(game);
      if (g.over) return { deck, game, g };
      const p = g.turn, a = choose(mems[p], faceDown(g), players[p], rng, null);
      game.moves.push(a); see(a);
      const g2 = replay(game), b = choose(mems[p], faceDown(g2), players[p], rng, { pos: a, name: deck[a] });
      game.moves.push(b); see(b);
      if (deck[a] === deck[b]) for (const q of [0, 1]) mems[q] = forget(mems[q], [a, b]);
    }
    throw new Error("game did not finish");
  }

  const api = { BANK, CATS, LOOKALIKE, PLURAL, SIZES, COLS, PEEK, STARS, ROBOT, card, clash, level, stars, seeded, shuffle,
    pickCards, buildDeck, validDeck, matchOf, near, replay, faceDown, legal, observe, forget, recall, choose, simulate };
  if (typeof module === "object" && module.exports) module.exports = api; else root.MemoryRules = api;
})(typeof self !== "undefined" ? self : this);
