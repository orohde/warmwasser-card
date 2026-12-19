# Warmwasser-Karte

Eine Dashboard-Karte für Home Assistant, die **den Warmwasserspeicher auf einen Blick** zeigt: wie warm er ist, worauf er hinarbeitet und was gerade passiert. Darunter die Knöpfe, die man wirklich braucht – wärmer, kälter, Boost, einmal laden – und der Verlauf des letzten Tages mit den Zeiten, in denen der Speicher geladen wurde.

*English: [README.md](README.md)* · Webseite: [worldgate.de](https://worldgate.de/home-assistant/)

![Ein Speicher mit 38,4 °C, unter der Komfortgrenze und beim Laden, mit eingeschaltetem Heizstab und dem Verlauf der letzten 24 Stunden](docs/card-cold-de.png)

## Wozu?

Speichertemperatur, Soll der Wärmepumpe, Zirkulationspumpe, Heizstab, Boost-Schalter: In Home Assistant sind das fünf Kacheln an fünf Stellen. Die Frage am Morgen ist aber nur eine – ist genug warmes Wasser da, und kümmert sich gerade jemand darum? Die Karte beantwortet sie mit einem Blick.

Sie passt zu jedem Speicher mit einem Temperaturfühler. Alles andere ist freiwillig und fällt einfach weg, wenn es nicht eingetragen ist.

## Was sie zeigt

**Oben**

- Ein Speicher, der sich mit der Temperatur füllt: blau unter der Komfortgrenze, orange darüber, rot, sobald das Soll erreicht ist. Eine gestrichelte Linie markiert das Soll, eine gepunktete die Komfortgrenze.
- Die Temperatur groß, daneben das Soll und was der Speicher gerade tut: lädt, hält, unter Komfort.
- Marken für das, was gerade läuft: Laden, Zirkulation, Heizstab.

**Bedienen**

- Minus und Plus verstellen die Wunschtemperatur. Gesendet wird, sobald man aufhört zu tippen.
- **Boost** schaltet einen Boost-Schalter oder Helfer.
- **Einmal laden** drückt eine Taste, startet ein Skript oder schaltet etwas ein.

**Verlauf**

- Die Temperatur der letzten 24 Stunden, 3 oder 7 Tage, das Soll gestrichelt und die Komfortgrenze gepunktet.
- Schattierte Flächen für die Zeiten, in denen geladen wurde, rote Marken für den Heizstab, blaue Marken oben für die Zirkulationspumpe.
- Rechts: wie viel der Zeit geladen wurde, die Zirkulation und der Heizstab liefen.

**Weitere Werte**

- Beliebige weitere Sensoren als Zeilen darunter, zum Beispiel die Leistungszahl beim Warmwasser oder die Energie des Tages.

Ein Tipp auf den Speicher, die Temperatur, eine Marke oder eine Zeile öffnet den Home-Assistant-Dialog dieser Entität.

![Derselbe Speicher warm und haltend](docs/card-de.png)

Außerdem: Deutsch und Englisch, je nach Sprache in Home Assistant. Ein Einstellungsdialog – kein YAML nötig.

## Voraussetzungen

| Wofür | Was Home Assistant braucht |
|---|---|
| Temperatur | einen Temperaturfühler im Speicher – oder eine `water_heater`-Entität mit `current_temperature` |
| Soll | wahlweise: eine `number`-, `input_number`-, `water_heater`- oder `climate`-Entität |
| Laden, Zirkulation | wahlweise: alles mit an/aus (`binary_sensor`, `switch`, …) |
| Heizstab | wahlweise: an/aus oder ein Leistungssensor in W (über 50 W gilt als an) |
| Verlauf | den Recorder, der den Verlauf dieser Entitäten ohnehin aufzeichnet |

## Einbau

### Marketplace (ab Home Assistant 2026.11) oder HACS

[![Im Marketplace öffnen](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=orohde&repository=warmwasser-card&category=plugin)

1. **Einstellungen → Marketplace** öffnen (ältere Fassungen: HACS).
2. **Per Link hinzufügen** wählen (HACS: *Benutzerdefinierte Repositories*) und `orohde/warmwasser-card` eintragen, Typ *Dashboard*.
3. **Warmwasser Card** installieren und den Browser neu laden.

### Von Hand

1. `warmwasser-card.js` nach `/config/www/` kopieren.
2. Unter **Einstellungen → Dashboards → Ressourcen** die Adresse `/local/warmwasser-card.js?v=1` als *JavaScript-Modul* eintragen.
3. Nach jeder Aktualisierung die Zahl hinter `?v=` erhöhen, sonst behält der Browser die alte Datei bis zu einem Monat.

Danach die Karte **Warmwasser** ins Dashboard setzen und im Dialog die Entitäten auswählen.

## Konfiguration

Alles geht im Einstellungsdialog. Als YAML:

```yaml
type: custom:warmwasser-card
temperature: sensor.warmwasser_oben
target: water_heater.waermepumpe
charging: binary_sensor.warmwasser_laden
circulation: switch.zirkulationspumpe
heater: sensor.heizstab_leistung
boost: input_boolean.warmwasser_boost
once: button.waermepumpe_einmal_laden
comfort: 45
extras:
  - sensor.warmwasser_leistungszahl
```

### Alle Optionen

| Option | Standard | Bedeutung |
|---|---|---|
| `title` | – | Überschrift |
| `temperature` | – | Temperatur im Speicher (Pflicht, außer `target` ist ein `water_heater`) |
| `target` | – | Soll der Heizung: eine Zahl oder ein Warmwasserbereiter |
| `setpoint` | – | Entität, die Minus und Plus verstellen, wenn es nicht `target` selbst ist |
| `charging` | – | Der Speicher wird geladen (an/aus) |
| `circulation` | – | Zirkulationspumpe (an/aus) |
| `heater` | – | Heizstab: an/aus oder Leistung in W |
| `boost` | – | Boost-Schalter oder Helfer, den der Boost-Knopf umschaltet |
| `once` | – | Taste, Skript oder Schalter für „einmal laden“ |
| `comfort` | `45` | Komfortgrenze in °C; darunter wird der Speicher blau |
| `min`, `max` | `20`, `65` | Skala von Speicher und Verlauf in °C |
| `hours` | `24` | Verlauf beim Öffnen: 24, 72 oder 168 |
| `show_chart` | `true` | Verlauf zeigen |
| `extras` | – | Liste weiterer Entitäten als Zeilen |
| `colors` | siehe unten | `hot`, `warm`, `cold`, `heater`, `target` als Hex-Werte |

Standardfarben: heiß `#ef6c5a`, warm `#ff9800`, kalt `#488fc2`, Heizstab `#e53935`, Soll `#9b9b9b`.

## Hinweise

- Minus und Plus halten sich an Schrittweite, Minimum und Maximum der Entität, die sie verstellen.
- Der Verlauf kommt aus dem Recorder von Home Assistant; die Karte lädt ihn beim Öffnen und danach alle fünf Minuten.
- Die Karte hat keine Abhängigkeiten und braucht keinen Build-Schritt: eine einzige JavaScript-Datei.
- `vorschau.html` zeigt die Karte mit einem erfundenen Speicher, ohne Home Assistant.

## Lizenz

MIT.
