# Roadmap

Diese Datei gehört dem **Maintainer**. Hier steht, wohin sich Rallye 3D entwickeln soll.

**Status:** `[ ]` offen · `[~]` in Arbeit (Issue verlinken) · `[x]` erledigt
**Priorität:** 🔴 hoch · 🟡 mittel · 🟢 niedrig

> Mitwirkende und Agenten: Arbeitet die Punkte von oben nach unten und nach Priorität ab. Ihr dürft den Status ändern und Vorschläge ganz unten eintragen. Ziele, Wünsche und Prioritäten legt nur der Maintainer fest (siehe [AGENTS.md](AGENTS.md)).

---

## 🎯 Vision des Maintainers

<!-- Beschreibe in wenigen Sätzen, was das Spiel einmal sein soll.
     Beispiel: „Ein kurzweiliges Rallye-Spiel für zwischendurch, das im Browser
     sofort startet und Lust auf ‚noch eine Runde‘ macht.“ -->

_Noch offen – hier trägt der Maintainer seine Vision ein._

---

## ✍️ Wünsche & Ziele des Maintainers

<!-- So trägst du einen Wunsch ein: Kopiere die Vorlage unten und fülle sie aus.
     Je genauer das „Fertig, wenn …“, desto besser können Agenten es umsetzen. -->

<!--
### [ ] 🟡 Titel des Wunsches
**Warum:** Was soll damit besser werden?
**Fertig, wenn:**
- …
- …
**Hinweise:** (optional) Ideen, Beispiele, was auf keinen Fall passieren soll
-->

### [x] 🔴 Lenkung auf Schotter direkter machen
_Umgesetzt (noch im Browser zu bestätigen): mehr Einschlag über dem Kurvenwinkel, schnellere Lenkung, geringere Gierträgheit, hecklastigere Kraftverteilung (38/62) und mehr Antriebsreserve hinten in der Kurve. Die Reifen sind so abgestimmt, dass das Auto leicht untersteuert und auch bei Höchstgeschwindigkeit stabil bleibt._
> „Das Auto lässt sich zu schwer auf dem Untergrund lenken, dafür dass es sich um ein allradbetriebenes Fahrzeug handelt.“

**Warum:** Ein Allrad-Rallyeauto soll sich auf Schotter willig einlenken und mit Gas durch die Kurve ziehen lassen. Im Moment fühlt es sich träge an.
**Fertig, wenn:**
- Das Auto auf Schotter spürbar direkter einlenkt, auch mit Tastatur.
- Man mit Gas sichtbar durch Kurven ziehen kann (Allrad-Traktion) und nicht über die Vorderräder nach außen schiebt.
- Die Tuning-Ziele aus [AGENTS.md](AGENTS.md#fahrphysik-carjs) weiter erfüllt sind (0–100 km/h, Höchstgeschwindigkeit, kein Zittern).
**Hinweise:** Mögliche Stellschrauben in `js/car.js`: Lenkbegrenzung (`atan(...) + 0.16`), Lenkgeschwindigkeit (`steerRate`), Reifenwerte (`tireB`, `tireC`), Antriebsverteilung (`frontDriveShare`), Schwerpunkt (`cgToFront`) und der Mindestanteil für die Längskraft im Reibkreis. Vorher und nachher dieselbe Kurve fahren und vergleichen.

### [x] 🔴 3D-Gelände mit Erhebungen
_Umgesetzt in `js/terrain.js`: Hügel (bis ca. ±13 m), höhere Erhebungen abseits der Strecke, geglättetes Pistenprofil mit drei Kuppen (Absprung ab ca. 70 km/h), Hangabtriebskraft, Flugphase mit Landung, Auto, Kamera, Bäume, Tore und Pfosten folgen dem Gelände. Einstellbar über `TERRAIN`._
> „Die Map braucht 3D-Terrain mit Erhöhungen.“

**Warum:** Eine flache Ebene wirkt leblos. Hügel, Kuppen und Senken machen eine Rallye aus.
**Fertig, wenn:**
- Gelände und Strecke Höhenunterschiede haben (Hügel, Kuppen, Senken) und die Piste dem Gelände folgt.
- Das Auto der Höhe folgt, sich am Hang neigt und an Kuppen abhebt (kleine Sprünge).
- Bäume, Pfosten und Tore auf dem Gelände stehen statt darin zu schweben oder zu versinken.
- Die Minikarte und die Rundenwertung weiter funktionieren.
**Hinweise:** Die Physik rechnet bisher rein in der Ebene. Eine Höhenfunktion (z. B. Rauschen plus geglättete Höhe entlang der Strecke) mit Abfrage `heightAt(x, y)` wäre der Einstieg. Steigungen sollten auch das Beschleunigen beeinflussen (Hangabtriebskraft). Fällt die Architektur-Beschreibung in AGENTS.md damit weg, bitte dort aktualisieren.

### [x] 🔴 Asphaltabschnitte auf der Strecke
_Umgesetzt: zwei Abschnitte (6–20 % und 52–66 % der Runde) mit Randlinien und Mittellinie, μ = 1,0, dunkle Reifenspuren ohne Staub, auf der Minikarte grau markiert. Einstellbar über `TRACK_DEF.asphalt` in `js/track.js`._
> „Baue auch Asphaltteile auf die Map statt nur Schotter.“

**Warum:** Abwechslung im Untergrund (wie bei echten Mischbelag-Rallyes). Auf Asphalt wird außerdem die Werksbeschleunigung von 3,1 s auf 0–100 km/h erreichbar.
**Fertig, wenn:**
- Die Strecke mindestens zwei Asphaltabschnitte hat, die sich optisch klar vom Schotter unterscheiden (dunkler Belag, Mittellinie o. ä.).
- Asphalt einen eigenen Untergrund in `SURFACES` hat (μ ≈ 1,0, geringer Rollwiderstand) und das HUD „Asphalt“ anzeigt.
- Auf Asphalt dunkle Reifenspuren statt Staub entstehen.
- Der Übergang zwischen den Belägen sauber aussieht.

### [x] 🟡 Leitpfosten umfahrbar machen
_Umgesetzt in `js/posts.js`: Pfosten fliegen beim Anfahren weg, kippen, bleiben liegen und stehen beim Neustart wieder. Das Auto verliert pro Treffer 1,5 % Tempo._
> „Die Poller müssen beweglich sein, wenn wir reinfahren.“

**Warum:** Rot-weiße Leitpfosten sind nachgiebig. Ein harter Stopp wie an einem Baum fühlt sich falsch an.
**Fertig, wenn:**
- Leitpfosten beim Anfahren umkippen bzw. weggeschleudert werden (einfache Physik reicht) und liegen bleiben.
- Das Auto dabei nur wenig Tempo verliert und nicht abprallt.
- Die Pfosten beim Neustart des Rennens wieder stehen.
**Hinweise:** Gemeint sind die Leitpfosten am Pistenrand (`World.addMarkerPosts`). Bäume und die Pfosten der Start- und Checkpoint-Tore bleiben feste Hindernisse, solange nichts anderes festgelegt ist.

### [x] 🟡 Detaillierteres Automodell
> „Das Auto soll detaillierter sein, nutze eine etwas höhere Poly-Bauart.“

**Warum:** Das Auto besteht bisher aus einfachen Quadern und ist das, was man im Spiel am meisten sieht.
**Fertig, wenn:**
- Die Karosserie abgerundete Formen hat (z. B. eigene Geometrie über Profile/Extrusion statt Quader): schräge Front, ausgestellte Kotflügel, Radhäuser, abgeschrägte Scheiben.
- Details wie Felgen mit Speichen, Spiegel, Lufteinlässe und Scheinwerfer modelliert sind.
- Die Bildrate weiterhin flüssig ist (Richtwert: Auto unter ca. 20.000 Dreiecke).
- Die Cockpit-Ansicht weiter passt (Innenraum, freie Sicht).

### [x] 🟡 Optik nah am S1 E2
> „Das Auto soll dem S1 E2 quattro sehr ähnlich aussehen.“

**Warum:** Die Fahrphysik orientiert sich bereits am S1 E2. Das Aussehen soll dazu passen.
**Fertig, wenn:**
- Die typische Silhouette erkennbar ist: kurzes Heck, lange Front mit großer Frontschürze, großer Heckflügel, ausgestellte Kotflügel.
- Die Lackierung Weiß, Gelb und Grau beibehalten wird.
**Hinweise:** Weiterhin **keine Logos, Markennamen oder Sponsoren-Schriftzüge** (siehe AGENTS.md). Bevor das Spiel öffentlich wird, sollte der Maintainer klären, ob eine sehr originalgetreue Nachbildung eines echten Fahrzeugs rechtlich in Ordnung ist. Hersteller schützen teils auch die Form ihrer Autos. Am besten zusammen mit „Detaillierteres Automodell“ umsetzen.

### [x] 🔴 Realistische Fahrwerksphysik
_Umgesetzt: Vierradmodell mit Radlasten aus Federn, Stabilisatoren, Dämpfern und Wankzentren; Wanken und Nicken als echte Bewegung der Karosserie; drehende Räder mit kombiniertem Reifenschlupf (Durchdrehen, Blockieren); Kupplung, Mittel- und Achsdifferentiale mit Sperre; Nachlauf, der die Räder in Fahrtrichtung zieht. Fahrzeugdaten je Auto in `js/cars.js`. Mit Testfahrten ohne Browser geprüft, im Browser noch anzuspielen._
> „Arbeite auch an einer realistischen Fahrwerkphysik der Autos.“

**Warum:** Die Autos sollen sich wie echte Autos mit Federung, Gewichtsverlagerung und Reifen am Limit anfühlen. Das ist auch die Grundlage für Autos mit unterschiedlichen Fahreigenschaften.
**Fertig, wenn:**
- Jedes Rad eine eigene Radlast hat, die von Wanken, Nicken und Achsgeometrie abhängt.
- Die Fahrwerksdaten (Federn, Stabis, Dämpfer, Schwerpunkt) pro Auto einstellbar sind.
- Die Tuning-Ziele aus [AGENTS.md](AGENTS.md#fahrphysik-carjs) weiter erfüllt sind.

### [x] 🔴 Zweites Auto: Kompakter Fronttriebler mit Rallyefahrwerk
_Umgesetzt: „Kompakt 16V“ nach dem Vorbild des Corsa B GSi 16V (80 kW/109 PS, 150 Nm, Frontantrieb mit offenem Differential, 5 Gänge, 975 kg + Käfig), Rallyefahrwerk (straffer, höher, Schotterreifen). Eigenes 3D-Modell als Loft (rundliche Form, große Scheinwerfer, hohe Rückleuchten, Dachspoiler, Cockpit mit Käfig). Auswahl im Menü mit ← →, Rekorde je Auto. Im Spiel ca. 9,8 s auf 100 km/h (Asphalt) und 194 km/h Spitze. Im Browser noch anzuspielen._
> „Wir wollen ein 2. Auto, das dem Opel Corsa B GSi identisch aussieht und sich verhält. Also Frontantrieb, um die 110 PS. Er soll ein Rallyefahrwerk bekommen.“

**Warum:** Ein zweites, ganz anderes Auto (leicht, frontgetrieben, wenig Leistung) neben dem Gruppe-B-Allradler.
**Fertig, wenn:**
- Das Auto im Menü wählbar ist und die Wahl gespeichert bleibt.
- Fahrleistungen und Fahrverhalten zu den Seriendaten und einem Fronttriebler passen.
- Das Modell das Vorbild klar erkennen lässt, ohne Logos und Markennamen.
**Hinweise:** Wie beim Gruppe-B-Auto gilt: Vor einer Veröffentlichung klären, ob die originalgetreue Form eines echten Autos rechtlich in Ordnung ist. Im Spiel heißt das Auto deshalb neutral „Kompakt 16V“.

### [x] 🟡 Vollständiges Startmenü mit „Fahren“ und „Garage“
_Umgesetzt: Hauptmenü mit „Fahren“ und „Garage“ (↑ ↓, Enter oder Maus). Garage mit Name, Daten, Rekord und 3D-Ansicht des Autos; ← → wechselt, Maus ziehen dreht um das Auto, Esc/Enter zurück. Pausemenü mit „Weiterfahren“, „Neustart“, „Einstellungen“ und „Hauptmenü“, Ergebnis mit „Neues Rennen“ und „Hauptmenü“. Zusätzlich „Einstellungen“ im Hauptmenü (siehe Lenkhilfe). Logik in `js/menu.js`. Im Browser noch komplett anzuspielen._
> „Ein vollständiges Startmenü mit der Auswahl Fahren und Garage. In der Garage ist mit den Pfeiltasten die Autoauswahl steuerbar.“

**Warum:** Bisher wird das Auto direkt im Startbildschirm gewechselt. Ein richtiges Menü ist übersichtlicher und lässt Platz für weitere Punkte.
**Fertig, wenn:**
- Das Startmenü die Punkte „Fahren“ und „Garage“ hat, auswählbar mit den Pfeiltasten und Enter.
- „Fahren“ das Rennen mit dem gewählten Auto startet.
- In der Garage das Auto mit ← → gewechselt wird (Name, Daten, Rekord, 3D-Ansicht des Autos) und man mit Esc bzw. Enter zurück ins Startmenü kommt.
- Die Wahl wie bisher gespeichert bleibt.
**Hinweise:** Die Fahrzeugauswahl steckt bisher in `js/carSelect.js` und wird im Zustand `menu` von `js/game.js` bedient. Neue Menülogik am besten in eine eigene Datei (z. B. `js/menu.js`) auslagern.

### [x] 🟡 Lenkhilfe abschaltbar (automatisches Gegenlenken)
_Umgesetzt: „Einstellungen“ im Haupt- und Pausemenü mit dem Schalter „Lenkhilfe“, gespeichert im Browser (`js/settings.js`). An (Standard): unverändert, die Räder folgen per Nachlauf der Fahrtrichtung und lenken beim Driften von selbst gegen. Aus: nur der Fahrer lenkt; beim Gegenlenken reicht der Einschlag bis zum Driftwinkel plus `counterSteerMargin`. Mit Fahrsimulation geprüft, im Browser noch anzuspielen._
> „Die Autos lenken gegen beim Driften. Zumindest der Audi. Korrigiere das, indem du in den Einstellungen eine Lenkhilfe einbaust. Wenn diese ausgeschaltet wird, kann man von alleine gegenlenken und korrigieren. Wenn sie an ist, bleibt alles so.“

**Warum:** Wer selbst driften und abfangen will, soll das automatische Gegenlenken abschalten können.
**Fertig, wenn:**
- Es eine Einstellung „Lenkhilfe“ gibt, die gespeichert bleibt.
- Mit Lenkhilfe alles wie bisher fährt.
- Ohne Lenkhilfe das Auto nicht von selbst gegenlenkt und sich Drifts per Tastatur abfangen lassen.

### [x] 🔴 Bremsen des Gruppe-B-Autos stärker
> „Die Bremsen des Quattros fühlen sich nicht stark genug an. Gleiche das mit Daten ab, die dir erreichbar sind.“

**Warum:** Das Auto verzögert schwächer, als man es von einem Rallyeauto erwartet.
**Fertig, wenn:**
- Die Bremswerte (`brakeTorque`, `brakeFront` in `js/cars.js`) mit erreichbaren Daten des Vorbilds (Bremsscheiben, Sättel) bzw. vergleichbarer Rallyeautos abgeglichen und die Quellen in der README vermerkt sind.
- Die Bremse auf Asphalt und Schotter die Räder blockieren kann, sodass die Haftung der Reifen die Verzögerung begrenzt und nicht die Bremse.
- Die Bremsverteilung so ist, dass beim Vollbremsen nicht zuerst die Hinterräder blockieren.
**Hinweise:** Erste Rechnung: Mit 3400 Nm und 60 % vorne schafft die Vorderachse nur ca. 6,6 kN Bremskraft, obwohl sie beim Bremsen auf Asphalt ca. 9 kN übertragen könnte. Die Hinterachse blockiert dagegen früh. Ergebnis: nur ca. 0,8 g auf Asphalt. Das Bremsmoment sollte also deutlich steigen. Danach auch den Kompakt 16V prüfen.
**Ergebnis:** Gruppe B 5500 Nm mit 74 % vorne, Kompakt 16V 4000 Nm mit 80 % vorne. Die Vorderräder blockieren auf Asphalt und Schotter zuerst, die Verzögerung begrenzt jetzt die Haftung (ca. 0,89 g auf Asphalt, 0,74 g auf Schotter). Beim Vollbremsen in der Kurve schwimmt das Heck nur noch bis ca. 17° statt sich zu drehen (vorher bis 98°). Zum Vorbild gab es keine belastbaren Bremsdaten, die Werte sind aus der Achslast abgeleitet (siehe README). In Godot übernommen (`godot/assets/course.json`, Referenzwerte in `tools/godot/check_physics.gd`). Nur mit automatischen Physiktests geprüft, nicht von Hand gefahren.

---

## 🗺️ Meilensteine

### v0.1 – Spielbarer Prototyp ✅
- [x] 3D-Strecke mit Schotter, Bankett und Wiese
- [x] Driftphysik und Handbremse
- [x] 3 Runden, Checkpoints, Rundenzeiten, Rekorde
- [x] Kameraperspektiven, Minikarte, Motorsound

### v0.2 – Mehr Spielspaß
- [x] 🔴 Cockpit-Ansicht (First Person), umschaltbar mit C
- [x] 🔴 Realistische Fahrphysik nach den Daten des S1 E2, Lackierung in Weiß, Gelb und Grau
- [x] 🟡 Manuelles Schalten als Option (z. B. Q/E), Ganganzeige ist schon vorhanden – _umgesetzt in Godot: Einstellung „Schaltung: Automatik/Manuell“, Q/E bzw. L1/R1, Drehzahlbegrenzer, kein Herunterschalten über die Höchstdrehzahl, im Stand bis in den Rückwärtsgang; im Renntest geprüft_
- [x] 🔴 Geisterauto der eigenen Bestrunde – _umgesetzt in Godot (`godot/scripts/ghost.gd`, `ghost_lap.gd`, im Renntest geprüft) und in der Browserfassung (`js/ghost.js`): durchsichtiges Auto der schnellsten Runde je Auto (auch auf der Minikarte), gespeichert im Browser, in den Einstellungen abschaltbar; mit Testskript geprüft, im Browser noch anzuspielen_
- [x] 🔴 Steuerung mit Gamepad – _umgesetzt in Godot (`godot/scripts/controls.gd`): Stick lenkt, R2/L2 als stufenlose Pedale, R1/L1 schalten, ✕ Handbremse, Kreuz für Kamera, Rückblick und Einstellungen, Menüs komplett bedienbar; mit simulierten Gamepad-Eingaben geprüft, mit echtem Gamepad noch anzuspielen_
- [ ] 🟡 Steuerung per Touch auf Handy und Tablet
- [ ] 🟡 Beifahrer-Ansagen der nächsten Kurve („Links 3, über Kuppe“)
- [~] 🟢 Einstellungsmenü (Rundenzahl, Lautstärke, Grafikqualität) – _begonnen: „Einstellungen“ im Haupt- und Pausemenü mit Lenkhilfe und Geisterauto (`js/settings.js`); Rundenzahl, Lautstärke und Grafikqualität fehlen noch_

### v0.3 – Mehr Inhalte
- [ ] 🟡 Weitere Strecken und ein Menü zur Streckenwahl
- [ ] 🟡 Wetter und Tageszeit (Regen, Schnee, Abenddämmerung)
- [x] 🟢 Mehrere Autos mit unterschiedlichen Fahreigenschaften (Gruppe B und Kompakt 16V, Auswahl im Menü)
- [x] 🟢 Zuschauer und mehr Streckendeko (`js/scenery.js`: jubelnde Zuschauer mit Absperrband, einzelne auf der Piste springen vor dem Auto weg, Richtungstafeln und Strohballen an den engsten Kurven, Pavillons, Felsen, Büsche; im Browser noch anzuspielen)

### v1.0 – Fertiges Spiel
- [ ] 🟡 Schadensmodell oder Zeitstrafen bei Kollisionen
- [ ] 🟡 Meisterschaftsmodus über mehrere Etappen
- [ ] 🟢 Bestenliste
- [ ] 🟢 Barrierefreiheit: frei belegbare Tasten, farbenblind-freundliches HUD

---

## 🐞 Bekannte Probleme

<!-- Bekannte Fehler, die noch nicht behoben sind. Mit Issue-Link, falls vorhanden. -->

- [ ] 🟢 In der engsten Haarnadelkurve (ca. Streckenpunkt 436–441) faltet sich das Bankett an der Innenseite über sich selbst. Das ist kaum sichtbar, aber die Geometrie ist dort nicht sauber.
- [x] 🟢 Kennzeichen des Kompakt 16V: Die Schrift „K XU 400“ steht nicht mittig auf dem Schild. _Behoben: Schrift und Plaketten werden jetzt gemessen und mittig gesetzt (`modelPlateTexture` in `js/modelBody.js`)._
- [ ] 🟡 Das Spiel wurde bisher nur per Code-Review und mit Testskripten in einem Browser ohne Bildschirm (headless Chrome) geprüft, aber noch nie von Hand gespielt. Bitte einmal komplett nach der Checkliste in [AGENTS.md](AGENTS.md#testen) testen, inklusive Bildrate.

---

## 💡 Vorschläge von Mitwirkenden

<!-- Agenten und Mitwirkende tragen hier Ideen ein (mit Kurzbegründung).
     Der Maintainer entscheidet, ob ein Vorschlag nach oben in die Wünsche
     oder Meilensteine wandert oder gestrichen wird. -->

_Noch keine Vorschläge._
