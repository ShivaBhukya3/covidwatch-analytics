import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import ChartCard from '../components/ChartCard';
import { fetchDailyTimeseries, fetchCountries } from '../api/client';
import { useData } from '../context/DataContext';
import { fmtDate, fmtLarge } from '../utils/formatters';

const COLORS = ['#00e5ff','#a855f7','#00ff9d','#fbbf24','#ff3860','#60a5fa','#f472b6','#fb923c'];

const pageVariants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, x: -16, transition: { duration: 0.22 } },
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rc-tooltip">
      <div className="rc-tooltip-label">{fmtDate(label)}</div>
      {payload.map((p, i) => (
        <div key={i} className="rc-tooltip-row">
          <div className="rc-tooltip-dot" style={{ background: p.color }} />
          <span className="text-sm text-secondary">{p.name}:</span>
          <span style={{ color: p.color, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
            {fmtLarge(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function Trends() {
  const { dateRange } = useData();
  const [countries, setCountries] = useState([]);
  const [selected, setSelected]   = useState(['United States','Brazil','India','United Kingdom','Germany']);
  const [data, setData]           = useState([]);
  const [singleCountry, setSingle]= useState('United States');
  const [singleData, setSingleData] = useState([]);

  useEffect(() => {
    fetchCountries().then(setCountries);
  }, []);

  const load = useCallback(async () => {
    const [comp, single] = await Promise.all([
      fetchDailyTimeseries(selected, dateRange.start, dateRange.end),
      fetchDailyTimeseries([singleCountry], dateRange.start, dateRange.end),
    ]);
    // Pivot comparison data by date
    const byDate = {};
    comp.forEach(d => {
      if (!byDate[d.date]) byDate[d.date] = { date: d.date };
      byDate[d.date][d.country] = d.ma7Cases;
    });
    setData(Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)));
    // Single country with R(t) estimation
    const sd = single.filter(d => d.country === singleCountry)
      .map((d, i, arr) => {
        const prev = arr[i - 5];
        return { ...d, rt: prev ? Math.min(+(d.ma7Cases / Math.max(prev.ma7Cases, 1)).toFixed(2), 5) : null };
      });
    setSingleData(sd);
  }, [selected, singleCountry, dateRange]);

  useEffect(() => { load(); }, [load]);

  const toggle = c => setSelected(p => p.includes(c) ? p.filter(x => x !== c) : [...p, c].slice(0, 8));

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">

      {/* Single-country forecast */}
      <ChartCard
        title="Country Trend + R(t)"
        controls={
          <select className="select-input" value={singleCountry}
            onChange={e => { setSingle(e.target.value); }}>
            {countries.slice(0, 15).map(c => <option key={c}>{c}</option>)}
          </select>
        }
        style={{ marginBottom: 20 }}
      >
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={singleData} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} stroke="#3d5a7a" tick={{ fontSize: 11 }} minTickGap={60} />
            <YAxis yAxisId="cases" tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 11 }} width={52} />
            <YAxis yAxisId="rt" orientation="right" domain={[0, 4]} stroke="#fbbf24" tick={{ fontSize: 11 }} width={32} />
            <Tooltip content={<CustomTooltip />} />
            <Bar  yAxisId="cases" dataKey="dailyCases" name="Daily Cases" fill="rgba(0,229,255,0.13)" radius={[2,2,0,0]} />
            <Line yAxisId="cases" type="monotone" dataKey="ma7Cases" name="7-Day MA" stroke="#00e5ff" dot={false} strokeWidth={2} />
            <ReferenceLine yAxisId="rt" y={1} stroke="rgba(251,191,36,0.4)" strokeDasharray="6 4" label={{ value: 'R=1', fill: '#fbbf24', fontSize: 10 }} />
            <Line yAxisId="rt" type="monotone" dataKey="rt" name="R(t)" stroke="#fbbf24" dot={false} strokeWidth={1.5} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Multi-country comparison */}
      <ChartCard
        title="Country Comparison — 7-Day MA"
        badge="up to 8 countries"
        controls={
          <div className="d-flex flex-wrap gap-8" style={{ maxWidth: 520 }}>
            {countries.slice(0, 15).map((c, i) => (
              <button key={c} onClick={() => toggle(c)} style={{
                padding: '3px 10px', borderRadius: 99, border: '1px solid',
                borderColor: selected.includes(c) ? COLORS[selected.indexOf(c) % COLORS.length] : 'var(--border)',
                background:  selected.includes(c) ? `${COLORS[selected.indexOf(c) % COLORS.length]}22` : 'transparent',
                color:       selected.includes(c) ? COLORS[selected.indexOf(c) % COLORS.length] : 'var(--text-2)',
                fontSize: '.72rem', cursor: 'pointer', fontFamily: 'var(--font-mono)',
                transition: 'all .2s',
              }}>
                {c}
              </button>
            ))}
          </div>
        }
      >
        <ResponsiveContainer width="100%" height={340}>
          <ComposedChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} stroke="#3d5a7a" tick={{ fontSize: 11 }} minTickGap={60} />
            <YAxis tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 11 }} width={52} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
            {selected.map((c, i) => (
              <Line key={c} type="monotone" dataKey={c} stroke={COLORS[i % COLORS.length]}
                dot={false} strokeWidth={1.8} connectNulls />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>
    </motion.div>
  );
}
