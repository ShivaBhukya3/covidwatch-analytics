const express = require('express');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');

const app      = express();
const PORT     = 3001;
const DATA_DIR = path.join(__dirname, 'data');

app.use(cors({ origin: '*' }));
app.use(express.json());

// ── In-memory cache ───────────────────────────────────────────────
const _cache = {};
function load(file) {
  if (!_cache[file]) {
    _cache[file] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  }
  return _cache[file];
}

// ── Helper ────────────────────────────────────────────────────────
function filterByDate(arr, start, end) {
  return arr.filter(d =>
    (!start || d.date >= start) && (!end || d.date <= end)
  );
}

// ══════════════════════════════════════════════════════════════════
// Routes — same contract as Spring Boot endpoints
// ══════════════════════════════════════════════════════════════════

app.get('/api/kpis',             (_, res) => res.json(load('kpis.json')));
app.get('/api/countries',        (_, res) => res.json(load('countries.json')));
app.get('/api/country-summary',  (_, res) => res.json(load('country_summary.json')));
app.get('/api/vaccination-impact',(_, res) => res.json(load('vaccination_impact.json')));

app.get('/api/global-trend', (req, res) => {
  const { start, end } = req.query;
  res.json(filterByDate(load('global_daily.json'), start, end));
});

app.get('/api/country-timeseries', (req, res) => {
  const { country, start, end } = req.query;
  let data = load('country_timeseries.json');
  if (country) data = data.filter(d => d.country === country);
  res.json(filterByDate(data, start, end));
});

app.get('/api/daily-timeseries', (req, res) => {
  const { countries, start, end } = req.query;
  let data = load('daily_timeseries.json');
  if (countries) {
    const list = countries.split(',').map(s => s.trim());
    data = data.filter(d => list.includes(d.country));
  }
  res.json(filterByDate(data, start, end));
});

app.get('/api/demographics', (req, res) => {
  const { country } = req.query;
  const data = load('demographics.json');
  res.json(country ? data.filter(d => d.country === country) : data);
});

app.get('/api/health', (_, res) => res.json({ status: 'ok', time: new Date() }));

app.listen(PORT, () =>
  console.log(`CovidWatch API  →  http://localhost:${PORT}`)
);
