import { drawRound, standings, possibleScores, matchDone, roundDone } from './logic.js';
import './vendor/webawesome/translations/de.js';
import './vendor/webawesome/components/button/button.js';
import './vendor/webawesome/components/dialog/dialog.js';
import './vendor/webawesome/components/drawer/drawer.js';
import './vendor/webawesome/components/dropdown/dropdown.js';
import './vendor/webawesome/components/dropdown-item/dropdown-item.js';
import './vendor/webawesome/components/icon/icon.js';
import './vendor/webawesome/components/input/input.js';
import './vendor/webawesome/components/number-input/number-input.js';
import './vendor/webawesome/components/radio/radio.js';
import './vendor/webawesome/components/radio-group/radio-group.js';
import './vendor/webawesome/components/switch/switch.js';
import './vendor/webawesome/components/textarea/textarea.js';
import './vendor/webawesome/components/toast/toast.js';
import './vendor/webawesome/components/toast-item/toast-item.js';
import { registerIconLibrary } from './vendor/webawesome/components/icon/library.js';

// Ohne eigene Bibliothek lädt wa-icon die Symbole von einem fremden Server.
registerIconLibrary('default', { resolver: (n) => `icons/${n}.svg`, mutator: (svg) => svg.setAttribute('fill', 'none') });

const KEY = 'xmas-padel-walbeck';
const fresh = () => ({
  phase: 'setup', // setup | play | done
  settings: { mode: 'americano', courts: 3, scoring: 'points', target: 24, end: 'fixed', rounds: 6, schedule: 'round' },
  names: '',
  players: [],
  rounds: [],
  current: 0,
  undo: null, // Auslosung vor „Neu auslosen“, bis das erste Ergebnis eingetragen ist
  show: null, // Anzeige für Spieler: null | courts | tabelle
});

let state;
try { state = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { state = fresh(); }
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

let view = 'runde'; // runde | tabelle | spiele | spieler; nicht gespeichert, damit die App immer bei der laufenden Runde startet

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const PRESETS = [16, 21, 24, 32];
const MAX_GRID = 40; // darüber wird das Ergebnis eingetippt statt angetippt
const S = () => state.settings;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const player = (id) => state.players.find((p) => p.id === Number(id));
const nameOf = (id) => esc(player(id).name);
const team = (ids, sep = ' & ') => ids.map(nameOf).join(sep);
const parseNames = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const icon = (name, slot = '') => `<wa-icon name="${name}" ${slot && `slot="${slot}"`}></wa-icon>`;
const wide = () => matchMedia('(min-width: 900px)').matches;

const round = () => state.rounds[state.current];
const started = (r) => r.matches.some((m) => m.score.some((v) => v != null));
const isLast = () => S().end === 'fixed' && state.current >= S().rounds - 1;
const finished = () => state.rounds.slice(0, state.current + 1).filter(roundDone);
const activeIds = () => state.players.filter((p) => p.active).map((p) => p.id);
const draw = (history = state.rounds) => drawRound(activeIds(), S().courts, history);

// Bei „Plan vorab“ fehlende Runden bis zur Rundenzahl ergänzen.
function fillPlan() {
  if (S().schedule === 'plan') while (state.rounds.length < S().rounds) state.rounds.push(draw());
}

// Runden nach der aktuellen neu auslosen (nur bei „Plan vorab“ gibt es welche).
function replan() {
  state.undo = null;
  state.rounds.length = state.current + 1;
  fillPlan();
}

function endTournament() {
  state.rounds.length = Math.min(state.rounds.length, state.current + 1);
  state.phase = 'done';
  state.undo = null;
}

// ---------- Dialoge und Meldungen ----------

// Blatt von unten auf dem Handy, Dialog auf dem Tablet. Räumt sich nach dem Schließen selbst weg.
function openSheet(title, html, tag = wide() ? 'wa-dialog' : 'wa-drawer') {
  const el = document.createElement(tag);
  el.label = title;
  el.lightDismiss = true;
  if (tag === 'wa-drawer') el.placement = 'bottom';
  el.innerHTML = html;
  el.closed = new Promise((resolve) => el.addEventListener('wa-after-hide', (e) => {
    if (e.target !== el) return;
    el.remove();
    resolve(el.result);
  }));
  el.finish = (result) => { el.result = result; el.open = false; return el.closed; };
  document.body.append(el);
  el.updateComplete.then(() => { el.open = true; });
  return el;
}

// Rückfrage mit eindeutig beschrifteten Knöpfen; Schließen oder der erste (sichere) Knopf liefert ''.
function ask(title, text, choices) {
  const el = openSheet(title, `<p>${text}</p><div slot="footer" class="choices">${choices.map(([value, label, variant], i) =>
    `<wa-button size="l" data-value="${value}" ${variant ? `variant="${variant}"` : 'appearance="outlined"'} ${i ? '' : 'autofocus'}>${label}</wa-button>`).join('')}</div>`, 'wa-dialog');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-value]');
    if (b) el.finish(b.dataset.value);
  });
  return el.closed.then((v) => v || '');
}

function clearToast() { toastEl.replaceChildren(); }

function toast(text, undo, variant = 'success') {
  toastEl.innerHTML = `<wa-toast-item variant="${variant}" duration="${undo ? 8000 : 5000}">${icon(variant === 'success' ? 'check' : 'triangle-alert', 'icon')}<span>${text}</span>${undo
    ? '<wa-button size="s" appearance="outlined">Rückgängig</wa-button>' : ''}</wa-toast-item>`;
  if (undo) toastEl.querySelector('wa-button').addEventListener('click', () => { clearToast(); undo(); save(); render(); });
}

// Fehlermeldung direkt beim Feld; verschwindet bei der nächsten Eingabe. Liefert false, damit Aktionen abbrechen.
function flag(field, text) {
  const box = field.closest('.field');
  box.classList.remove('invalid');
  void box.offsetWidth; // damit der Hinweis auch beim zweiten Versuch wieder ruckt
  box.classList.add('invalid');
  box.querySelector('.error').textContent = text;
  field.focus();
  return false;
}
const clearFlag = (el) => {
  const box = el.closest?.('.field.invalid');
  if (!box) return;
  box.classList.remove('invalid');
  box.querySelector('.error').textContent = '';
};
const field = (control) => `<div class="field">${control}<p class="error" role="alert"></p></div>`;

// „Plan vorab“: Die noch nicht gespielten Runden ändern sich, das darf nicht stillschweigend passieren.
async function confirmReplan(title = 'Restliche Runden neu auslosen?', label = 'Neu auslosen',
  text = `Der Plan ab Runde ${state.current + 2} wird neu ausgelost. Gespielte Runden und die laufende Runde bleiben.`) {
  if (S().schedule !== 'plan' || state.rounds.length <= state.current + 1) return true;
  return await ask(title, text, [['', 'Abbrechen'], ['ok', label, 'brand']]) === 'ok';
}

// ---------- Bausteine der Oberfläche ----------

const NAV = [['runde', 'circle-dot', 'Runde'], ['tabelle', 'list-ordered', 'Tabelle'], ['spiele', 'clipboard-list', 'Spiele'], ['spieler', 'users', 'Spieler']];
const navHTML = () => `<nav class="nav" aria-label="Bereiche">${NAV.map(([v, i, label]) =>
  `<button id="nav-${v}" data-action="view" data-view="${v}" ${v === view ? 'aria-current="page"' : ''}>${icon(i)}${label}</button>`).join('')}</nav>`;

// Schneefall: [Platz in %, Größe in px, Sekunden pro Durchlauf, Startversatz, Deckkraft]
const FLAKES = [[6, 13, 17, 3, 0.4], [17, 20, 23, 14, 0.45], [29, 11, 15, 8, 0.35], [38, 24, 26, 21, 0.45], [47, 14, 19, 1, 0.4], [55, 28, 29, 11, 0.5],
  [63, 12, 16, 12, 0.4], [71, 19, 21, 5, 0.45], [79, 25, 27, 18, 0.5], [86, 13, 18, 10, 0.4], [92, 21, 24, 2, 0.45], [97, 11, 14, 6, 0.35]];
// Jede Ansicht wird neu gezeichnet; der Versatz um die laufende Uhr lässt die Flocken trotzdem ohne Sprung weiterfallen.
const snowHTML = (speed) => `<div class="snow" aria-hidden="true">${FLAKES.map(([x, size, s, offset, o]) =>
  `<i style="left:${x}%;--size:${size}px;--s:${s * speed}s;--at:${-(performance.now() / 1000 + offset * speed).toFixed(2)}s;opacity:${o}"></i>`).join('')}</div>`;

const topHTML = (title, sub, buttons = '', snow = snowHTML(0.55)) => `<header class="top">${snow}<div class="title"><h1 tabindex="-1">${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${buttons}</header>`;

const item = (action, iconName, label, attrs = '') => `<wa-dropdown-item value="${action}" ${attrs}>${icon(iconName, 'icon')}${label}</wa-dropdown-item>`;
const menuHTML = (items) => `<wa-dropdown placement="bottom-end"><button slot="trigger" id="menu" class="icon-btn">${icon('ellipsis-vertical')}<span>Menü</span></button>${items}</wa-dropdown>`;

function playButtons() {
  return `<button id="show" class="icon-btn" data-action="show" aria-label="Anzeige für Spieler">${icon('monitor')}<span>Anzeige</span></button>${menuHTML(`
    ${item('redraw', 'shuffle', started(round()) ? 'Neu auslosen <small>nur vor dem ersten Ergebnis</small>' : `Runde ${state.current + 1} neu auslosen`, started(round()) ? 'disabled' : '')}
    ${state.undo ? item('undoRedraw', 'undo-2', 'Vorherige Auslosung') : ''}
    ${item('settings', 'settings', 'Courts und Rundenzahl')}
    ${item('finish', 'flag', 'Turnier beenden')}
    ${item('reset', 'rotate-ccw', 'Neues Turnier', 'variant="danger"')}`)}`;
}

const goHTML = (buttons, note = '') => `<div class="go">${note}<div class="buttons">${buttons}</div></div>`;
const primary = (action, label) => `<wa-button id="go" variant="brand" size="l" data-action="${action}">${label}</wa-button>`;
const secondary = (action, label) => `<wa-button size="l" appearance="outlined" data-action="${action}">${label}</wa-button>`;

function courtHTML(m, mi) {
  const [x, y] = m.score, done = matchDone(m);
  const label = `Court ${m.court}: ${team(m.a, ' und ')} gegen ${team(m.b, ' und ')}. ${done ? `${x} zu ${y}, ändern` : 'Ergebnis eintragen'}`;
  return `<li style="--i:${Math.min(mi, 5)}"><button id="court-${mi}" class="court ${done ? 'done' : ''}" data-action="score" data-match="${state.current},${mi}" aria-label="${label}">
    <span class="no"><small>Court</small>${m.court}</span>
    <span class="teams"><span class="team ${x > y ? 'win' : ''}">${team(m.a)}</span><span class="net"></span><span class="team ${y > x ? 'win' : ''}">${team(m.b)}</span></span>
    ${done ? `<span class="result"><span class="pts ${x > y ? 'win' : ''}">${x}</span><span class="net"></span><span class="pts ${y > x ? 'win' : ''}">${y}</span></span>`
      : `<span class="enter">${icon('plus')}Ergebnis</span>`}
  </button></li>`;
}

function upNextHTML() {
  const next = state.rounds[state.current + 1];
  if (!next) return '';
  return `<section class="next"><h2>Als Nächstes: Runde ${state.current + 2}</h2><ul class="list">${plannedRows(next)}</ul>${pauseHTML(next)}</section>`;
}

const pauseHTML = (r) => (r.sitOut.length ? `<p class="pause">${icon('coffee')}<span>Pause: <b>${r.sitOut.map(nameOf).join(', ')}</b></span></p>` : '');

const rowHTML = (m) => `<span class="c"><small>Court</small>${m.court}</span><span>${team(m.a)}</span><b>${matchDone(m) ? m.score.join(':') : '–'}</b><span>${team(m.b)}</span>`;
const plannedRows = (r) => r.matches.map((m) => `<li><div class="game">${rowHTML(m)}</div></li>`).join('');

function tableHTML(rounds, caption) {
  if (!rounds.some((r) => r.matches.some(matchDone))) {
    return `<h2>${caption}</h2><p class="empty">Die Tabelle füllt sich, sobald alle Ergebnisse der ersten Runde eingetragen sind.</p>`;
  }
  const head = [['Platz', ''], ['Name', ''], ['Pkt', 'Punkte'], ['+/−', 'Punktdifferenz'], ['Sp', 'Spiele'], ['S', 'Siege'], ['U', 'Unentschieden'], ['N', 'Niederlagen']];
  return `<h2 id="table-title">${caption}</h2>
    <table aria-labelledby="table-title"><thead><tr>${head.map(([h, full]) => `<th scope="col">${full ? `<abbr title="${full}">${h}</abbr>` : h}</th>`).join('')}</tr></thead>
    <tbody>${standings(state.players, rounds).map((e) => `<tr data-row="${e.id}" class="${e.active ? '' : 'inactive'}">
      <td><span class="rank r${e.rank}">${e.rank}</span></td>
      <td>${esc(e.name)}${e.active ? '' : ' <small>nicht mehr dabei</small>'}</td>
      <td>${e.points}</td><td>${e.diff > 0 ? '+' : e.diff < 0 ? '−' : ''}${Math.abs(e.diff)}</td>
      <td>${e.games}</td><td>${e.wins}</td><td>${e.draws}</td><td>${e.losses}</td></tr>`).join('')}</tbody></table>`;
}
const liveTable = () => { const r = finished(); return tableHTML(r, r.length ? `Stand nach Runde ${r.length}` : 'Noch keine Wertung'); };

// ---------- Ansichten ----------

const setupTarget = () => (S().scoring === 'time' ? 'zeit' : PRESETS.includes(S().target) && !customTarget ? String(S().target) : 'andere');
let customTarget = false;

function setupSummary() {
  const n = parseNames(state.names).length, s = S();
  if (n < 4) return 'Tragt mindestens 4 Spieler ein.';
  const used = Math.min(s.courts || 0, Math.floor(n / 4)), pause = n - used * 4;
  return `${n} Spieler, ${s.end === 'fixed' ? plural(s.rounds || 0, 'Runde', 'Runden') : 'offenes Ende'}. ${pause ? `Pro Runde ${pause === 1 ? 'pausiert einer' : `pausieren ${pause}`}.` : 'Niemand pausiert.'}${
    used < s.courts ? ` ${plural(used, 'Court wird', 'Courts werden')} genutzt.` : ''}`;
}

function duplicate(names) {
  return names.find((n, i) => names.findIndex((o) => same(o, n)) !== i);
}

function setupHTML() {
  const s = S(), segment = (value, label) => `<wa-radio appearance="button" value="${value}">${label}</wa-radio>`;
  return `${topHTML('Neues Turnier', 'X-Mas Padel Walbeck')}
    <main><div class="form">
      ${field(`<wa-radio-group label="Spielmodus" data-field="mode" value="americano" size="l" hint="Jede Runde neue Partner. Jeder Spieler bekommt die Punkte seines Teams.">
        <wa-radio value="americano">Americano</wa-radio></wa-radio-group>`)}
      ${field('<wa-textarea id="names" data-field="names" label="Spieler (ein Name pro Zeile)" rows="8" resize="auto" size="l" autocomplete="off" autocapitalize="words" spellcheck="false"></wa-textarea><p class="hint" id="names-hint"></p>')}
      <div class="two">${field(`<wa-number-input id="courts" data-field="courts" label="Courts" min="1" size="l" value="${s.courts ?? ''}"></wa-number-input>`)}
      ${field(`<wa-number-input id="rounds" data-field="rounds" label="Runden" min="1" size="l" value="${s.rounds ?? ''}"></wa-number-input>`)}</div>
      <wa-switch id="open-end" data-field="end" size="l" ${s.end === 'open' ? 'checked' : ''}>Offenes Ende, ohne feste Rundenzahl</wa-switch>
      ${field(`<wa-radio-group label="Punkte pro Spiel" data-field="preset" orientation="horizontal" size="l" value="${setupTarget()}">
        ${PRESETS.map((p) => segment(p, p)).join('')}${segment('andere', 'Andere')}${segment('zeit', 'Zeit')}</wa-radio-group><p class="hint" id="target-hint"></p>`)}
      ${field(`<wa-number-input id="target" data-field="target" label="Eigene Punktzahl" min="1" size="l" value="${s.target ?? ''}"></wa-number-input>`)}
      ${field(`<wa-radio-group id="schedule" label="Auslosung" data-field="schedule" orientation="horizontal" size="l" value="${s.schedule}">
        ${segment('round', 'Runde für Runde')}${segment('plan', 'Plan vorab')}</wa-radio-group><p class="hint" id="schedule-hint"></p>`)}
    </div></main>
    ${goHTML(primary('start', 'Turnier starten'), '<p class="sum" id="sum"></p>')}`;
}

// Alles, was von den Eingaben abhängt; die Felder selbst bleiben stehen, damit Fokus und Cursor bleiben.
function refreshSetup() {
  const s = S(), names = parseNames(state.names), dup = duplicate(names), $ = (id) => app.querySelector(`#${id}`);
  $('names-hint').textContent = dup ? `„${dup}“ steht doppelt in der Liste.` : `${names.length} Spieler erkannt`;
  $('names-hint').classList.toggle('warn', Boolean(dup));
  $('rounds').closest('.field').hidden = s.end === 'open';
  $('target').closest('.field').hidden = setupTarget() !== 'andere';
  $('target-hint').textContent = s.scoring === 'time' ? 'Ohne Uhr: Ihr tragt ein, wie es nach Ablauf eurer Zeit steht.'
    : `Beide Teams teilen sich die Punkte${s.target >= 1 ? `, zum Beispiel ${Math.ceil(s.target * 0.6)}:${s.target - Math.ceil(s.target * 0.6)}` : ''}. Nach dem Start nicht mehr änderbar.`;
  $('schedule').querySelector('[value=plan]').disabled = s.end === 'open';
  $('schedule').value = s.schedule;
  $('schedule-hint').textContent = s.end === 'open' ? 'Ein Plan vorab geht nur mit fester Rundenzahl.'
    : s.schedule === 'plan' ? 'Alle Runden stehen vorher fest und sind unter „Spiele“ zu sehen.' : 'Jede Runde wird erst ausgelost, wenn sie beginnt.';
  $('sum').textContent = setupSummary();
}

function roundView() {
  const r = round(), open = r.matches.find((m) => !matchDone(m)), done = r.matches.filter(matchDone).length;
  const go = open ? primary('next', `Ergebnis Court ${open.court} eintragen`)
    : isLast() ? primary('finishLast', 'Endstand anzeigen')
      : (S().end === 'open' ? secondary('finish', 'Turnier beenden') : '') + primary('nextRound', `Runde ${state.current + 2} starten`);
  return `${topHTML(`Runde ${state.current + 1}${S().end === 'fixed' ? ` von ${S().rounds}` : ''}`, `Ergebnisse: ${done} von ${r.matches.length}`, playButtons())}
    <main class="split"><div><ul class="courts">${r.matches.map(courtHTML).join('')}</ul>${pauseHTML(r)}${upNextHTML()}</div>
      <section class="side-table">${liveTable()}</section></main>${goHTML(go)}${navHTML()}`;
}

const LEGEND = '<p class="note">Pkt Punkte, +/− Punktdifferenz, Sp Spiele, S Siege, U Unentschieden, N Niederlagen</p>';

function tableView() {
  const running = roundDone(round()) ? '' : `<p class="note">Runde ${state.current + 1} zählt, sobald alle Ergebnisse eingetragen sind.</p>`;
  return `${topHTML('Tabelle', 'X-Mas Padel Walbeck', playButtons())}<main><div>${liveTable()}${finished().length ? running + LEGEND : ''}</div></main>${navHTML()}`;
}

function gamesView() {
  const done = state.phase === 'done', upto = Math.min(state.current, state.rounds.length - 1);
  const section = (i, extra, rows) => `<h2>Runde ${i + 1}${extra && ` <small>${extra}</small>`}</h2><ul class="list">${rows}</ul>${pauseHTML(state.rounds[i])}`;
  const played = [];
  for (let i = upto; i >= 0; i--) {
    played.push(section(i, !done && i === state.current ? 'läuft' : '', state.rounds[i].matches.map((m, mi) => `<li><button id="game-${i}-${mi}" class="game" data-action="score" data-match="${i},${mi}"
      aria-label="Runde ${i + 1}, Court ${m.court}: ${team(m.a, ' und ')} gegen ${team(m.b, ' und ')}. ${matchDone(m) ? `${m.score[0]} zu ${m.score[1]}, ändern` : 'Ergebnis eintragen'}">${rowHTML(m)}</button></li>`).join('')));
  }
  const planned = done ? [] : state.rounds.slice(state.current + 1).map((r, k) => section(state.current + 1 + k, 'geplant', plannedRows(r)));
  const back = `<button id="back" class="icon-btn back" data-action="view" data-view="runde">${icon('arrow-left')}<span>Endstand</span></button>`;
  return `${done ? topHTML('Spiele', 'Antippen zum Korrigieren', back) : topHTML('Spiele', 'Antippen zum Ändern', playButtons())}
    <main><div class="games">${played.join('')}${planned.join('')}</div></main>${done ? '' : navHTML()}`;
}

function playersView() {
  const stats = new Map(standings(state.players, finished()).map((e) => [e.id, e]));
  const inRound = new Set(round().matches.flatMap((m) => [...m.a, ...m.b]));
  const info = (p) => {
    const e = stats.get(p.id), sum = `${plural(e.games, 'Spiel', 'Spiele')}, ${plural(e.points, 'Punkt', 'Punkte')}`;
    return p.active ? sum : inRound.has(p.id) && !roundDone(round()) ? `spielt Runde ${state.current + 1} noch zu Ende` : `nicht mehr dabei, ${sum}`;
  };
  return `${topHTML('Spieler', `${activeIds().length} spielen mit`, playButtons())}
    <main><div>
      <form class="add" data-form="addPlayer" novalidate>${field('<wa-input id="new-player" label="Spieler hinzufügen" placeholder="Name" size="l" autocomplete="off" autocapitalize="words"></wa-input>')}
        <wa-button type="submit" variant="brand" size="l">Hinzufügen</wa-button></form>
      <ul class="list players">${state.players.map((p) => `<li id="player-${p.id}" class="${p.active ? '' : 'inactive'}"><span class="who">${esc(p.name)}<small>${info(p)}</small></span>
        <button id="rename-${p.id}" class="icon-btn plain" data-action="rename" data-id="${p.id}" aria-label="${esc(p.name)} umbenennen">${icon('pencil')}</button>
        <wa-switch id="active-${p.id}" size="l" data-player="${p.id}" ${p.active ? 'checked' : ''}><span class="sr-only">${esc(p.name)} spielt mit</span></wa-switch></li>`).join('')}</ul>
      <p class="note">Änderungen gelten ab der nächsten Runde. Wer aussteigt, behält seine Punkte.</p>
    </div></main>${navHTML()}`;
}

// Längstes Stück ohne Umbruchstelle: bestimmt, wie groß ein Name höchstens gesetzt werden kann.
const longestWord = (name) => Math.max(...name.split(/[\s-]+/).map((w) => w.length + 1));

// Nur zum Lesen: große Namen für alle, die um das Gerät herumstehen.
function showView() {
  const r = round(), courts = state.show === 'courts';
  const names = state.players.map((p) => p.name);
  const sizes = `--name:${Math.max(8, ...names.map((n) => n.length))};--word:${Math.max(8, ...names.map(longestWord))}`;
  return `${snowHTML(2)}${topHTML(`Runde ${state.current + 1}${S().end === 'fixed' ? ` von ${S().rounds}` : ''}`, '', '', '')}
    <main>${courts ? `<ul class="fields ${r.matches.length > 3 ? 'many' : ''}" style="${sizes}">${r.matches.map((m) => `<li class="field-court">
        <div class="half">${m.a.map((id) => `<span>${nameOf(id)}</span>`).join('')}</div><div class="vnet"></div>
        <div class="half">${m.b.map((id) => `<span>${nameOf(id)}</span>`).join('')}</div>
        <span class="num">Court ${m.court}</span>${matchDone(m) ? `<span class="fin">${m.score.join(':')}</span>` : ''}</li>`).join('')}</ul>`
      : `<div class="big-table">${liveTable()}</div>`}</main>
    <div class="bar"><p>${courts && r.sitOut.length ? `Pause: <b>${r.sitOut.map(nameOf).join(', ')}</b>` : ''}</p>
      <wa-button id="show-toggle" size="l" data-action="showToggle">${courts ? 'Tabelle' : 'Courts'}</wa-button>
      <wa-button size="l" data-action="showExit">${icon('lock', 'start')}Verwalten</wa-button></div>`;
}

function podiumHTML() {
  const list = standings(state.players, state.rounds).filter((e) => e.games);
  const steps = [1, 2, 3].map((rank) => list.filter((e) => e.rank === rank)).filter((g) => g.length);
  return `<section class="podium">${snowHTML(1.4)}<h2>Frohe Weihnachten!</h2>
    ${steps.length ? `<p>Und herzlichen Glückwunsch!</p><ol>${steps.map((g) => `<li class="p${g[0].rank} ${g.length > 2 ? 'crowd' : ''}" style="--word:${Math.max(...g.map((e) => longestWord(e.name)))}">
      ${g.map((e) => `<span class="name">${esc(e.name)}</span>`).join('')}<small>${plural(g[0].points, 'Punkt', 'Punkte')}</small>
      <span class="step"><span class="sr-only">Platz </span>${g[0].rank}</span></li>`).join('')}</ol>` : '<p>Es wurden keine Spiele gewertet.</p>'}</section>`;
}

function finalView() {
  const menu = menuHTML(`${state.rounds.length ? item('games', 'pencil', 'Ergebnisse korrigieren') : ''}${item('reset', 'rotate-ccw', 'Neues Turnier', 'variant="danger"')}`);
  return `${topHTML('Endstand', 'X-Mas Padel Walbeck', menu)}
    <main class="final">${podiumHTML()}${state.rounds.length ? `<div>${tableHTML(state.rounds, 'Tabelle')}${LEGEND}</div>` : ''}</main>
    ${goHTML(secondary('resume', 'Noch eine Runde') + primary('again', 'Neu, gleiche Spieler'))}`;
}

// Frisch gezeichnete Web-Awesome-Elemente nehmen den Fokus erst an, wenn sie fertig aufgebaut sind.
async function focusOn(el) {
  await el?.updateComplete;
  el?.focus({ preventScroll: true });
}

let lastScreen = '';
let mark = ''; // Selektor der Stelle, die sich gerade geändert hat und kurz aufleuchten soll
const rowTops = () => new Map([...app.querySelectorAll('[data-row]')].map((r) => [r.dataset.row, r.getBoundingClientRect().top]));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function render(move = '') {
  const screen = state.phase === 'setup' ? 'setup' : state.phase === 'done' ? (view === 'spiele' ? 'spiele-done' : 'final') : state.show ? 'show' : view;
  const scroll = app.querySelector('main')?.scrollTop ?? 0, focus = app.contains(document.activeElement) && document.activeElement.id;
  const before = screen === lastScreen && !calm() ? rowTops() : new Map();
  app.className = `${screen} ${move && `is-${move}`}`;
  document.body.classList.toggle('dark', screen === 'show');
  app.innerHTML = { setup: setupHTML, final: finalView, show: showView, runde: roundView, tabelle: tableView, spiele: gamesView, 'spiele-done': gamesView, spieler: playersView }[screen]();
  if (screen === 'setup') {
    app.querySelector('#names').value = state.names;
    refreshSetup();
  }
  if (screen === lastScreen) app.querySelector('main').scrollTop = scroll;
  lastScreen = screen;
  // Neuer Tabellenstand: Jede Zeile gleitet von ihrem alten auf ihren neuen Platz.
  for (const [id, top] of rowTops()) {
    const way = before.has(id) ? before.get(id) - top : 0;
    if (way) app.querySelector(`[data-row="${id}"]`).animate({ transform: [`translateY(${way}px)`, 'none'] }, { duration: 450, delay: 150, fill: 'backwards', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
  if (mark) {
    const el = app.querySelector(mark);
    el?.classList.add('fresh');
    el?.scrollIntoView({ block: 'nearest' });
    mark = '';
  }
  if (focus) focusOn(document.getElementById(focus));
  keepAwake();
}

// Zeichnet mit Übergang, wo der Browser das kann. Die Art steht als data-move am <html>, die Bewegungen dazu in style.css.
let transition;
async function go(move) {
  if (!move || !document.startViewTransition) return render(move);
  document.documentElement.dataset.move = move;
  const t = transition = document.startViewTransition(() => render(move));
  t.ready.catch(() => {}); // übersprungen, z. B. weil schon der nächste Wechsel läuft
  t.finished.finally(() => { if (t === transition) delete document.documentElement.dataset.move; });
  await t.updateCallbackDone;
}

// ---------- Ergebnis eintragen ----------

function scoreSheet(ri, mi) {
  const m = state.rounds[ri].matches[mi], s = S();
  const grid = s.scoring === 'points' && s.target <= MAX_GRID;
  const pick = ([x, y], cls = '') => `<button type="button" class="pick ${cls}" data-score="${x},${y}" aria-pressed="${m.score[0] === x && m.score[1] === y}">${
    cls ? 'Unentschieden ' : ''}<span class="${x > y ? 'hi' : ''}">${x}</span> : <span class="${y > x ? 'hi' : ''}">${y}</span></button>`;
  const remove = matchDone(m) && ri === state.current && state.phase === 'play'
    ? `<wa-button class="remove" appearance="plain" variant="danger" data-remove>${icon('trash-2', 'start')}Ergebnis löschen</wa-button>` : '';
  const input = (side) => field(`<wa-number-input data-side="${side}" label="${team(side ? m.b : m.a)}" min="0" ${s.scoring === 'points' ? `max="${s.target}"` : ''} size="l" value="${m.score[side] ?? ''}"></wa-number-input>`);
  const options = grid && possibleScores(s.target);
  const el = openSheet(grid ? `Court ${m.court}: Wer hat gewonnen?` : `Court ${m.court}: Punkte eintragen`, grid
    ? `<section aria-label="${team(m.a, ' und ')} gewinnt"><h3>${team(m.a)}</h3><div class="grid">${options.a.map((o) => pick(o)).join('')}</div></section>
       ${options.draw ? pick(options.draw, 'draw') : ''}
       <section aria-label="${team(m.b, ' und ')} gewinnt"><h3>${team(m.b)}</h3><div class="grid">${options.b.map((o) => pick(o)).join('')}</div></section>${remove}`
    : `<form class="typed" novalidate>${input(0)}${input(1)}<wa-button type="submit" variant="brand" size="l">Speichern</wa-button></form>${remove}`);

  const store = (score) => {
    if (el.stored) return; // Doppeltipp, während das Blatt zugeht: sonst merkt sich „Rückgängig“ das neue Ergebnis
    el.stored = true;
    const before = m.score;
    m.score = score;
    if (started(round())) state.undo = null;
    save();
    mark = ri === state.current && view === 'runde' ? `#court-${mi}` : `#game-${ri}-${mi}`;
    render(ri === state.current && roundDone(round()) ? 'complete' : '');
    const text = `${state.phase === 'done' || ri !== state.current ? `Runde ${ri + 1}, ` : ''}Court ${m.court}: ${score[0] == null ? 'gelöscht' : score.join(':')}`;
    el.finish().then(() => focusOn(app.querySelector(`#go, #game-${ri}-${mi}`)));
    toast(text, () => { m.score = before; });
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-score]');
    if (b) {
      for (const p of el.querySelectorAll('.pick')) p.setAttribute('aria-pressed', p === b); // bleibt grün, während das Blatt zugeht
      store(b.dataset.score.split(',').map(Number));
    }
    else if (e.target.closest('[data-remove]')) store([null, null]);
  });
  // Eingetippt: Bei fester Punktzahl ergibt sich die andere Seite.
  el.addEventListener('input', (e) => {
    clearFlag(e.target);
    if (s.scoring !== 'points') return;
    const v = Number(e.target.value), other = el.querySelector(`[data-side="${1 - e.target.dataset.side}"]`);
    if (e.target.value !== '' && v >= 0 && v <= s.target) { other.value = String(s.target - v); clearFlag(other); }
  });
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const inputs = [...el.querySelectorAll('[data-side]')];
    for (const i of inputs) {
      const v = Number(i.value);
      if (i.value === '' || i.value == null || !Number.isInteger(v) || v < 0) return flag(i, 'Bitte eine ganze Zahl ab 0 eintragen.');
      if (s.scoring === 'points' && v > s.target) return flag(i, `Höchstens ${s.target} Punkte pro Team.`);
    }
    store(inputs.map((i) => Number(i.value)));
  });
}

// ---------- Aktionen ----------

function checkName(input, except) {
  const name = (input.value || '').trim();
  if (!name) return flag(input, 'Bitte einen Namen eintragen.');
  if (state.players.some((p) => p !== except && same(p.name, name))) return flag(input, `„${name}“ gibt es schon. Bitte einen anderen Namen wählen.`);
  return name;
}

const RESET_TEXT = 'Alle Ergebnisse dieses Turniers werden gelöscht. Das lässt sich nicht rückgängig machen.';
function startOver(keepPlayers) {
  const names = keepPlayers ? state.players.filter((p) => p.active).map((p) => p.name).join('\n') : '';
  state = { ...fresh(), names, settings: keepPlayers ? state.settings : fresh().settings };
  view = 'runde';
  customTarget = false;
}

// Liefert eine Aktion false, bleibt alles, wie es ist.
const actions = {
  view: (el) => { view = el.dataset.view; },
  games: () => { view = 'spiele'; },
  score: (el) => { scoreSheet(...el.dataset.match.split(',').map(Number)); return false; },
  next: () => { scoreSheet(state.current, round().matches.findIndex((m) => !matchDone(m))); return false; },

  start: () => {
    const s = S(), names = parseNames(state.names), dup = duplicate(names), $ = (id) => app.querySelector(`#${id}`);
    if (names.length < 4) return flag($('names'), `Bitte mindestens 4 Spieler eintragen (bisher ${names.length}).`);
    if (dup) return flag($('names'), `„${dup}“ steht doppelt in der Liste. Bitte einen Namen anpassen, z. B. mit Nachnamen-Initial.`);
    if (!(s.courts >= 1)) return flag($('courts'), 'Bitte mindestens 1 Court angeben.');
    if (s.end === 'fixed' && !(s.rounds >= 1)) return flag($('rounds'), 'Bitte mindestens 1 Runde angeben.');
    if (s.scoring === 'points' && !(s.target >= 1)) return flag($('target'), 'Die Punktzahl pro Spiel muss mindestens 1 sein.');
    state.players = names.map((name, i) => ({ id: i + 1, name, active: true }));
    state.phase = 'play';
    state.current = 0;
    state.rounds = [draw()];
    replan();
    view = 'runde';
  },
  nextRound: () => {
    state.current++;
    state.undo = null;
    if (!state.rounds[state.current]) state.rounds.push(draw());
    view = 'runde';
  },
  finishLast: () => endTournament(),
  resume: () => {
    state.phase = 'play';
    view = 'runde';
    if (S().end === 'fixed') S().rounds = state.rounds.length + 1;
    state.current = state.rounds.length;
    state.rounds.push(draw());
  },

  redraw: async () => {
    if (!await confirmReplan('Diese und alle weiteren Runden neu auslosen?', 'Neu auslosen',
      `Der Plan wird ab Runde ${state.current + 1} neu ausgelost. Gespielte Runden bleiben.`)) return false;
    const before = state.rounds.slice(state.current);
    state.rounds[state.current] = draw(state.rounds.slice(0, state.current));
    replan();
    state.undo = before;
    view = 'runde';
    toast(`Runde ${state.current + 1} neu ausgelost`, () => actions.undoRedraw());
  },
  undoRedraw: () => {
    if (!state.undo) return false;
    state.rounds.splice(state.current, Infinity, ...state.undo);
    state.undo = null;
  },

  settings: async () => {
    const s = S(), min = s.end === 'fixed' ? s.rounds : state.current + 1;
    const el = openSheet('Courts und Rundenzahl', `<form class="typed" novalidate>
      ${field(`<wa-number-input name="courts" label="Courts" min="1" size="l" value="${s.courts}"></wa-number-input>`)}
      ${field(`<wa-number-input name="rounds" label="Runden" min="${min}" size="l" value="${Math.max(min, s.rounds || 1)}" hint="Mindestens ${min}. Früher aufhören: „Turnier beenden“ im Menü."></wa-number-input>`)}
      <wa-switch size="l" ${s.end === 'open' ? 'checked' : ''}>Offenes Ende, ohne feste Rundenzahl</wa-switch>
      <p class="hint">Gilt ab der nächsten Runde.</p>
      <wa-button type="submit" variant="brand" size="l">Speichern</wa-button></form>`);
    const courts = el.querySelector('[name=courts]'), rounds = el.querySelector('[name=rounds]'), open = el.querySelector('wa-switch');
    const sync = () => { rounds.closest('.field').hidden = open.checked; };
    sync();
    open.addEventListener('change', sync);
    el.addEventListener('input', (e) => clearFlag(e.target));
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      const c = Number(courts.value), r = Number(rounds.value);
      if (!Number.isInteger(c) || c < 1) return flag(courts, 'Bitte mindestens 1 Court angeben.');
      if (!open.checked && (!Number.isInteger(r) || r < min)) return flag(rounds, `Bitte mindestens ${min} Runden angeben.`);
      el.finish({ courts: c, end: open.checked ? 'open' : 'fixed', rounds: open.checked ? s.rounds : r });
    });
    const wish = await el.closed;
    if (!wish) return false;
    const redo = wish.courts !== s.courts || wish.end !== s.end; // mehr Runden hängen nur an, der Plan bleibt
    const ok = !redo || await (wish.end === 'open' ? confirmReplan('Auf offenes Ende umstellen?', 'Umstellen',
      'Der Plan für die restlichen Runden entfällt. Jede Runde wird dann erst ausgelost, wenn sie beginnt.') : confirmReplan());
    if (!ok) return false;
    Object.assign(s, wish);
    if (s.end === 'open') s.schedule = 'round';
    if (redo) replan(); else fillPlan();
    toast('Gespeichert, gilt ab der nächsten Runde');
  },

  addPlayer: async () => {
    const name = checkName(app.querySelector('#new-player'));
    if (!name || !await confirmReplan()) return false;
    state.players.push({ id: Math.max(...state.players.map((p) => p.id)) + 1, name, active: true });
    mark = `#player-${state.players.at(-1).id}`;
    replan();
    toast(`${esc(name)} ist ab der nächsten Runde dabei`);
  },
  rename: async (el) => {
    const p = player(el.dataset.id);
    const sheet = openSheet('Spieler umbenennen', `<form class="typed" novalidate>${field(`<wa-input label="Name" size="l" value="${esc(p.name)}" autocomplete="off" autocapitalize="words" autofocus></wa-input>`)}
      <wa-button type="submit" variant="brand" size="l">Speichern</wa-button></form>`);
    const input = sheet.querySelector('wa-input');
    sheet.addEventListener('input', () => clearFlag(input));
    sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = checkName(input, p);
      if (name) sheet.finish(name);
    });
    const name = await sheet.closed;
    if (!name) return false;
    p.name = name;
    mark = `#player-${p.id}`;
  },
  togglePlayer: async (el) => {
    const p = player(el.dataset.player);
    const revert = () => { el.checked = p.active; return false; };
    if (p.active && activeIds().length <= 4) {
      toast('Es müssen mindestens 4 Spieler dabei bleiben', null, 'warning');
      return revert();
    }
    if (!await confirmReplan()) return revert();
    p.active = !p.active;
    mark = `#player-${p.id}`;
    replan();
    toast(p.active ? `${esc(p.name)} ist ab der nächsten Runde wieder dabei` : `${esc(p.name)} ist ab der nächsten Runde nicht mehr dabei`);
  },

  finish: async () => {
    const r = round(), n = state.current + 1, complete = roundDone(r);
    const choice = await ask('Turnier beenden?',
      complete ? 'Danach wird der Endstand angezeigt. Mit „Noch eine Runde“ könnt ihr trotzdem weiterspielen.'
        : started(r) ? `Runde ${n} ist noch nicht fertig. Wenn ihr jetzt beendet, gehen ihre bisherigen Ergebnisse verloren.`
          : `Runde ${n} hat noch keine Ergebnisse und zählt dann nicht.`,
      [['', complete ? 'Abbrechen' : `Runde ${n} weiterspielen`], ['end', complete ? 'Turnier beenden' : 'Ohne diese Runde beenden', complete || !started(r) ? 'brand' : 'danger']]);
    if (!choice) return false;
    if (!complete) state.current--;
    endTournament();
  },
  again: async () => {
    if (await ask('Neues Turnier mit gleichen Spielern?', RESET_TEXT, [['', 'Abbrechen'], ['ok', 'Neues Turnier anlegen', 'danger']]) !== 'ok') return false;
    startOver(true);
  },
  reset: async () => {
    const choice = await ask('Neues Turnier anlegen?', RESET_TEXT,
      [['', 'Abbrechen'], ['keep', 'Spieler übernehmen', 'danger'], ['empty', 'Ohne Spieler beginnen', 'danger']]);
    if (!choice) return false;
    startOver(choice === 'keep');
  },

  show: () => { state.show = 'courts'; },
  showToggle: () => { state.show = state.show === 'courts' ? 'tabelle' : 'courts'; },
  showExit: async () => {
    if (await ask('Anzeige verlassen?', 'Danach lassen sich Ergebnisse eintragen und ändern.', [['', 'Hier bleiben'], ['ok', 'Verwalten', 'brand']]) !== 'ok') return false;
    state.show = null;
    view = 'runde';
  },
};

// Nach diesen Aktionen wechselt der Inhalt komplett: Fokus auf die neue Überschrift, damit Screenreader mitkommen.
const MOVES_FOCUS = new Set(['start', 'nextRound', 'finish', 'finishLast', 'resume', 'again', 'reset', 'show', 'showExit', 'games']);

// Wie sich der Bildschirm nach einer Aktion bewegt: next/prev = seitlich, deal = neue Runde austeilen, fade = überblenden, cheer = Siegerehrung.
const MOVES = { start: 'deal', nextRound: 'deal', resume: 'deal', redraw: 'deal', undoRedraw: 'deal', finish: 'cheer', finishLast: 'cheer',
  games: 'next', show: 'fade', showToggle: 'fade', showExit: 'fade', again: 'fade', reset: 'fade' };
const tab = (v) => NAV.findIndex(([name]) => name === v);

let movedAt = -Infinity;

async function run(name, el) {
  clearToast();
  const from = tab(view);
  if ((await actions[name](el)) === false) return;
  save();
  if (MOVES_FOCUS.has(name)) movedAt = performance.now(); // der alte Knopf steht noch, bis der Übergang beginnt
  await go(name === 'view' ? (tab(view) === from ? '' : tab(view) > from ? 'next' : 'prev') : MOVES[name]);
  if (!MOVES_FOCUS.has(name)) return;
  app.querySelector('h1')?.focus();
  movedAt = performance.now();
}

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  // Ein Doppeltipp träfe sonst den neuen Knopf an derselben Stelle, z. B. „Noch eine Runde“ im Endstand.
  if (el && performance.now() - movedAt > 400) run(el.dataset.action, el);
});
app.addEventListener('wa-select', (e) => run(e.detail.item.value));
app.addEventListener('submit', (e) => {
  e.preventDefault();
  run(e.target.dataset.form);
});
app.addEventListener('change', (e) => {
  if (e.target.dataset?.player) run('togglePlayer', e.target);
});

app.addEventListener('input', (e) => {
  const el = e.target, f = el.dataset?.field, s = S();
  clearFlag(el);
  if (state.phase !== 'setup' || !f) return;
  if (f === 'names') state.names = el.value ?? '';
  else if (f === 'end') s.end = el.checked ? 'open' : 'fixed';
  else if (f === 'preset') {
    customTarget = el.value === 'andere';
    s.scoring = el.value === 'zeit' ? 'time' : 'points';
    if (PRESETS.includes(Number(el.value))) s.target = Number(el.value);
  } else if (f === 'schedule') s.schedule = el.value;
  else if (f !== 'mode') s[f] = parseInt(el.value, 10);
  if (s.end === 'open') s.schedule = 'round';
  save();
  refreshSetup();
});

// Der Bildschirm bleibt an, solange die Anzeige für Spieler offen ist.
let lock = null; // Promise auf die Sperre, damit nie zwei gleichzeitig angefordert werden
async function keepAwake() {
  const want = state.phase === 'play' && state.show && document.visibilityState === 'visible';
  if (want && !lock && 'wakeLock' in navigator) {
    lock = navigator.wakeLock.request('screen').catch(() => null); // z. B. im Stromsparmodus nicht erlaubt
    const held = await lock;
    if (held) held.addEventListener('release', () => { lock = null; }); else lock = null;
  } else if (!want && lock) {
    const old = lock;
    lock = null;
    (await old)?.release();
  }
}
document.addEventListener('visibilitychange', keepAwake);

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
