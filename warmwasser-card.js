/*
 * Warmwasser Card for Home Assistant
 *
 * The hot water tank at a glance: how warm it is, what it is aiming for and
 * what is happening right now (charging, circulation, electric heater, boost).
 * Below: the wanted temperature with plus and minus, a boost switch, "charge
 * once", and the course of the last day with the times the tank was charged.
 *
 * Works with any tank that has a temperature sensor; everything else is
 * optional.
 *
 * License: MIT
 */

const VERSION = "2026.12.04";

const RANGES = [24, 72, 168];
const BAD = ["unavailable", "unknown"];

const DEFAULTS = {
  title: "",
  temperature: "",
  target: "",
  setpoint: "",
  charging: "",
  circulation: "",
  heater: "",
  boost: "",
  once: "",
  comfort: 45,
  min: 20,
  max: 65,
  hours: 24,
  show_chart: true,
  extras: [],
  colors: { hot: "#ef6c5a", warm: "#ff9800", cold: "#488fc2", heater: "#e53935", target: "#9b9b9b" },
};

/* Farben landen in style-Attributen: nur Hex-Werte zulassen, sonst Standard */
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const isHex = (v) => typeof v === "string" && HEX.test(v);
function hexColors(colors, defaults) {
  const out = {};
  for (const [k, v] of Object.entries(colors || {})) {
    if (isHex(v)) out[k] = v;
    else if (defaults[k] !== undefined) out[k] = defaults[k];
  }
  return out;
}

/* Texte: Deutsch, sonst Englisch */
const I18N = {
  de: {
    tank: "Speicher", target: "Soll", wish: "Wunsch", charging: "lädt", circulation: "Zirkulation", heater: "Heizstab", boost: "Boost",
    idle: "hält", cool: "unter Komfort", once: "Einmal laden", once_done: "angefordert",
    warmer: "Wärmer", colder: "Kälter", r24: "24 h", r72: "3 Tage", r168: "7 Tage",
    loading: "Lade Verlauf …", no_data: "Kein Verlauf", config_missing: "Bitte den Temperaturfühler des Speichers wählen.",
    comfort: "Komfort", charged: "geladen {p} % der Zeit", heated: "Heizstab {p} %", circulated: "Zirkulation {p} %",
    description: "Der Warmwasserspeicher auf einen Blick: Temperatur, Soll, was gerade läuft, Boost und der Verlauf des Tages.",
    labels: {
      title: "Überschrift (optional)",
      temperature: "Temperatur im Speicher",
      target: "Soll der Heizung (Zahl oder Warmwasserbereiter)",
      setpoint: "Regler zum Verstellen (wenn nicht das Soll selbst)",
      charging: "Speicher wird geladen (an/aus)",
      circulation: "Zirkulationspumpe (an/aus)",
      heater: "Heizstab (an/aus oder Leistung in W)",
      boost: "Boost-Schalter",
      once: "Taste „einmal laden“",
      comfort: "Komfortgrenze in °C (darunter blau)",
      min: "Skala von (°C)",
      max: "Skala bis (°C)",
      hours: "Verlauf beim Öffnen",
      show_chart: "Verlauf zeigen",
      extras: "Weitere Werte darunter",
    },
  },
  en: {
    tank: "Tank", target: "Target", wish: "Wanted", charging: "charging", circulation: "Circulation", heater: "Heater", boost: "Boost",
    idle: "holding", cool: "below comfort", once: "Charge once", once_done: "requested",
    warmer: "Warmer", colder: "Colder", r24: "24 h", r72: "3 days", r168: "7 days",
    loading: "Loading history …", no_data: "No history", config_missing: "Please choose the tank's temperature sensor.",
    comfort: "Comfort", charged: "charged {p} % of the time", heated: "heater {p} %", circulated: "circulation {p} %",
    description: "The hot water tank at a glance: temperature, target, what is running, boost and the course of the day.",
    labels: {
      title: "Title (optional)",
      temperature: "Temperature in the tank",
      target: "Target of the heating (number or water heater)",
      setpoint: "Helper to adjust (if not the target itself)",
      charging: "Tank is being charged (on/off)",
      circulation: "Circulation pump (on/off)",
      heater: "Electric heater (on/off or power in W)",
      boost: "Boost switch",
      once: "Button “charge once”",
      comfort: "Comfort limit in °C (blue below)",
      min: "Scale from (°C)",
      max: "Scale to (°C)",
      hours: "History when opened",
      show_chart: "Show history",
      extras: "More values below",
    },
  },
};

const langOf = (hass) => {
  const l = (hass && (hass.locale?.language || hass.language)) || "en";
  return String(l).toLowerCase().startsWith("de") ? "de" : "en";
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ""));
const num = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
};
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter((x) => typeof x === "string" && x);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const STYLE = `
  :host { display: block; }
  ha-card { padding: 14px 16px; }
  .title { font-size: 0.85rem; color: var(--secondary-text-color); margin-bottom: 6px; }
  .top { display: flex; gap: 16px; align-items: stretch; }
  .tank { all: unset; cursor: pointer; flex: none; width: 46px; min-height: 112px; position: relative; border-radius: 14px; background: var(--secondary-background-color); overflow: hidden; border: 1px solid var(--divider-color); }
  .tank .fill { position: absolute; left: 0; right: 0; bottom: 0; transition: height 0.6s; }
  .tank .line { position: absolute; left: 0; right: 0; height: 0; border-top: 2px dashed var(--primary-text-color); opacity: 0.75; }
  .tank .line.c { border-top: 1px dotted var(--primary-text-color); opacity: 0.45; }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
  .now { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .cur { font-size: 2.1rem; font-weight: 500; line-height: 1.1; font-variant-numeric: tabular-nums; cursor: pointer; }
  .cur small { font-size: 0.95rem; font-weight: 400; color: var(--secondary-text-color); margin-left: 3px; }
  .state { font-size: 0.92rem; color: var(--secondary-text-color); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px 3px 7px; border-radius: 999px; font-size: 0.82rem; background: var(--secondary-background-color); color: var(--secondary-text-color); white-space: nowrap; }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip.on { color: var(--primary-text-color); background: color-mix(in srgb, var(--ww-c) 22%, transparent); }
  .chip.on ha-icon { color: var(--ww-c); }
  .ctl { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  .set { display: inline-flex; align-items: center; gap: 4px; }
  .set .tv { min-width: 4.2em; text-align: center; font-size: 1.15rem; font-weight: 500; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .set .tv small { display: block; font-size: 0.7rem; font-weight: 400; color: var(--secondary-text-color); }
  .set .tv.pend { opacity: 0.6; }
  button.rnd { all: unset; cursor: pointer; width: 36px; height: 36px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: var(--secondary-background-color); color: var(--primary-text-color); }
  button.rnd[disabled] { opacity: 0.3; cursor: default; }
  button.rnd ha-icon { --mdc-icon-size: 20px; }
  button.act { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px 7px 10px; border-radius: 999px; font-size: 0.88rem; background: var(--secondary-background-color); color: var(--primary-text-color); white-space: nowrap; }
  button.act ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); }
  button.act.on { background: color-mix(in srgb, var(--ww-warm) 30%, transparent); }
  button.act.on ha-icon { color: var(--ww-warm); }
  button.act[disabled] { opacity: 0.4; cursor: default; }
  .ranges { display: flex; flex-wrap: wrap; gap: 6px; margin: 14px 0 6px; align-items: center; }
  .ranges .chip.sel { color: var(--primary-text-color); background: color-mix(in srgb, var(--primary-color) 28%, transparent); }
  .ranges .share { margin-left: auto; font-size: 0.78rem; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; text-align: right; min-width: 0; }
  .chart { position: relative; height: 120px; margin-left: 30px; }
  .chart svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .chart .yl { position: absolute; left: -30px; width: 26px; text-align: right; transform: translateY(-50%); font-size: 0.7rem; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .chart .msg { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color); font-size: 0.85rem; }
  .xl { position: relative; height: 15px; margin: 3px 0 0 30px; font-size: 0.7rem; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  .xl span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
  .rows { margin-top: 8px; border-top: 1px solid var(--divider-color); }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; font-size: 0.9rem; cursor: pointer; border-bottom: 1px solid var(--divider-color); }
  .row:last-child { border-bottom: 0; }
  .row .k { color: var(--secondary-text-color); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row .v { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .empty { color: var(--secondary-text-color); font-size: 0.92rem; padding: 6px 0; }
`;

class WarmwasserCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("warmwasser-card-editor");
  }

  static getStubConfig(hass) {
    const wh = Object.keys(hass.states).find((id) => id.startsWith("water_heater."));
    return wh ? { target: wh } : {};
  }

  setConfig(config) {
    if (!config) throw new Error("config");
    const c = { ...DEFAULTS, ...config };
    c.colors = hexColors({ ...DEFAULTS.colors, ...(config.colors || {}) }, DEFAULTS.colors);
    c.extras = list(c.extras);
    for (const k of ["comfort", "min", "max"]) c[k] = num(c[k]) ?? DEFAULTS[k];
    if (c.max <= c.min) { c.min = DEFAULTS.min; c.max = DEFAULTS.max; }
    this._config = c;
    this._sig = "";
    this._hist = {};
    this._hours = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._config) this._render();
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, min_rows: 3 };
  }

  get _t() {
    return I18N[langOf(this._hass)];
  }

  /* ---------- Werte ---------- */

  _state(id) {
    const s = id && this._hass.states[id];
    return s && !BAD.includes(s.state) ? s : null;
  }

  _temp() {
    const c = this._config;
    const s = this._state(c.temperature);
    if (s) return num(s.state);
    const w = this._state(c.target);
    return w && c.target.startsWith("water_heater.") ? num(w.attributes.current_temperature) : null;
  }

  _valueOf(id) {
    const s = this._state(id);
    if (!s) return null;
    return id.startsWith("water_heater.") || id.startsWith("climate.") ? num(s.attributes.temperature) : num(s.state);
  }

  _target() {
    return this._valueOf(this._config.target);
  }

  /* womit verstellt wird: eigener Regler, sonst das Soll selbst */
  get _setId() {
    return this._config.setpoint || this._config.target || "";
  }

  _on(id) {
    const s = this._state(id);
    if (!s) return null;
    if (id.startsWith("sensor.") || id.startsWith("number.")) return (num(s.state) || 0) > 50;
    return ["on", "heating", "open", "home", "active"].includes(s.state);
  }

  _fmt(v, digits = 1) {
    if (v == null) return "–";
    try {
      return new Intl.NumberFormat(this._hass.locale?.language || this._hass.language || "en", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    } catch (e) {
      return v.toFixed(digits);
    }
  }

  _name(id) {
    const s = this._hass.states[id];
    return (s && s.attributes.friendly_name) || id;
  }

  _show(id) {
    const s = this._hass.states[id];
    if (!s) return "–";
    let f = null;
    try { if (this._hass.formatEntityState) f = this._hass.formatEntityState(s); } catch (e) { /* alte Fassung */ }
    /* Solange HA seine Übersetzungen noch lädt, kommt der rohe Zustand zurück ("60.0") – dann selbst formatieren */
    if (f != null && f !== s.state) return f;
    const u = s.attributes.unit_of_measurement;
    const n = s.state !== "" && isFinite(s.state) ? Number(s.state) : null;
    const lang = (this._hass.locale && this._hass.locale.language) || this._hass.language || "en";
    const v = n == null ? s.state : n.toLocaleString(lang, { maximumFractionDigits: 1 });
    return u ? `${v} ${u}` : v;
  }

  _color(temp) {
    const c = this._config;
    if (temp == null) return c.colors.target;
    if (temp < c.comfort) return c.colors.cold;
    const tar = this._target();
    return tar != null && temp >= tar - 1 ? c.colors.hot : c.colors.warm;
  }

  /* ---------- Bedienen ---------- */

  _step(dir) {
    const id = this._setId, s = this._state(id);
    if (!s) return;
    const a = s.attributes;
    const step = num(a.step) || num(a.target_temp_step) || 1;
    const cur = this._pending != null ? this._pending : this._valueOf(id);
    const min = num(a.min) ?? num(a.min_temp) ?? 10, max = num(a.max) ?? num(a.max_temp) ?? 70;
    const next = clamp(Math.round(((cur ?? 45) + dir * step) / step) * step, min, max);
    this._pending = next;
    this._sig = "";
    this._render();
    clearTimeout(this._sendTimer);
    /* erst senden, wenn der Finger zur Ruhe kommt */
    this._sendTimer = setTimeout(() => {
      const dom = id.split(".")[0];
      if (dom === "water_heater" || dom === "climate") this._hass.callService(dom, "set_temperature", { entity_id: id, temperature: next });
      else this._hass.callService(dom, "set_value", { entity_id: id, value: next });
      this._dropTimer = setTimeout(() => { this._pending = null; this._sig = ""; this._render(); }, 8000);
    }, 1000);
  }

  _toggle(id) {
    this._hass.callService("homeassistant", "toggle", { entity_id: id });
  }

  _press(id) {
    const dom = id.split(".")[0];
    if (dom === "button" || dom === "input_button") this._hass.callService(dom, "press", { entity_id: id });
    else if (dom === "script") this._hass.callService("script", "turn_on", { entity_id: id });
    else this._hass.callService("homeassistant", "turn_on", { entity_id: id });
    this._pressed = Date.now();
    this._sig = "";
    this._render();
    setTimeout(() => { this._sig = ""; this._render(); }, 4000);
  }

  _moreInfo(id) {
    if (id) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: id }, bubbles: true, composed: true }));
  }

  /* ---------- Verlauf ---------- */

  _history() {
    const c = this._config, hours = this._hours;
    const cached = this._hist[hours];
    if (cached && (cached.loading || Date.now() - cached.t < 300000)) return cached;
    const ids = [c.temperature, c.target, c.charging, c.circulation, c.heater].filter(Boolean);
    if (!c.temperature || !this._hass.callWS) return null;
    const end = new Date(), start = new Date(end.getTime() - hours * 3600000);
    const entry = (this._hist[hours] = { t: Date.now(), loading: true, data: cached && cached.data, start: cached && cached.start, end: cached && cached.end });
    this._hass.callWS({
      type: "history/history_during_period", start_time: start.toISOString(), end_time: end.toISOString(),
      entity_ids: ids, minimal_response: false, no_attributes: false, significant_changes_only: false,
    }).then((res) => {
      Object.assign(entry, { data: res || {}, start: start.getTime(), end: end.getTime(), loading: false });
      this._sig = ""; this._render();
    }).catch(() => {
      Object.assign(entry, { loading: false, error: true });
      this._sig = ""; this._render();
    });
    return entry;
  }

  _chart(hist) {
    const t = this._t, c = this._config;
    if (!hist || !hist.data) return `<div class="chart"><div class="msg">${esc(hist && hist.error ? t.no_data : t.loading)}</div></div><div class="xl"></div>`;
    const { data, start, end } = hist;
    const at = (e) => clamp((e.lu ?? e.lc ?? 0) * 1000, start, end);
    const rows = (id) => (id && data[id]) || [];
    const temp = rows(c.temperature).map((e) => ({ t: at(e), v: num(e.s) })).filter((p) => p.v != null);
    if (temp.length < 2) return `<div class="chart"><div class="msg">${esc(t.no_data)}</div></div><div class="xl"></div>`;
    const wh = c.target.startsWith("water_heater.") || c.target.startsWith("climate.");
    const target = rows(c.target).map((e) => ({ t: at(e), v: wh ? num(e.a && e.a.temperature) : num(e.s) })).filter((p) => p.v != null);
    const flags = (id) => rows(id).map((e) => ({ t: at(e), on: id.startsWith("sensor.") || id.startsWith("number.") ? (num(e.s) || 0) > 50 : ["on", "heating"].includes(e.s) }));
    /* Abschnitte „an“ und ihr Anteil an der Zeit */
    const spans = (fl) => {
      const out = [];
      let total = 0;
      fl.forEach((f, i) => {
        if (!f.on) return;
        const t1 = i + 1 < fl.length ? fl[i + 1].t : end;
        out.push([f.t, t1]);
        total += t1 - f.t;
      });
      return { out, share: fl.length ? (total / (end - start)) * 100 : null };
    };
    const ch = spans(flags(c.charging)), he = spans(flags(c.heater)), ci = spans(flags(c.circulation));

    const vals = [...temp.map((p) => p.v), ...target.map((p) => p.v), c.comfort];
    let lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
    if (hi - lo < 6) { hi += 2; lo -= 2; }
    const W = 1000, H = 200;
    const X = (ms) => ((ms - start) / (end - start)) * W;
    const Y = (v) => H - ((v - lo) / (hi - lo)) * H;
    const f = (n) => n.toFixed(1);
    const line = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${f(X(p.t))},${f(Y(p.v))}`).join("");
    const stepLine = (pts) => {
      let d = "";
      pts.forEach((p, i) => { d += i ? `H${f(X(p.t))}V${f(Y(p.v))}` : `M${f(X(p.t))},${f(Y(p.v))}`; });
      return d + `H${W}`;
    };
    const band = (sp, color, y, h) => sp.out.map(([a, b]) => `<rect x="${f(X(a))}" y="${y}" width="${f(Math.max(1.5, X(b) - X(a)))}" height="${h}" fill="${esc(color)}"/>`).join("");
    const last = temp[temp.length - 1];
    let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`;
    const ticks = [];
    const gstep = hi - lo > 24 ? 10 : 5;
    for (let v = Math.ceil(lo / gstep) * gstep; v <= hi; v += gstep) { ticks.push(v); svg += `<path d="M0,${f(Y(v))}H${W}" stroke="var(--divider-color)" stroke-width="1" vector-effect="non-scaling-stroke"/>`; }
    svg += band(ch, c.colors.warm, 0, H).replace(/<rect /g, '<rect opacity="0.16" ')
      + band(ci, c.colors.cold, 0, 16)
      + band(he, c.colors.heater, H - 10, 10)
      + `<path d="M0,${f(Y(c.comfort))}H${W}" stroke="${esc(c.colors.cold)}" stroke-width="1" stroke-dasharray="2 4" fill="none" vector-effect="non-scaling-stroke"/>`
      + (target.length ? `<path d="${stepLine(target)}" stroke="${esc(c.colors.target)}" stroke-width="1.5" stroke-dasharray="5 4" fill="none" vector-effect="non-scaling-stroke"/>` : "")
      + `<path d="${line([...temp, { t: end, v: last.v }])}" stroke="${esc(c.colors.hot)}" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
    const yl = ticks.map((v) => `<div class="yl" style="top:${f((Y(v) / H) * 100)}%">${v}°</div>`).join("");
    /* Zeitachse: volle Stunden bzw. Tage */
    const hours = (end - start) / 3600000;
    const every = hours <= 24 ? 6 : 24;
    let xl = "";
    const d = new Date(start);
    d.setMinutes(0, 0, 0);
    if (every === 24) d.setHours(0); else d.setHours(Math.ceil(d.getHours() / every) * every);
    const lang = this._hass.locale?.language || this._hass.language || "en";
    for (let ms = d.getTime(); ms <= end; ms += every * 3600000) {
      if (ms < start) continue;
      const dd = new Date(ms);
      const lab = every === 24 ? dd.toLocaleDateString(lang, { weekday: "short" }) : String(dd.getHours()).padStart(2, "0");
      xl += `<span style="left:${f(((ms - start) / (end - start)) * 100)}%">${esc(lab)}</span>`;
    }
    const share = [];
    if (ch.share != null) share.push(fill(t.charged, { p: this._fmt(ch.share, 0) }));
    if (ci.share != null && ci.share > 0) share.push(fill(t.circulated, { p: this._fmt(ci.share, 0) }));
    if (he.share != null && he.share > 0) share.push(fill(t.heated, { p: this._fmt(he.share, 0) }));
    return { html: `<div class="chart">${svg}${yl}</div><div class="xl">${xl}</div>`, share: share.join(" · ") };
  }

  /* ---------- Zeichnen ---------- */

  _signature() {
    const c = this._config, h = this._hass;
    const ids = [c.temperature, c.target, c.setpoint, c.charging, c.circulation, c.heater, c.boost, c.once, ...c.extras].filter(Boolean);
    const parts = [langOf(h), this._hours, this._pending, this._pressed && Date.now() - this._pressed < 4000 ? 1 : 0];
    for (const id of ids) {
      const s = h.states[id];
      if (s) parts.push(id, s.state, s.attributes.temperature, s.attributes.current_temperature);
    }
    const hist = this._hist[this._hours];
    if (hist) parts.push("h", hist.start, hist.loading ? 1 : 0);
    return parts.join("|");
  }

  _render() {
    if (!this._hass || !this._config) return;
    const c = this._config;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card></ha-card>`;
      this._bind(this.shadowRoot.querySelector("ha-card"));
    }
    if (this._hours == null) {
      let stored = null;
      try { stored = parseInt(localStorage.getItem("warmwasser-card-hours"), 10); } catch (e) { /* ohne Speicher */ }
      this._hours = RANGES.includes(stored) ? stored : RANGES.includes(+c.hours) ? +c.hours : 24;
    }
    if (this._pending != null && this._valueOf(this._setId) === this._pending) { clearTimeout(this._dropTimer); this._pending = null; }
    const sig = this._signature();
    if (sig === this._sig) return;
    this._sig = sig;
    const card = this.shadowRoot.querySelector("ha-card");
    card.style.setProperty("--ww-warm", c.colors.warm);
    card.innerHTML = this._html();
  }

  _html() {
    const t = this._t, c = this._config, h = this._hass;
    const temp = this._temp();
    if (temp == null && !c.temperature && !c.target) return `<div class="empty">${esc(t.config_missing)}</div>`;
    const tar = this._target();
    const color = this._color(temp);
    const pct = (v) => clamp(((v - c.min) / (c.max - c.min)) * 100, 0, 100);
    const charging = this._on(c.charging), circ = this._on(c.circulation), heater = this._on(c.heater), boost = this._on(c.boost);
    const status = charging ? t.charging : temp != null && temp < c.comfort ? t.cool : tar != null ? t.idle : "";

    let out = c.title ? `<div class="title">${esc(c.title)}</div>` : "";
    out += `<div class="top"><button class="tank" data-info="${esc(c.temperature || c.target)}" aria-label="${esc(t.tank)}">`
      + `<div class="fill" style="height:${temp == null ? 0 : pct(temp).toFixed(1)}%;background:linear-gradient(to top, ${esc(c.colors.cold)} -40%, ${esc(color)} 100%)"></div>`
      + (tar != null ? `<div class="line" style="bottom:${pct(tar).toFixed(1)}%"></div>` : "")
      + `<div class="line c" style="bottom:${pct(c.comfort).toFixed(1)}%"></div></button>`;

    out += `<div class="main"><div class="now"><div class="cur" data-info="${esc(c.temperature || c.target)}" style="color:${esc(color)}">${esc(this._fmt(temp))}<small>°C</small></div>`
      + `<div class="state">${tar != null ? `${esc(t.target)} ${esc(this._fmt(tar, tar % 1 ? 1 : 0))}°` : ""}${status ? `${tar != null ? " · " : ""}${esc(status)}` : ""}</div></div>`;

    const chip = (id, on, icon, name, col) => (id && h.states[id]
      ? `<button class="chip ${on ? "on" : ""}" style="--ww-c:${esc(col)}" data-info="${esc(id)}"><ha-icon icon="${icon}"></ha-icon>${esc(name)}</button>` : "");
    const chips = chip(c.charging, charging, "mdi:water-boiler", t.charging, c.colors.warm)
      + chip(c.circulation, circ, "mdi:rotate-3d-variant", t.circulation, c.colors.cold)
      + chip(c.heater, heater, "mdi:heating-coil", t.heater, c.colors.heater);
    if (chips) out += `<div class="chips">${chips}</div>`;

    let ctl = "";
    const sid = this._setId, ss = this._state(sid);
    if (ss) {
      const wish = this._pending != null ? this._pending : this._valueOf(sid);
      ctl += `<div class="set"><button class="rnd" data-step="-1" aria-label="${esc(t.colder)}"><ha-icon icon="mdi:minus"></ha-icon></button>`
        + `<div class="tv ${this._pending != null ? "pend" : ""}">${esc(this._fmt(wish, wish != null && wish % 1 ? 1 : 0))}°<small>${esc(c.setpoint ? t.wish : t.target)}</small></div>`
        + `<button class="rnd" data-step="1" aria-label="${esc(t.warmer)}"><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
    }
    if (c.boost && h.states[c.boost]) ctl += `<button class="act ${boost ? "on" : ""}" data-toggle="${esc(c.boost)}" ${boost == null ? "disabled" : ""}><ha-icon icon="mdi:rocket-launch"></ha-icon>${esc(t.boost)}</button>`;
    if (c.once && h.states[c.once]) {
      const done = this._pressed && Date.now() - this._pressed < 4000;
      ctl += `<button class="act ${done ? "on" : ""}" data-press="${esc(c.once)}"><ha-icon icon="mdi:water-plus"></ha-icon>${esc(done ? t.once_done : t.once)}</button>`;
    }
    if (ctl) out += `<div class="ctl">${ctl}</div>`;
    out += `</div></div>`;

    if (c.show_chart && c.temperature) {
      const ch = this._chart(this._history());
      const html = typeof ch === "string" ? ch : ch.html;
      out += `<div class="ranges">` + RANGES.map((x) => `<button class="chip ${x === this._hours ? "sel" : ""}" data-range="${x}">${esc(t["r" + x])}</button>`).join("")
        + (typeof ch === "object" && ch.share ? `<span class="share">${esc(ch.share)}</span>` : "") + `</div>${html}`;
    }
    const extras = c.extras.filter((id) => h.states[id]);
    if (extras.length) out += `<div class="rows">` + extras.map((id) => `<div class="row" data-info="${esc(id)}"><div class="k">${esc(this._name(id))}</div><div class="v">${esc(this._show(id))}</div></div>`).join("") + `</div>`;
    return out;
  }

  _bind(root) {
    root.addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-step],[data-toggle],[data-press],[data-range],[data-info]");
      if (!el || el.hasAttribute("disabled")) return;
      const d = el.dataset;
      if (d.step) this._step(+d.step);
      else if (d.toggle) this._toggle(d.toggle);
      else if (d.press) this._press(d.press);
      else if (d.range) {
        this._hours = +d.range;
        try { localStorage.setItem("warmwasser-card-hours", String(this._hours)); } catch (e) { /* ohne Speicher */ }
        this._sig = "";
        this._render();
      } else if (d.info) this._moreInfo(d.info);
    });
  }
}

/* ---------- Einstellungsdialog ---------- */

const onoff = { entity: { filter: [{ domain: ["binary_sensor", "switch", "input_boolean"] }] } };
const SCHEMA = [
  { name: "title", selector: { text: {} } },
  { name: "temperature", selector: { entity: { filter: [{ domain: "sensor", device_class: "temperature" }] } } },
  { name: "target", selector: { entity: { filter: [{ domain: ["number", "input_number", "water_heater", "climate"] }] } } },
  { name: "setpoint", selector: { entity: { filter: [{ domain: ["number", "input_number"] }] } } },
  { name: "charging", selector: onoff },
  { name: "circulation", selector: onoff },
  { name: "heater", selector: { entity: { filter: [{ domain: ["binary_sensor", "switch", "input_boolean", "sensor"] }] } } },
  { name: "boost", selector: { entity: { filter: [{ domain: ["input_boolean", "switch"] }] } } },
  { name: "once", selector: { entity: { filter: [{ domain: ["button", "input_button", "script"] }] } } },
  { name: "comfort", selector: { number: { min: 20, max: 70, step: 1, mode: "box" } } },
  { name: "min", selector: { number: { min: 0, max: 60, step: 1, mode: "box" } } },
  { name: "max", selector: { number: { min: 30, max: 95, step: 1, mode: "box" } } },
  { name: "show_chart", selector: { boolean: {} } },
  { name: "hours", selector: { select: { mode: "dropdown", options: [{ value: "24", label: "24 h" }, { value: "72", label: "3 d" }, { value: "168", label: "7 d" }] } } },
  { name: "extras", selector: { entity: { multiple: true, reorder: true } } },
];

class WarmwasserCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._draw();
  }

  set hass(hass) {
    this._hass = hass;
    this._draw();
  }

  _draw() {
    if (!this._hass || !this._config) return;
    const t = I18N[langOf(this._hass)];
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const v = ev.detail.value || {};
        const config = { ...this._config };
        for (const s of SCHEMA) {
          let x = v[s.name];
          if (s.name === "hours") x = x ? +x : undefined;
          if (x == null || x === "" || (Array.isArray(x) && !x.length) || x === DEFAULTS[s.name]) delete config[s.name];
          else config[s.name] = x;
        }
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    const c = { ...DEFAULTS, ...this._config };
    this._form.hass = this._hass;
    this._form.schema = SCHEMA;
    this._form.computeLabel = (s) => t.labels[s.name] || s.name;
    const data = {};
    for (const s of SCHEMA) data[s.name] = c[s.name];
    data.hours = String(RANGES.includes(+c.hours) ? +c.hours : 24);
    data.extras = list(c.extras);
    data.show_chart = c.show_chart !== false;
    this._form.data = data;
  }
}

if (!customElements.get("warmwasser-card")) customElements.define("warmwasser-card", WarmwasserCard);
if (!customElements.get("warmwasser-card-editor")) customElements.define("warmwasser-card-editor", WarmwasserCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "warmwasser-card")) {
  window.customCards.push({
    type: "warmwasser-card",
    name: "Warmwasser",
    description: I18N[String(navigator.language || "en").toLowerCase().startsWith("de") ? "de" : "en"].description,
    preview: false,
    documentationURL: "",
  });
}

console.info(`%c WARMWASSER-CARD %c ${VERSION} `, "background:#ef6c5a;color:#000;font-weight:700", "background:#333;color:#fff");
