/* Mancala (Kalah-style): rules, counters and the Robot player. No page code, so the
   same file runs in the game page (window.MancalaRules), in Node tests and, later,
   on a server.

   The board is one array of 2n + 2 slots, in sowing order:
     0 … n-1     player 1's cups, left to right
     n           player 1's store
     n+1 … 2n    player 2's / Robot's cups (right to left as player 1 sees them)
     2n+1        player 2's store
   The cup across from cup i is 2n - i. Players are 0 (player 1) and 1 (player 2 / Robot).

   A game is { pits, seeds, first, moves }: `moves` are the cups picked, in order.
   replay() rebuilds everything else from it (board, whose turn, counters). */
(function (root) {
  "use strict";

  // Robot constants (not settings, so the three levels always mean the same thing).
  // Tuned with the seeded simulation in tests/rules.test.js against a "child" stand-in
  // (Medium rules, 30% random moves, first in half the games). Her wins + ties come out at
  // about 75% / 82% vs Easy, 38% / 39% vs Medium and 27% / 24% vs Hard (4x3 / 6x3).
  // The design's first values (p 0.5, look-ahead 4, slip 1/8) gave 66–74% vs Easy and
  // only 10–20% vs Hard, so p went down, and Hard looks 3 ahead and slips half the time.
  const ROBOT = {
    easyFree: 0.2,   // Easy takes a free-turn move this often when one exists
    depth: 3,        // Hard looks this many sowings ahead (a free turn = same player again)
    slip: 0.5,       // Hard plays the Medium choice instead this often
  };
  const PITS = [4, 6], SEEDS = [3, 4], LEVELS = ["easy", "medium", "hard"];

  function seeded(seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rnd = rng => typeof rng === "function" ? rng : Math.random;
  const pick = (a, rng) => a[Math.floor(rnd(rng)() * a.length)];

  const pitsOf = b => (b.length - 2) / 2;
  const store = (n, p) => p ? 2 * n + 1 : n;
  const isStore = (n, i) => i === n || i === 2 * n + 1;
  // Whose cup is slot i: 0, 1, or -1 for a store.
  const side = (n, i) => i >= 0 && i < n ? 0 : i > n && i <= 2 * n ? 1 : -1;
  const across = (n, i) => 2 * n - i;
  const cups = (n, p) => Array.from({ length: n }, (_, k) => p ? n + 1 + k : k);

  function start(n, s) {
    const b = Array(2 * n + 2).fill(s);
    b[n] = 0; b[2 * n + 1] = 0;
    return b;
  }
  const rowEmpty = (b, p) => cups(pitsOf(b), p).every(i => !b[i]);
  const isOver = b => rowEmpty(b, 0) || rowEmpty(b, 1);
  const score = b => { const n = pitsOf(b); return [b[n], b[2 * n + 1]]; };
  const total = b => b.reduce((t, x) => t + x, 0);

  function legalMoves(b, p) {
    if (isOver(b)) return [];
    return cups(pitsOf(b), p).filter(i => b[i] > 0);
  }
  const legal = (b, p, i) => Number.isInteger(i) && (p === 0 || p === 1) && legalMoves(b, p).indexOf(i) >= 0;

  // The slots a pile from cup i drops into, in order (the other player's store is skipped).
  function path(b, p, i) {
    const n = pitsOf(b), L = b.length, skip = store(n, 1 - p), out = [];
    let k = i, left = b[i];
    while (left > 0) { k = (k + 1) % L; if (k === skip) continue; out.push(k); left--; }
    return out;
  }

  // THE capture rule, in one place so a grown-up can switch variants later.
  // `a` is the board just after the last seed dropped into slot `last`.
  // Returns how many seeds are taken from across (0 = no capture).
  // Kalah variant used here: the last seed lands in one of the mover's own cups that was
  // empty before it, and the cup straight across has at least 1 seed.
  function captureSeeds(a, p, last) {
    const n = pitsOf(a);
    if (side(n, last) !== p || a[last] !== 1) return 0;
    return a[across(n, last)];
  }

  // Each player moves the seeds still in their own row into their own store.
  function sweep(b) {
    const n = pitsOf(b), a = b.slice(), swept = [0, 0];
    for (const p of [0, 1]) for (const i of cups(n, p)) { swept[p] += a[i]; a[store(n, p)] += a[i]; a[i] = 0; }
    return { board: a, swept };
  }

  // The bare move, used by the Robot's search (fast, no extras).
  function apply(b, p, i) {
    const L = b.length, n = (L - 2) / 2, skip = p ? n : 2 * n + 1, own = p ? 2 * n + 1 : n, a = b.slice();
    let left = a[i], k = i; a[i] = 0;
    while (left > 0) { k++; if (k === L) k = 0; if (k === skip) continue; a[k]++; left--; }
    const free = k === own;
    let cap = 0;
    if (!free) { cap = captureSeeds(a, p, k); if (cap > 0) { a[own] += cap + 1; a[across(n, k)] = 0; a[k] = 0; } }
    return { a, last: k, free, cap };
  }

  // One full move with everything the page needs to show it.
  //   path      slots the seeds drop into, in order
  //   skips     indexes into path where the seed hopped over the other store just before landing
  //   last      the landing slot; free = it is the mover's store
  //   capture   { cup, from, seeds } (seeds = taken from across, not counting the landing seed) or null
  //   nothingAcross  last seed in the mover's own empty cup, but nothing across
  //   played    the board after the move, before any end sweep
  //   board     the board after the move (and the sweep, if the game ended)
  //   over, swept [p0, p1], next (who moves next; -1 when over)
  function sow(b, p, i) {
    const n = pitsOf(b), pth = path(b, p, i), L = b.length, skips = [];
    pth.forEach((k, j) => { const prev = j ? pth[j - 1] : i; if ((prev + 1) % L !== k) skips.push(j); });
    const r = apply(b, p, i), last = r.last;
    const capture = r.cap > 0 ? { cup: last, from: across(n, last), seeds: r.cap } : null;
    const nothingAcross = !r.free && !capture && side(n, last) === p && r.a[last] === 1;
    const over = isOver(r.a);
    const sw = over ? sweep(r.a) : { board: r.a, swept: [0, 0] };
    return { p, from: i, seeds: b[i], path: pth, skips, last, free: r.free, capture, nothingAcross,
      played: r.a, board: sw.board, over, swept: sw.swept, next: over ? -1 : r.free ? p : 1 - p };
  }

  // What the landing hint shows for a look: sow() plus the path tags.
  // tags: { slot: number } with the LAST drop number for each slot (laps show only the last),
  // never on the cup the seeds came from.
  function preview(b, p, i) {
    const r = sow(b, p, i), tags = {};
    r.path.forEach((k, j) => { if (k !== i) tags[k] = j + 1; });
    r.tags = tags;
    return r;
  }

  const blank = () => ({ moves: 0, freeTurns: 0, freeTurnChances: 0, captures: 0, captureChances: 0, capturedSeeds: 0, missedFree: 0 });

  // Rebuild a game from its moves. ok = false if a move was not legal (the rest is ignored).
  // stats[p]: moves, freeTurns, freeTurnChances, captures, captureChances, capturedSeeds,
  //   missedFree (had a free-turn move and picked another cup).
  function replay(game) {
    const n = game.pits, b0 = start(n, game.seeds), stats = [blank(), blank()], who = [], log = [];
    let b = b0, turn = game.first ? 1 : 0, ok = true;
    for (const m of game.moves || []) {
      if (!legal(b, turn, m)) { ok = false; break; }
      const opts = legalMoves(b, turn).map(i => apply(b, turn, i)), st = stats[turn];
      const canFree = opts.some(o => o.free);
      if (canFree) st.freeTurnChances++;
      if (opts.some(o => o.cap > 0)) st.captureChances++;
      const r = sow(b, turn, m);
      st.moves++;
      if (r.free) st.freeTurns++; else if (canFree) st.missedFree++;
      if (r.capture) { st.captures++; st.capturedSeeds += r.capture.seeds; }
      who.push(turn); log.push(r);
      b = r.board;
      if (r.over) break;
      turn = r.next;
    }
    const over = isOver(b);
    return { ok, board: b, turn, over, who, log, last: log.length ? log[log.length - 1] : null, stats, score: score(b), moves: log.length };
  }
  const result = b => { const s = score(b); return s[0] === s[1] ? "draw" : s[0] > s[1] ? "p1" : "p2"; };

  // ---- the Robot ----
  // Medium: a free turn (the one closest to the store first, so the others still work),
  // else the capture that takes the most seeds, else a random cup.
  function mediumChoice(b, p, rng) {
    const n = pitsOf(b), moves = legalMoves(b, p);
    if (!moves.length) return -1;
    const res = moves.map(i => apply(b, p, i));
    const free = moves.filter((_, j) => res[j].free);
    if (free.length) return free.reduce((x, y) => store(n, p) - y < store(n, p) - x ? y : x);
    const most = Math.max(...res.map(r => r.cap));
    if (most > 0) return pick(moves.filter((_, j) => res[j].cap === most), rng);
    return pick(moves, rng);
  }

  // Store difference for player `me` after looking `depth` sowings ahead (alpha-beta).
  function search(b, toMove, depth, me, alpha, beta) {
    const n = pitsOf(b), diff = b[store(n, me)] - b[store(n, 1 - me)];
    if (depth === 0 || isOver(b)) return diff;
    const moves = legalMoves(b, toMove), max = toMove === me;
    let best = max ? -Infinity : Infinity;
    for (const m of moves) {
      const r = apply(b, toMove, m), over = isOver(r.a), a = over ? sweep(r.a).board : r.a;
      const v = search(a, over ? toMove : r.free ? toMove : 1 - toMove, depth - 1, me, alpha, beta);
      if (max) { if (v > best) best = v; if (best > alpha) alpha = best; }
      else { if (v < best) best = v; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }
  // The value of each legal move for player p (exact, so ties can be found).
  function rootValues(b, p, depth) {
    return legalMoves(b, p).map(m => {
      const r = apply(b, p, m), over = isOver(r.a), a = over ? sweep(r.a).board : r.a;
      return { m, v: search(a, over ? p : r.free ? p : 1 - p, depth - 1, p, -Infinity, Infinity) };
    });
  }

  // level: "easy" | "medium" | "hard". Uses only the board and the rules; returns a legal cup (or -1).
  function choose(b, p, level, rng) {
    rng = rnd(rng);
    const moves = legalMoves(b, p);
    if (!moves.length) return -1;
    if (level === "easy") {
      const free = moves.filter(i => apply(b, p, i).free);
      if (free.length && rng() < ROBOT.easyFree) return pick(free, rng);
      return pick(moves, rng);
    }
    if (level === "hard") {
      if (rng() < ROBOT.slip) return mediumChoice(b, p, rng);
      const vals = rootValues(b, p, ROBOT.depth), top = Math.max(...vals.map(x => x.v));
      const best = vals.filter(x => x.v === top).map(x => x.m);
      if (best.length === 1) return best[0];
      const med = mediumChoice(b, p, rng);
      return best.indexOf(med) >= 0 ? med : pick(best, rng);
    }
    return mediumChoice(b, p, rng);
  }

  // A whole game between two pickers: each is a level name or a function (board, p, rng) -> cup.
  function simulate(n, s, players, first, rng) {
    const game = { pits: n, seeds: s, first, moves: [] };
    let b = start(n, s), turn = first;
    for (let guard = 0; guard < 1000 && !isOver(b); guard++) {
      const pl = players[turn], m = typeof pl === "function" ? pl(b, turn, rng) : choose(b, turn, pl, rng);
      game.moves.push(m);
      const r = sow(b, turn, m);
      b = r.board; if (!r.over) turn = r.next;
    }
    return { game, board: b, score: score(b) };
  }

  const api = { ROBOT, PITS, SEEDS, LEVELS, seeded, pitsOf, store, isStore, side, across, cups, start, rowEmpty, isOver, score, total,
    legalMoves, legal, path, captureSeeds, sweep, apply, sow, preview, replay, result, mediumChoice, rootValues, choose, simulate };
  if (typeof module === "object" && module.exports) module.exports = api; else root.MancalaRules = api;
})(typeof self !== "undefined" ? self : this);
