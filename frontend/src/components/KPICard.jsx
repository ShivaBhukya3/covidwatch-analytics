import { motion } from 'framer-motion';
import CountUp from 'react-countup';

export default function KPICard({ icon, label, value, suffix = '', color, delta, index = 0 }) {
  const accentClass = `c-${color}`;
  const isUp = delta > 0;
  const goodIfDown = color === 'red';
  const deltaClass = (isUp === goodIfDown) ? 'down' : 'up';

  return (
    <motion.div
      className={`glass-card kpi-card ${accentClass}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: index * 0.08, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className={`kpi-icon ${color}`}>{icon}</div>
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value ${color}`}>
        {typeof value === 'number'
          ? <CountUp end={value} duration={1.6} separator="," suffix={suffix} decimals={suffix === '%' ? 1 : 0} />
          : value}
      </div>
      {delta != null && (
        <div className={`kpi-delta ${deltaClass}`}>
          {isUp ? '↑' : '↓'} {Math.abs(delta).toFixed(1)}% vs last week
        </div>
      )}
    </motion.div>
  );
}
