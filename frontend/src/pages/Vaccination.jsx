import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter,
  ZAxis, ReferenceLine,
} from 'recharts';
import ChartCard from '../components/ChartCard';
import { fetchVaccinationImpact, fetchCountries, fetchDailyTimeseries } from '../api/client';
import { fmtDate, fmtLarge } from '../utils/formatters';

const pageVariants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, x: -16, transition: { duration: 0.22 } },
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rc-tooltip">
      <div className="rc-tooltip-label">{label != null && isNaN(+label) ? label : fmtDate(label)}</div>
      {payload.map((p, i) => (
        <div key={i} className="rc-tooltip-row">
          <div className="rc-tooltip-dot" style={{ background: p.color }} />
          <span className="text-sm text-secondary">{p.name}:</span>
          <span style={{ color: p.color, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
            {typeof p.value === 'number' ? (p.value < 10 ? p.value.toFixed(2) + '%' : fmtLarge(p.value)) : p.value}
          </span>
        </div>
      ))}
    </div>
  );
};

const SORT_OPTIONS = [
  { value: 'finalVaxRate',  label: 'Vaccination Rate' },
  { value: 'afterCfr',     label: 'CFR After Vaccine' },
  { value: 'beforeCfr',    label: 'CFR Before Vaccine' },
  { value: 'cfrReductionPct', label: 'CFR Reduction %' },
];

export default function Vaccination() {
  const [impact, setImpact]   = useState([]);
  const [countries, setCountries] = useState([]);
  const [country, setCountry] = useState('United States');
  const [timeseries, setTimeseries] = useState([]);
  const [sortBy, setSortBy]   = useState('finalVaxRate');

  useEffect(() => {
    Promise.all([fetchVaccinationImpact(), fetchCountries()]).then(([imp, ctry]) => {
      setImpact(imp);
      setCountries(ctry);
    });
  }, []);

  useEffect(() => {
    fetchDailyTimeseries([country], '2020-01-01', '2023-12-31').then(data => {
      setTimeseries(data.filter(d => d.country === country));
    });
  }, [country]);

  const sorted = [...impact].sort((a, b) => b[sortBy] - a[sortBy]).slice(0, 20);

  const cfrComparison = impact
    .filter(d => d.beforeCfr != null && d.afterCfr != null)
    .map(d => ({
      country:   d.country,
      before:    +d.beforeCfr.toFixed(2),
      after:     +d.afterCfr.toFixed(2),
      reduction: +(d.beforeCfr - d.afterCfr).toFixed(2),
    }))
    .sort((a, b) => b.reduction - a.reduction)
    .slice(0, 12);

  const scatterData = impact
    .filter(d => d.finalVaxRate > 0 && d.afterCfr != null)
    .map(d => ({
      x:    +d.finalVaxRate.toFixed(1),
      y:    +d.afterCfr.toFixed(2),
      z:    +d.afterCasesPer100k.toFixed(0),
      name: d.country,
    }));

  const sortLabel = SORT_OPTIONS.find(o => o.value === sortBy)?.label ?? sortBy;

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">

      {/* Country Vaccination Timeline */}
      <ChartCard
        title="Vaccination Rollout vs Case Load"
        controls={
          <select className="select-input" value={country} onChange={e => setCountry(e.target.value)}>
            {countries.slice(0, 15).map(c => <option key={c}>{c}</option>)}
          </select>
        }
        style={{ marginBottom: 20 }}
      >
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={timeseries} margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="date" tickFormatter={fmtDate} stroke="#3d5a7a" tick={{ fontSize: 11 }} minTickGap={60} />
            <YAxis yAxisId="cases" tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 11 }} width={52} />
            <YAxis yAxisId="vax" orientation="right" domain={[0, 100]} stroke="#00ff9d" tick={{ fontSize: 11 }} width={36} tickFormatter={v => `${v}%`} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
            <Bar  yAxisId="cases" dataKey="dailyCases"     name="Daily Cases" fill="rgba(0,229,255,0.13)" radius={[2,2,0,0]} />
            <Line yAxisId="cases" type="monotone" dataKey="ma7Cases"        name="7-Day MA"   stroke="#00e5ff" dot={false} strokeWidth={2} />
            <Line yAxisId="vax"   type="monotone" dataKey="vaccinationRate" name="Vax Rate %" stroke="#00ff9d" dot={false} strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* CFR Before vs After */}
        <ChartCard title="CFR Reduction After Vaccination" badge="case fatality rate">
          <ResponsiveContainer width="100%" height={320}>
            <ComposedChart data={cfrComparison} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
              <XAxis type="number" stroke="#3d5a7a" tick={{ fontSize: 10 }} tickFormatter={v => `${v}%`} />
              <YAxis type="category" dataKey="country" stroke="#3d5a7a" tick={{ fontSize: 10 }} width={110} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
              <Bar dataKey="before" name="CFR Before" fill="rgba(255,56,96,0.6)"  radius={[0,3,3,0]} />
              <Bar dataKey="after"  name="CFR After"  fill="rgba(0,255,157,0.6)"  radius={[0,3,3,0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Vax Rate vs CFR Scatter */}
        <ChartCard title="Vaccination Rate vs Post-Vax CFR" badge="scatter">
          <ResponsiveContainer width="100%" height={320}>
            <ScatterChart margin={{ top: 4, right: 16, bottom: 24, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="x" name="Vax Rate %" stroke="#3d5a7a" tick={{ fontSize: 10 }}
                label={{ value: 'Vaccination Rate (%)', fill: 'var(--text-2)', fontSize: 10, position: 'insideBottom', offset: -14 }} />
              <YAxis dataKey="y" name="CFR After %" stroke="#3d5a7a" tick={{ fontSize: 10 }} />
              <ZAxis dataKey="z" range={[40, 400]} />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0]?.payload;
                return (
                  <div className="rc-tooltip">
                    <div className="rc-tooltip-label">{d?.name}</div>
                    <div className="rc-tooltip-row">
                      <span className="text-sm text-secondary">Vax Rate:</span>
                      <span style={{ color: '#00ff9d', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{d?.x}%</span>
                    </div>
                    <div className="rc-tooltip-row">
                      <span className="text-sm text-secondary">CFR After:</span>
                      <span style={{ color: '#ff3860', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{d?.y}%</span>
                    </div>
                  </div>
                );
              }} />
              <ReferenceLine y={2} stroke="rgba(251,191,36,0.3)" strokeDasharray="6 4" />
              <Scatter data={scatterData} fill="#a855f7" fillOpacity={0.75} />
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Country Ranking Table */}
      <ChartCard
        title="Country Vaccination Rankings"
        controls={
          <select className="select-input" value={sortBy} onChange={e => setSortBy(e.target.value)}>
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        }
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['#', 'Country', 'Vax Rate', 'CFR Before', 'CFR After', 'CFR Drop'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', textAlign: h === '#' ? 'center' : 'left', color: 'var(--text-2)', fontWeight: 500, fontSize: '.76rem', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row, i) => {
                const drop = row.cfrReductionPct;
                return (
                  <tr key={row.country} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background .15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '9px 12px', textAlign: 'center', color: 'var(--text-3)', fontFamily: 'var(--font-mono)', fontSize: '.75rem' }}>{i + 1}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text-1)', fontWeight: 500 }}>{row.country}</td>
                    <td style={{ padding: '9px 12px', color: '#00ff9d', fontFamily: 'var(--font-mono)' }}>{(row.finalVaxRate * 100)?.toFixed(1)}%</td>
                    <td style={{ padding: '9px 12px', color: '#ff3860', fontFamily: 'var(--font-mono)' }}>{row.beforeCfr?.toFixed(2)}%</td>
                    <td style={{ padding: '9px 12px', color: '#fbbf24', fontFamily: 'var(--font-mono)' }}>{row.afterCfr?.toFixed(2)}%</td>
                    <td style={{ padding: '9px 12px', color: drop > 0 ? '#00ff9d' : '#ff3860', fontFamily: 'var(--font-mono)' }}>{drop != null ? `${drop > 0 ? '↓' : '↑'} ${Math.abs(drop).toFixed(1)}%` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </motion.div>
  );
}
