# 🏁 Rallye 3D – Schotterpiste

Rallye 3D ist ein Rallyespiel in Godot. Die Fahrphysik läuft in GDScript. Beide Fahrzeuge haben eigene Motor-, Reifen- und Fahrwerksdaten in `godot/assets/vehicles.json`.

Im Hauptmenü driftet der Gruppe-B-Wagen in Zeitlupe über die Schieferkehre, einen eigens entworfenen, rund 200 Meter langen Schotterkurs. Der Menüfahrer bremst vor der Kehre an, zieht kurz die Handbremse und lenkt gegen, sobald das Heck ausbricht. Reifenkräfte, Raddrehzahlen und Lastwechsel berechnet dieselbe Physik wie im Rennen. [Sechs Sekunden aus dem Hauptmenü ansehen](docs/menue-schieferkehre.webp)

Beim Wechsel zwischen Hauptmenü, Garage und Rennen schließt und öffnet sich eine siebenblättrige Iris. Beim ersten Garagenbesuch zeigt ein Ladebildschirm den Aufbau der Werkstatt. Die Kamera fährt anschließend in einem kurzen Bogen zur Hebebühne. [Garageneinfahrt ansehen](docs/garageneinfahrt.webp)

Auf dem Rundkurs wachsen Fichten, Kiefern und Birken in unterschiedlich dichten Beständen. Am Pikes Peak dünnt der Bergwald an der Baumgrenze aus, Maryhill behält seine offenen Wiesen. In der Nähe bestehen die Bäume aus Stämmen, Ästen und Zweigflächen. Für die Ferne erzeugt `tools/godot/bake_forest_lod.gd` Ansichten derselben Modelle. Unter **Einstellungen → Grafik → Baumdetails bis** lässt sich die Reichweite der detaillierten Bäume von 36 bis 168 m wählen (Standard 72 m). Dahinter geht jeder Baum über weitere 24 m in seine Fernansicht über. Die Baumtexturen, Fernansichten und Grashalme sind prozedurale Eigenwerke unter der Projektlizenz.

Bei einem Unfall berechnet die Godot-Fassung den Impuls am Kontaktpunkt aus Masse, Trägheitsmoment und Anfahrwinkel. Die aufgenommene Energie staucht die getroffene Karosseriezone. Fronttreffer können Motorleistung kosten, Treffer am Rad verändern Spur, Grip und Bremswirkung. Harte Landungen belasten das Fahrwerk. Der Checkpoint-Reset erhält Schäden, ein neues Rennen beginnt mit repariertem Fahrzeug. Die Steifigkeiten und Schadensgrenzen sind Spielparameter. [Karosserien vor und nach einem versetzten Fronttreffer](docs/aufprallvergleich.webp)

Wähle zwischen drei Runden auf der Schotterpiste, einem kurzen Asphaltanstieg auf den Maryhill Loops und der klassischen Schotterfahrt zum Gipfel des Pikes Peak.

## Mit Godot spielen

1. Das Repository klonen (`git clone https://github.com/turboturke/rallye-spiel.git`), Branch `main`.
2. In Godot **4.7.2** im Projektmanager **Importieren** wählen und `godot/project.godot` öffnen.
3. **F5** startet das Hauptmenü. In der **Garage** das Auto wählen, abstimmen oder auf dem Rollenprüfstand messen. Unter **Streckenauswahl** eine Karte mit Höhenprofil ansehen und die Prüfung starten. **Fahren** wiederholt die zuletzt gewählte Strecke.

Mit Godot im Suchpfad genügt im Repository auch `godot --path godot`. Alle Szenen, Texturen und Fahrzeugdaten sind enthalten. Das Spiel läuft offline. Godot speichert Rekorde pro Fahrzeug und Strecke, Strecken- und Fahrzeugwahl, Abstimmung je Auto und die Einstellungen aller vier Reiter in `user://rallye.cfg`, den Geist des Rundkurses in `user://rallye_ghost_<auto>.dat` und die beste Bergfahrt in `user://rallye_ghost_<strecke>_<auto>.dat`.

**Einstellungen** sind aus dem Hauptmenü und der Rennpause erreichbar. Unter **Gameplay** lassen sich Fahrhilfen und Kamerabewegung einstellen, unter **Grafik** Baumdetails, interne 3D-Auflösung, Kantenglättung und Bildratenlimit. Auf dem Desktop stehen zusätzlich **Fenstermodus** und **Fensterauflösung** zur Wahl. Beim eingebetteten Spielstart im Godot-Editor gelten die beiden Fensteroptionen für den nächsten Start in einem eigenen Spielfenster. Randloses Vollbild nutzt die Bildschirmauflösung. Beim Zurückwechseln und beim nächsten Start wird die letzte Fenstergröße wiederhergestellt, auch wenn sie am Rahmen geändert wurde. Im Webexport lässt sich bei Browserfreigabe zwischen Browserfenster und Vollbild wechseln. Die Spielfläche folgt der Browsergröße. **Sound** bietet getrennte Pegel für Motor und Turbo sowie eine Klangprobe. Unter **Eingabe** lassen sich die Totzonen für Lenkstick und Pedale sowie die fünf Fahrtasten ändern. Die Pfeiltasten bleiben als zweite Belegung verfügbar. Änderungen wirken sofort und werden gespeichert.

Der Motorraum im Hintergrund ist ein prozedurales Eigenwerk unter der Projektlizenz. Das Bild lässt sich mit `godot --path godot --script ../tools/godot/bake_engine_bay.gd` aus Geometrie, Materialien und Werkstattbeleuchtung neu rendern.

Für einen Godot-Webexport im Editor die zur Engine-Version passenden Exportvorlagen installieren und unter **Projekt → Exportieren → Web** exportieren. Den erzeugten Ordner über einen Webserver bereitstellen.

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
| Q / E  | Herunter- / Hochschalten (Einstellung „Schaltung: Manuell“) |

**Gamepad (Xbox- oder PlayStation-Belegung):**

| Gamepad | Aktion |
|---|---|
| Linker Stick | Lenken (stufenlos) |
| R2 / L2 (Pedale) | Gas / Bremse (stufenlos) |
| R1 / L1 (Schultertasten) | Hoch- / Herunterschalten (Einstellung „Schaltung: Manuell“) |
| A bzw. ✕ (unten) | Handbremse |
| Kreuz ← → | Kamera wechseln |
| Kreuz ↓ (halten) | Nach hinten schauen |
| Kreuz ↑ | Einstellungen (pausiert das Rennen) |
| Y bzw. △ (oben) | Zurück zum letzten Checkpoint |
| Start / Options | Pause |
| Back / Share | Ton an/aus |
| In Menüs | Kreuz oder Stick wählt, A bzw. ✕ bestätigt, B bzw. ○ zurück |
| Esc (in der Garage) | Eine Ebene zurück |
| Tab / Umschalt+Tab, Q / E oder LB / RB | Einstellungsreiter wechseln |
| ↑ ↓, ← →, Enter (in den Einstellungen) | Zeile wählen, Wert ändern, Auswahl bestätigen |

## Bergprüfungen in Godot

**Maryhill Loops** führt auf 2,75 km Asphalt durch die engen Kehren der historischen Straße in Washington. **Pikes Peak · Klassik** verbindet auf 19,68 km den Start beim Fahrerlager mit dem Gipfel, auf Schotter und mit 1.433 m Höhenunterschied. Beide Prüfungen haben einen eigenen Start, ein Ziel und Zwischenzeiten. [Recherche, Datenquellen und Anleitung für weitere Strecken](docs/streckenbau.md)

Im Wald säumen Gräser und Unterholz die Piste. Auf den Maryhill Loops dominieren trockene Büschelgräser und niedrige Sträucher. Am Pikes Peak gehen die Fichtenbestände in alpine Matten und Granitschutt über. Die Farben der beiden Berghänge stammen aus NAIP-Orthofotos, die Fernsicht aus dem Höhenraster. [Vier Fahraussichten vor und nach der Überarbeitung](docs/landschaft-vergleich.jpg)

Die Mittellinien und Geländemodelle beruhen auf öffentlichen US-Bundesdaten von Census (TIGER/Line), USDA (NAIP) und USGS (3DEP). Das Menübild von Maryhill ist ein bearbeiteter NAIP-Ausschnitt, das Pikes-Peak-Bild eine verkleinerte Landsat-7-Aufnahme von NASA/Goddard Space Flight Center Scientific Visualization Studio. Beide sind US-Bundeswerke (Public Domain in den USA). Die Streckenmaterialien und die Landschaftsausstattung entstehen prozedural. [NAIP-Daten und Nutzungsrechte](https://catalog.data.gov/dataset/national-agriculture-imagery-program-naip-imagery), [NASA-Bildquelle](https://svs.gsfc.nasa.gov/2095/), [NASA-Medienrichtlinien](https://www.nasa.gov/nasa-brand-center/images-and-media/)

## Grafikpipeline und Farbabstimmung

Auf dem Desktop rendert Godot 4.7.2 mit Forward+. Temporale Kantenglättung (TAA) beruhigt feine Konturen während der Fahrt. SSAO betont den Kontakt zwischen Fahrzeug, Bühne und Boden. Screen-Space-Reflexionen ergänzen die Spiegelungen auf Lack und Metall. Bloom lässt helle Lichtquellen leicht überstrahlen. Auf der Strecke ergänzt dünner volumetrischer Nebel den Tiefennebel in der Ferne. Der Webexport und die Mobilkonfiguration nutzen Compatibility mit 2× MSAA. [Dieselben Kamerapositionen in beiden Renderern](docs/forward-plus.jpg)

Die LUT verstärkt vor allem gedeckte Farbtöne und erhöht den Mitteltonkontrast leicht. Grau bleibt neutral. Die Farbanpassung erfolgt nach dem Tonemapping der 3D-Szene. HUD und Menüs liegen darüber. Das RGB-Raster mit 33 × 33 × 33 Einträgen ist als verlustfreie Texture3D eingebunden und lässt sich mit `python tools/godot/bake_color_lut.py` (Pillow) neu erzeugen. [Vergleichsbilder aus dem Spiel](docs/farbabstimmung.jpg)

Das indirekte Werkstattlicht ist mit drei Lichtreflexionen vorberechnet. Boden, Decke, Wände und Bühnenbleche haben eigene UV2-Koordinaten für den Lichtatlas. Lichtproben entlang der Bühne beleuchten das Fahrzeug beim Wechsel. Direkte Beleuchtung und lokale Reflexionssonde bleiben dynamisch.

Nach einem Umbau erzeugt `godot --path godot --script ../tools/godot/bake_workshop_gi.gd` die temporäre Szene `res://workshop/gi_backszene.tscn`. Im Godot-Editor diese Szene öffnen, den Knoten **Raumlicht** auswählen und **Lightmaps backen** anklicken. Das Spiel lädt den aktualisierten Atlas aus `workshop/raumlicht.exr` und die Flächenzuordnung und Lichtproben aus `workshop/raumlicht.lmbake`. Beide Dateien gehören mit den Import-Einstellungen ins Repository.

## Werkstatt in Godot

Die Garage hat eine Scherenhebebühne mit vier Rollenpaaren, Werkzeugwagen, Werkbänke und ein Reifenregal. Modelle und Oberflächen entstehen im Spiel prozedural.

Unter **Fahrzeugabstimmung** eine Baugruppe wählen. Mit **← →**, dem Steuerkreuz oder den **− / +**-Schaltflächen einen Wert ändern. **Übernehmen** speichert alle Änderungen für das gewählte Auto. **Leistungsprüfstand → Volllastlauf starten** zeichnet Rollenleistung und Rollenmoment auf. Beim nächsten Lauf bleiben die vorigen Kurven zum Vergleich sichtbar. [Parameter, Quellen und Messverfahren](docs/fahrzeugabstimmung.md)

## Features

- Prozeduraler Mischwald aus Fichten und Birken mit verzweigten Stämmen, Rindentexturen und einzeln gezeichneten Nadeln und Blättern.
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
- Vier Untergründe mit unterschiedlicher Haftung. Auf Schotter liegen lose Steine zwischen den verdichteten Radspuren. Asphalt zeigt feine Körnung und abgeriebene Markierungen, am Bankett geht der Splitt in Gras über.
- Die prozeduralen Pistentexturen verwenden ein gemeinsames Höhenfeld für Relief und Tangentenraum-Normalen. Godot nutzt zusätzlich die Höhe für Parallax-Mapping auf Schotter, Bankett und Asphalt. Eine Rauheitskarte bestimmt, wie die einzelnen Stellen Licht reflektieren.
- Reifenspuren und Staubwolken
- Start-/Zielbogen, Checkpoint-Tore, Leitpfosten und Wald
- Vier Kameraperspektiven, darunter eine Cockpit-Ansicht (First Person) mit Armaturenbrett, mitdrehendem Lenkrad, Drehzahlmesser, Tacho und Überrollkäfig
- Rundenzeiten, Falschfahr-Warnung und Minikarte
- Eigene Motorakustik für Fünfzylinder-Turbo und Vierzylinder-Sauger. Lastwechsel und Schaltpausen folgen dem Antrieb, die Kameraperspektive verändert die Mischung aus Auspuff und Ansaugung. [Hörbeispiele, Recherche und Klangmodell](docs/motorklang.md)
- Bestzeiten je Fahrzeug und Strecke im lokalen Spielstand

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
| Bremsen | 5500 Nm gesamt, 74 % vorne; von 100 km/h ca. 44 m auf Asphalt (0,89 g) und 52 m auf Schotter (0,75 g) |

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
| Bremsen | 4000 Nm gesamt, 80 % vorne; von 100 km/h ca. 46 m auf Asphalt und 54 m auf Schotter |

Typisch Fronttriebler: Mit Gas schiebt er über die Vorderräder, beim Gaswegnehmen in der Kurve dreht das Heck leicht ein, und das kurveninnere Hinterrad wird in schnellen Kurven fast entlastet. Aus engen Kehren dreht das entlastete innere Vorderrad durch (offenes Differential).

Quellen der Seriendaten: [auto-data.net](https://www.auto-data.net/en/opel-corsa-b-1.6i-16v-gsi-109hp-2120), [ultimatespecs.com](https://www.ultimatespecs.com/car-specs/Opel/3339/Opel-Corsa-B-16-GSi-16v.html). Getriebe: Übersetzungen des F13 laut [gearboxlist.com](https://gearboxlist.com/opel/f13/) (Werte eines 1,4-l-Corsa, für den GSi nicht bestätigt).

### Fahrzeugmodelle

Beide Autos verwenden fertige 3D-Modelle. Die Originaldateien liegen nicht im Repository (siehe `.gitignore`), sondern in `models/`.

| Auto | Vorlage | Urheber | Lizenz |
|---|---|---|---|
| Gruppe B | [„Audi Sport Quattro S1 Group B“](https://sketchfab.com/3d-models/audi-sport-quattro-s1-group-b-2c3209a22a274cc389ce3b0c77caed6a) von [Mona x Supercars](https://sketchfab.com/Car2022) (`models/audi_quattro_race_car.glb`). Laut den Metadaten der Datei stammt das Modell ursprünglich aus [„Audi Quattro Race Car“](https://sketchfab.com/3d-models/audi-quattro-race-car-2242b1502ab6476f8a7df89b2b09d715) | [Nieve5677](https://sketchfab.com/iori308408) (Urheber laut Datei), hochgeladen von [Mona x Supercars](https://sketchfab.com/Car2022) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |
| Kompakt 16V | [„Opel Corsa B 3door 1998“](https://sketchfab.com/3d-models/opel-corsa-b-3door-1998-e79106fd735340a8a295f381ce58e7c8) (`models/Opel_Corsa_(Mk2)_(B)_3door_1998.obj`) | [Nieve5677](https://sketchfab.com/niev) | [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |

Änderungen für das Spiel (Pflichtangabe nach CC BY): Dreiecke stark reduziert, Räder und Lenkrad als eigene Teile, alle Marken- und Sponsorenlogos aus Textur und Geometrie entfernt, Lackierung des Gruppe-B-Autos von Orange und Rot auf Gelb umgefärbt, Kennzeichen und Startnummern ersetzt.

Im Spiel werden die fertigen Godot-Szenen `groupB.scn` und `compact.scn` geladen. Für einen Neuimport wandeln die Blender-Skripte in `tools/` die Vorlagen in Zwischendateien um (`js/model<Name>Data.js`). Farben, Kennzeichen (Kompakt: K XU 400) und Startnummern setzen `js/bodyGroupB.js` und `js/bodyCompact.js`. Neu erzeugen (Blender 4.x):

```
Blender -b --factory-startup -P tools/convert_groupb.py -- models/audi_quattro_race_car.glb js/modelGroupBData.js
Blender -b --factory-startup -P tools/convert_compact.py -- "models/Opel_Corsa_(Mk2)_(B)_3door_1998.obj" js/modelCompactData.js
```

### Physikmodell

An jedem Rad fragt die Simulation die Höhe, Neigung und den Belag der Fahrbahn ab. Auf dem Rundkurs folgt sie dem Höhenraster, auf den Bergprüfungen den Dreiecken der Strecke. Die vier Kontakte bewegen sich zwischen zwei Abtastungen mit der gemessenen Höhenänderung weiter. Im normalen Rennbetrieb werden die Kräfte 240-mal pro Sekunde integriert.

- **Fahrwerk.** Das statische Gewicht verteilt sich nach Schwerpunktlage auf beide Achsen. Beim Einfedern kommen Federkraft und eine von der Relativgeschwindigkeit abhängige Dämpferkraft hinzu. Der Stabilisator reagiert auf die Differenz der Federwege einer Achse. Bei starker Kompression wird der Anschlag wirksam. Die Summe der Stützkräfte beschleunigt den Aufbau vertikal, ihre Hebelarme erzeugen Wank- und Nickmomente. Die Raddarstellung folgt dem Federweg.
- **Reifen.** Längsschlupf und Schräglauf teilen sich die verfügbare Haftung. Belag, Radlast und Radschäden bestimmen die übertragbare Kraft jedes Reifens. Beim Bremsen am Straßenrand entsteht dadurch ein Giermoment. Ein abgehobenes Rad liefert weder Traktion noch Rollwiderstand.
- **Kuppen und Landungen.** Versiegt die letzte Stützkraft, folgt der Wagen einer Flugbahn unter Schwerkraft. Beim Aufsetzen federn die Räder einzeln ein. Die Schließgeschwindigkeit beim Wiederkontakt bestimmt den Landestoß.
- **Antrieb und Lenkung.** Drehmomentkurve, Ladedruck, Kupplung, Gangübersetzung und Differenzialsperren bestimmen das Moment an jedem Rad. Die Vorderräder lenken mit unterschiedlichem Kurvenradius ein. Die zuschaltbare Lenkhilfe unterstützt das Gegenlenken beim Drift.

Das Modell ist für Rallyefahrten auf einem Höhenfeld ausgelegt. Es nähert die Aufbaubewegung bei kleinen Nick- und Wankwinkeln an. Reifen und Radträger haben rotierende Trägheit, aber keine eigene vertikale Masse. Reifenkennlinien, nutzbarer Federweg und Dämpfung sind Modellannahmen. Ein fachlicher Bezugspunkt für die Kräftebilanz ist die Beschreibung der vier Fahrwerksanlenkungen am Fahrzeugaufbau. [MathWorks, Vehicle Body 6DOF](https://www.mathworks.com/help/vdynblks/ref/vehiclebody6dof.html)

**Bremsen:** Zur Bremsanlage des S1 E2 (Scheiben, Sättel) waren keine belastbaren Daten zu finden. Die Bremswerte sind deshalb aus der Fahrphysik abgeleitet: Das Bremsmoment liegt deutlich über dem, was die Reifen übertragen können (Gruppe B: ca. 3700 Nm für 1 g), sodass die Räder auf jedem Untergrund blockieren und die Haftung die Verzögerung begrenzt. Die Verteilung folgt der Achslast beim Bremsen (Schwerpunkthöhe und Radstand aus `godot/assets/vehicles.json`), damit die Vorderräder vor den Hinterrädern blockieren. Für Rallyeautos werden als Ausgangspunkt etwa 70 % vorne genannt ([HP Academy, „Rally car brake system design“](https://www.hpacademy.com/forum/brake-system-design-and-optimization/show/rally-car-brake-system-design/)); Hintergrund zur Bremskraftverteilung: [Wikipedia, „Brake bias“](https://en.wikipedia.org/wiki/Brake_bias).

## Am Projekt mitarbeiten

Beim Start zeigt `godot/startup/loading.tscn` den Ladefortschritt bis zum Hauptmenü. Die Startkarte kombiniert den Streckenverlauf der Maryhill Loops mit dem vorhandenen NAIP-Luftbild (USDA, Public Domain in den USA). Die Spielszene ist `godot/main.tscn`. Die Skripte in `godot/scripts/` trennen Vierradphysik (`car.gd`), Streckenabfragen und Höhenmodell (`course.gd`), Rennablauf (`game.gd`), Geisterauto (`ghost_lap.gd` für Aufzeichnung, `ghost.gd` für Speicher und Darstellung), Eingabe von Tastatur und Gamepad (`controls.gd`), Darstellung und Audio. Die Physik behält den Maßstab von 10,5 Streckeneinheiten pro Meter und rechnet bei 60 Physiktakten pro Sekunde mit vier Teilschritten pro Takt.

Die gepackten Modelle liegen in `godot/assets/`. Der Szenenexport liest die Fahrzeugmaße aus `vehicles.json`. Urheber, Lizenzen und frühere Bearbeitungen stehen oben unter **Fahrzeugmodelle**. Die Ziele und Prioritäten stehen weiterhin in [ROADMAP.md](ROADMAP.md).

Das Interieur unter `godot/workshop/` ist eine prozedurale Eigenentwicklung des Projekts. Die Werkstatt kombiniert Tageslicht durch ausgesparte Fenster, Arbeitsleuchten und eine lokal begrenzte Reflexionssonde. Lack, Glas, Riffelblech, Holz und Beton erhalten eigene Rauheits- und Reliefverläufe. Die diffuse Verdeckung des Bodens wird aus der Hallengeometrie vorausberechnet. Nach Umbauten lässt sie sich mit `godot --path godot --script ../tools/godot/bake_workshop_floor.gd` neu erzeugen. Das Spiel lädt die fertige Textur aus dem Projekt.

**Fahrphysik und Rennen prüfen** (aus dem Repository-Verzeichnis):

```sh
godot --headless --path godot --script ../tools/godot/check_physics.gd
godot --headless --path godot --script ../tools/godot/check_workshop.gd
godot --path godot --script ../tools/godot/check_race.gd
```

Der Physiktest prüft statische Achslasten, Beschleunigung, Bremsweg ab 100 km/h, asymmetrische Haftung, einen Lenkimpuls bei 150 km/h und die Reaktion auf eine einseitige Welle sowie eine Sprungkuppe. Der Renntest fährt mit Tastatureingaben drei Runden auf der Strecke und prüft Menübedienung, Pause, Fahrzeugwechsel und Rekorde mit einem temporären Spielstand.

**Szenen nach Änderungen an den Original-Assets neu erzeugen.** Nur für diese Konvertierung werden Node.js und `@napi-rs/canvas` benötigt. Vom Repository-Verzeichnis aus in einer POSIX-Shell:

```sh
work=$(mktemp -d)
npm install --prefix "$work" --no-save @napi-rs/canvas
NODE_PATH="$work/node_modules" node tools/godot/export.cjs "$work"
godot --path godot --script ../tools/godot/pack.gd -- "$work"
cp "$work/course.json" godot/assets/course.json
```

Der letzte Godot-Lauf benötigt einen Grafiktreiber, um die Instanztransformationen zu speichern. Die erzeugten Ressourcen werden eingecheckt, damit der nächste Spielstart direkt aus dem Fork funktioniert.

## Strecke anpassen

Die Strecke wird in `js/track.js` über `TRACK_DEF.controlPoints` definiert. Die Punkte werden automatisch zu einer geschlossenen, glatten Kurve verbunden – einfach Punkte verschieben oder ergänzen. Piste, Tore, Bäume und Minikarte passen sich automatisch an.

## Desktop-Release und Updates

Die erste Desktop-Version ist 0.1.0. Unter [GitHub Releases](https://github.com/turboturke/rallye-spiel/releases/latest) gibt es ein ZIP für macOS (Intel und Apple Silicon) und eines für Windows x64. Das ZIP vollständig entpacken und die Anwendung in einen beschreibbaren Ordner verschieben. Die macOS-App ist ad hoc signiert. Eine Apple-Notarisierung und eine Windows-Herausgebersignatur liegen für diese Ausgabe nicht vor.

Im Hauptmenü der Desktop-Ausgabe prüft **Nach Updates suchen** auf Wunsch die jüngste stabile GitHub-Release. Bei einer neueren Version zeigt das Spiel **Herunterladen und neu starten** an. Es prüft Paketgröße und SHA-256 gegen die GitHub-Release-Metadaten und bereitet den Austausch neben der laufenden Installation vor. Spielstände, Rekorde und Einstellungen bleiben im bisherigen Benutzerdatenordner. Der reguläre Spielstart und das Rennen funktionieren offline.

Zum Bauen auf einem Mac Godot 4.7.2 mit den Desktop-Exportvorlagen, Go ab 1.24 und die Xcode Command Line Tools installieren. `python3 tools/release/build.py /pfad/zur/ausgabe` exportiert den aktuellen Commit in einem temporären Projekt. Für eine Folgeversion die Versionsnummer in `godot/release/channel.json` erhöhen und beide ZIPs mit ihren generierten Namen als stabile Release unter dem zugehörigen Tag `vMAJOR.MINOR.PATCH` veröffentlichen.
