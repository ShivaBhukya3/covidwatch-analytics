import { useData } from '../context/DataContext';

export default function Sidebar() {
  const { dateRange, setDateRange } = useData();

  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-section-title">Filters</div>
        <div className="control-label">Start Date</div>
        <input
          type="date" className="date-input mb-16"
          min="2020-01-01" max="2023-12-31"
          value={dateRange.start}
          onChange={e => setDateRange(r => ({ ...r, start: e.target.value }))}
        />
        <div className="control-label">End Date</div>
        <input
          type="date" className="date-input"
          min="2020-01-01" max="2023-12-31"
          value={dateRange.end}
          onChange={e => setDateRange(r => ({ ...r, end: e.target.value }))}
        />
      </div>

      <div className="sidebar-divider" />

      <div>
        <div className="sidebar-section-title">Dataset</div>
        <div className="mb-16">
          <div className="kpi-value cyan text-mono" style={{ fontSize: '1.3rem' }}>30</div>
          <div className="sidebar-stat-label">Countries</div>
        </div>
        <div className="mb-16">
          <div className="kpi-value green text-mono" style={{ fontSize: '1.3rem' }}>1,461</div>
          <div className="sidebar-stat-label">Days (2020–2023)</div>
        </div>
        <div>
          <div className="kpi-value amber text-mono" style={{ fontSize: '1.1rem' }}>43,830</div>
          <div className="sidebar-stat-label">Total Records</div>
        </div>
      </div>

      <div className="sidebar-divider" />

      <div>
        <div className="sidebar-section-title">Tech Stack</div>
        <div className="stack-tags">
          <span className="stack-tag tag-react">React 18</span>
          <span className="stack-tag tag-spring">Spring Boot</span>
          <span className="stack-tag tag-pandas">Pandas</span>
          <span className="stack-tag tag-recharts">Recharts</span>
        </div>
      </div>
    </aside>
  );
}
