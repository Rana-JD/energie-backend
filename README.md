
# Energie Dashboard – Backend (Demo)

Ein minimales Express.js-API, das Demo-Zeitreihen und KPIs bereitstellt.

## Schnellstart
```bash
cd backend
npm install
npm start
```
Läuft unter `http://localhost:3001`.

**Endpoints:**
- `GET /api/series?period=day|week|month|all`
- `GET /api/kpis?period=day|week|month|all`
