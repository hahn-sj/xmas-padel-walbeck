# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML/CSS/JavaScript (ES modules), no framework, no build step; Web Awesome Free components, Lucide icons and the font vendored locally; installable PWA with service worker, offline after first load; hosted on GitHub Pages (public repo `xmas-padel-walbeck`, live from `main`).

## Users

- **Helpers at the tournament desk (primary):** changing club members who draw rounds, enter scores and correct mistakes on one shared device. They get no briefing, are interrupted constantly and work in a loud hall between games.
- **Players (secondary, read-only):** about 12 club members who glance at the device, often a tablet in landscape, to see which court and partner they have next, who sits out, and the live ranking. They read from 1–3 m away.
- **Organizer (setup):** the club member who sets up the tournament beforehand: players, courts, scoring, rounds.

## Product Purpose

Run a padel **Americano** club tournament from a single device: set it up, draw fair matches each round (rotating partners, fair sit-outs), record scores quickly and without errors, and show a live ranking and a final standings moment. Success means helpers never get stuck or lose data, players always know where to go, and the evening ends with a clear winner announcement.

## Positioning

A no-account, offline, single-device tool tailored to one club evening. It is not a booking or league platform. It does one tournament well, in the club's own colours.

## Operating Context

- **Venue:** SV Walbeck Christmas padel tournament (December 2026). Indoor padel hall, noisy, people crowding the device between rounds.
- **Format:**
  - Americano with a fixed total of points per game (default 24, e.g. 15:9), or played on time.
  - Default 12 players on 3 courts, but every number is adjustable. Players who don't fit on a court sit out in rotation.
  - Rounds are fixed or open-ended (stop when time runs out).
- **Devices:** iPhone/iPad and Android phones/tablets (mixed, no single platform). There is no TV or projector, and the device is passed around. Wi-Fi may be poor.
- **Lifetime:** undecided. It is built for the Christmas tournament first and may be reused for other club tournaments later.

## Capabilities and Constraints

- The confirmed functional spec lives in `SPEC.md`: draw logic, ranking order, end of tournament, and what can change mid-tournament.
- **Ranking order:** points → point difference → wins → draws → fewer losses → shared place. There are no compensation points for sitting out, which is postponed until someone actually has to sit out.
- **Data:** one active tournament only, stored only in the browser, no export, no accounts, no server.
- **Mode:** only Americano for now. Other modes such as Mexicano may come later and must not be faked in the UI.
- **Terminology (German):**
  - Runde (round)
  - Court (court)
  - Platz (rank only, never the court)
  - Pause / setzt aus (sits out)
  - Punkte (points)
  - Endstand (final standings)
  - Turnier beenden (end tournament)
  - Noch eine Runde (reopen a finished tournament for one more round)
  - Anzeige für Spieler (read-only display mode with courts or table)

## Brand Commitments

- **Name:** "X-Mas Padel Walbeck" (home-screen name "X-Mas Padel").
- **Colours from the SV Walbeck crest:** black, green `#009640`, yellow `#FFED00`, white, and red `#E30613` as a sparing accent. Yellow marks the winner, and the colour meanings stay consistent.
- **Christmas feel:** "dezent weihnachtlich" (subtle Christmas), snowflakes welcome. Because the lifetime is undecided, it should sit on top of a club identity that also works without it.
- **Logo:** the SV 1913 Walbeck crest as the head of a padel racket, snow on its top edge, ball beside it (chosen on 13.12.2026, replaces the earlier "no crest" rule). The crest itself stays unaltered.
- Language: German, informal plural address ("ihr").

## Evidence on Hand

- No real player list, photos or club assets beyond the crest (taken from svwalbeck.de) and its colours. Demo names in tests are synthetic and must never be presented as real participants.

## Product Principles

1. **Usable without a briefing:** every screen states what to do next. Destructive steps can be undone or are clearly confirmed.
2. **Never lose a score:** saved instantly, offline, and survives reloads and mistakes.
3. **Readable from the court edge:** court, partners, sit-out and rank are legible at a glance from a distance.
4. **Fair and transparent:** draws and the ranking order follow stated rules the helpers can explain.
5. **The evening ends with a moment:** the final standings is the screen people photograph.

## Accessibility & Inclusion

- WCAG 2.2 AA as the floor: contrast, target size of at least 44 px, visible focus, and status messages announced.
- Usable one-handed on a phone.
- No reliance on colour alone.
