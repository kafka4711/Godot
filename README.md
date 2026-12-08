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
| R                | Zurück zum letzten Checkpoint   |
| P / Esc          | Pause                           |
| M                | Ton an/aus                      |
| Enter            | Start / Neustart                |

## Features

- 3D-Grafik mit Echtzeit-Schatten, Nebel und Bergpanorama
- Rallyeauto mit lenkenden, drehenden Rädern, das in Kurven wankt und beim Bremsen nickt
- Driftphysik mit Längs- und Seitenhaftung
- Drei Untergründe: Schotter, Bankett und Wiese mit unterschiedlichem Grip
- Reifenspuren und Staubwolken
- Start-/Zielbogen, Checkpoint-Tore, Leitpfosten und Wald
- Vier Kameraperspektiven, darunter eine Cockpit-Ansicht (First Person) mit Armaturenbrett, mitdrehendem Lenkrad, Drehzahlmesser, Tacho und Überrollkäfig
- Rundenzeiten, Falschfahr-Warnung und Minikarte
- Synthetischer Motorsound (Web Audio API)
- Rekorde (beste Runde, bestes Rennen) werden im Browser gespeichert

## Projektstruktur

```
index.html          Einstiegspunkt
css/style.css       HUD und Menüs
lib/three.min.js    Three.js r149 (MIT-Lizenz)
js/utils.js         Hilfsfunktionen
js/input.js         Tastatureingabe
js/track.js         Streckenverlauf, Untergründe, Baumpositionen, Minikarte
js/car.js           Fahrzeugphysik
js/carModel.js      3D-Modell des Autos
js/world.js         3D-Szenerie: Licht, Boden, Piste, Tore, Bäume, Berge
js/effects.js       Staubpartikel und Reifenspuren
js/audio.js         Motorsound
js/game.js          Spielablauf, Kamera, HUD
```

Three.js wird bewusst als klassische Skriptdatei (`lib/three.min.js`) eingebunden statt als ES-Modul. So funktioniert das Spiel auch direkt per Doppelklick aus dem Dateisystem.

## Strecke anpassen

Die Strecke wird in `js/track.js` über `TRACK_DEF.controlPoints` definiert. Die Punkte werden automatisch zu einer geschlossenen, glatten Kurve verbunden – einfach Punkte verschieben oder ergänzen. Piste, Tore, Bäume und Minikarte passen sich automatisch an.
