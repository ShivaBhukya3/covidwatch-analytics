import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart,
} from 'recharts';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import KPICard from '../components/KPICard';
import ChartCard from '../components/ChartCard';
import { fetchKpis, fetchGlobalTrend, fetchCountrySummary } from '../api/client';
import { useData } from '../context/DataContext';
import { fmtDate, fmtLarge, fmtNum, casesColor } from '../utils/formatters';

const pageVariants = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, y: -12, transition: { duration: 0.22 } },
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rc-tooltip">
      <div className="rc-tooltip-label">{fmtDate(label)}</div>
      {payload.map((p, i) => (
        <div key={i} className="rc-tooltip-row">
          <div className="rc-tooltip-dot" style={{ background: p.color }} />
          <span className="text-secondary text-sm">{p.name}:</span>
          <span style={{ color: p.color, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
            {fmtLarge(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function Overview() {
  const { dateRange } = useData();
  const [kpis,    setKpis]    = useState(null);
  const [trend,   setTrend]   = useState([]);
  const [summary, setSummary] = useState([]);
  const [mapMetric, setMapMetric] = useState('totalCases');
  const [topMetric, setTopMetric] = useState('totalCases');
  const [ma, setMa] = useState(7);

  const load = useCallback(async () => {
    const [k, t, s] = await Promise.all([
      fetchKpis(),
      fetchGlobalTrend(dateRange.start, dateRange.end),
      fetchCountrySummary(),
    ]);
    setKpis(k); setTrend(t); setSummary(s);
  }, [dateRange]);

  useEffect(() => { load(); }, [load]);

  const trendWithMa = trend.map((d, i, arr) => ({
    ...d,
    maLine: Math.round(arr.slice(Math.max(0, i - ma + 1), i + 1).reduce((s, x) => s + x.dailyCases, 0) / Math.min(ma, i + 1)),
  }));

  const topCountries = [...summary]
    .sort((a, b) => b[topMetric] - a[topMetric])
    .slice(0, 15)
    .reverse();

  const metricLabel = { totalCases: 'Total Cases', totalDeaths: 'Total Deaths',
                        casesPer100k: 'Cases / 100k', vaccinationRate: 'Vax Rate (%)' };

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">

      {/* KPI Cards */}
      <div className="kpi-grid">
        <KPICard index={0} icon="🌐" label="Total Confirmed" value={kpis?.totalCases}      color="cyan"  delta={kpis?.deltaCases} />
        <KPICard index={1} icon="💀" label="Total Deaths"    value={kpis?.totalDeaths}     color="red"   delta={kpis?.deltaDeaths} />
        <KPICard index={2} icon="💚" label="Recovered"       value={kpis?.totalRecovered}  color="green" delta={kpis?.deltaRecovered} />
        <KPICard index={3} icon="💉" label="Vax Rate"        value={kpis?.vaccinationRate} color="amber" suffix="%" delta={kpis?.deltaVax} />
      </div>

      {/* World Bubble Map */}
      <ChartCard
        title="World Bubble Map"
        badge="circle ∝ log(cases)"
        controls={
          <select className="select-input" value={mapMetric} onChange={e => setMapMetric(e.target.value)}>
            <option value="totalCases">Total Cases</option>
            <option value="totalDeaths">Total Deaths</option>
            <option value="casesPer100k">Cases / 100k</option>
            <option value="vaccinationRate">Vax Rate</option>
          </select>
        }
        style={{ marginBottom: 20 }}
      >
        <div className="map-wrap" style={{ height: 460 }}>
          <MapContainer center={[20, 10]} zoom={2} style={{ height: '100%', width: '100%' }} zoomControl>
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; CartoDB'
            />
            {summary.map(c => {
              const val = c[mapMetric] ?? 0;
              const r   = Math.max(4, Math.log1p(c.totalCases) * 1.8);
              const col = casesColor(c.casesPer100k);
              return (
                <CircleMarker key={c.country} center={[c.lat, c.lon]}
                  radius={r} color={col} weight={1.2} opacity={0.9}
                  fillColor={col} fillOpacity={0.55}
                >
                  <Popup>
                    <div style={{ fontFamily: 'Inter,sans-serif', minWidth: 180 }}>
                      <b style={{ color: '#00e5ff', fontSize: 14 }}>{c.country}</b>
                      <hr style={{ borderColor: 'rgba(255,255,255,0.1)', margin: '6px 0' }} />
                      <div>Cases: <b>{fmtNum(c.totalCases)}</b></div>
                      <div>Deaths: <b style={{ color: '#ff3860' }}>{fmtNum(c.totalDeaths)}</b></div>
                      <div>CFR: <b style={{ color: '#fbbf24' }}>{c.cfr.toFixed(2)}%</b></div>
                      <div>Vaccinated: <b style={{ color: '#00ff9d' }}>{c.vaccinationRate.toFixed(1)}%</b></div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
      </ChartCard>

      <div className="grid-2">
        {/* Global Trend */}
        <ChartCard
          title="Global Daily Trend"
          controls={
            <div className="d-flex gap-8">
              {[7, 14, 30].map(w => (
                <button key={w} onClick={() => setMa(w)} style={{
                  padding: '4px 12px', borderRadius: 6, border: '1px solid',
                  borderColor: ma === w ? 'var(--cyan)' : 'var(--border)',
                  background: ma === w ? 'var(--cyan-dim)' : 'transparent',
                  color: ma === w ? 'var(--cyan)' : 'var(--text-2)',
                  cursor: 'pointer', fontSize: '.78rem', fontFamily: 'var(--font-mono)',
                }}>
                  {w}d
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={trendWithMa} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="date" tickFormatter={fmtDate} stroke="#3d5a7a" tick={{ fontSize: 11 }} minTickGap={60} />
              <YAxis tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 11 }} width={52} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="dailyCases" name="Daily Cases" fill="rgba(0,229,255,0.15)" radius={[2,2,0,0]} />
              <Line type="monotone" dataKey="maLine" name={`${ma}-Day MA`} stroke="#00e5ff" dot={false} strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Top Countries */}
        <ChartCard
          title="Top Countries"
          controls={
            <select className="select-input" value={topMetric} onChange={e => setTopMetric(e.target.value)}>
              {Object.entries(metricLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          }
        >
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={topCountries} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
              <XAxis type="number" tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="country" stroke="#3d5a7a" tick={{ fontSize: 10 }} width={110} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey={topMetric} name={metricLabel[topMetric]} fill="url(#barGrad)" radius={[0,3,3,0]}>
                <defs>
                  <linearGradient id="barGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(0,229,255,0.2)" />
                    <stop offset="100%" stopColor="#00e5ff" />
                  </linearGradient>
                </defs>
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </motion.div>
  );
}
