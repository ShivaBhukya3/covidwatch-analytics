import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 15000,
});

export const fetchKpis            = ()          => api.get('/kpis').then(r => r.data);
export const fetchCountries       = ()          => api.get('/countries').then(r => r.data);
export const fetchCountrySummary  = ()          => api.get('/country-summary').then(r => r.data);
export const fetchGlobalTrend     = (start, end) =>
  api.get('/global-trend', { params: { start, end } }).then(r => r.data);
export const fetchDailyTimeseries = (countries, start, end) =>
  api.get('/daily-timeseries', { params: { countries: countries?.join(','), start, end } }).then(r => r.data);
export const fetchVaccinationImpact = () => api.get('/vaccination-impact').then(r => r.data);
export const fetchDemographics    = country =>
  api.get('/demographics', { params: { country } }).then(r => country ? (r.data[0] ?? r.data) : r.data);
