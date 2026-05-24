import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, ComposedChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, AreaChart, Area, LineChart, Line,
} from 'recharts';
import ChartCard from '../components/ChartCard';
import { fetchDemographics, fetchCountries, fetchCountrySummary } from '../api/client';
import { fmtLarge, fmtNum } from '../utils/formatters';

const pageVariants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, x: -16, transition: { duration: 0.22 } },
};

function normalize(val, max) {
  if (val == null || max === 0) return 0;
  return Math.min(100, Math.round((val / max) * 100));
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rc-tooltip">
      <div className="rc-tooltip-label">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="rc-tooltip-row">
          <div className="rc-tooltip-dot" style={{ background: p.color }} />
          <span className="text-sm text-secondary">{p.name}:</span>
          <span style={{ color: p.color, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
            {typeof p.value === 'number' && p.value < 100 ? p.value.toFixed(2) : fmtLarge(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function Demographics() {
  const [countries,   setCountries]   = useState([]);
  const [summary,     setSummary]     = useState([]);
  const [countryA,    setCountryA]    = useState('United States');
  const [countryB,    setCountryB]    = useState('India');
  const [ageDataA,    setAgeDataA]    = useState([]);
  const [ageDataB,    setAgeDataB]    = useState([]);

  useEffect(() => {
    Promise.all([fetchCountries(), fetchCountrySummary()])
      .then(([c, s]) => { setCountries(c.sort()); setSummary(s); });
  }, []);

  useEffect(() => { fetchDemographics(countryA).then(d => setAgeDataA(Array.isArray(d) ? d : [d])); }, [countryA]);
  useEffect(() => { fetchDemographics(countryB).then(d => setAgeDataB(Array.isArray(d) ? d : [d])); }, [countryB]);

  const statA = summary.find(s => s.country === countryA) ?? {};
  const statB = summary.find(s => s.country === countryB) ?? {};

  const maxCases  = Math.max(statA.totalCases  ?? 0, statB.totalCases  ?? 0, 1);
  const maxDeaths = Math.max(statA.totalDeaths ?? 0, statB.totalDeaths ?? 0, 1);
  const maxC100k  = Math.max(statA.casesPer100k ?? 0, statB.casesPer100k ?? 0, 1);

  const radarData = [
    { metric: 'Cases/100k',  A: normalize(statA.casesPer100k,  maxC100k),  B: normalize(statB.casesPer100k,  maxC100k) },
    { metric: 'Deaths/100k', A: normalize(statA.totalDeaths / Math.max(statA.population ?? 1e6, 1) * 100000, 500),
                              B: normalize(statB.totalDeaths / Math.max(statB.population ?? 1e6, 1) * 100000, 500) },
    { metric: 'CFR',         A: normalize(statA.cfr,  10),  B: normalize(statB.cfr,  10) },
    { metric: 'Vax Rate',    A: normalize(statA.vaccinationRate, 100), B: normalize(statB.vaccinationRate, 100) },
    { metric: 'Total Cases', A: normalize(statA.totalCases, maxCases), B: normalize(statB.totalCases, maxCases) },
    { metric: 'Deaths',      A: normalize(statA.totalDeaths, maxDeaths), B: normalize(statB.totalDeaths, maxDeaths) },
  ];

  const statsRows = [
    { label: 'Total Cases',      a: fmtNum(statA.totalCases),       b: fmtNum(statB.totalCases),      goodLow: true },
    { label: 'Total Deaths',     a: fmtNum(statA.totalDeaths),      b: fmtNum(statB.totalDeaths),     goodLow: true },
    { label: 'Cases / 100k',     a: fmtNum(statA.casesPer100k),    b: fmtNum(statB.casesPer100k),   goodLow: true },
    { label: 'CFR (%)',          a: `${statA.cfr?.toFixed(2) ?? '—'}%`, b: `${statB.cfr?.toFixed(2) ?? '—'}%`, goodLow: true },
    { label: 'Vaccination Rate', a: `${statA.vaccinationRate?.toFixed(1) ?? '—'}%`, b: `${statB.vaccinationRate?.toFixed(1) ?? '—'}%`, goodLow: false },
    { label: 'Recovered',        a: fmtNum(statA.totalRecovered),   b: fmtNum(statB.totalRecovered), goodLow: false },
  ].map(r => {
    const numA = parseFloat(String(r.a).replace(/[^0-9.]/g, ''));
    const numB = parseFloat(String(r.b).replace(/[^0-9.]/g, ''));
    const winnerA = r.goodLow ? numA < numB : numA > numB;
    return { ...r, winnerA };
  });

  // Merge age group data for side-by-side bar
  const ageOrders = ['0-17', '18-39', '40-59', '60-74', '75+'];
  const ageMerged = ageOrders.map(ag => {
    const ra = ageDataA.find(d => d.ageGroup === ag) ?? {};
    const rb = ageDataB.find(d => d.ageGroup === ag) ?? {};
    return { ageGroup: ag, [countryA]: ra.cases ?? 0, [countryB]: rb.cases ?? 0 };
  });

  const ageCfr = ageOrders.map(ag => {
    const ra = ageDataA.find(d => d.ageGroup === ag) ?? {};
    const rb = ageDataB.find(d => d.ageGroup === ag) ?? {};
    return { ageGroup: ag, [countryA]: +(ra.cfr ?? 0).toFixed(3), [countryB]: +(rb.cfr ?? 0).toFixed(3) };
  });

  const genderA = ageDataA.reduce((acc, d) => ({ male: acc.male + (d.maleCases ?? 0), female: acc.female + (d.femaleCases ?? 0) }), { male: 0, female: 0 });
  const genderB = ageDataB.reduce((acc, d) => ({ male: acc.male + (d.maleCases ?? 0), female: acc.female + (d.femaleCases ?? 0) }), { male: 0, female: 0 });

  // Top 20 by cases/100k
  const populationBuckets = [...summary]
    .sort((a, b) => (b.casesPer100k ?? 0) - (a.casesPer100k ?? 0))
    .slice(0, 20)
    .map(c => ({ country: c.country, casesPer100k: +c.casesPer100k?.toFixed(0), cfr: +c.cfr?.toFixed(2) }));

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">

      {/* Country Comparison Header */}
      <ChartCard
        title="Country Comparison"
        badge="side-by-side"
        controls={
          <div className="d-flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
            <select className="select-input" value={countryA} onChange={e => setCountryA(e.target.value)}>
              {countries.slice(0, 30).map(c => <option key={c}>{c}</option>)}
            </select>
            <span style={{ color: 'var(--text-3)', fontSize: '.85rem' }}>vs</span>
            <select className="select-input" value={countryB} onChange={e => setCountryB(e.target.value)}>
              {countries.slice(0, 30).map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        }
        style={{ marginBottom: 20 }}
      >
        <div className="grid-2" style={{ gap: 20, marginTop: 4 }}>
          {/* Radar */}
          <div>
            <div style={{ fontSize: '.74rem', color: 'var(--text-3)', textAlign: 'center', marginBottom: 4, letterSpacing: '0.07em' }}>PERFORMANCE RADAR (normalised)</div>
            <ResponsiveContainer width="100%" height={260}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.07)" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: 'var(--text-2)' }} />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name={countryA} dataKey="A" stroke="#00e5ff" fill="#00e5ff" fillOpacity={0.18} />
                <Radar name={countryB} dataKey="B" stroke="#a855f7" fill="#a855f7" fillOpacity={0.18} />
                <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Stats Table */}
          <div>
            <div style={{ fontSize: '.74rem', color: 'var(--text-3)', marginBottom: 12, letterSpacing: '0.07em' }}>KEY METRICS</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th style={{ padding: '6px 10px', textAlign: 'left', color: 'var(--text-3)', fontSize: '.72rem' }}>Metric</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right', color: '#00e5ff', fontSize: '.72rem' }}>{countryA}</th>
                  <th style={{ padding: '6px 10px', textAlign: 'right', color: '#a855f7', fontSize: '.72rem' }}>{countryB}</th>
                </tr>
              </thead>
              <tbody>
                {statsRows.map(row => (
                  <tr key={row.label} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '8px 10px', color: 'var(--text-2)' }}>{row.label}</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: row.winnerA ? '#00ff9d' : '#00e5ff', fontWeight: row.winnerA ? 700 : 400 }}>{row.a}</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: !row.winnerA ? '#00ff9d' : '#a855f7', fontWeight: !row.winnerA ? 700 : 400 }}>{row.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Gender split mini-cards */}
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              {[{ label: countryA, g: genderA, col: '#00e5ff' }, { label: countryB, g: genderB, col: '#a855f7' }].map(({ label, g, col }) => (
                <div key={label} style={{ flex: 1, background: 'rgba(255,255,255,0.03)', border: `1px solid ${col}33`, borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ fontSize: '.72rem', color: 'var(--text-3)', marginBottom: 6 }}>{label} — Gender</div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div><div style={{ color: col, fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '.9rem' }}>{fmtLarge(g.male)}</div><div style={{ fontSize: '.7rem', color: 'var(--text-3)' }}>Male</div></div>
                    <div><div style={{ color: '#f472b6', fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '.9rem' }}>{fmtLarge(g.female)}</div><div style={{ fontSize: '.7rem', color: 'var(--text-3)' }}>Female</div></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ChartCard>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* Age Group Cases */}
        <ChartCard title="Cases by Age Group">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={ageMerged} margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="ageGroup" stroke="#3d5a7a" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 10 }} width={52} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
              <Bar dataKey={countryA} fill="rgba(0,229,255,0.55)"  radius={[3,3,0,0]} />
              <Bar dataKey={countryB} fill="rgba(168,85,247,0.55)" radius={[3,3,0,0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Age Group CFR */}
        <ChartCard title="CFR by Age Group" badge="case fatality rate">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={ageCfr} margin={{ top: 4, right: 16, bottom: 4, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
              <XAxis dataKey="ageGroup" stroke="#3d5a7a" tick={{ fontSize: 11 }} />
              <YAxis stroke="#3d5a7a" tick={{ fontSize: 10 }} width={40} tickFormatter={v => `${v}%`} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
              <Line type="monotone" dataKey={countryA} stroke="#00e5ff" dot={{ r: 4 }} strokeWidth={2} />
              <Line type="monotone" dataKey={countryB} stroke="#a855f7" dot={{ r: 4 }} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Cross-country burden */}
      <ChartCard title="Cases / 100k vs CFR — Top 20 Countries" badge="by case burden">
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={populationBuckets} margin={{ top: 4, right: 16, bottom: 64, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="country" stroke="#3d5a7a" tick={{ fontSize: 9, fill: 'var(--text-3)' }} angle={-40} textAnchor="end" interval={0} />
            <YAxis yAxisId="cases" tickFormatter={fmtLarge} stroke="#3d5a7a" tick={{ fontSize: 10 }} width={52} />
            <YAxis yAxisId="cfr" orientation="right" stroke="#fbbf24" tick={{ fontSize: 10 }} width={36} tickFormatter={v => `${v}%`} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-2)' }} />
            <Bar yAxisId="cases" dataKey="casesPer100k" name="Cases / 100k" fill="rgba(0,229,255,0.18)" radius={[3,3,0,0]} />
            <Line yAxisId="cfr" type="monotone" dataKey="cfr" name="CFR (%)" stroke="#fbbf24" dot={{ r: 3, fill: '#fbbf24' }} strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Vaccination Area Chart */}
      <ChartCard title="Vaccination Rate by Country" badge="all countries" style={{ marginTop: 20 }}>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart
            data={[...summary].sort((a, b) => a.vaccinationRate - b.vaccinationRate).map(c => ({ country: c.country, rate: +c.vaccinationRate?.toFixed(1) }))}
            margin={{ top: 4, right: 16, bottom: 64, left: 4 }}
          >
            <defs>
              <linearGradient id="vaxGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor="#00ff9d" stopOpacity={0.4} />
                <stop offset="100%" stopColor="#00ff9d" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="country" stroke="#3d5a7a" tick={{ fontSize: 9, fill: 'var(--text-3)' }} angle={-40} textAnchor="end" interval={0} />
            <YAxis stroke="#3d5a7a" tick={{ fontSize: 10 }} width={36} tickFormatter={v => `${v}%`} domain={[0, 100]} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0];
              return (
                <div className="rc-tooltip">
                  <div className="rc-tooltip-label">{d.payload.country}</div>
                  <div className="rc-tooltip-row">
                    <div className="rc-tooltip-dot" style={{ background: '#00ff9d' }} />
                    <span className="text-sm text-secondary">Vax Rate:</span>
                    <span style={{ color: '#00ff9d', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{d.value}%</span>
                  </div>
                </div>
              );
            }} />
            <Area type="monotone" dataKey="rate" name="Vax Rate %" stroke="#00ff9d" fill="url(#vaxGrad)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </motion.div>
  );
}
