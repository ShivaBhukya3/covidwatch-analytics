import numpy as np
import pandas as pd
from scipy import stats


def vaccination_impact_summary(df: pd.DataFrame) -> pd.DataFrame:
    """
    For each country compute before/after vaccination statistics.
    'Before' = vaccination_rate < 0.10, 'After' = vaccination_rate > 0.50
    """
    records = []
    for country, grp in df.groupby('country'):
        grp = grp.sort_values('date').copy()
        grp['cfr_7d'] = (
            grp['daily_deaths'].rolling(7, min_periods=1).mean() /
            grp['daily_cases'].rolling(7, min_periods=1).mean().clip(lower=1)
        )

        before = grp[grp['vaccination_rate'] < 0.10]
        after  = grp[grp['vaccination_rate'] > 0.50]

        if len(before) < 14 or len(after) < 14:
            continue

        before_cfr  = before['cfr_7d'].median()
        after_cfr   = after['cfr_7d'].median()
        cfr_reduction = (before_cfr - after_cfr) / max(before_cfr, 1e-6) * 100

        before_cases_rate = (before['daily_cases'] / grp['population'].iloc[0] * 1e5).median()
        after_cases_rate  = (after['daily_cases']  / grp['population'].iloc[0] * 1e5).median()

        vax_at_50 = grp[grp['vaccination_rate'] >= 0.50]['date'].min()
        vax_at_80 = grp[grp['vaccination_rate'] >= 0.80]['date'].min() if (grp['vaccination_rate'] >= 0.80).any() else None

        records.append({
            'country':              country,
            'before_cfr':           round(before_cfr * 100, 3),
            'after_cfr':            round(after_cfr  * 100, 3),
            'cfr_reduction_pct':    round(cfr_reduction, 1),
            'before_cases_per_100k': round(before_cases_rate, 1),
            'after_cases_per_100k':  round(after_cases_rate, 1),
            'final_vax_rate':       round(grp['vaccination_rate'].iloc[-1] * 100, 1),
            'date_50pct_vax':       vax_at_50,
            'date_80pct_vax':       vax_at_80,
        })

    return pd.DataFrame(records).sort_values('cfr_reduction_pct', ascending=False)


def vax_vs_cfr_scatter(summary_df: pd.DataFrame) -> pd.DataFrame:
    """Correlation dataset: vaccination rate vs CFR."""
    out = summary_df[['country', 'final_vax_rate', 'after_cfr', 'cfr_reduction_pct']].copy()
    slope, intercept, r, p, _ = stats.linregress(out['final_vax_rate'], out['after_cfr'])
    out['regression_line'] = slope * out['final_vax_rate'] + intercept
    out.attrs['r_value']   = round(r, 3)
    out.attrs['p_value']   = round(p, 4)
    out.attrs['slope']     = slope
    out.attrs['intercept'] = intercept
    return out


def vaccination_timeline(df: pd.DataFrame, countries: list) -> pd.DataFrame:
    """Daily vaccination rate over time for selected countries."""
    subset = df[df['country'].isin(countries)][['date', 'country', 'vaccination_rate']]
    return subset.pivot(index='date', columns='country', values='vaccination_rate').reset_index()
