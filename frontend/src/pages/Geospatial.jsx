import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { fetchCountrySummary } from '../api/client';
import { fmtNum, fmtLarge, casesColor } from '../utils/formatters';
import ChartCard from '../components/ChartCard';

const pageVariants = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] } },
  exit:    { opacity: 0, x: -16, transition: { duration: 0.22 } },
};

const METRIC_CONFIG = {
  totalCases:       { label: 'Total Cases',     color: d => casesColor(d.casesPer100k),         size: d => Math.max(5, Math.log1p(d.totalCases) * 1.8),       fmt: fmtNum },
  totalDeaths:      { label: 'Total Deaths',    color: () => '#ff3860',                          size: d => Math.max(4, Math.log1p(d.totalDeaths) * 2.2),       fmt: fmtNum },
  casesPer100k:     { label: 'Cases / 100k',    color: d => casesColor(d.casesPer100k),         size: d => Math.max(4, Math.sqrt(d.casesPer100k) * 0.9),       fmt: v => fmtNum(v) },
  vaccinationRate:  { label: 'Vax Rate (%)',    color: d => `hsl(${140 + d.vaccinationRate},80%,55%)`, size: d => Math.max(5, d.vaccinationRate * 0.28),       fmt: v => `${v?.toFixed(1)}%` },
  cfr:              { label: 'Case Fatality %', color: () => '#fbbf24',                          size: d => Math.max(4, d.cfr * 5),                             fmt: v => `${v?.toFixed(2)}%` },
};

function FitBounds() {
  const map = useMap();
  useEffect(() => {
    map.setView([20, 10], 2);
  }, [map]);
  return null;
}

export default function Geospatial() {
  const [summary, setSummary] = useState([]);
  const [metric, setMetric]   = useState('totalCases');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    fetchCountrySummary().then(setSummary);
  }, []);

  const cfg = METRIC_CONFIG[metric];

  const top5 = [...summary]
    .sort((a, b) => (b[metric] ?? 0) - (a[metric] ?? 0))
    .slice(0, 5);

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">

      <ChartCard
        title="Geospatial Analysis"
        badge="interactive map"
        controls={
          <div className="d-flex gap-8 flex-wrap">
            {Object.entries(METRIC_CONFIG).map(([k, v]) => (
              <button key={k} onClick={() => setMetric(k)} style={{
                padding: '4px 12px', borderRadius: 6, border: '1px solid',
                borderColor: metric === k ? 'var(--cyan)' : 'var(--border)',
                background:  metric === k ? 'var(--cyan-dim)' : 'transparent',
                color:       metric === k ? 'var(--cyan)' : 'var(--text-2)',
                cursor: 'pointer', fontSize: '.78rem', fontFamily: 'var(--font-mono)',
                transition: 'all .2s',
              }}>{v.label}</button>
            ))}
          </div>
        }
        style={{ marginBottom: 20 }}
      >
        <div className="map-wrap" style={{ height: 500, position: 'relative' }}>
          {/* Legend */}
          <div style={{
            position: 'absolute', top: 12, right: 12, zIndex: 1000,
            background: 'rgba(10,14,26,0.88)', backdropFilter: 'blur(12px)',
            border: '1px solid var(--border)', borderRadius: 10,
            padding: '12px 16px', minWidth: 160,
          }}>
            <div style={{ fontSize: '.72rem', color: 'var(--text-3)', letterSpacing: '0.08em', marginBottom: 8 }}>METRIC</div>
            <div style={{ fontSize: '.85rem', color: 'var(--cyan)', fontWeight: 600, marginBottom: 12 }}>{cfg.label}</div>
            {top5.map((c, i) => (
              <div key={c.country} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '.72rem', color: 'var(--text-3)', width: 14 }}>{i + 1}</span>
                <span style={{ fontSize: '.78rem', color: 'var(--text-1)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.country}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '.75rem', color: 'var(--cyan)' }}>
                  {cfg.fmt(c[metric])}
                </span>
              </div>
            ))}
          </div>

          <MapContainer center={[20, 10]} zoom={2} style={{ height: '100%', width: '100%' }} zoomControl>
            <FitBounds />
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; CartoDB'
            />
            {summary.map(c => {
              const col = cfg.color(c);
              const r   = cfg.size(c);
              return (
                <CircleMarker
                  key={c.country}
                  center={[c.lat, c.lon]}
                  radius={r}
                  color={col}
                  weight={selected === c.country ? 2.5 : 1}
                  opacity={0.9}
                  fillColor={col}
                  fillOpacity={selected === c.country ? 0.85 : 0.55}
                  eventHandlers={{ click: () => setSelected(c.country === selected ? null : c.country) }}
                >
                  <Popup>
                    <div style={{ fontFamily: 'Inter,sans-serif', minWidth: 200 }}>
                      <b style={{ color: '#00e5ff', fontSize: 14 }}>{c.country}</b>
                      <hr style={{ borderColor: 'rgba(255,255,255,0.1)', margin: '6px 0' }} />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px', fontSize: 12 }}>
                        <span style={{ color: 'rgba(255,255,255,0.6)' }}>Cases</span>
                        <b style={{ color: '#00e5ff' }}>{fmtNum(c.totalCases)}</b>
                        <span style={{ color: 'rgba(255,255,255,0.6)' }}>Deaths</span>
                        <b style={{ color: '#ff3860' }}>{fmtNum(c.totalDeaths)}</b>
                        <span style={{ color: 'rgba(255,255,255,0.6)' }}>CFR</span>
                        <b style={{ color: '#fbbf24' }}>{c.cfr?.toFixed(2)}%</b>
                        <span style={{ color: 'rgba(255,255,255,0.6)' }}>/ 100k</span>
                        <b style={{ color: '#a855f7' }}>{fmtNum(c.casesPer100k)}</b>
                        <span style={{ color: 'rgba(255,255,255,0.6)' }}>Vaccinated</span>
                        <b style={{ color: '#00ff9d' }}>{c.vaccinationRate?.toFixed(1)}%</b>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
      </ChartCard>

      {/* Country Stats Grid */}
      <ChartCard title="Country Stats" badge={`${summary.length} countries`}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
          {[...summary]
            .sort((a, b) => (b[metric] ?? 0) - (a[metric] ?? 0))
            .map((c, i) => (
              <div key={c.country} style={{
                background: 'rgba(255,255,255,0.03)',
                border: `1px solid ${i < 3 ? 'rgba(0,229,255,0.2)' : 'var(--border)'}`,
                borderRadius: 10, padding: '12px 14px',
                cursor: 'default', transition: 'all .2s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--text-1)' }}>{c.country}</span>
                  {i < 3 && <span style={{ fontSize: '.65rem', color: 'var(--cyan)', fontFamily: 'var(--font-mono)', background: 'var(--cyan-dim)', padding: '2px 6px', borderRadius: 4 }}>#{i + 1}</span>}
                </div>
                <div style={{ fontSize: '1.05rem', color: 'var(--cyan)', fontFamily: 'var(--font-mono)', fontWeight: 700, marginBottom: 4 }}>
                  {cfg.fmt(c[metric])}
                </div>
                <div style={{ fontSize: '.72rem', color: 'var(--text-3)' }}>{cfg.label}</div>
                <div style={{ marginTop: 8, display: 'flex', gap: 8, fontSize: '.7rem' }}>
                  <span style={{ color: '#ff3860' }}>CFR {c.cfr?.toFixed(1)}%</span>
                  <span style={{ color: 'var(--text-3)' }}>·</span>
                  <span style={{ color: '#00ff9d' }}>Vax {c.vaccinationRate?.toFixed(0)}%</span>
                </div>
              </div>
            ))}
        </div>
      </ChartCard>
    </motion.div>
  );
}
