import { createContext, useContext, useState } from 'react';

const Ctx = createContext(null);

export function DataProvider({ children }) {
  const [dateRange, setDateRange] = useState({ start: '2020-01-01', end: '2023-12-31' });
  const [selectedCountries, setSelectedCountries] = useState([
    'United States', 'Brazil', 'India', 'United Kingdom', 'Germany',
  ]);

  return (
    <Ctx.Provider value={{ dateRange, setDateRange, selectedCountries, setSelectedCountries }}>
      {children}
    </Ctx.Provider>
  );
}

export const useData = () => useContext(Ctx);
