const BASE = import.meta.env.VITE_DATA_URL ?? '/data';

async function get(file) {
  const res = await fetch(`${BASE}/${file}`);
  if (!res.ok) throw new Error(`Failed to fetch ${file}`);
  return res.json();
}

function filterDate(arr, start, end) {
  return arr.filter(d => (!start || d.date >= start) && (!end || d.date <= end));
}

let _cache = {};
async function cached(file) {
  if (!_cache[file]) _cache[file] = await get(file);
  return _cache[file];
}

export const fetchKpis           = ()                    => cached('kpis.json');
export const fetchCountries      = ()                    => cached('countries.json');
export const fetchCountrySummary = ()                    => cached('country_summary.json');
export const fetchVaccinationImpact = ()                 => cached('vaccination_impact.json');

export const fetchGlobalTrend = async (start, end) => {
  const data = await cached('global_daily.json');
  return filterDate(data, start, end);
};

export const fetchDailyTimeseries = async (countries, start, end) => {
  const data = await cached('daily_timeseries.json');
  const list = countries?.map(c => c.trim()) ?? [];
  const filtered = list.length ? data.filter(d => list.includes(d.country)) : data;
  return filterDate(filtered, start, end);
};

export const fetchDemographics = async country => {
  const data = await cached('demographics.json');
  const rows = country ? data.filter(d => d.country === country) : data;
  return country ? (rows[0] ?? rows) : rows;
};
