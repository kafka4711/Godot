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

_Noch keine Einträge._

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
- [ ] 🟡 Manuelles Schalten als Option (z. B. Q/E), Ganganzeige ist schon vorhanden
- [ ] 🟡 Asphalt-Abschnitte auf der Strecke (μ ≈ 1,0), damit die 3,1 s auf 0–100 km/h erreichbar werden
- [ ] 🔴 Geisterauto der eigenen Bestrunde
- [ ] 🔴 Steuerung mit Gamepad
- [ ] 🟡 Steuerung per Touch auf Handy und Tablet
- [ ] 🟡 Beifahrer-Ansagen der nächsten Kurve („Links 3, über Kuppe“)
- [ ] 🟢 Einstellungsmenü (Rundenzahl, Lautstärke, Grafikqualität)

### v0.3 – Mehr Inhalte
- [ ] 🟡 Weitere Strecken und ein Menü zur Streckenwahl
- [ ] 🟡 Höhenunterschiede: Hügel und Sprungkuppen
- [ ] 🟡 Wetter und Tageszeit (Regen, Schnee, Abenddämmerung)
- [ ] 🟢 Mehrere Autos mit unterschiedlichen Fahreigenschaften
- [ ] 🟢 Zuschauer und mehr Streckendeko

### v1.0 – Fertiges Spiel
- [ ] 🟡 Schadensmodell oder Zeitstrafen bei Kollisionen
- [ ] 🟡 Meisterschaftsmodus über mehrere Etappen
- [ ] 🟢 Bestenliste
- [ ] 🟢 Barrierefreiheit: frei belegbare Tasten, farbenblind-freundliches HUD

---

## 🐞 Bekannte Probleme

<!-- Bekannte Fehler, die noch nicht behoben sind. Mit Issue-Link, falls vorhanden. -->

- [ ] 🟢 In der engsten Haarnadelkurve (ca. Streckenpunkt 436–441) faltet sich das Bankett an der Innenseite über sich selbst. Das ist kaum sichtbar, aber die Geometrie ist dort nicht sauber.
- [ ] 🟡 Die 3D-Version wurde bisher nur durch Code-Review geprüft, noch nicht im Browser angespielt. Bitte einmal komplett nach der Checkliste in [AGENTS.md](AGENTS.md#testen) testen.

---

## 💡 Vorschläge von Mitwirkenden

<!-- Agenten und Mitwirkende tragen hier Ideen ein (mit Kurzbegründung).
     Der Maintainer entscheidet, ob ein Vorschlag nach oben in die Wünsche
     oder Meilensteine wandert oder gestrichen wird. -->

_Noch keine Vorschläge._
