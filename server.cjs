// server.cjs — CommonJS (DE-Version)
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");

const { getAktuelleTemperatur, getAktuelleBodenfeuchte } = require("./serial-bridge.js");

const PORT = process.env.PORT || 3001;
const app = express();

console.log("[BOOT] CWD:", process.cwd());
console.log("[BOOT] server.cjs gestartet (DE-Version)");

app.use(cors({ origin: true }));
app.use(express.json());

// -------- Demo-Org (Header) --------
const demoOrg = {
  name: "COUNT+CARE Demo GmbH",
  city: "Darmstadt",
  tariff_eur_per_kwh: 0.30
};

app.get("/api/org", (_req, res) => {
  res.json(demoOrg);
});

// -------- Zeitraum-Normalisierung (DE) --------
function normalizePeriodDe(p) {
  const s = String(p || "").trim().toLowerCase();

  // Deutsch zuerst
  if (["tag", "t"].includes(s)) return "day";
  if (["woche", "w"].includes(s)) return "week";
  if (["monat", "m"].includes(s)) return "month";
  if (["gesamt", "gesamtzeit", "g"].includes(s)) return "total";

  // fallback: Woche
  return "week";
}

// -------- KPIs Demo (Karten) --------
app.get("/api/kpis", (req, res) => {
  const periodParam = req.query.period || "woche";
  const period = normalizePeriodDe(periodParam);

  const t = Date.now();
  const wiggle = (base, spread) =>
    Number((base + Math.sin(t / 60000) * spread).toFixed(1));

  const consumption_kwh = wiggle(24.0, 3.0);
  const generation_kwh = wiggle(18.0, 2.0);
  const net_from_grid_kwh = Math.max(
    0,
    Number((consumption_kwh - generation_kwh).toFixed(1))
  );
  const autarky_rate = Math.min(
    100,
    Number(
      ((generation_kwh / Math.max(consumption_kwh, 0.1)) * 100).toFixed(1)
    )
  );
  const cost_eur = Number(
    (consumption_kwh * demoOrg.tariff_eur_per_kwh).toFixed(2)
  );
  const emissions_kg = Number((consumption_kwh * 0.35).toFixed(1)); // 0.35 kg/kWh

  res.json({
    zeitraum: periodParam,
    consumption_kwh,
    generation_kwh,
    net_from_grid_kwh,
    autarky_rate,
    cost_eur,
    emissions_kg
  });
});

// -------- Gesundheit des Servers --------
app.get("/healthz", (_req, res) => {
  res.json({
    ok: true,
    cwd: process.cwd(),
    routes: [
      "/healthz",
      "/api/temperature",
      "/api/bodenfeuchte",
      "/api/org",
      "/api/kpis",
      "/api/series"
    ],
    time: new Date().toISOString()
  });
});

// -------- Temperatur (TMP36) --------
app.get("/api/temperature", (_req, res) => {
  try {
    const { temperatur, ts } = getAktuelleTemperatur();
    const temperature = typeof temperatur === "number" ? temperatur : undefined;
    if (typeof temperature !== "number") {
      return res.status(503).json({ error: "no-reading" });
    }
    res.json({ temperature, unit: "°C", ts: ts || new Date().toISOString() });
  } catch (e) {
    console.error("temperature route error:", e);
    res.status(500).json({ error: "internal" });
  }
});

// -------- Bodenfeuchte --------
app.get("/api/bodenfeuchte", (_req, res) => {
  try {
    const { bodenfeuchte, ts } = getAktuelleBodenfeuchte();
    if (typeof bodenfeuchte !== "number") {
      return res.status(503).json({ error: "no-reading" });
    }
    res.json({ bodenfeuchte, unit: "%", ts: ts || new Date().toISOString() });
  } catch (e) {
    console.error("bodenfeuchte route error:", e);
    res.status(500).json({ error: "internal" });
  }
});

// -------- Energie-Zeitreihen (Demo) --------
function loadSeries(periodInput = "woche") {
  const period = normalizePeriodDe(periodInput);
  const map = {
    day: "series-day.json",
    week: "series-week.json",
    month: "series-month.json",
    total: "series-total.json"
  };
  const file = map[period] || map.week;
  const fp = path.join(__dirname, "data", file);
  const raw = fs.readFileSync(fp, "utf8");
  return JSON.parse(raw);
}

app.get("/api/series", (req, res) => {
  try {
    const periodParam = req.query.period || "woche";
    const data = loadSeries(periodParam);
    res.json(data);
  } catch (e) {
    console.error("series route error:", e);
    res.status(500).json({ error: "internal" });
  }
});

// -------- Start des Servers --------
app.listen(PORT, () => {
  console.log(`Server läuft auf Port ${PORT}`);
});
