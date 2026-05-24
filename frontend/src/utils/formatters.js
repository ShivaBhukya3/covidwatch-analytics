export function fmtLarge(n) {
  if (n == null) return '—';
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K';
  return String(n);
}

export function fmtNum(n) {
  return new Intl.NumberFormat('en-US').format(Math.round(n ?? 0));
}

export function fmtPct(n, decimals = 1) {
  return (n ?? 0).toFixed(decimals) + '%';
}

export function fmtDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function fmtDateFull(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function casesColor(casesPer100k) {
  if (casesPer100k > 20000) return '#ff3860';
  if (casesPer100k > 12000) return '#f97316';
  if (casesPer100k > 6000)  return '#fbbf24';
  if (casesPer100k > 2000)  return '#00e5ff';
  return '#00ff9d';
}
