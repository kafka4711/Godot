# 🏁 Rallye 3D – Schotterpiste

Ein 3D-Rallyespiel im Browser, geschrieben in JavaScript mit [Three.js](https://threejs.org/) (WebGL).

Fahre drei Runden über eine Schotterpiste durch den Wald, drifte mit der Handbremse durch die Kurven und jage deine Bestzeit.

## Spielen

**Lokal:** `index.html` im Browser öffnen (Doppelklick genügt – kein Server und keine Installation nötig).

**Online:** Über GitHub Pages (Settings → Pages → Branch `main`, Ordner `/ (root)`).

Voraussetzung ist ein Browser mit WebGL-Unterstützung (alle aktuellen Browser).

## Steuerung

| Taste            | Aktion                          |
|------------------|---------------------------------|
| ↑ / W            | Gas                             |
| ↓ / S            | Bremsen / Rückwärts             |
| ← → / A D        | Lenken                          |
| Leertaste        | Handbremse (Drift)              |
| C                | Kamera wechseln (Verfolger, weit, Cockpit, Motorhaube) |
| V (halten)       | Nach hinten schauen (in jeder Kameraperspektive) |
| R                | Zurück zum letzten Checkpoint   |
| P / Esc          | Pause                           |
| M                | Ton an/aus                      |
| ↑ ↓ + Enter (in Menüs) | Menüpunkt wählen (Fahren, Garage, Weiterfahren, Neustart, Hauptmenü) |
| ← → (in der Garage) | Auto wählen                  |
| Maus ziehen (in der Garage) | Um das Auto drehen     |
| Esc / Enter (in der Garage) | Zurück ins Hauptmenü   |
| ← → / Enter (in den Einstellungen) | Lenkhilfe bzw. Geisterauto an/aus |

## Features

- 3D-Grafik mit Echtzeit-Schatten, Nebel und Bergpanorama
- Hügeliges Gelände mit Kuppen, über die das Auto springt
- Leitpfosten, die beim Anfahren umfliegen
- Zuschauer an Start, Checkpoints und engen Kurven, die beim Vorbeifahren jubeln; einzelne stehen auf der Piste und springen vor dem Auto hinter das Absperrband; Richtungstafeln, Strohballen, Pavillons, Felsen und Büsche
- Rallyeauto mit lenkenden, drehenden Rädern, das in Kurven wankt und beim Bremsen nickt
- Geisterauto: Ein durchsichtiges Auto fährt die eigene Bestrunde mit dem gewählten Auto nach (auch auf der Minikarte); jede schnellere Runde ersetzt es. Abschaltbar in den Einstellungen
- Startmenü mit „Fahren“, „Garage“ und „Einstellungen“ (Lenkhilfe und Geisterauto an/aus; mit Lenkhilfe lenkt das Auto beim Driften von selbst gegen, ohne fängt man Drifts selbst ab); Pausemenü mit Weiterfahren, Neustart, Einstellungen und Rückkehr ins Hauptmenü
- Zwei Autos zur Wahl (in der Garage mit ← →, das Auto lässt sich mit der Maus von allen Seiten ansehen): ein Gruppe-B-Allradler nach dem Vorbild des S1 E2 und ein kompakter Fronttriebler nach dem Vorbild des Corsa B GSi mit Rallyefahrwerk
- Realistische Fahrphysik mit vier Rädern, Federung und Reifenschlupf (siehe unten)
- Lackierung in Weiß, Gelb und Grau
- Vier Untergründe: Asphalt, Schotter, Bankett und Wiese mit unterschiedlicher Haftung
- Reifenspuren und Staubwolken
- Start-/Zielbogen, Checkpoint-Tore, Leitpfosten und Wald
- Vier Kameraperspektiven, darunter eine Cockpit-Ansicht (First Person) mit Armaturenbrett, mitdrehendem Lenkrad, Drehzahlmesser, Tacho und Überrollkäfig
- Rundenzeiten, Falschfahr-Warnung und Minikarte
- Synthetischer Motorsound (Web Audio API)
- Rekorde (beste Runde, bestes Rennen) werden im Browser gespeichert

## Fahrzeuge und Physik

Im Spiel tragen die Autos neutrale Namen, ohne Marken und Logos.

### Gruppe B (Vorbild: S1 E2, Gruppe B 1985)

| Wert | Im Spiel |
|---|---|
| Gewicht | 1090 kg + Fahrer |
| Motor | 2,1-l-Fünfzylinder-Turbo, ca. 350 kW (≈ 480 PS) bei 8000/min, ca. 480 Nm |
| Antrieb | Allrad (38 % vorne / 62 % hinten, Mittel- und Achsdifferentiale mit Sperre), 6 Gänge, automatisch geschaltet |
| Radstand | 2224 mm |
| 0–100 km/h | ca. 3,1 s auf Asphalt (Werksangabe), im Spiel ca. 3,5 s auf Asphalt und 4,2 s auf Schotter |
| Höchstgeschwindigkeit | ca. 215 km/h (Rallye-Übersetzung) |
| Bremsen | 5500 Nm gesamt, 74 % vorne; von 100 km/h ca. 44 m auf Asphalt (0,89 g) und 53 m auf Schotter (0,74 g) |

### Kompakt 16V (Vorbild: Corsa B GSi 16V, 1993–1994, mit Rallyefahrwerk)

| Wert | Im Spiel |
|---|---|
| Gewicht | 975 kg + Fahrer + Überrollkäfig (1085 kg) |
| Motor | 1,6-l-Vierzylinder-Sauger, 16 Ventile, 80 kW (109 PS) bei 6000/min, 150 Nm bei 3800/min |
| Antrieb | Frontantrieb, offenes Differential, 5 Gänge (Übersetzungen des Seriengetriebes), automatisch geschaltet |
| Radstand | 2443 mm, Länge 3,73 m, Breite 1,61 m |
| Fahrwerk | Rallyefahrwerk: straffere Federn und Dämpfer, ca. 30 mm höher, Schotterreifen 185/65 R14 |
| 0–100 km/h | Serie 9,5 s; im Spiel ca. 9,8 s auf Asphalt (schwerer durch Käfig) und 11 s auf Schotter |
| Höchstgeschwindigkeit | Serie 195 km/h, im Spiel ca. 194 km/h |
| Bremsen | 4000 Nm gesamt, 80 % vorne; von 100 km/h ca. 45 m auf Asphalt und 54 m auf Schotter |

Typisch Fronttriebler: Mit Gas schiebt er über die Vorderräder, beim Gaswegnehmen in der Kurve dreht das Heck leicht ein, und das kurveninnere Hinterrad wird in schnellen Kurven fast entlastet. Aus engen Kehren dreht das entlastete innere Vorderrad durch (offenes Differential).

Quellen der Seriendaten: [auto-data.net](https://www.auto-data.net/en/opel-corsa-b-1.6i-16v-gsi-109hp-2120), [ultimatespecs.com](https://www.ultimatespecs.com/car-specs/Opel/3339/Opel-Corsa-B-16-GSi-16v.html). Getriebe: Übersetzungen des F13 laut [gearboxlist.com](https://gearboxlist.com/opel/f13/) (Werte eines 1,4-l-Corsa, für den GSi nicht bestätigt).

### Fahrzeugmodelle

Beide Autos verwenden fertige 3D-Modelle. Die Originaldateien liegen nicht im Repository (siehe `.gitignore`), sondern in `models/`.

| Auto | Vorlage | Urheber | Lizenz |
|---|---|---|---|
| Gruppe B | [„Audi Sport Quattro S1 Group B“](https://sketchfab.com/3d-models/audi-sport-quattro-s1-group-b-2c3209a22a274cc389ce3b0c77caed6a) von [Mona x Supercars](https://sketchfab.com/Car2022) (`models/audi_quattro_race_car.glb`). Laut den Metadaten der Datei stammt das Modell ursprünglich aus [„Audi Quattro Race Car“](https://sketchfab.com/3d-models/audi-quattro-race-car-2242b1502ab6476f8a7df89b2b09d715) | [Nieve5677](https://sketchfab.com/iori308408) (Urheber laut Datei), hochgeladen von [Mona x Supercars](https://sketchfab.com/Car2022) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |
| Kompakt 16V | [„Opel Corsa B 3door 1998“](https://sketchfab.com/3d-models/opel-corsa-b-3door-1998-e79106fd735340a8a295f381ce58e7c8) (`models/Opel_Corsa_(Mk2)_(B)_3door_1998.obj`) | [Nieve5677](https://sketchfab.com/niev) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |

Änderungen für das Spiel (Pflichtangabe nach CC BY): Dreiecke stark reduziert, Räder und Lenkrad als eigene Teile, alle Marken- und Sponsorenlogos aus Textur und Geometrie entfernt, Lackierung des Gruppe-B-Autos von Orange und Rot auf Gelb umgefärbt, Kennzeichen und Startnummern ersetzt.

Die Blender-Skripte in `tools/` wandeln die Vorlagen in Datendateien um (`js/model<Name>Data.js`). Farben, Kennzeichen (Kompakt: K XU 400) und Startnummern setzen `js/bodyGroupB.js` und `js/bodyCompact.js`. Neu erzeugen (Blender 4.x):

```
Blender -b --factory-startup -P tools/convert_groupb.py -- models/audi_quattro_race_car.glb js/modelGroupBData.js
Blender -b --factory-startup -P tools/convert_compact.py -- "models/Opel_Corsa_(Mk2)_(B)_3door_1998.obj" js/modelCompactData.js
```

### Physikmodell

Das Modell rechnet mit vier einzelnen Rädern:

- **Fahrwerk:** Federn, Stabilisatoren und Dämpfer lassen die Karosserie wanken und nicken. Daraus und aus den Wankzentren ergibt sich die Last auf jedem Rad. Das entlastete kurveninnere Rad hat weniger Haftung.
- **Reifen:** Schräglaufwinkel und Längsschlupf teilen sich die Haftung (kombinierter Schlupf nach Pacejka). Stark belastete Reifen haften pro Kilogramm etwas schlechter.
- **Räder und Antrieb:** Die Räder drehen sich wirklich: Sie drehen durch, wenn zu viel Moment ankommt, und blockieren mit der Handbremse. Kupplung, Automatikgetriebe, Turboloch und Sperrdifferentiale verteilen das Motormoment.
- **Lenkung:** Wie bei einem locker gehaltenen Lenkrad drehen die Vorderräder durch den Nachlauf ein Stück in die Fahrtrichtung. Das fängt Drifts ab.

Getriebeübersetzungen, Fahrwerks- und Reifenwerte sind plausible Schätzungen.

**Bremsen:** Zur Bremsanlage des S1 E2 (Scheiben, Sättel) waren keine belastbaren Daten zu finden. Die Bremswerte sind deshalb aus der Fahrphysik abgeleitet: Das Bremsmoment liegt deutlich über dem, was die Reifen übertragen können (Gruppe B: ca. 3700 Nm für 1 g), sodass die Räder auf jedem Untergrund blockieren und die Haftung die Verzögerung begrenzt. Die Verteilung folgt der Achslast beim Bremsen (Schwerpunkthöhe und Radstand aus `js/cars.js`), damit die Vorderräder vor den Hinterrädern blockieren. Für Rallyeautos werden als Ausgangspunkt etwa 70 % vorne genannt ([HP Academy, „Rally car brake system design“](https://www.hpacademy.com/forum/brake-system-design-and-optimization/show/rally-car-brake-system-design/)); Hintergrund zur Bremskraftverteilung: [Wikipedia, „Brake bias“](https://en.wikipedia.org/wiki/Brake_bias).

## Projektstruktur

```
index.html          Einstiegspunkt
css/style.css       HUD und Menüs
lib/three.min.js    Three.js r149 (MIT-Lizenz)
js/utils.js         Hilfsfunktionen
js/input.js         Tastatureingabe
js/track.js         Streckenverlauf, Untergründe, Baumpositionen, Minikarte
js/cars.js          Fahrzeugdaten (Motor, Getriebe, Fahrwerk, Reifen)
js/car.js           Fahrzeugphysik (vier Räder, Fahrwerk, Antriebsstrang)
js/carGeometry.js   Modelldaten entpacken
js/carModel.js      3D-Modell eines Autos (Räder, Wanken/Nicken, Kameras), Karosserie aus js/body*.js
js/modelBody.js     Karosserie aus einem fertigen 3D-Modell (Materialien, Räder, Kennzeichen, Startnummern)
js/bodyGroupB.js    Gruppe B: Farben, Startnummer, Kamerapunkte
js/bodyCompact.js   Kompaktwagen: Farben, Kennzeichen, Startnummer, Kamerapunkte
js/model*Data.js    3D-Modelle als Daten (erzeugt von tools/convert_*.py)
js/carSelect.js     Fahrzeugauswahl in der Garage
js/settings.js      Einstellungen (Lenkhilfe, Geisterauto)
js/ghost.js         Geisterauto der Bestrunde (Aufzeichnung, Speicher, Wiedergabe)
js/menu.js          Menüpunkte (Hauptmenü, Pause, Ergebnis) und Kamera der Garage
js/world.js         3D-Szenerie: Licht, Boden, Piste, Tore, Bäume, Berge
js/effects.js       Staubpartikel und Reifenspuren
js/scenery.js       Zuschauer und Streckendeko
js/audio.js         Motorsound
js/game.js          Spielablauf, Kamera, HUD
tools/              Umwandlung von 3D-Modellen (Blender-Skripte, nicht Teil des Spiels)
```

Three.js wird bewusst als klassische Skriptdatei (`lib/three.min.js`) eingebunden statt als ES-Modul. So funktioniert das Spiel auch direkt per Doppelklick aus dem Dateisystem.

## Strecke anpassen

Die Strecke wird in `js/track.js` über `TRACK_DEF.controlPoints` definiert. Die Punkte werden automatisch zu einer geschlossenen, glatten Kurve verbunden – einfach Punkte verschieben oder ergänzen. Piste, Tore, Bäume und Minikarte passen sich automatisch an.
