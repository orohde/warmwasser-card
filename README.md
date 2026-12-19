# Warmwasser Card

A dashboard card for Home Assistant that shows **the hot water tank at a glance**: how warm it is, what it is aiming for and what is happening right now. Below it the controls you actually use – warmer, colder, boost, charge once – and the course of the last day with the times the tank was charged. *Warmwasser* is German for “hot water”.

*Deutsch: [README.de.md](README.de.md)* · Website: [worldgate.de](https://worldgate.de/en/home-assistant-en/)

![A tank at 38.4 °C, below the comfort limit and charging, with the heater on and the course of the last 24 hours](docs/card-cold-en.png)

## Why?

The tank temperature, the target of the heat pump, the circulation pump, the electric heater, a boost switch: in Home Assistant these are five tiles on five places. The question in the morning is a single one – is there enough hot water, and is something being done about it? This card answers it with one look.

It works with any tank that has a temperature sensor. Everything else is optional and simply left out if it is not set.

## What it shows

**At the top**

- A tank that fills up with the temperature: blue below the comfort limit, orange above it, red once the target is reached. A dashed line marks the target, a dotted one the comfort limit.
- The temperature in large type, next to it the target and what the tank is doing: charging, holding, below comfort.
- Chips for what is running right now: charging, circulation, electric heater.

**Controls**

- Minus and plus change the wanted temperature. The value is sent once you stop tapping.
- **Boost** switches a boost switch or helper.
- **Charge once** presses a button, runs a script or switches something on.

**History**

- The temperature of the last 24 hours, 3 or 7 days, the target as a dashed line and the comfort limit as a dotted one.
- Shaded areas for the times the tank was charged, red marks for the electric heater, blue marks at the top for the circulation pump.
- On the right: how much of the time the tank was being charged, the circulation pump ran and the heater was on.

**More values**

- Any other sensors as rows below, for example the efficiency of hot water or the energy of the day.

Tapping the tank, the temperature, a chip or a row opens the Home Assistant dialog of that entity.

![The same tank warm and holding](docs/card-en.png)

Also: German and English, following the language set in Home Assistant. A visual editor – no YAML required.

## Requirements

| For | What Home Assistant needs |
|---|---|
| Temperature | a temperature sensor in the tank – or a `water_heater` entity with `current_temperature` |
| Target | optional: a `number`, `input_number`, `water_heater` or `climate` entity |
| Charging, circulation | optional: anything with on/off (`binary_sensor`, `switch`, …) |
| Electric heater | optional: on/off, or a power sensor in W (above 50 W counts as on) |
| History | the recorder, which keeps the history of these entities anyway |

## Installation

### Marketplace (Home Assistant 2026.11 and later) or HACS

[![Open in Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=orohde&repository=warmwasser-card&category=plugin)

1. Open **Settings → Marketplace** (older versions: HACS).
2. Choose **Add from link** (HACS: *Custom repositories*) and enter `orohde/warmwasser-card`, type *Dashboard*.
3. Install **Warmwasser Card** and reload the browser.

### By hand

1. Copy `warmwasser-card.js` to `/config/www/`.
2. Under **Settings → Dashboards → Resources** add `/local/warmwasser-card.js?v=1` as a *JavaScript module*.
3. Increase the number after `?v=` after every update, otherwise the browser keeps the old file for up to a month.

Then add the **Warmwasser** card to a dashboard and pick the entities in the editor.

## Configuration

Everything can be set in the visual editor. As YAML:

```yaml
type: custom:warmwasser-card
temperature: sensor.hot_water_tank_top
target: water_heater.heat_pump
charging: binary_sensor.hot_water_charging
circulation: switch.circulation_pump
heater: sensor.electric_heater_power
boost: input_boolean.hot_water_boost
once: button.heat_pump_charge_once
comfort: 45
extras:
  - sensor.hot_water_efficiency
```

### All options

| Option | Default | Meaning |
|---|---|---|
| `title` | – | Title |
| `temperature` | – | Temperature in the tank (required, unless `target` is a `water_heater`) |
| `target` | – | Target of the heating: a number or a water heater |
| `setpoint` | – | Entity to change with minus and plus, if it is not `target` itself |
| `charging` | – | The tank is being charged (on/off) |
| `circulation` | – | Circulation pump (on/off) |
| `heater` | – | Electric heater: on/off or power in W |
| `boost` | – | Boost switch or helper, toggled by the Boost button |
| `once` | – | Button, script or switch for “charge once” |
| `comfort` | `45` | Comfort limit in °C; below it the tank turns blue |
| `min`, `max` | `20`, `65` | Scale of the tank and the chart in °C |
| `hours` | `24` | History shown when the card opens: 24, 72 or 168 |
| `show_chart` | `true` | Show the history |
| `extras` | – | List of further entities shown as rows |
| `colors` | see below | `hot`, `warm`, `cold`, `heater`, `target` as hex values |

Default colours: hot `#ef6c5a`, warm `#ff9800`, cold `#488fc2`, heater `#e53935`, target `#9b9b9b`.

## Notes

- Minus and plus respect the step, minimum and maximum of the entity they change.
- The history comes from Home Assistant's recorder; the card loads it when it opens and then every five minutes.
- The card has no dependencies and needs no build step: a single JavaScript file.
- `vorschau.html` shows the card with an invented tank, without Home Assistant.

## License

MIT.
