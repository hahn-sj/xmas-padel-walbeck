# X-Mas Padel Walbeck – Spezifikation

PWA für das Weihnachts-Padel-Turnier. Festgelegt im Interview am 11.12.2026.

## Grundlagen
- Deutsch, **ein Gerät** (Turnierleitung), Daten nur im Browser (`localStorage`), offline-fähig.
- Vanilla HTML/CSS/JS, kein Framework, kein Build-Schritt.
- Hosting: öffentliches GitHub-Repo `xmas-padel-walbeck` + GitHub Pages – erst **nach lokalem Test und Freigabe**.
- Nur **ein aktives Turnier**, kein Export. „Neues Turnier“ setzt mit Rückfrage alles zurück.

## Einrichtung (Schritt für Schritt)
1. Modus: nur **Americano**.
2. Spieler: nur Namen, mindestens 4, keine Duplikate.
3. Plätze: Standard 3.
4. Zählweise: **feste Gesamtpunktzahl** (vorausgewählt, Standard 24; eine Zahl eingeben, die andere wird berechnet) oder **auf Zeit** (zwei Eingaben, kein Timer).
5. Feste Rundenzahl oder offenes Ende.
6. Auslosung: **Runde für Runde** (Standard) oder **Plan vorab** (Vorschau aller Runden mit derselben Logik; nur bei fester Rundenzahl).

## Auslosung
Priorität: 1. Aussetzen gleichmäßig verteilen, nie zweimal hintereinander · 2. Partner nicht wiederholen · 3. möglichst neue Gegner. Platzzuweisung zufällig.
Pro Runde spielen `min(Plätze, ⌊aktive Spieler / 4⌋) × 4` Spieler, der Rest setzt aus.

## Rundenablauf
- Alle Plätze synchron; nächste Runde erst, wenn alle Ergebnisse eingetragen sind.
- „Neu auslosen“, solange in der Runde noch kein Ergebnis steht; „Vorherige Auslosung“ macht das rückgängig.
- Bei „Plan vorab“ zeigt die Runden-Ansicht die nächste geplante Runde.
- Ungültige Ergebnisse werden direkt am Platz erklärt; „Noch offen: Platz …“ zeigt, was zur nächsten Runde fehlt.
- Enter springt zum nächsten leeren Ergebnisfeld.
- Vergangene Ergebnisse sind korrigierbar; die Tabelle wird immer aus allen Spielen berechnet.
- Während des Turniers änderbar (gilt ab der nächsten Runde): Spieler hinzufügen/deaktivieren/umbenennen, Rundenzahl erhöhen oder auf offenes Ende umstellen, Anzahl Plätze. Bei „Plan vorab“ werden die restlichen Runden neu ausgelost.
- Gesperrt: Modus, Zählweise, Punktzahl.

## Wertung
- Jeder Spieler bekommt die Punkte seines Teams, aufsummiert. Keine Ausgleichspunkte.
- Sortierung: Punkte → +/− → mehr Siege → mehr Unentschieden → weniger Niederlagen → sonst geteilter Platz.
- Spalten: Platz, Name, Punkte, +/−, Spiele, S, U, N. Unentschieden zählt nicht als Sieg.
- Deaktivierte Spieler bleiben ausgegraut mit ihren Punkten in der Tabelle.

## Turnierende
- Feste Rundenzahl: Endstand erscheint automatisch nach dem letzten Ergebnis.
- „Turnier beenden“ jederzeit; bei laufender Runde Rückfrage: zu Ende spielen oder verwerfen.
- Endstand: schwarzes Podest mit Platz 1–3 und 🥇🥈🥉 über der Tabelle (keine Animation), Platz 1 mit gelber Zeile.
- „Weiterspielen: eine Runde mehr“ öffnet ein beendetes Turnier wieder.
- Nach dem Endstand sind Ergebnisse erst nach „Ergebnisse bearbeiten“ änderbar.
- „Neues Turnier“ steht in einem eigenen Gefahrenbereich und fragt mit klar beschrifteten Knöpfen nach.

## Oberfläche
- Reiter **Runde**, **Tabelle**, **Turnier** (Turnier mit aufklappbaren Bereichen: Plätze und Runden, Spieler, Plan, Ergebnisse). Handy hochformat zuerst; ab ~900 px Breite (Tablet quer) Runde links und Tabelle rechts nebeneinander.
- Farben aus dem Vereinswappen: Schwarz `#000000` (Kopfzeile, mit ❄️), Grün `#009640` (Hauptfarbe), Gelb `#FFED00` (Hervorhebung), Weiß, Rot `#E30613` (sparsamer Akzent).
- Kein Wappen; eigenes Icon (Padelball + Schneeflocke).

## Später (bewusst nicht umgesetzt)
Ausgleichspunkte für Aussetzer, Timer, weitere Modi, Vereinswappen.

## Entwicklung
- Lokal starten: `python3 -m http.server 8000`, dann <http://localhost:8000> (Service Worker braucht `localhost` oder HTTPS).
- Tests: `node --test`
- Nach jeder Änderung an App-Dateien die Cache-Version in `sw.js` erhöhen, sonst sehen installierte Geräte die alte Version.
