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
| Enter            | Start / Neustart                |

## Features

- 3D-Grafik mit Echtzeit-Schatten, Nebel und Bergpanorama
- Hügeliges Gelände mit Kuppen, über die das Auto springt
- Leitpfosten, die beim Anfahren umfliegen
- Rallyeauto mit lenkenden, drehenden Rädern, das in Kurven wankt und beim Bremsen nickt
- Realistische Fahrphysik, orientiert an den Daten des Gruppe-B-Rallyeautos S1 E2 (siehe unten)
- Lackierung in Weiß, Gelb und Grau
- Vier Untergründe: Asphalt, Schotter, Bankett und Wiese mit unterschiedlicher Haftung
- Reifenspuren und Staubwolken
- Start-/Zielbogen, Checkpoint-Tore, Leitpfosten und Wald
- Vier Kameraperspektiven, darunter eine Cockpit-Ansicht (First Person) mit Armaturenbrett, mitdrehendem Lenkrad, Drehzahlmesser, Tacho und Überrollkäfig
- Rundenzeiten, Falschfahr-Warnung und Minikarte
- Synthetischer Motorsound (Web Audio API)
- Rekorde (beste Runde, bestes Rennen) werden im Browser gespeichert

## Fahrzeug und Physik

Die Fahrphysik orientiert sich an den Daten des S1 E2 aus der Gruppe B (1985):

| Wert | Im Spiel |
|---|---|
| Gewicht | 1090 kg + Fahrer |
| Motor | 2,1-l-Fünfzylinder-Turbo, ca. 350 kW (≈ 480 PS) bei 8000/min, ca. 480 Nm |
| Antrieb | Allrad (38 % vorne / 62 % hinten, Mittel- und Achsdifferentiale mit Sperre), 6 Gänge, automatisch geschaltet |
| Radstand | 2224 mm |
| 0–100 km/h | ca. 3,1 s auf Asphalt (Werksangabe), im Spiel ca. 3,5 s auf Asphalt und 4,2 s auf Schotter |
| Höchstgeschwindigkeit | ca. 215 km/h (Rallye-Übersetzung) |

Das Modell rechnet mit vier einzelnen Rädern:

- **Fahrwerk:** Federn, Stabilisatoren und Dämpfer lassen die Karosserie wanken und nicken. Daraus und aus den Wankzentren ergibt sich die Last auf jedem Rad. Das entlastete kurveninnere Rad hat weniger Haftung.
- **Reifen:** Schräglaufwinkel und Längsschlupf teilen sich die Haftung (kombinierter Schlupf nach Pacejka). Stark belastete Reifen haften pro Kilogramm etwas schlechter.
- **Räder und Antrieb:** Die Räder drehen sich wirklich: Sie drehen durch, wenn zu viel Moment ankommt, und blockieren mit der Handbremse. Kupplung, Automatikgetriebe, Turboloch und Sperrdifferentiale verteilen das Motormoment.
- **Lenkung:** Wie bei einem locker gehaltenen Lenkrad drehen die Vorderräder durch den Nachlauf ein Stück in die Fahrtrichtung. Das fängt Drifts ab.

Getriebeübersetzungen, Fahrwerks- und Reifenwerte sind plausible Schätzungen.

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
js/carModel.js      3D-Modell des Autos
js/world.js         3D-Szenerie: Licht, Boden, Piste, Tore, Bäume, Berge
js/effects.js       Staubpartikel und Reifenspuren
js/audio.js         Motorsound
js/game.js          Spielablauf, Kamera, HUD
```

Three.js wird bewusst als klassische Skriptdatei (`lib/three.min.js`) eingebunden statt als ES-Modul. So funktioniert das Spiel auch direkt per Doppelklick aus dem Dateisystem.

## Strecke anpassen

Die Strecke wird in `js/track.js` über `TRACK_DEF.controlPoints` definiert. Die Punkte werden automatisch zu einer geschlossenen, glatten Kurve verbunden – einfach Punkte verschieben oder ergänzen. Piste, Tore, Bäume und Minikarte passen sich automatisch an.
