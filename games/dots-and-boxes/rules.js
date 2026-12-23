/* Dots and boxes: rules and the Robot player. No page code, so the same file
   runs in the game page (window.DotsRules), in Node tests and, later, on a server.

   Edges are numbered: all horizontal ones row by row, then all vertical ones.
   A game is { size, first, moves }: replay() rebuilds everything else from it. */
(function (root) {
  "use strict";
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const total = n => 2 * n * (n + 1);

  function layout(n) {
    const H = n * (n + 1), boxes = [], touch = Array.from({ length: total(n) }, () => []);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const e = [r * n + c, (r + 1) * n + c, H + r * (n + 1) + c, H + r * (n + 1) + c + 1];
      e.forEach(i => touch[i].push(boxes.length)); boxes.push(e);
    }
    return { n, boxes, touch };
  }
  const sides = (L, on, b) => L.boxes[b].reduce((t, e) => t + (on[e] ? 1 : 0), 0);
  const closes = (L, on, e) => L.touch[e].filter(b => sides(L, on, b) === 3).length;
  const open = on => on.flatMap((v, i) => v ? [] : [i]);
  const isSafe = (L, on, e) => L.touch[e].every(b => sides(L, on, b) < 2);

  // Closing a box gives another turn; one line can close two boxes.
  function replay(L, first, moves) {
    const on = Array(L.touch.length).fill(false), owner = Array(L.boxes.length).fill(-1), who = [];
    let t = first;
    for (const e of moves) {
      who.push(t); const got = L.touch[e].filter(b => sides(L, on, b) === 3);
      on[e] = true; got.forEach(b => owner[b] = t); if (!got.length) t = 1 - t;
    }
    return { on, owner, who, turn: t, over: moves.length === on.length };
  }
  const count = owner => [0, 1].map(p => owner.filter(x => x === p).length);

  // Is `e` a legal next move for this game? (used by the page now, the server later)
  const legal = (L, moves, e) => Number.isInteger(e) && e >= 0 && e < L.touch.length && moves.indexOf(e) < 0;

  // Take every box on offer; returns how many, and the board afterwards.
  function greedy(L, on) {
    on = [...on]; let got = 0;
    for (let e; (e = open(on).find(i => closes(L, on, i))) !== undefined;) { got += closes(L, on, e); on[e] = true; }
    return { got, on };
  }
  const after = (L, on, e) => { const c = [...on]; c[e] = true; return c; };

  // Exact endgame: best margin for the player to move, for every subset of the free edges.
  function solve(L, on, f) {
    const k = f.length, full = (1 << k) - 1, val = new Int8Array(1 << k);
    const need = f.map(e => L.touch[e].map(b => L.boxes[b].reduce((m, x) => x === e || on[x] ? m : m | 1 << f.indexOf(x), 0)));
    const score = (m, j) => { let c = 0; for (const q of need[j]) if ((m & q) === q) c++; const v = val[m | 1 << j]; return c ? c + v : -v; };
    for (let m = full - 1; m > 0; m--) { let best = -99; for (let j = 0; j < k; j++) if (!(m >> j & 1)) { const v = score(m, j); if (v > best) best = v; } val[m] = best; }
    const v = f.map((e, j) => score(0, j)), top = Math.max(...v);
    return pick(f.filter((e, j) => v[j] === top));
  }

  // mode: "easy" | "medium" | "hard". Hard plays the last 18 lines perfectly.
  function choose(L, on, mode) {
    const f = open(on), take = f.filter(e => closes(L, on, e)), safe = f.filter(e => isSafe(L, on, e));
    if (mode === "easy") return take.length && Math.random() < .7 ? pick(take) : pick(f);
    if (mode === "hard" && f.length <= 18) return solve(L, on, f);
    if (take.length) {
      if (mode === "hard") {
        const g = greedy(L, on), left = open(g.on);
        // Near the end, give up the last two boxes of a row so the other player must open the next one.
        if (g.got === 2 && left.length && !left.some(e => isSafe(L, g.on, e)) && Math.min(...left.map(e => greedy(L, after(L, g.on, e)).got)) > 2) {
          const gift = f.find(e => !closes(L, on, e) && greedy(L, after(L, on, e)).got === 2);
          if (gift !== undefined) return gift;
        }
      }
      return pick(take);
    }
    if (safe.length) return pick(safe);
    if (mode === "medium") return pick(f);
    const cost = f.map(e => greedy(L, after(L, on, e)).got), low = Math.min(...cost), cheap = f.filter((e, i) => cost[i] === low);
    const ways = e => { const a = after(L, on, e); return open(a).filter(i => closes(L, a, i)).length; };
    const most = Math.max(...cheap.map(ways));
    return pick(cheap.filter(e => ways(e) === most));
  }

  const api = { total, layout, sides, closes, open, isSafe, replay, count, legal, greedy, after, solve, choose };
  if (typeof module === "object" && module.exports) module.exports = api; else root.DotsRules = api;
})(typeof self !== "undefined" ? self : this);
