# X-Mas Padel Walbeck – Spezifikation

PWA für das Weihnachts-Padel-Turnier. Festgelegt im Interview am 11.12.2026, Bedienung und Gestaltung neu festgelegt mit dem Redesign-Plan vom 13.12.2026.

## Grundlagen
- Deutsch, **ein Gerät** (Turnierleitung, wechselnde Helfer), Daten nur im Browser (`localStorage`), offline-fähig.
- Vanilla HTML/CSS/JS, kein Framework, kein Build-Schritt. Standardkomponenten aus Web Awesome Free, lokal in `vendor/`.
- Hosting: öffentliches GitHub-Repo `xmas-padel-walbeck` + GitHub Pages (Zweig `main`): <https://hahn-sj.github.io/xmas-padel-walbeck/>. Jeder Push auf `main` ist sofort live.
- **Erst installieren, dann das Turnier anlegen:** Auf iPhone und iPad hat die installierte App einen eigenen Speicher, getrennt von Safari. Die App bittet den Browser, ihre Daten nicht zu löschen.
- Ist die App in zwei Fenstern offen, übernimmt jedes Fenster den neuesten Stand. Kann der Browser nicht speichern, erscheint eine Warnung.
- Nur **ein aktives Turnier**, kein Export. „Neues Turnier“ setzt mit Rückfrage alles zurück.
- Begriffe: **Court** ist das Spielfeld, **Platz** nur der Rang. Anrede „ihr“.

## Einrichtung (eine Seite, Modus zuerst)
1. Modus: nur **Americano**.
2. Spieler: ein Name pro Zeile (auch als Liste einfügbar), mindestens 4, keine Duplikate.
3. Courts: Standard 3.
4. Zählweise: **feste Gesamtpunktzahl** (16, 21, **24**, 32 oder eigene) oder **auf Zeit** (freies Ergebnis, kein Timer).
5. Feste Rundenzahl oder offenes Ende.
6. Auslosung: **Runde für Runde** (Standard) oder **Plan vorab** (alle Runden stehen vorher fest; nur bei fester Rundenzahl).

Eine Zusammenfassung über dem Startknopf sagt, wie viele pausieren und wie viele Courts genutzt werden.

## Auslosung
Priorität: 1. Aussetzen gleichmäßig verteilen, nie zweimal hintereinander · 2. Partner nicht wiederholen · 3. möglichst neue Gegner. Courtzuweisung zufällig.
Pro Runde spielen `min(Courts, ⌊aktive Spieler / 4⌋) × 4` Spieler, der Rest setzt aus.

## Rundenablauf
- Alle Courts synchron; nächste Runde erst, wenn alle Ergebnisse eingetragen sind.
- Court antippen öffnet das Ergebnisblatt: bei fester Punktzahl das passende Ergebnis antippen (über 40 Punkte: eine Zahl eintippen, die andere wird berechnet), auf Zeit zwei Plus/Minus-Felder.
- Der grüne Knopf unten nennt immer den nächsten Schritt: „Ergebnis Court … eintragen“, „Runde … starten“, „Endstand anzeigen“.
- Nach jedem Eintrag bietet eine Meldung „Rückgängig“ an. Ein Ergebnis der laufenden Runde lässt sich auch löschen.
- „Neu auslosen“ (Menü), solange in der Runde noch kein Ergebnis steht; „Vorherige Auslosung“ macht das rückgängig.
- Bei „Plan vorab“ zeigt die Runden-Ansicht die nächste geplante Runde.
- Vergangene Ergebnisse sind unter „Spiele“ korrigierbar; die Tabelle wird immer aus allen Spielen berechnet.
- Während des Turniers änderbar (gilt ab der nächsten Runde): Spieler hinzufügen, umbenennen oder aussteigen lassen, Rundenzahl erhöhen oder auf offenes Ende umstellen, Anzahl Courts. Bei „Plan vorab“ werden die restlichen Runden nach Rückfrage neu ausgelost; mehr Runden hängen nur an.
- Gesperrt: Modus, Zählweise, Punktzahl.

## Wertung
- Jeder Spieler bekommt die Punkte seines Teams, aufsummiert. Keine Ausgleichspunkte.
- Sortierung: Punkte → +/− → mehr Siege → mehr Unentschieden → weniger Niederlagen → sonst geteilter Platz.
- Spalten: Platz, Name, Punkte, +/−, Spiele, S, U, N. Unentschieden zählt nicht als Sieg.
- Während des Turniers zählen nur **abgeschlossene Runden**. Die Plätze 1–3 sind in der Tabelle mit schwarzem Kreis markiert, das Podest gibt es erst im Endstand.
- Ausgestiegene Spieler bleiben ausgegraut mit ihren Punkten in der Tabelle.

## Turnierende
- Der Endstand erscheint **nur per Knopf**: „Endstand anzeigen“ nach der letzten Runde, „Turnier beenden“ jederzeit (Menü, bei offenem Ende auch unten). Bei laufender Runde Rückfrage: zu Ende spielen oder ohne diese Runde beenden.
- Endstand: schwarzes Podest in der Reihenfolge 2–1–3, Platz 1 gelb, daneben oder darunter die Tabelle. Beim Anzeigen steigen Platz 3, 2 und 1 nacheinander auf, danach erscheint die Tabelle.
- „Noch eine Runde“ öffnet ein beendetes Turnier wieder.
- „Neu, gleiche Spieler“ öffnet die Einrichtung mit denselben Namen und Einstellungen.
- „Ergebnisse korrigieren“ steht im Endstand im Menü.
- „Neues Turnier“ steht rot im Menü und fragt mit klar beschrifteten Knöpfen nach.

## Oberfläche
- Vier Bereiche: **Runde**, **Tabelle**, **Spiele**, **Spieler**. Handy: Leiste unten; ab 900 px Breite (Tablet quer) an der Seite, dann steht die Tabelle neben der Runde. Seltenes im Menü oben rechts.
- **Anzeige für Spieler:** große Courts mit Namen oder die Tabelle, nur zum Lesen, per Knopf umschaltbar. Der Bildschirm bleibt an, soweit das Gerät es erlaubt. Verlassen über „Verwalten“ mit Rückfrage. Übersteht ein Neuladen.
- Farben aus dem Vereinswappen: Schwarz `#000000` (Kopfzeile, Podest), Grün `#009640` (Hauptfarbe; hinter weißer Schrift `#007A33` wegen des Kontrasts), Gelb `#FFED00` (nur Sieger), Weiß, Rot `#E30613` (sparsamer Akzent).
- **Logo:** Das Wappen des SV 1913 Walbeck als Kopf eines Padelschlägers, mit Schnee auf der Oberkante und Ball, auf Grün `#007A33`. Es steht in der Kopfzeile (ab 360 px Breite), auf dem Ladebildschirm und über dem Podest.
- Logo-Dateien: `logo.svg` (Vorlage, in der App), `logo-180/192/512.png` (App-Icon), `logo-maskable-512.png` (Android, mit Rand für runde Icons), `logo-48.png` (Browser-Tab, nur Wappen mit Schnee). Bei einem neuen Icon auch den Dateinamen ändern, sonst behalten installierte Geräte das alte.
- Schrift: Barlow Semi Condensed.

## Bewegung
- **Schnee** fällt dauerhaft, aber nur auf schwarzen Flächen (Kopfzeile, Podest, Anzeige für Spieler) und nie hinter lesbarer Schrift. Beim Neuzeichnen fällt er ohne Sprung weiter.
- **Wechsel:** Der Inhalt gleitet zwischen den vier Bereichen in Tipp-Richtung, eine neue Runde wird Court für Court ausgeteilt, die Anzeige blendet über.
- **Bestätigung:** Knöpfe geben beim Antippen nach. Ein gespeichertes Ergebnis wird auf der Court-Karte aufgestempelt, die Tabellenzeilen gleiten auf ihren neuen Platz. Neue oder geänderte Spieler leuchten kurz grün, ein Feld mit Fehler ruckt einmal.
- Nichts davon hält auf: Daten sind vor jeder Animation gespeichert. Browser ohne View Transitions wechseln ohne Übergang. Bei „Bewegung reduzieren“ steht der Schnee still, alles andere blendet nur ein.

## Später (bewusst nicht umgesetzt)
- **Pausenpunkte für Aussetzer:** am 13.12.2026 vertagt, weil es mit 12 Spielern auf 3 Courts aufgeht. Wieder interessant, sobald jemand aussetzen muss.
- Timer, weitere Modi, Bild zum Teilen.

## Entwicklung
- Lokal starten: `python3 -m http.server 8000`, dann <http://localhost:8000> (Service Worker braucht `localhost` oder HTTPS).
- Tests: `node --test`
- Nach jeder Änderung an App-Dateien die Cache-Version in `sw.js` erhöhen, sonst sehen installierte Geräte die alte Version. Neue Dateien auch in `FILES` eintragen, ein Test prüft das.
- `vendor/webawesome/`: Web Awesome Free 3.16.0 (MIT), unveränderte Originaldateien, nur die benötigten. `icons/`: Lucide 1.90.0 (ISC). `fonts/`: Barlow Semi Condensed (OFL). Die Lizenzen liegen jeweils dabei.
