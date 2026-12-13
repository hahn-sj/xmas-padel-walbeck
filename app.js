import { drawRound, standings } from './logic.js';

const KEY = 'xmas-padel-walbeck';
const fresh = () => ({
  phase: 'setup', // setup | play | done
  step: 0,
  tab: 'runde',
  settings: { mode: 'americano', courts: 3, scoring: 'points', target: 24, end: 'fixed', rounds: 6, schedule: 'round' },
  names: '',
  players: [],
  rounds: [],
  current: 0,
  undo: null, // Auslosung vor „Neu auslosen“, bis das erste Ergebnis eingetragen ist
});

let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { state = fresh(); }
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

const app = document.getElementById('app');
const dialog = document.getElementById('dialog');
const open = new Set(); // aufgeklappte Bereiche im Turnier-Reiter
let editingResults = false; // nach dem Endstand sind Ergebnisse erst nach „Ergebnisse bearbeiten“ änderbar

const MEDALS = ['🥇', '🥈', '🥉'];
const S = () => state.settings;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nameOf = (id) => esc(state.players.find((p) => p.id === id).name);
const parseNames = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);
const started = (r) => r.matches.some((m) => m.score.some((v) => v != null));
const openCourts = (r) => r.matches.filter((m) => m.score.some((v) => v == null)).map((m) => `Platz ${m.court}`);
const activeIds = () => state.players.filter((p) => p.active).map((p) => p.id);
const draw = (history = state.rounds) => drawRound(activeIds(), S().courts, history);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Runden nach der aktuellen neu auslosen (nur bei „Plan vorab“ gibt es welche).
function replan() {
  state.undo = null;
  state.rounds.length = state.current + 1;
  if (S().schedule === 'plan') while (state.rounds.length < S().rounds) state.rounds.push(draw());
}

function endTournament() {
  state.rounds.length = Math.min(state.rounds.length, state.current + 1);
  state.phase = 'done';
  state.tab = 'tabelle';
  state.undo = null;
  editingResults = false;
}

// Rückfrage mit eindeutig beschrifteten Knöpfen; Esc oder der erste (sichere) Knopf liefert ''.
function ask(title, text, choices) {
  dialog.innerHTML = `<form method="dialog">
    <h2 id="dialog-title">${title}</h2><p>${text}</p>
    <div class="row">${choices.map(([value, label, cls]) => `<button value="${value}" class="${cls}">${label}</button>`).join('')}</div>
  </form>`;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true }));
}

// Fehlermeldung direkt beim Feld; verschwindet beim nächsten Neuzeichnen.
function flag(el, text) {
  el.closest('[data-errors]').querySelector('.error').textContent = text;
  if (el.matches('input, textarea')) {
    el.setAttribute('aria-invalid', 'true');
    el.focus();
  }
  return false;
}

function summary(players) {
  const s = S();
  return [
    'Americano',
    plural(players, 'Spieler', 'Spieler'),
    plural(s.courts, 'Platz', 'Plätze'),
    s.scoring === 'points' ? `auf ${s.target} Punkte` : 'auf Zeit',
    s.end === 'fixed' ? plural(s.rounds, 'Runde', 'Runden') : 'offenes Ende',
    s.schedule === 'plan' ? 'Plan vorab' : 'Auslosung Runde für Runde',
  ].join(' · ');
}

// ---------- Einrichtung ----------

const STEPS = ['Modus', 'Spieler', 'Plätze', 'Zählweise', 'Runden', 'Auslosung'];

const radio = (field, value, label, disabled = false) => `<label class="choice">
  <input type="radio" name="${field}" data-field="${field}" value="${value}"
    ${S()[field] === value ? 'checked' : ''} ${disabled ? 'disabled' : ''}> ${label}</label>`;
const number = (field, label, min = 1) => `<label class="field">${label}
  <input type="number" min="${min}" inputmode="numeric" data-field="${field}" value="${S()[field] ?? ''}"></label>`;

function courtHint() {
  const n = parseNames(state.names).length;
  const play = Math.min(S().courts || 0, Math.floor(n / 4)) * 4;
  return `Bei ${n} Spielern spielen pro Runde ${play} auf ${plural(play / 4, 'Platz', 'Plätzen')}`
    + (n > play ? `, ${n - play} ${n - play === 1 ? 'setzt' : 'setzen'} aus.` : '.');
}

function setupError(step) {
  const s = S();
  if (step === 1) {
    const names = parseNames(state.names);
    if (names.length < 4) return `Bitte mindestens 4 Spieler eintragen (bisher ${names.length}).`;
    const lower = names.map((n) => n.toLowerCase());
    const dup = names.find((n, i) => lower.indexOf(lower[i]) !== i);
    if (dup) return `„${dup}“ steht doppelt in der Liste. Bitte einen Namen anpassen, z. B. mit Nachnamen-Initial.`;
  }
  if (step === 2 && !(s.courts >= 1)) return 'Bitte mindestens 1 Platz angeben.';
  if (step === 3 && s.scoring === 'points' && !(s.target >= 1)) return 'Die Punktzahl pro Spiel muss mindestens 1 sein.';
  if (step === 4 && s.end === 'fixed' && !(s.rounds >= 1)) return 'Bitte mindestens 1 Runde angeben.';
  return '';
}

function renderSetup() {
  const s = S(), st = state.step;
  const body = [
    () => `${radio('mode', 'americano', 'Americano')}
      <p class="hint">Jede Runde neue Partner. Jeder Spieler bekommt die Punkte seines Teams.</p>`,
    () => `<label class="field" for="names">Ein Name pro Zeile</label>
      <textarea id="names" data-field="names" rows="12" autocomplete="off">${esc(state.names)}</textarea>
      <p class="hint" id="count">${plural(parseNames(state.names).length, 'Spieler', 'Spieler')}</p>`,
    () => `${number('courts', 'Anzahl Plätze')}<p class="hint" id="courtHint">${courtHint()}</p>`,
    () => `${radio('scoring', 'points', 'Feste Gesamtpunktzahl')}
      ${s.scoring === 'points' ? `${number('target', 'Punkte pro Spiel')}
        <p class="hint">Ein Ergebnis eintragen, das andere rechnet die App aus (z. B. 15 : 9).</p>` : ''}
      ${radio('scoring', 'time', 'Auf Zeit')}
      ${s.scoring === 'time' ? '<p class="hint">Beide Ergebnisse werden eingetragen.</p>' : ''}`,
    () => `${radio('end', 'fixed', 'Feste Rundenzahl')}
      ${s.end === 'fixed' ? number('rounds', 'Anzahl Runden') : ''}
      ${radio('end', 'open', 'Offenes Ende')}
      ${s.end === 'open' ? '<p class="hint">Ihr beendet das Turnier, wann ihr wollt.</p>' : ''}`,
    () => `${radio('schedule', 'round', 'Runde für Runde auslosen')}
      ${radio('schedule', 'plan', 'Alle Runden vorab auslosen (Plan)', s.end === 'open')}
      <p class="hint">${s.end === 'open' ? 'Ein Plan vorab geht nur mit fester Rundenzahl.'
        : 'Beim Plan sieht jeder vorher, wann er mit wem spielt.'}</p>
      <div class="summary">
        <h3>Zusammenfassung</h3>
        <p>${summary(parseNames(state.names).length)}</p>
        <p class="hint">Modus, Zählweise und Punktzahl lassen sich nach dem Start nicht mehr ändern.</p>
      </div>`,
  ][st]();
  app.innerHTML = `<section class="card setup" data-errors>
    <h2>${STEPS[st]}</h2>
    ${body}
    <p class="error" role="alert"></p>
    <div class="row nav">
      <span class="progress">Schritt ${st + 1} von ${STEPS.length}</span>
      ${st ? '<button class="secondary" data-action="back">Zurück</button>' : ''}
      ${st < STEPS.length - 1 ? '<button data-action="next">Weiter</button>'
        : '<button data-action="start">Turnier starten</button>'}
    </div></section>`;
}

// ---------- Turnier ----------

const teamHTML = (ids) => ids.map((id) => `<span>${nameOf(id)}</span>`).join('');

const scoreCell = (ri, mi, side, editable) => {
  const m = state.rounds[ri].matches[mi], v = m.score[side];
  const team = (side ? m.b : m.a).map(nameOf).join(' und ');
  return editable
    ? `<input class="score" type="number" min="0" ${S().scoring === 'points' ? `max="${S().target}"` : ''}
        inputmode="numeric" enterkeyhint="next" data-score="${ri},${mi},${side}" value="${v ?? ''}"
        aria-label="Punkte ${team}, Platz ${m.court}">`
    : `<span class="score">${v ?? '–'}</span>`;
};

function matchesHTML(ri, editable) {
  const r = state.rounds[ri];
  return r.matches.map((m, mi) => `<div class="match" data-errors>
      <span class="court">Platz ${m.court}</span>
      <div class="team">${teamHTML(m.a)}</div>
      ${scoreCell(ri, mi, 0, editable)}<span class="colon" aria-hidden="true">:</span>${scoreCell(ri, mi, 1, editable)}
      <div class="team right">${teamHTML(m.b)}</div>
      <p class="error" role="alert"></p>
    </div>`).join('')
    + (r.sitOut.length ? `<div class="match pause"><span class="court">Pause</span>
      <div class="team">${r.sitOut.map(nameOf).join(', ')}</div></div>` : '');
}

function redrawHTML() {
  if (started(state.rounds[state.current])) return '';
  return `${state.undo ? '<button class="secondary small" data-action="undoRedraw">Vorherige Auslosung</button>' : ''}
    <button class="secondary small" data-action="redraw">Neu auslosen</button>`;
}

function roundActionsHTML() {
  const missing = openCourts(state.rounds[state.current]);
  const last = S().end === 'fixed' && state.current >= S().rounds - 1;
  const status = missing.length ? `<p class="hint">Noch offen: ${missing.join(', ')}</p>` : '';
  if (last) {
    return missing.length ? `${status}<p class="hint">Letzte Runde: Nach dem letzten Ergebnis erscheint der Endstand.</p>`
      : '<button data-action="finishLast">Endstand anzeigen</button>';
  }
  return `${status}<button data-action="nextRound" ${missing.length ? 'disabled' : ''}>Nächste Runde</button>`;
}

function nextPlannedHTML() {
  const next = state.rounds[state.current + 1];
  if (!next) return '';
  return `<div class="preview"><h3>Danach: Runde ${state.current + 2}</h3><ul>
    ${next.matches.map((m) => `<li><b>Platz ${m.court}:</b> ${m.a.map(nameOf).join(' & ')} gegen ${m.b.map(nameOf).join(' & ')}</li>`).join('')}
    ${next.sitOut.length ? `<li><b>Pause:</b> ${next.sitOut.map(nameOf).join(', ')}</li>` : ''}
  </ul></div>`;
}

function roundHTML() {
  return `<div class="head">
      <h2 tabindex="-1">Runde ${state.current + 1}${S().end === 'fixed' ? ` von ${S().rounds}` : ''}</h2>
      <div id="redraw">${redrawHTML()}</div>
    </div>
    ${matchesHTML(state.current, true)}
    <div class="row" id="round-actions">${roundActionsHTML()}</div>
    ${nextPlannedHTML()}`;
}

function podiumHTML(list) {
  const top = list.filter((e) => e.games && e.rank <= 3);
  return `<section class="podium" aria-labelledby="podium-title">
    <h2 id="podium-title" tabindex="-1">Endstand</h2>
    ${top.length ? `<ol>${top.map((e) => `<li class="p${e.rank}">
        <span class="medal" aria-hidden="true">${MEDALS[e.rank - 1]}</span>
        <span class="who"><span class="sr-only">${e.rank}. Platz: </span>${esc(e.name)}</span>
        <span class="pts">${e.points} Pkt</span>
      </li>`).join('')}</ol>` : '<p>Es wurden keine Spiele gewertet.</p>'}
    <p class="greet"><span aria-hidden="true">❄</span> Frohe Weihnachten! <span aria-hidden="true">❄</span></p>
  </section>`;
}

function tableHTML() {
  const list = standings(state.players, state.rounds);
  const any = list.some((e) => e.games);
  return `${state.phase === 'done' ? podiumHTML(list) : '<h2>Tabelle</h2>'}
    ${any ? '' : '<p class="hint">Noch keine Ergebnisse. Die Tabelle füllt sich nach dem ersten Spiel.</p>'}
    <table>
      <thead><tr><th scope="col">Platz</th><th scope="col" class="name">Name</th>
        <th scope="col"><abbr title="Punkte">Pkt</abbr></th><th scope="col"><abbr title="Punktdifferenz">+/−</abbr></th>
        <th scope="col"><abbr title="Spiele">Sp</abbr></th><th scope="col"><abbr title="Siege">S</abbr></th>
        <th scope="col"><abbr title="Unentschieden">U</abbr></th><th scope="col"><abbr title="Niederlagen">N</abbr></th></tr></thead>
      <tbody>${list.map((e) => `<tr class="${any && e.rank <= 3 ? `top${e.rank}` : ''}${e.active ? '' : ' inactive'}">
        <td class="rank">${any ? e.rank : '–'}</td>
        <td class="name">${any && e.rank <= 3 ? `<span aria-hidden="true">${MEDALS[e.rank - 1]}</span> ` : ''}${esc(e.name)}${e.active ? '' : ' <small>(inaktiv)</small>'}</td>
        <td><b>${e.points}</b></td><td>${e.diff > 0 ? '+' : ''}${e.diff}</td>
        <td>${e.games}</td><td>${e.wins}</td><td>${e.draws}</td><td>${e.losses}</td>
      </tr>`).join('')}</tbody>
    </table>
    <p class="legend">Pkt Punkte · +/− Punktdifferenz · Sp Spiele · S Siege · U Unentschieden · N Niederlagen</p>`;
}

const section = (id, title, body) => `<details data-section="${id}" ${open.has(id) ? 'open' : ''}>
  <summary><h2>${title}</h2></summary><div class="section-body">${body}</div></details>`;

function tournamentHTML() {
  const s = S(), done = state.phase === 'done';
  const idx = state.rounds.map((_, i) => i);
  const past = done ? idx : idx.filter((i) => i < state.current);
  const planned = done ? [] : idx.filter((i) => i > state.current);
  const parts = [`<p class="summary-line">${summary(state.players.length)}</p>`];
  if (!done) {
    parts.push(section('settings', 'Plätze und Runden', `<div data-errors>
      ${number('courts', 'Plätze')}
      ${s.end === 'fixed' ? `${number('rounds', 'Runden (nur erhöhen)', s.rounds)}
        <button class="secondary" data-action="openEnd">Auf offenes Ende umstellen</button>`
        : '<p>Offenes Ende: Ihr beendet das Turnier, wann ihr wollt.</p>'}
      <p class="error" role="alert"></p>
      <p class="hint">Änderungen gelten ab der nächsten Runde.</p></div>`));
    parts.push(section('players', `Spieler (${activeIds().length} aktiv)`, `<div data-errors>
      <ul class="players">${state.players.map((p) => `<li class="${p.active ? '' : 'inactive'}">
        <input class="player-name" value="${esc(p.name)}" data-player="${p.id}" aria-label="Name von ${esc(p.name)}" autocomplete="off">
        <button class="secondary small" data-action="togglePlayer" data-id="${p.id}">${p.active ? 'Deaktivieren' : 'Aktivieren'}</button>
      </li>`).join('')}</ul>
      <form data-form="addPlayer" class="row add">
        <input id="newPlayer" placeholder="Name" aria-label="Neuer Spieler" autocomplete="off">
        <button>Hinzufügen</button>
      </form>
      <p class="error" role="alert"></p>
      <p class="hint">Namen lassen sich direkt ändern. Deaktivierte Spieler behalten ihre Punkte.</p></div>`));
  }
  if (planned.length) {
    parts.push(section('plan', `Plan (${plural(planned.length, 'Runde', 'Runden')})`,
      planned.map((i) => `<h3>Runde ${i + 1}</h3>${matchesHTML(i, false)}`).join('')));
  }
  if (past.length) {
    const editable = !done || editingResults;
    parts.push(section('results', done ? 'Ergebnisse' : 'Ergebnisse korrigieren', `
      ${editable ? '' : '<button class="secondary" data-action="editResults">Ergebnisse bearbeiten</button>'}
      ${past.map((i) => `<h3>Runde ${i + 1}</h3>${matchesHTML(i, editable)}`).join('')}`));
  }
  if (!done) parts.push('<div class="row"><button class="secondary" data-action="finish">Turnier beenden</button></div>');
  parts.push(`<div class="danger-zone">
    <h2>Neues Turnier</h2>
    <p class="hint">Löscht alle Spieler und Ergebnisse dieses Turniers.</p>
    <button class="danger" data-action="reset">Neues Turnier anlegen</button>
  </div>`);
  return parts.join('');
}

function render() {
  document.body.dataset.tab = state.tab;
  if (state.phase === 'setup') return renderSetup();
  const done = state.phase === 'done';
  const tabs = done ? [['tabelle', 'Endstand'], ['turnier', 'Turnier']]
    : [['runde', 'Runde'], ['tabelle', 'Tabelle'], ['turnier', 'Turnier']];
  app.innerHTML = `<nav class="tabs" aria-label="Ansicht">${tabs.map(([t, label]) => `<button class="tab-${t}"
      data-action="tab" data-tab="${t}" aria-pressed="${state.tab === t}">${label}</button>`).join('')}</nav>
    ${state.tab === 'turnier' ? `<section class="card turnier">${tournamentHTML()}</section>`
      : `<div class="play ${done ? '' : 'split'}">
          ${done ? '' : `<section class="card" id="panel-round">${roundHTML()}</section>`}
          <section class="card" id="panel-table">${tableHTML()}
            ${done ? '<div class="row"><button class="secondary" data-action="resume">Weiterspielen: eine Runde mehr</button></div>' : ''}
          </section>
        </div>`}`;
}

// Nach einer Ergebnis-Eingabe nur Tabelle und Knöpfe neu zeichnen, damit der Fokus im Eingabefeld bleibt.
function refreshLive() {
  for (const [sel, html] of [['#panel-table', tableHTML], ['#round-actions', roundActionsHTML], ['#redraw', redrawHTML]]) {
    const el = app.querySelector(sel);
    if (el) el.innerHTML = html();
  }
}

function onScore(el) {
  const [ri, mi, side] = el.dataset.score.split(',').map(Number);
  const m = state.rounds[ri].matches[mi];
  const s = S(), points = s.scoring === 'points';
  const raw = el.value.trim(), v = raw === '' ? null : Number(raw);
  const err = v !== null && !(Number.isInteger(v) && v >= 0) ? 'Bitte eine ganze Zahl ab 0 eintragen.'
    : points && v > s.target ? `Höchstens ${s.target} Punkte pro Team.` : '';
  el.closest('[data-errors]').querySelector('.error').textContent = err;
  if (err) {
    el.setAttribute('aria-invalid', 'true');
    m.score[side] = null;
    if (points) m.score[1 - side] = null;
  } else {
    el.removeAttribute('aria-invalid');
    m.score[side] = v;
    if (points) {
      m.score[1 - side] = v === null ? null : s.target - v;
      const other = app.querySelector(`[data-score="${ri},${mi},${1 - side}"]`);
      other.value = m.score[1 - side] ?? '';
      other.removeAttribute('aria-invalid');
    }
  }
  if (ri === state.current && started(state.rounds[ri])) state.undo = null;
  save();
  refreshLive();
}

function renamePlayer(el) {
  const p = state.players.find((x) => x.id === Number(el.dataset.player));
  const name = el.value.trim();
  if (!name) return flag(el, 'Der Name darf nicht leer sein.');
  if (state.players.some((x) => x !== p && x.name.toLowerCase() === name.toLowerCase())) {
    return flag(el, `„${name}“ gibt es schon. Bitte einen anderen Namen wählen.`);
  }
  p.name = name;
  el.removeAttribute('aria-invalid');
  el.closest('[data-errors]').querySelector('.error').textContent = '';
  save();
}

const actions = {
  tab: (el) => { state.tab = el.dataset.tab; },
  back: () => { state.step--; },
  next: (el) => {
    const err = setupError(state.step);
    if (err) return flag(app.querySelector('.setup textarea, .setup input[type=number]') || el, err);
    state.step++;
  },
  start: () => {
    state.players = parseNames(state.names).map((name, i) => ({ id: i + 1, name, active: true }));
    state.phase = 'play';
    state.tab = 'runde';
    state.current = 0;
    state.rounds = [draw()];
    replan();
  },
  redraw: () => {
    const before = state.rounds.slice(state.current);
    state.rounds[state.current] = draw(state.rounds.slice(0, state.current));
    replan();
    state.undo = before;
  },
  undoRedraw: () => {
    state.rounds.splice(state.current, Infinity, ...state.undo);
    state.undo = null;
  },
  nextRound: () => {
    state.current++;
    state.undo = null;
    if (!state.rounds[state.current]) state.rounds.push(draw());
  },
  finishLast: () => endTournament(),
  resume: () => {
    state.phase = 'play';
    state.tab = 'runde';
    if (S().end === 'fixed') S().rounds = state.rounds.length + 1;
    state.current = state.rounds.length;
    state.rounds.push(draw());
  },
  editResults: () => {
    editingResults = true;
    open.add('results');
  },
  openEnd: () => {
    S().end = 'open';
    S().schedule = 'round';
    replan();
  },
  togglePlayer: (el) => {
    const p = state.players.find((x) => x.id === Number(el.dataset.id));
    if (p.active && activeIds().length <= 4) return flag(el, 'Es müssen mindestens 4 Spieler aktiv bleiben.');
    p.active = !p.active;
    replan();
  },
  addPlayer: () => {
    const input = app.querySelector('#newPlayer');
    const name = input.value.trim();
    if (!name) return flag(input, 'Bitte einen Namen eintragen.');
    if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      return flag(input, `„${name}“ gibt es schon. Bitte einen anderen Namen wählen.`);
    }
    state.players.push({ id: Math.max(...state.players.map((p) => p.id)) + 1, name, active: true });
    replan();
  },
  finish: async () => {
    const incomplete = openCourts(state.rounds[state.current]).length > 0;
    const choice = await ask('Turnier beenden?',
      incomplete ? `Runde ${state.current + 1} ist noch nicht fertig. Ihre bisherigen Ergebnisse gehen beim Verwerfen verloren.`
        : 'Danach wird der Endstand angezeigt. Mit „Weiterspielen“ könnt ihr trotzdem noch eine Runde anhängen.',
      incomplete ? [['', 'Runde zu Ende spielen', 'secondary'], ['discard', 'Runde verwerfen und beenden', 'danger']]
        : [['', 'Abbrechen', 'secondary'], ['end', 'Turnier beenden', '']]);
    if (!choice) return false;
    if (choice === 'discard') state.current--;
    endTournament();
  },
  reset: async () => {
    const choice = await ask('Neues Turnier anlegen?',
      'Alle Spieler und Ergebnisse dieses Turniers werden gelöscht. Das lässt sich nicht rückgängig machen.',
      [['', 'Abbrechen', 'secondary'], ['reset', 'Alles löschen', 'danger']]);
    if (choice !== 'reset') return false;
    state = fresh();
    open.clear();
    editingResults = false;
  },
};

// Nach diesen Aktionen wechselt der Inhalt komplett: Fokus auf die neue Überschrift, damit Screenreader mitkommen.
const MOVES_FOCUS = new Set(['start', 'nextRound', 'finish', 'finishLast', 'resume']);

async function run(name, el) {
  if ((await actions[name](el)) === false) return;
  save();
  render();
  if (MOVES_FOCUS.has(name)) app.querySelector('h2[tabindex]')?.focus();
}

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) run(el.dataset.action, el);
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  run(e.target.dataset.form);
});

app.addEventListener('toggle', (e) => {
  const id = e.target.dataset?.section;
  if (id) e.target.open ? open.add(id) : open.delete(id);
}, true);

// Enter springt zum nächsten leeren Ergebnisfeld.
app.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.dataset.score) return;
  e.preventDefault();
  const all = [...e.target.closest('.card').querySelectorAll('input.score')];
  const next = all.slice(all.indexOf(e.target) + 1).find((i) => !i.value);
  if (next) next.focus(); else e.target.blur();
});

function setField(el) {
  const f = el.dataset.field;
  if (f === 'names') state.names = el.value;
  else S()[f] = el.type === 'number' ? parseInt(el.value, 10) : el.value;
  if (S().end === 'open') S().schedule = 'round';
}

app.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.score) return onScore(el);
  if (state.phase !== 'setup' || !el.dataset.field) return;
  setField(el);
  save();
  el.removeAttribute('aria-invalid');
  app.querySelector('.setup .error').textContent = '';
  if (el.type === 'radio') render();
  else if (el.dataset.field === 'names') app.querySelector('#count').textContent = plural(parseNames(state.names).length, 'Spieler', 'Spieler');
  else if (el.dataset.field === 'courts') app.querySelector('#courtHint').textContent = courtHint();
});

app.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.player) return renamePlayer(el);
  if (el.dataset.score) {
    // Endstand automatisch nach dem letzten Ergebnis der letzten Runde.
    const s = S();
    if (state.phase === 'play' && s.end === 'fixed' && state.current >= s.rounds - 1
      && !openCourts(state.rounds[state.current]).length) {
      endTournament();
      save();
      render();
      app.querySelector('h2[tabindex]')?.focus();
    }
    return;
  }
  if (state.phase === 'setup' || !el.dataset.field) return;
  // Änderungen während des Turniers: Plätze und Runden.
  const s = S(), f = el.dataset.field, v = parseInt(el.value, 10);
  if (f === 'courts' && !(v >= 1)) return flag(el, 'Bitte mindestens 1 Platz angeben.');
  if (f === 'rounds' && !(v >= s.rounds)) return flag(el, `Die Rundenzahl kann nur erhöht werden (mindestens ${s.rounds}).`);
  s[f] = v;
  replan();
  save();
  render();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
