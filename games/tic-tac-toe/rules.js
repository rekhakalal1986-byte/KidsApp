/* Tic tac toe: rules and the Robot player. No page code, so the same file
   runs in the game page (window.TttRules), in Node tests and, later, on a server.

   Cells are 0–8, row by row. A round is { first, moves }: "x" is player 1,
   "o" is player 2 or the Robot. grid() rebuilds the board from the moves. */
(function (root) {
  "use strict";
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const other = p => p === "x" ? "o" : "x";
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const turn = (first, moves) => moves.length % 2 ? other(first) : first;
  function grid(first, moves) { const b = Array(9).fill(""); moves.forEach((c, i) => b[c] = i % 2 ? other(first) : first); return b; }
  const winLine = b => LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]);
  const free = b => b.flatMap((v, i) => v ? [] : [i]);
  const over = b => !!winLine(b) || !free(b).length;
  // "x", "o", "d" (draw) or "" (still playing)
  const result = b => { const w = winLine(b); return w ? b[w[0]] : free(b).length ? "" : "d"; };
  const legal = (first, moves, c) => { const b = grid(first, moves); return Number.isInteger(c) && c >= 0 && c < 9 && !b[c] && !over(b); };

  function value(b, p, depth) {            // best result for p, who is about to move
    if (winLine(b)) return depth - 10;
    const f = free(b); if (!f.length) return 0;
    let best = -99;
    for (const c of f) { b[c] = p; best = Math.max(best, -value(b, other(p), depth + 1)); b[c] = ""; }
    return best;
  }
  // mode: "easy" (random), "medium" (wins or blocks when it can), "hard" (never loses)
  function choose(b, p, mode) {
    b = b.slice();
    const f = free(b);
    const finish = q => f.find(c => { b[c] = q; const w = winLine(b); b[c] = ""; return w; });
    if (mode === "easy") return pick(f);
    if (mode === "medium") { const w = finish(p); if (w !== undefined) return w; const k = finish(other(p)); return k !== undefined ? k : pick(f); }
    if (f.length === 9) return pick([0, 2, 4, 6, 8]);
    const v = f.map(c => { b[c] = p; const r = -value(b, other(p), 1); b[c] = ""; return r; }), top = Math.max(...v);
    return pick(f.filter((c, i) => v[i] === top));
  }

  const api = { LINES, other, turn, grid, winLine, free, over, result, legal, choose };
  if (typeof module === "object" && module.exports) module.exports = api; else root.TttRules = api;
})(typeof self !== "undefined" ? self : this);
