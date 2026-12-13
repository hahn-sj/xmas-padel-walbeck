// Reine Turnierlogik ohne DOM – getestet in logic.test.js.

const key = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);
const SPLITS = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];

export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Lost eine Runde aus. history = bisherige Runden ({matches, sitOut}).
export function drawRound(ids, courts, history, rand = Math.random) {
  const n = Math.min(courts, Math.floor(ids.length / 4)) * 4;
  if (!n) throw new Error('Mindestens 4 aktive Spieler und 1 Court nötig.');

  const sat = new Map(), partner = new Map(), opp = new Map();
  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const r of history) {
    for (const id of r.sitOut) inc(sat, id);
    for (const { a, b } of r.matches) {
      inc(partner, key(...a));
      inc(partner, key(...b));
      for (const x of a) for (const y of b) inc(opp, key(x, y));
    }
  }

  // Wer zuletzt ausgesetzt hat, kommt ans Ende; sonst wer am seltensten ausgesetzt hat zuerst.
  const lastSat = new Set(history.at(-1)?.sitOut ?? []);
  const order = shuffle(ids, rand).sort(
    (x, y) => lastSat.has(x) - lastSat.has(y) || (sat.get(x) || 0) - (sat.get(y) || 0),
  );
  const sitOut = order.slice(0, ids.length - n);
  const players = order.slice(ids.length - n);

  const get = (m, x, y) => m.get(key(x, y)) || 0;
  const best = (g) => {
    let r;
    for (const [i, j, k, l] of SPLITS) {
      // Partner-Wiederholung wiegt viel schwerer als Gegner-Wiederholung.
      const cost = 100 * (get(partner, g[i], g[j]) + get(partner, g[k], g[l]))
        + get(opp, g[i], g[k]) + get(opp, g[i], g[l]) + get(opp, g[j], g[k]) + get(opp, g[j], g[l]);
      if (!r || cost < r.cost) r = { cost, a: [g[i], g[j]], b: [g[k], g[l]] };
    }
    return r;
  };
  const total = (p) => {
    let s = 0;
    for (let i = 0; i < n; i += 4) s += best(p.slice(i, i + 4)).cost;
    return s;
  };

  // Zufallsstarts + Tausch-Verbesserung zwischen Gruppen.
  let bestP, bestCost = Infinity;
  for (let t = 0; t < 30 && bestCost > 0; t++) {
    const p = shuffle(players, rand);
    let cost = total(p), improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (i >> 2 === j >> 2) continue;
          [p[i], p[j]] = [p[j], p[i]];
          const c = total(p);
          if (c < cost) { cost = c; improved = true; } else [p[i], p[j]] = [p[j], p[i]];
        }
      }
    }
    if (cost < bestCost) { bestCost = cost; bestP = p; }
  }

  const matches = [];
  for (let i = 0; i < n; i += 4) {
    const { a, b } = best(bestP.slice(i, i + 4));
    matches.push({ court: i / 4 + 1, a, b, score: [null, null] });
  }
  return { matches, sitOut };
}

export const matchDone = (m) => m.score.every((v) => v != null);
export const roundDone = (r) => r.matches.every(matchDone);

// ---------- Turnierablauf: alles, was Runden anlegt, ersetzt oder streicht. t = gespeicherter Turnierstand ----------

export const activeIds = (t) => t.players.filter((p) => p.active).map((p) => p.id);
const draw = (t, history = t.rounds) => drawRound(activeIds(t), t.settings.courts, history);

// Bei „Plan vorab“ fehlende Runden bis zur Rundenzahl ergänzen.
export function fillPlan(t) {
  if (t.settings.schedule === 'plan') while (t.rounds.length < t.settings.rounds) t.rounds.push(draw(t));
}

// Runden nach der aktuellen neu auslosen (nur bei „Plan vorab“ gibt es welche).
export function replan(t) {
  t.undo = null;
  t.rounds.length = t.current + 1;
  fillPlan(t);
}

export function startTournament(t, names) {
  t.players = names.map((name, i) => ({ id: i + 1, name, active: true }));
  t.phase = 'play';
  t.current = 0;
  t.rounds = [];
  t.rounds.push(draw(t));
  replan(t);
}

export function nextRound(t) {
  t.current++;
  t.undo = null;
  if (!t.rounds[t.current]) t.rounds.push(draw(t));
}

export function redraw(t) {
  const before = t.rounds.slice(t.current);
  t.rounds[t.current] = draw(t, t.rounds.slice(0, t.current));
  replan(t);
  t.undo = before;
}

export function undoRedraw(t) {
  if (!t.undo) return false;
  t.rounds.splice(t.current, Infinity, ...t.undo);
  t.undo = null;
  fillPlan(t); // die Rundenzahl kann seit dem Auslosen erhöht worden sein
}

// Eine angefangene Runde zählt nicht und fällt weg, genauso alle geplanten.
export function endTournament(t) {
  if (!roundDone(t.rounds[t.current])) t.current--;
  t.rounds.length = t.current + 1;
  t.phase = 'done';
  t.undo = null;
}

export function resume(t) {
  t.phase = 'play';
  if (t.settings.end === 'fixed') t.settings.rounds = t.rounds.length + 1;
  t.current = t.rounds.length;
  t.rounds.push(draw(t));
}

// ---------- Ergebnisse und Tabelle ----------

// Alle möglichen Ergebnisse bei fester Punktzahl, knappe Siege zuerst; Unentschieden nur bei gerader Summe.
export function possibleScores(total) {
  const wins = [];
  for (let w = Math.floor(total / 2) + 1; w <= total; w++) wins.push(w);
  return {
    a: wins.map((w) => [w, total - w]),
    draw: total % 2 ? null : [total / 2, total / 2],
    b: wins.map((w) => [total - w, w]),
  };
}

const cmp = (a, b) => b.points - a.points || b.diff - a.diff || b.wins - a.wins
  || b.draws - a.draws || a.losses - b.losses;

// Tabelle mit Platzierung; gleiche Werte = geteilter Platz.
export function standings(players, rounds) {
  const rows = new Map(players.map((p) => [p.id, {
    id: p.id, name: p.name, active: p.active, points: 0, diff: 0, games: 0, wins: 0, draws: 0, losses: 0,
  }]));
  for (const r of rounds) {
    for (const m of r.matches) {
      const [x, y] = m.score;
      if (x == null || y == null) continue;
      for (const [team, own, other] of [[m.a, x, y], [m.b, y, x]]) {
        for (const id of team) {
          const e = rows.get(id);
          e.points += own;
          e.diff += own - other;
          e.games++;
          if (own > other) e.wins++; else if (own < other) e.losses++; else e.draws++;
        }
      }
    }
  }
  const list = [...rows.values()].sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name, 'de'));
  list.forEach((e, i) => { e.rank = i && !cmp(e, list[i - 1]) ? list[i - 1].rank : i + 1; });
  return list;
}
