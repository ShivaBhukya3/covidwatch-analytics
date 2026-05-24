import { motion } from 'framer-motion';

export default function ChartCard({ title, badge, controls, children, style }) {
  return (
    <motion.div
      className="glass-card chart-card"
      style={style}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {(title || controls) && (
        <div className="section-header">
          <div className="d-flex items-center gap-12">
            <span className="section-title">{title}</span>
            {badge && <span className="section-badge">{badge}</span>}
          </div>
          {controls && <div className="d-flex items-center gap-8">{controls}</div>}
        </div>
      )}
      {children}
    </motion.div>
  );
}
