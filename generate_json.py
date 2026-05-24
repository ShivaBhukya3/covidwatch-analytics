"""
Run once to generate JSON data for the React / Spring Boot frontend:
  python generate_json.py
"""
import json, os, sys, warnings
warnings.filterwarnings('ignore')
import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(__file__))
from data.generator import (
    generate_covid_data, get_global_daily,
    get_country_summary, generate_demographic_data,
)
from analysis.vaccination import vaccination_impact_summary

OUT = os.path.join(os.path.dirname(__file__), 'backend', 'data')
os.makedirs(OUT, exist_ok=True)

def save(obj, name):
    p = os.path.join(OUT, name)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(obj, f, default=str, separators=(',', ':'))
    print(f'  {name:35s} {os.path.getsize(p)/1024:7.1f} KB')

print('Generating dataset...')
df         = generate_covid_data()
global_df  = get_global_daily(df)
cs         = get_country_summary(df)
demo_df    = generate_demographic_data()
vax_impact = vaccination_impact_summary(df)
print('Exporting JSON files...')

# ── KPIs ──────────────────────────────────────────────────────────
lat = global_df.iloc[-1]; prv = global_df.iloc[-8]
save({
    'totalCases':       int(lat['total_cases']),
    'totalDeaths':      int(lat['total_deaths']),
    'totalRecovered':   int(lat['total_recoveries']),
    'activeCases':      int(lat['active_cases']),
    'vaccinationRate':  round(float(lat['vaccination_rate']) * 100, 1),
    'deltaCases':       round((lat['total_cases']      - prv['total_cases'])      / max(prv['total_cases'], 1)      * 100, 2),
    'deltaDeaths':      round((lat['total_deaths']     - prv['total_deaths'])     / max(prv['total_deaths'], 1)     * 100, 2),
    'deltaRecovered':   round((lat['total_recoveries'] - prv['total_recoveries']) / max(prv['total_recoveries'], 1) * 100, 2),
    'deltaVax':         round((lat['vaccination_rate'] - prv['vaccination_rate']) * 100, 2),
}, 'kpis.json')

# ── Global daily trend ────────────────────────────────────────────
save([{
    'date':           str(r['date'].date()),
    'dailyCases':     int(r['daily_cases']),
    'dailyDeaths':    int(r['daily_deaths']),
    'ma7Cases':       int(r['ma7_cases']),
    'ma7Deaths':      int(r['ma7_deaths']),
    'totalCases':     int(r['total_cases']),
    'totalDeaths':    int(r['total_deaths']),
    'vaccinationRate':round(float(r['vaccination_rate']) * 100, 2),
} for _, r in global_df.iterrows()], 'global_daily.json')

# ── Country summary (bubble map) ──────────────────────────────────
save([{
    'country':        r['country'],
    'lat':            float(r['lat']),
    'lon':            float(r['lon']),
    'population':     int(r['population']),
    'totalCases':     int(r['total_cases']),
    'totalDeaths':    int(r['total_deaths']),
    'totalRecovered': int(r['total_recoveries']),
    'activeCases':    int(r['active_cases']),
    'vaccinationRate':round(float(r['vaccination_rate']) * 100, 1),
    'casesPer100k':   round(float(r['cases_per_100k']), 1),
    'cfr':            round(float(r['cfr']) * 100, 3),
} for _, r in cs.iterrows()], 'country_summary.json')

# ── Weekly time series (all 30 countries) ─────────────────────────
ts = []
for country in df['country'].unique():
    cdf = df[df['country'] == country].set_index('date') \
          .resample('W').agg({'daily_cases':'sum','daily_deaths':'sum',
                              'vaccination_rate':'last'}).reset_index()
    for _, r in cdf.iterrows():
        ts.append({'date': str(r['date'].date()), 'country': country,
                   'weeklyCases':  int(r['daily_cases']),
                   'weeklyDeaths': int(r['daily_deaths']),
                   'vaccinationRate': round(float(r['vaccination_rate']) * 100, 2)})
save(ts, 'country_timeseries.json')

# ── Daily MA-7 for top 15 countries (trends page) ─────────────────
top15 = cs.nlargest(15, 'total_cases')['country'].tolist()
daily = []
for c in top15:
    cdf = df[df['country'] == c][['date','daily_cases','daily_deaths','vaccination_rate']].copy()
    cdf['ma7'] = cdf['daily_cases'].rolling(7, min_periods=1).mean()
    for _, r in cdf.iterrows():
        daily.append({'date': str(r['date'].date()), 'country': c,
                      'dailyCases':     int(r['daily_cases']),
                      'ma7Cases':       int(r['ma7']),
                      'vaccinationRate':round(float(r['vaccination_rate']) * 100, 2)})
save(daily, 'daily_timeseries.json')

# ── Vaccination impact ────────────────────────────────────────────
save([{
    'country':          r['country'],
    'beforeCfr':        float(r['before_cfr']),
    'afterCfr':         float(r['after_cfr']),
    'cfrReductionPct':  float(r['cfr_reduction_pct']),
    'finalVaxRate':     float(r['final_vax_rate']),
    'beforeCasesPer100k': float(r['before_cases_per_100k']),
    'afterCasesPer100k':  float(r['after_cases_per_100k']),
} for _, r in vax_impact.iterrows()], 'vaccination_impact.json')

# ── Demographics ──────────────────────────────────────────────────
save([{
    'country':    r['country'],
    'ageGroup':   r['age_group'],
    'cases':      int(r['cases']),
    'deaths':     int(r['deaths']),
    'cfr':        round(float(r['cfr']) * 100, 3),
    'maleCases':  int(r['male_cases']),
    'femaleCases':int(r['female_cases']),
} for _, r in demo_df.iterrows()], 'demographics.json')

# ── Country list ──────────────────────────────────────────────────
save(sorted(df['country'].unique().tolist()), 'countries.json')

print('\nDone. All JSON files written to backend/data/')
