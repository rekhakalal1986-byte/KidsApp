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

console.log(`\n${passed} passed` + (process.exitCode ? ", some FAILED" : ""));
