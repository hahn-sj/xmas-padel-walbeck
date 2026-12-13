import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { drawRound, standings, possibleScores, roundDone, replan, fillPlan, startTournament, nextRound, redraw, undoRedraw, endTournament, resume } from './logic.js';

// Deterministischer Zufall für reproduzierbare Tests.
const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const ids = (n) => Array.from({ length: n }, (_, i) => i + 1);

function play(n, courts, rounds, rand) {
  const history = [];
  for (let r = 0; r < rounds; r++) history.push(drawRound(ids(n), courts, history, rand));
  return history;
}

test('12 Spieler, 3 Courts: jeder spielt, keine Partner-Wiederholung in 6 Runden', () => {
  const h = play(12, 3, 6, seeded(1));
  const seen = new Set();
  for (const r of h) {
    assert.equal(r.sitOut.length, 0);
    assert.deepEqual(r.matches.flatMap((m) => [...m.a, ...m.b]).sort((a, b) => a - b), ids(12));
    for (const { a, b } of r.matches) {
      for (const t of [a, b]) {
        const k = [...t].sort().join('|');
        assert.ok(!seen.has(k), `Partner ${k} doppelt`);
        seen.add(k);
      }
    }
  }
});

test('13 Spieler: in 13 Runden setzt jeder genau einmal aus', () => {
  const h = play(13, 3, 13, seeded(2));
  const count = h.flatMap((r) => r.sitOut).sort((a, b) => a - b);
  assert.deepEqual(count, ids(13));
});

test('14 Spieler: niemand setzt zweimal hintereinander aus, Verteilung gleichmäßig', () => {
  const h = play(14, 3, 10, seeded(3));
  for (let i = 1; i < h.length; i++) {
    for (const id of h[i].sitOut) assert.ok(!h[i - 1].sitOut.includes(id));
  }
  const c = {};
  h.flatMap((r) => r.sitOut).forEach((id) => { c[id] = (c[id] || 0) + 1; });
  const v = ids(14).map((id) => c[id] || 0);
  assert.ok(Math.max(...v) - Math.min(...v) <= 1);
});

test('mehr Spieler als Courts Platz bieten: überzählige setzen aus; zu wenige Spieler: Fehler', () => {
  const r = drawRound(ids(6), 3, []);
  assert.equal(r.matches.length, 1);
  assert.equal(r.sitOut.length, 2);
  assert.throws(() => drawRound(ids(3), 3, []));
});

test('Tabelle: Sortierung Punkte → +/− → S → U → N und geteilte Plätze', () => {
  const players = ids(8).map((id) => ({ id, name: `P${id}`, active: true }));
  const rounds = [{
    sitOut: [],
    matches: [
      { a: [1, 2], b: [3, 4], score: [15, 9] },
      { a: [5, 6], b: [7, 8], score: [12, 12] },
    ],
  }];
  const t = standings(players, rounds);
  assert.deepEqual(t.map((e) => [e.id, e.rank]), [[1, 1], [2, 1], [5, 3], [6, 3], [7, 3], [8, 3], [3, 7], [4, 7]]);
  assert.deepEqual(
    { points: t[0].points, diff: t[0].diff, games: t[0].games, wins: t[0].wins, draws: t[0].draws, losses: t[0].losses },
    { points: 15, diff: 6, games: 1, wins: 1, draws: 0, losses: 0 },
  );
  assert.equal(t.find((e) => e.id === 5).draws, 1);
  assert.equal(t.find((e) => e.id === 3).losses, 1);
});

test('Tabelle: bei gleichen Punkten entscheidet +/−, danach Siege', () => {
  const players = ids(8).map((id) => ({ id, name: `P${id}`, active: true }));
  const rounds = [{ sitOut: [], matches: [
    { a: [1, 2], b: [3, 4], score: [10, 0] }, // 1,2: 10 Pkt, +10
    { a: [5, 6], b: [7, 8], score: [10, 5] }, // 5,6: 10 Pkt, +5
  ] }];
  const t = standings(players, rounds);
  assert.deepEqual(t.slice(0, 4).map((e) => e.rank), [1, 1, 3, 3]);
  assert.deepEqual(t.slice(0, 2).map((e) => e.id), [1, 2]);
});

test('Tabelle: unvollständige Ergebnisse zählen nicht', () => {
  const players = ids(4).map((id) => ({ id, name: `P${id}`, active: true }));
  const t = standings(players, [{ sitOut: [], matches: [{ a: [1, 2], b: [3, 4], score: [10, null] }] }]);
  assert.ok(t.every((e) => e.games === 0 && e.rank === 1));
});

test('Mögliche Ergebnisse: gerade Summe mit, ungerade ohne Unentschieden', () => {
  const even = possibleScores(24);
  assert.deepEqual([even.a[0], even.a.at(-1), even.draw, even.b[0], even.b.at(-1)], [[13, 11], [24, 0], [12, 12], [11, 13], [0, 24]]);
  assert.equal(even.a.length + even.b.length + 1, 25);
  const odd = possibleScores(21);
  assert.deepEqual([odd.a[0], odd.draw, odd.b[0]], [[11, 10], null, [10, 11]]);
  assert.equal(odd.a.length + odd.b.length, 22);
});

test('Runde ist erst mit allen Ergebnissen fertig, 0 zählt als Ergebnis', () => {
  assert.equal(roundDone({ matches: [{ score: [24, 0] }, { score: [null, null] }] }), false);
  assert.equal(roundDone({ matches: [{ score: [24, 0] }, { score: [0, 24] }] }), true);
});

// ---------- Turnierablauf ----------

const tournament = (settings = {}, n = 12) => {
  const t = { phase: 'setup', settings: { courts: 3, end: 'fixed', rounds: 6, schedule: 'round', ...settings }, players: [], rounds: [], current: 0, undo: null };
  startTournament(t, ids(n).map((i) => `P${i}`));
  return t;
};
const score = (r) => r.matches.forEach((m) => { m.score = [15, 9]; });
const playing = (r) => r.matches.flatMap((m) => [...m.a, ...m.b]);

test('Ablauf: ganzes Turnier Runde für Runde, beenden und eine Runde mehr', () => {
  const t = tournament();
  assert.deepEqual([t.phase, t.current, t.rounds.length], ['play', 0, 1]);
  score(t.rounds[0]);
  while (t.current < 5) { nextRound(t); score(t.rounds[t.current]); }
  endTournament(t);
  assert.deepEqual([t.phase, t.current, t.rounds.length], ['done', 5, 6]);
  resume(t);
  assert.deepEqual([t.phase, t.current, t.rounds.length, t.settings.rounds], ['play', 6, 7, 7]);
  assert.ok(t.rounds.slice(0, 6).every(roundDone), 'gespielte Runden bleiben');
});

test('Ablauf: Beenden streicht nur die angefangene und die geplanten Runden', () => {
  const t = tournament({ schedule: 'plan' });
  score(t.rounds[0]);
  nextRound(t);
  t.rounds[1].matches[0].score = [20, 4];
  endTournament(t);
  assert.deepEqual([t.current, t.rounds.length, roundDone(t.rounds[0])], [0, 1, true]);
  const empty = tournament();
  endTournament(empty);
  assert.deepEqual([empty.phase, empty.rounds.length], ['done', 0]);
  resume(empty);
  assert.deepEqual([empty.current, empty.rounds.length], [0, 1]);
});

test('Ablauf: neu auslosen lässt Gespieltes stehen, „Vorherige Auslosung“ stellt den vollen Plan wieder her', () => {
  const t = tournament({ schedule: 'plan' });
  score(t.rounds[0]);
  nextRound(t);
  const before = structuredClone(t.rounds);
  redraw(t);
  assert.equal(t.rounds.length, 6);
  assert.deepEqual(t.rounds[0], before[0]);
  t.settings.rounds = 8; // zwischendurch verlängert
  fillPlan(t);
  undoRedraw(t);
  assert.deepEqual(t.rounds.slice(0, 6), before);
  assert.equal(t.rounds.length, 8);
  assert.equal(undoRedraw(t), false);
});

test('Ablauf: Wer aussteigt, spielt die laufende Runde zu Ende und fehlt ab der nächsten', () => {
  const t = tournament({ schedule: 'plan' }, 13);
  const now = structuredClone(t.rounds[0]), id = now.matches[0].a[0];
  t.players.find((p) => p.id === id).active = false;
  replan(t);
  assert.deepEqual(t.rounds[0], now);
  assert.equal(t.rounds.length, 6);
  for (const r of t.rounds.slice(1)) assert.ok(!playing(r).includes(id) && !r.sitOut.includes(id));
});

test('sw.js: jede App-Datei liegt im Offline-Speicher und existiert', () => {
  const listed = readFileSync('sw.js', 'utf8').match(/const FILES = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map((f) => f.slice(1, -1));
  for (const f of listed) assert.ok(existsSync(f), `fehlt: ${f}`);
  const needed = ['index.html', 'style.css', 'app.js', 'logic.js', 'logo.svg', 'manifest.webmanifest', ...['vendor', 'icons', 'fonts'].flatMap((dir) =>
    readdirSync(dir, { recursive: true }).filter((f) => /\.(js|css|svg|woff2)$/.test(f)).map((f) => `${dir}/${f.replaceAll('\\', '/')}`))];
  assert.deepEqual(needed.filter((f) => !listed.includes(f)), []);
});
