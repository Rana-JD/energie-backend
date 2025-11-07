// serial-bridge.js — DE (CommonJS)
// Liest Temperatur (TMP36) & Bodenfeuchte (analog) vom Arduino aus der seriellen Schnittstelle.

const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

const SERIAL_PORT = 'COM4';   // falls sich der Port ändert -> hier anpassen
const BAUD_RATE   = 9600;

const last = {
  temp: null,      // °C
  tsTemp: null,
  feuchte: null,   // % (Bodenfeuchte)
  tsFeuchte: null
};

const port = new SerialPort({ path: SERIAL_PORT, baudRate: BAUD_RATE });
const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

port.on('open', () => console.log('[SERIAL] open:', SERIAL_PORT, '@', BAUD_RATE));
port.on('error', (e) => console.error('[SERIAL] error:', e?.message || e));

parser.on('data', (line) => {
  try {
    const s = String(line).trim();
    // Zahl aus der Zeile holen (z.B. "Temperatur: 23.45 °C" -> 23.45)
    const m = s.match(/-?\d+(\.\d+)?/);
    if (!m) return;
    const v = parseFloat(m[0]);
    if (!Number.isFinite(v)) return;

    // Zeilen-Unterscheidung (Deutsch):
    if (/bodenfeuchte/i.test(s)) {
      last.feuchte = v;
      last.tsFeuchte = new Date().toISOString();
      console.log('[SERIAL] Bodenfeuchte =', v, '%');
    } else if (/temperatur/i.test(s)) {
      last.temp = v;
      last.tsTemp = new Date().toISOString();
      console.log('[SERIAL] Temperatur =', v, '°C');
    } else {
      // sonst ignorieren (z.B. "RAW-Soil: 580" o.ä.)
    }
  } catch (e) {
    console.warn('[SERIAL] parse warn:', e);
  }
});

// Getter für den Server
function getAktuelleTemperatur() {
  return { temperatur: last.temp, ts: last.tsTemp };
}
function getAktuelleBodenfeuchte() {
  return { bodenfeuchte: last.feuchte, ts: last.tsFeuchte };
}

module.exports = { getAktuelleTemperatur, getAktuelleBodenfeuchte };
