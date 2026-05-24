import { Suspense, lazy } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import { DataProvider } from './context/DataContext';

const Overview    = lazy(() => import('./pages/Overview'));
const Trends      = lazy(() => import('./pages/Trends'));
const Vaccination = lazy(() => import('./pages/Vaccination'));
const Geospatial  = lazy(() => import('./pages/Geospatial'));
const Demographics = lazy(() => import('./pages/Demographics'));

function PageLoader() {
  return (
    <div style={{ padding: '40px 0' }}>
      {[1, 2, 3].map(i => (
        <div key={i} className="skeleton" style={{ height: 180, borderRadius: 14, marginBottom: 20 }} />
      ))}
    </div>
  );
}

export default function App() {
  const location = useLocation();

  return (
    <DataProvider>
      <Header />
      <div className="app-body">
        <Sidebar />
        <main className="page-area">
          <AnimatePresence mode="wait" initial={false}>
            <Suspense fallback={<PageLoader />}>
              <Routes location={location} key={location.pathname}>
                <Route path="/"             element={<Overview />}    />
                <Route path="/trends"       element={<Trends />}      />
                <Route path="/vaccination"  element={<Vaccination />} />
                <Route path="/geospatial"   element={<Geospatial />}  />
                <Route path="/demographics" element={<Demographics />} />
              </Routes>
            </Suspense>
          </AnimatePresence>
        </main>
      </div>
    </DataProvider>
  );
}
