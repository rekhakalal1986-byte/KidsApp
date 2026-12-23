// Rules tests for the board games. Run from the learning-hub folder:  node tests/rules.test.js
// Plain Node, no packages.
const assert = require("assert");
const D = require("../games/dots-and-boxes/rules.js");
const T = require("../games/tic-tac-toe/rules.js");

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log("ok   " + name); } catch (e) { console.log("FAIL " + name + "\n     " + e.message); process.exitCode = 1; } };

// ---------- dots and boxes ----------
// 2x2 board: horizontal edges 0..5 (3 rows of 2), vertical edges 6..11 (2 rows of 3).
const L2 = D.layout(2);

test("dots: edge count and box sides", () => {
  assert.strictEqual(D.total(2), 12);
  assert.deepStrictEqual(L2.boxes[0], [0, 2, 6, 7]);
  assert.deepStrictEqual(L2.boxes[3], [3, 5, 10, 11]);
});

test("dots: turn passes when no box is closed", () => {
  const g = D.replay(L2, 0, [0]);
  assert.strictEqual(g.turn, 1);
});

test("dots: closing a box gives another turn", () => {
  // box 0 = edges 0,2,6,7. Player 0: 0, P1: 2, P0: 6, P1: 7 closes it -> P1 goes again
  const g = D.replay(L2, 0, [0, 2, 6, 7]);
  assert.strictEqual(g.owner[0], 1);
  assert.strictEqual(g.turn, 1);
  assert.deepStrictEqual(g.who, [0, 1, 0, 1]);
});

test("dots: one line closing two boxes scores both", () => {
  // boxes 0 and 1 share edge 7. Fill every other side first, then play 7.
  const moves = [0, 2, 6, 1, 3, 8, 7];
  const g = D.replay(L2, 0, moves);
  assert.strictEqual(g.owner[0], g.owner[1]);
  assert.notStrictEqual(g.owner[0], -1);
  assert.deepStrictEqual(D.count(g.owner)[g.owner[0]], 2);
});

test("dots: game over when all edges are drawn", () => {
  const all = [...Array(12).keys()];
  const g = D.replay(L2, 0, all);
  assert.strictEqual(g.over, true);
  const c = D.count(g.owner);
  assert.strictEqual(c[0] + c[1], 4);
});

test("dots: legal rejects repeated, out of range and non-integer moves", () => {
  assert.strictEqual(D.legal(L2, [], 0), true);
  assert.strictEqual(D.legal(L2, [0], 0), false);
  assert.strictEqual(D.legal(L2, [], 12), false);
  assert.strictEqual(D.legal(L2, [], -1), false);
  assert.strictEqual(D.legal(L2, [], 1.5), false);
  assert.strictEqual(D.legal(L2, [], "3"), false);
});

test("dots: robot always picks a free edge, every level and size", () => {
  for (const n of [3, 4, 5]) for (const mode of ["easy", "medium", "hard"]) {
    const L = D.layout(n), moves = [];
    let first = 0;
    while (moves.length < D.total(n)) {
      const g = D.replay(L, first, moves);
      const e = D.choose(L, g.on, mode);
      assert.ok(D.legal(L, moves, e), `${mode} ${n}x${n} picked ${e}`);
      moves.push(e);
    }
  }
});

test("dots: hard beats easy on 3x3 most of the time", () => {
  const L = D.layout(3); let hardWins = 0, games = 20;
  for (let i = 0; i < games; i++) {
    const moves = [], first = i % 2, modes = ["hard", "easy"];
    while (moves.length < D.total(3)) { const g = D.replay(L, first, moves); moves.push(D.choose(L, g.on, modes[g.turn])); }
    const c = D.count(D.replay(L, first, moves).owner);
    if (c[0] > c[1]) hardWins++;
  }
  assert.ok(hardWins >= 16, `hard won only ${hardWins}/${games}`);
});

// ---------- tic tac toe ----------
test("ttt: rebuilds the board and finds a win", () => {
  const b = T.grid("x", [0, 3, 1, 4, 2]);
  assert.deepStrictEqual(T.winLine(b), [0, 1, 2]);
  assert.strictEqual(T.result(b), "x");
});

test("ttt: first player alternates the pieces", () => {
  assert.deepStrictEqual(T.grid("o", [4]).slice(4, 5), ["o"]);
  assert.strictEqual(T.turn("o", [4]), "x");
});

test("ttt: draw", () => {
  const b = T.grid("x", [0, 1, 2, 4, 3, 5, 7, 6, 8]);
  assert.strictEqual(T.result(b), "d");
});

test("ttt: legal rejects taken cells, out of range and moves after a win", () => {
  assert.strictEqual(T.legal("x", [0], 0), false);
  assert.strictEqual(T.legal("x", [], 9), false);
  assert.strictEqual(T.legal("x", [0, 3, 1, 4, 2], 8), false);
  assert.strictEqual(T.legal("x", [], 4), true);
});

test("ttt: medium wins when it can, otherwise blocks", () => {
  // o has 3,4; x has 0,1 -> o to move should win at 5 rather than block at 2
  assert.strictEqual(T.choose(T.grid("x", [0, 3, 1, 4]), "o", "medium"), 5);
  // x has 0,1; o has 4 -> o must block at 2
  assert.strictEqual(T.choose(T.grid("x", [0, 4, 1]), "o", "medium"), 2);
});

test("ttt: choose does not change the board it is given", () => {
  const b = T.grid("x", [0, 4, 1]), copy = b.slice();
  T.choose(b, "o", "hard");
  assert.deepStrictEqual(b, copy);
});

test("ttt: hard never loses, against every possible line of play", () => {
  // Try every reply for the other side; hard plays its chosen move (random among best).
  let games = 0;
  function walk(first, moves) {
    const b = T.grid(first, moves), r = T.result(b);
    if (r) { assert.notStrictEqual(r, "x", "hard lost: " + moves.join(",")); games++; return; }
    if (T.turn(first, moves) === "o") walk(first, moves.concat(T.choose(b, "o", "hard")));
    else for (const c of T.free(b)) walk(first, moves.concat(c));
  }
  walk("x", []); walk("o", []);
  assert.ok(games > 100);
});

// ---------- memory match ----------
const M = require("../games/memory-match/rules.js");
// Worked example from the learning design (Just me, 8 cards, 4 columns).
const EX = ["apple", "car", "cat", "ball", "car", "apple", "ball", "cat"];
const EX_MOVES = [0, 1, 4, 2, 1, 4, 0, 3, 5, 0, 6, 3, 7, 2];

test("memory: content bank has 63 cards with unique names, 6 categories", () => {
  assert.strictEqual(M.BANK.length, 63);
  assert.strictEqual(new Set(M.BANK.map(c => c.name)).size, 63);
  assert.deepStrictEqual([...new Set(M.BANK.map(c => c.cat))].sort(), [...M.CATS].sort());
  for (const g of M.LOOKALIKE) for (const n of g) assert.ok(M.card(n), "unknown look-alike card " + n);
  assert.ok(M.BANK.every(c => c.show.replace(/­/g, "") === c.name));
});

test("memory: dealing gives two of every card and no look-alikes (1,000 seeded decks per size)", () => {
  for (const pairs of M.SIZES) {
    const rng = M.seeded(pairs * 101);
    let prev = [];
    for (let i = 0; i < 1000; i++) {
      const deck = M.buildDeck(pairs, prev, rng), names = [...new Set(deck)];
      assert.strictEqual(deck.length, pairs * 2);
      assert.strictEqual(names.length, pairs, "duplicate names");
      for (const x of names) assert.strictEqual(deck.filter(y => y === x).length, 2, x + " is not a pair");
      for (const a of names) for (const b of names) if (a !== b) assert.ok(!M.clash(a, b), `look-alikes ${a} + ${b}`);
      assert.ok(names.filter(x => prev.includes(x)).length <= 2, "more than 2 cards from the last board");
      assert.ok(M.validDeck(deck));
      for (let p = 0; p < deck.length; p++) assert.strictEqual(deck[M.matchOf(deck, p)], deck[p]);
      prev = names;
    }
  }
});

test("memory: 12 cards take one card from every category", () => {
  const rng = M.seeded(5);
  for (let i = 0; i < 200; i++) {
    const cats = M.pickCards(6, [], rng).map(n => M.card(n).cat);
    assert.strictEqual(new Set(cats).size, 6);
  }
});

test("memory: validDeck rejects odd, unknown and look-alike boards", () => {
  assert.ok(M.validDeck(EX));
  assert.ok(!M.validDeck(EX.slice(0, 7)));
  assert.ok(!M.validDeck(["apple", "apple", "car", "car", "cat", "cat", "ball", "zebra"]));
  assert.ok(!M.validDeck(["apple", "apple", "balloon", "balloon", "cat", "cat", "ball", "ball"]));
  assert.ok(!M.validDeck("apple"));
});

test("memory: worked example labels, counts and stars", () => {
  const g = M.replay({ deck: EX, first: 0, moves: EX_MOVES, solo: true });
  assert.deepStrictEqual(g.labels.map(l => l.label), [
    "new", "new", "new", "missed-match", "known-start", "match", "reflip", "new",
    "new", "match", "new", "match", "new", "match"]);
  assert.strictEqual(g.labels[3].near, true);
  const s = g.stats[0];
  assert.strictEqual(s.flips, 14);
  assert.strictEqual(s.chances, 5);
  assert.strictEqual(s.remembered, 4);
  assert.strictEqual(s.missedMatch, 1);
  assert.strictEqual(s.nearMiss, 1);
  assert.strictEqual(s.reflips, 1);
  assert.strictEqual(s.wasted, 2);
  assert.strictEqual(s.firstWaste, "seen-before");
  assert.strictEqual(g.over, true);
  assert.deepStrictEqual(g.score, [4, 0]);
  assert.strictEqual(M.stars(4, s.flips), 3);
});

test("memory: a pair from memory vs a lucky pair", () => {
  const g = M.replay({ deck: EX, first: 0, moves: EX_MOVES.slice(0, 6), solo: true });
  assert.strictEqual(g.last.pair, true);
  assert.strictEqual(g.last.memory, true);
  // Turn 1 on a fresh board: 0 then 5 is apple + apple, both new.
  const luck = M.replay({ deck: EX, first: 0, moves: [0, 5], solo: true });
  assert.strictEqual(luck.last.pair, true);
  assert.strictEqual(luck.last.memory, false);
  assert.deepStrictEqual(luck.labels.map(l => l.label), ["new", "match"]);
});

test("memory: a miss passes the turn, a pair keeps it", () => {
  const two = moves => M.replay({ deck: EX, first: 0, moves, solo: false });
  assert.strictEqual(two([0]).turn, 0);
  assert.deepStrictEqual(two([0]).up, [0]);
  assert.strictEqual(two([0, 1]).turn, 1);
  assert.deepStrictEqual(two([0, 1]).up, []);
  assert.strictEqual(two([0, 5]).turn, 0);
  assert.deepStrictEqual(two([0, 5]).score, [1, 0]);
  assert.strictEqual(two([0, 1, 1, 4]).turn, 1);       // player 2 matched the cars: goes again
  assert.deepStrictEqual(two([0, 1, 1, 4]).score, [0, 1]);
  assert.strictEqual(M.replay({ deck: EX, first: 1, moves: [0, 1], solo: false }).turn, 0);
  // Solo never passes the turn
  assert.strictEqual(M.replay({ deck: EX, first: 0, moves: [0, 1], solo: true }).turn, 0);
});

test("memory: stats are kept per player", () => {
  // P1: 0,1 (miss) -> P2: 4 then 2 (the other car was seen: missed-match) -> P1: 1,4 pair
  const g = M.replay({ deck: EX, first: 0, moves: [0, 1, 4, 2, 1, 4], solo: false });
  assert.strictEqual(g.stats[1].missedMatch, 1);
  assert.strictEqual(g.stats[1].chances, 1);
  assert.strictEqual(g.stats[0].chances, 1);
  assert.strictEqual(g.stats[0].remembered, 1);
  assert.deepStrictEqual(g.score, [1, 0]);
});

test("memory: a second flip on a seen card with no chance is a reflip", () => {
  // 0 apple, 1 car (miss); then 3 ball (new, its match unseen), 0 apple (seen, no chance) -> reflip
  const g = M.replay({ deck: EX, first: 0, moves: [0, 1, 3, 0], solo: true });
  assert.deepStrictEqual(g.labels.map(l => l.label), ["new", "new", "new", "reflip"]);
  assert.strictEqual(g.stats[0].reflips, 1);
  assert.strictEqual(g.stats[0].startReflips, 0);
  assert.strictEqual(g.stats[0].firstWaste, "reflip");
});

test("memory: legal rejects face-up, matched, out of range and finished", () => {
  const game = { deck: EX, first: 0, moves: [0], solo: true };
  assert.strictEqual(M.legal(game, 0), false);
  assert.strictEqual(M.legal(game, 1), true);
  assert.strictEqual(M.legal({ ...game, moves: [0, 5] }, 5), false);
  assert.strictEqual(M.legal(game, 8), false);
  assert.strictEqual(M.legal(game, 1.5), false);
  assert.strictEqual(M.legal({ ...game, moves: EX_MOVES }, 1), false);
});

test("memory: stars at the thresholds for every size", () => {
  const T = { 4: [14, 20], 6: [22, 32], 8: [30, 44], 10: [38, 56] };
  for (const p of M.SIZES) {
    const [a, b] = T[p];
    assert.strictEqual(M.stars(p, p * 2), 3);
    assert.strictEqual(M.stars(p, a), 3);
    assert.strictEqual(M.stars(p, a + 1), 2);
    assert.strictEqual(M.stars(p, b), 2);
    assert.strictEqual(M.stars(p, b + 1), 1);
    assert.strictEqual(M.stars(p, 500), 1);
  }
  assert.strictEqual(M.level(4), 1); assert.strictEqual(M.level(10), 4);
});

test("memory: robot memory is limited, newest first, and forgets pairs", () => {
  const always = { memory: 2, notice: 1, newFirst: true }, never = { memory: 2, notice: 0, newFirst: true };
  let m = M.observe([], 0, "apple", always);
  m = M.observe(m, 1, "car", always);
  m = M.observe(m, 2, "cat", always);
  assert.deepStrictEqual(m.map(x => x.pos), [2, 1]);
  m = M.observe(m, 1, "car", always);
  assert.deepStrictEqual(m.map(x => x.pos), [1, 2]);
  assert.deepStrictEqual(M.observe(m, 3, "ball", never), m);
  assert.deepStrictEqual(M.forget(m, [1, 4]).map(x => x.pos), [2]);
  for (const l of ["easy", "medium", "hard"]) {
    let mm = [];
    for (let i = 0; i < 20; i++) mm = M.observe(mm, i, "x" + i, l, () => 0);
    assert.strictEqual(mm.length, M.ROBOT[l].memory);
  }
});

test("memory: robot takes a known pair, goes back for a remembered match, else turns a new card", () => {
  const mem = [{ pos: 5, name: "apple" }, { pos: 3, name: "ball" }, { pos: 0, name: "apple" }];
  const down = [0, 1, 2, 3, 4, 5, 6, 7];
  const a = M.choose(mem, down, "medium", M.seeded(1), null);
  assert.ok(a === 5 || a === 0);
  assert.strictEqual(M.choose(mem, down, "hard", M.seeded(1), { pos: 6, name: "ball" }), 3);
  // No pair known: medium/hard turn a card that is not in the list
  const mem2 = [{ pos: 3, name: "ball" }, { pos: 0, name: "apple" }];
  for (let i = 0; i < 50; i++) assert.ok(![0, 3].includes(M.choose(mem2, down, "hard", M.seeded(i), null)));
});

test("memory: robot never chooses a face-up or matched card (every level and size)", () => {
  const rng = M.seeded(99);
  for (const pairs of M.SIZES) for (const lvl of ["easy", "medium", "hard"]) for (let k = 0; k < 30; k++) {
    const deck = M.buildDeck(pairs, [], rng), game = { deck, first: 0, moves: [], solo: false };
    let mem = [];
    for (let guard = 0; guard < 1000; guard++) {
      const g = M.replay(game);
      if (g.over) break;
      const first = g.up.length ? { pos: g.up[0], name: deck[g.up[0]] } : null;
      const pos = M.choose(mem, M.faceDown(g), lvl, rng, first);
      assert.ok(M.legal(game, pos), `${lvl} ${pairs} chose ${pos}`);
      assert.ok(g.owner[pos] < 0 && !g.up.includes(pos));
      game.moves.push(pos);
      mem = M.observe(mem, pos, deck[pos], lvl, rng);
      const g2 = M.replay(game);
      if (g2.last && g2.last.pair) mem = M.forget(mem, [g2.last.a, g2.last.b]);
    }
    assert.ok(M.replay(game).over);
  }
});

test("memory: robot only uses cards it has seen face up", () => {
  // The Robot is never given the deck: its choice depends only on its list, the face-down
  // positions and the random source. Two different boards, same list and seed -> same card.
  const down = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], mem = [{ pos: 2, name: "bus" }];
  for (let i = 0; i < 20; i++)
    assert.strictEqual(M.choose(mem, down, "hard", M.seeded(i), null), M.choose(mem.slice(), down.slice(), "hard", M.seeded(i), null));
  // With an empty memory it can't find a pair on purpose: a first pick on a fresh board is the same on any board.
  const r1 = M.seeded(7), r2 = M.seeded(7);
  for (let i = 0; i < 20; i++) assert.strictEqual(M.choose([], down, "hard", r1, null), M.choose([], down, "hard", r2, null));
  // In whole games, every card in its memory was face up earlier in play, with the right name.
  const rng = M.seeded(2024);
  for (let k = 0; k < 200; k++) {
    const deck = M.buildDeck(6, [], rng), game = { deck, first: k % 2, moves: [], solo: false }, shown = new Set();
    let mem = [];
    for (let guard = 0; guard < 1000; guard++) {
      const g = M.replay(game);
      if (g.over) break;
      for (const m of mem) { assert.ok(shown.has(m.pos), "remembered a card it never saw"); assert.strictEqual(m.name, deck[m.pos]); }
      const first = g.up.length ? { pos: g.up[0], name: deck[g.up[0]] } : null;
      const pos = M.choose(mem, M.faceDown(g), "hard", rng, first);
      // A pair from its list only uses positions it holds
      if (first && deck[pos] === first.name && M.recall(mem, first.name, first.pos) >= 0) assert.ok(shown.has(pos));
      game.moves.push(pos); shown.add(pos);
      mem = M.observe(mem, pos, deck[pos], "hard", rng);
      const g2 = M.replay(game);
      if (g2.last && g2.last.pair) mem = M.forget(mem, [g2.last.a, g2.last.b]);
    }
  }
});

test("memory: seeded tuning check, Easy < Medium < Hard (2,000 games each, 12 cards)", () => {
  // A "child" with memory 4 that notices 80% of cards and turns a new card first, no peek.
  const child = { memory: 4, notice: 0.8, newFirst: true }, rate = {};
  for (const lvl of ["easy", "medium", "hard"]) {
    const rng = M.seeded(2026);
    let ok = 0;
    for (let i = 0; i < 2000; i++) { const s = M.simulate(6, [child, lvl], i % 2, rng).g.score; if (s[0] >= s[1]) ok++; }
    rate[lvl] = ok / 2000;
  }
  const show = JSON.stringify(rate);
  assert.ok(rate.easy > rate.medium && rate.medium > rate.hard, "levels out of order " + show);
  // Targets (learning design): ~85% vs Easy, 45–60% vs Medium, 25–40% vs Hard. Small slack for the seed.
  assert.ok(rate.easy >= 0.8 && rate.easy <= 0.92, "easy " + show);
  assert.ok(rate.medium >= 0.45 && rate.medium <= 0.62, "medium " + show);
  assert.ok(rate.hard >= 0.25 && rate.hard <= 0.42, "hard " + show);
});

console.log(`\n${passed} passed` + (process.exitCode ? ", some FAILED" : ""));
