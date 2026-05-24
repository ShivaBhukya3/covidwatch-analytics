import numpy as np
import pandas as pd
from datetime import datetime

COUNTRIES = {
    'United States':  {'pop': 331_000_000, 'lat': 37.09,  'lon': -95.71, 'severity': 1.00, 'vax_delay': 0},
    'Brazil':         {'pop': 214_000_000, 'lat': -14.24, 'lon': -51.93, 'severity': 0.95, 'vax_delay': 30},
    'India':          {'pop': 1_380_000_000,'lat': 20.59,  'lon':  78.96, 'severity': 0.70, 'vax_delay': 20},
    'United Kingdom': {'pop':  67_000_000, 'lat': 55.38,  'lon':  -3.44, 'severity': 0.85, 'vax_delay': 0},
    'France':         {'pop':  67_000_000, 'lat': 46.23,  'lon':   2.21, 'severity': 0.80, 'vax_delay': 15},
    'Germany':        {'pop':  83_000_000, 'lat': 51.17,  'lon':  10.45, 'severity': 0.75, 'vax_delay': 15},
    'Italy':          {'pop':  60_000_000, 'lat': 41.87,  'lon':  12.57, 'severity': 0.90, 'vax_delay': 20},
    'Spain':          {'pop':  47_000_000, 'lat': 40.46,  'lon':  -3.75, 'severity': 0.85, 'vax_delay': 20},
    'Russia':         {'pop': 146_000_000, 'lat': 61.52,  'lon': 105.32, 'severity': 0.80, 'vax_delay': 10},
    'Mexico':         {'pop': 128_000_000, 'lat': 23.63,  'lon':-102.55, 'severity': 0.85, 'vax_delay': 45},
    'Turkey':         {'pop':  84_000_000, 'lat': 38.96,  'lon':  35.24, 'severity': 0.75, 'vax_delay': 30},
    'Iran':           {'pop':  84_000_000, 'lat': 32.43,  'lon':  53.69, 'severity': 0.85, 'vax_delay': 60},
    'Argentina':      {'pop':  45_000_000, 'lat': -38.42, 'lon': -63.62, 'severity': 0.80, 'vax_delay': 40},
    'Colombia':       {'pop':  51_000_000, 'lat':   4.57, 'lon': -74.30, 'severity': 0.75, 'vax_delay': 50},
    'Indonesia':      {'pop': 273_000_000, 'lat':  -0.79, 'lon': 113.92, 'severity': 0.70, 'vax_delay': 35},
    'Poland':         {'pop':  38_000_000, 'lat': 51.92,  'lon':  19.15, 'severity': 0.80, 'vax_delay': 25},
    'South Africa':   {'pop':  60_000_000, 'lat': -30.56, 'lon':  22.94, 'severity': 0.75, 'vax_delay': 70},
    'Peru':           {'pop':  33_000_000, 'lat':  -9.19, 'lon': -75.02, 'severity': 0.90, 'vax_delay': 55},
    'Netherlands':    {'pop':  17_000_000, 'lat': 52.13,  'lon':   5.29, 'severity': 0.75, 'vax_delay': 20},
    'Belgium':        {'pop':  11_500_000, 'lat': 50.50,  'lon':   4.47, 'severity': 0.90, 'vax_delay': 20},
    'Sweden':         {'pop':  10_400_000, 'lat': 60.13,  'lon':  18.64, 'severity': 0.70, 'vax_delay': 25},
    'Portugal':       {'pop':  10_200_000, 'lat': 39.40,  'lon':  -8.22, 'severity': 0.80, 'vax_delay': 25},
    'Japan':          {'pop': 125_000_000, 'lat': 36.20,  'lon': 138.25, 'severity': 0.40, 'vax_delay': 60},
    'South Korea':    {'pop':  51_000_000, 'lat': 35.91,  'lon': 127.77, 'severity': 0.35, 'vax_delay': 50},
    'Canada':         {'pop':  38_000_000, 'lat': 56.13,  'lon':-106.35, 'severity': 0.70, 'vax_delay': 15},
    'Australia':      {'pop':  25_000_000, 'lat': -25.27, 'lon': 133.78, 'severity': 0.40, 'vax_delay': 80},
    'Chile':          {'pop':  19_000_000, 'lat': -35.68, 'lon': -71.54, 'severity': 0.75, 'vax_delay': 20},
    'Israel':         {'pop':   9_000_000, 'lat': 31.05,  'lon':  34.85, 'severity': 0.65, 'vax_delay': 0},
    'Hungary':        {'pop':  10_000_000, 'lat': 47.16,  'lon':  19.50, 'severity': 0.85, 'vax_delay': 30},
    'Czech Republic': {'pop':  11_000_000, 'lat': 49.82,  'lon':  15.47, 'severity': 0.85, 'vax_delay': 25},
}

# (peak_day_from_2020-01-01, relative_height, std_width_days)
WAVES = [
    ( 75, 0.25, 28),   # Wave 1  – Mar 2020
    (290, 1.00, 55),   # Wave 2  – Oct 2020
    (440, 0.65, 40),   # Wave 3  – Mar 2021 (Alpha)
    (550, 1.20, 48),   # Wave 4  – Jul 2021 (Delta)
    (700, 2.60, 38),   # Wave 5  – Dec 2021 (Omicron)
    (800, 0.75, 32),   # Wave 6  – Apr 2022
    (900, 0.38, 28),   # Wave 7  – Aug 2022
    (1050, 0.28, 24),  # Wave 8  – Jan 2023
]

WORLD_POP = 7_900_000_000


def _wave_curve(n_days):
    t = np.arange(n_days)
    curve = np.zeros(n_days)
    for peak, h, w in WAVES:
        curve += h * np.exp(-0.5 * ((t - peak) / w) ** 2)
    return curve


def generate_covid_data() -> pd.DataFrame:
    dates = pd.date_range('2020-01-01', '2023-12-31', freq='D')
    n = len(dates)
    base_curve = _wave_curve(n)

    records = []
    for country, p in COUNTRIES.items():
        rng = np.random.default_rng(abs(hash(country)) % (2**31))
        pop_factor = p['pop'] / WORLD_POP
        t_offset = rng.integers(-12, 13)

        # Per-country wave curve with slight timing shift
        t = np.arange(n) - t_offset
        c_curve = np.zeros(n)
        for peak, h, w in WAVES:
            c_curve += h * np.exp(-0.5 * ((t - peak) / (w * 1.15)) ** 2)
        c_curve = np.clip(c_curve, 0, None)

        scale = pop_factor * p['severity'] * 460_000
        noise = 1 + 0.13 * rng.standard_normal(n)
        raw_cases = np.maximum(c_curve * scale * noise, 5).astype(int)

        # Weekend reporting dip
        dow = pd.DatetimeIndex(dates).dayofweek
        raw_cases = np.where((dow == 5) | (dow == 6), (raw_cases * 0.72).astype(int), raw_cases)

        # CFR: starts ~2.8%, falls as vaccination ramps
        cfr = np.linspace(0.028, 0.004, n)
        cfr[550:620] *= 1.4    # Delta severity spike
        cfr_noise = 1 + 0.08 * rng.standard_normal(n)
        daily_deaths = np.maximum((raw_cases * cfr * cfr_noise).astype(int), 0)

        # Recoveries lag 14 days
        daily_rec = np.zeros(n, dtype=int)
        daily_rec[14:] = (raw_cases[:-14] * 0.975).astype(int)

        # Vaccination S-curve starting ~Dec 2020
        vax_start = 360 + p['vax_delay']
        daily_vax = np.zeros(n)
        if vax_start < n:
            vt = np.arange(n - vax_start)
            peak_daily_vax = p['pop'] * 0.0028
            daily_vax[vax_start:] = peak_daily_vax / (1 + np.exp(-0.055 * (vt - 55)))
            daily_vax[vax_start:] *= (1 + 0.08 * rng.standard_normal(n - vax_start))
            daily_vax = np.maximum(daily_vax, 0)

        cum_vax = np.cumsum(daily_vax)
        vax_rate = np.clip(cum_vax / p['pop'], 0, 0.94)

        for i in range(n):
            records.append({
                'date': dates[i],
                'country': country,
                'lat': p['lat'],
                'lon': p['lon'],
                'population': p['pop'],
                'daily_cases': int(raw_cases[i]),
                'daily_deaths': int(daily_deaths[i]),
                'daily_recoveries': int(daily_rec[i]),
                'daily_vaccinated': int(daily_vax[i]),
                'vaccination_rate': round(float(vax_rate[i]), 4),
            })

    df = pd.DataFrame(records)
    df.sort_values(['country', 'date'], inplace=True)
    df['total_cases']      = df.groupby('country')['daily_cases'].cumsum()
    df['total_deaths']     = df.groupby('country')['daily_deaths'].cumsum()
    df['total_recoveries'] = df.groupby('country')['daily_recoveries'].cumsum()
    df['active_cases']     = (df['total_cases'] - df['total_deaths'] - df['total_recoveries']).clip(lower=0)
    df.reset_index(drop=True, inplace=True)
    return df


def get_global_daily(df: pd.DataFrame) -> pd.DataFrame:
    g = df.groupby('date').agg(
        daily_cases=('daily_cases', 'sum'),
        daily_deaths=('daily_deaths', 'sum'),
        daily_recoveries=('daily_recoveries', 'sum'),
        daily_vaccinated=('daily_vaccinated', 'sum'),
        total_cases=('total_cases', 'sum'),
        total_deaths=('total_deaths', 'sum'),
        total_recoveries=('total_recoveries', 'sum'),
        active_cases=('active_cases', 'sum'),
    ).reset_index()
    cum_vax = g['daily_vaccinated'].cumsum()
    g['vaccination_rate'] = (cum_vax / WORLD_POP).clip(0, 0.95)
    g['ma7_cases']  = g['daily_cases'].rolling(7, min_periods=1).mean()
    g['ma7_deaths'] = g['daily_deaths'].rolling(7, min_periods=1).mean()
    return g


def get_country_summary(df: pd.DataFrame) -> pd.DataFrame:
    latest = df.groupby('country').last().reset_index()
    latest['cases_per_100k'] = latest['total_cases'] / latest['population'] * 100_000
    latest['cfr'] = latest['total_deaths'] / latest['total_cases'].clip(lower=1)
    return latest[['country', 'lat', 'lon', 'population', 'total_cases', 'total_deaths',
                   'total_recoveries', 'active_cases', 'vaccination_rate',
                   'cases_per_100k', 'cfr']]


def generate_demographic_data() -> pd.DataFrame:
    age_groups = ['0–9', '10–19', '20–29', '30–39', '40–49', '50–59', '60–69', '70–79', '80+']
    case_dist  = np.array([0.04, 0.07, 0.14, 0.16, 0.15, 0.16, 0.13, 0.09, 0.06])
    death_dist = np.array([0.001, 0.002, 0.004, 0.008, 0.018, 0.055, 0.125, 0.280, 0.507])
    death_dist /= death_dist.sum()

    selected_countries = [
        'United States', 'Brazil', 'India', 'United Kingdom', 'Germany',
        'France', 'Italy', 'Japan', 'Australia', 'Canada',
    ]
    records = []
    for country in selected_countries:
        rng = np.random.default_rng(abs(hash(country)) % (2**31))
        total_cases  = int(rng.integers(1_500_000, 55_000_000))
        total_deaths = int(total_cases * rng.uniform(0.005, 0.022))
        for i, age in enumerate(age_groups):
            cases  = int(total_cases  * case_dist[i]  * (1 + 0.09 * rng.standard_normal()))
            deaths = int(total_deaths * death_dist[i] * (1 + 0.09 * rng.standard_normal()))
            cases  = max(cases, 0)
            deaths = max(deaths, 0)
            records.append({
                'country':       country,
                'age_group':     age,
                'cases':         cases,
                'deaths':        deaths,
                'cfr':           deaths / max(cases, 1),
                'male_cases':    int(cases * rng.uniform(0.48, 0.55)),
                'female_cases':  int(cases * rng.uniform(0.45, 0.52)),
            })
    return pd.DataFrame(records)
