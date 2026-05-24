import { NavLink } from 'react-router-dom';

const TABS = [
  { path: '/',             label: '🌍 Overview'    },
  { path: '/trends',       label: '📈 Trends'      },
  { path: '/vaccination',  label: '💉 Vaccination'  },
  { path: '/geospatial',   label: '🗺️ Geospatial'  },
  { path: '/demographics', label: '👥 Demographics' },
];

export default function Header() {
  return (
    <>
      <header className="header">
        <div className="header-brand">
          <div className="header-logo-icon">🦠</div>
          <div>
            <div className="header-title">CovidWatch Analytics</div>
            <div className="header-sub">Global Pandemic Intelligence Platform</div>
          </div>
        </div>
        <div className="header-badge">
          <span className="live-dot" />
          LIVE DATA · 2020–2023
        </div>
      </header>

      <nav className="nav-bar">
        {TABS.map(t => (
          <NavLink
            key={t.path}
            to={t.path}
            end={t.path === '/'}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
