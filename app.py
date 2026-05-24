"""
CovidWatch Analytics Dashboard
================================
Run:  python app.py
Then: http://localhost:8050
"""
import warnings
warnings.filterwarnings('ignore')

import base64
from io import BytesIO

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patheffects as pe
import numpy as np
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
from plotly.subplots import make_subplots
import seaborn as sns

import dash
from dash import dcc, html, Input, Output, State, callback
import dash_bootstrap_components as dbc

from data.generator import (
    generate_covid_data, get_global_daily,
    get_country_summary, generate_demographic_data,
)
from analysis.forecasting  import forecast_series, compute_r_number
from analysis.vaccination  import vaccination_impact_summary, vax_vs_cfr_scatter
from analysis.geospatial   import create_bubble_map, create_heatmap

# ── 1. Data (computed once at startup) ────────────────────────────
print(">> Generating synthetic COVID dataset...")
df          = generate_covid_data()
global_df   = get_global_daily(df)
country_sum = get_country_summary(df)
demo_df     = generate_demographic_data()
vax_impact  = vaccination_impact_summary(df)
country_list = sorted(df['country'].unique())

FOLIUM_BUBBLE  = create_bubble_map(country_sum)
FOLIUM_HEAT    = create_heatmap(df)
print(">> Dataset ready. Starting server on http://localhost:8060")

# ── 2. Plotly Theme ────────────────────────────────────────────────
PLOTLY_LAYOUT = dict(
    paper_bgcolor = 'rgba(0,0,0,0)',
    plot_bgcolor  = 'rgba(0,0,0,0)',
    font = dict(family='Inter, sans-serif', color='#7b9fc4', size=12),
    xaxis = dict(
        gridcolor='rgba(255,255,255,0.04)',
        linecolor='rgba(255,255,255,0.06)',
        tickcolor='rgba(255,255,255,0.15)',
        zerolinecolor='rgba(255,255,255,0.06)',
    ),
    yaxis = dict(
        gridcolor='rgba(255,255,255,0.04)',
        linecolor='rgba(255,255,255,0.06)',
        tickcolor='rgba(255,255,255,0.15)',
        zerolinecolor='rgba(255,255,255,0.06)',
    ),
    legend=dict(
        bgcolor='rgba(4,13,28,0.7)',
        bordercolor='rgba(0,229,255,0.15)',
        borderwidth=1,
        font=dict(size=11, color='#7b9fc4'),
    ),
    hoverlabel=dict(
        bgcolor='rgba(4,13,28,0.95)',
        bordercolor='rgba(0,229,255,0.35)',
        font=dict(family='Inter, sans-serif', size=12, color='#f0f6ff'),
    ),
    colorway=['#00e5ff','#a855f7','#00ff9d','#fbbf24','#ff3860',
              '#60a5fa','#f472b6','#34d399','#fb923c','#818cf8'],
)

def apply_theme(fig):
    fig.update_layout(**PLOTLY_LAYOUT)
    return fig


# ── 3. Helper: seaborn figure → base64 PNG ────────────────────────
def fig_to_b64(fig):
    buf = BytesIO()
    fig.savefig(buf, format='png', dpi=130, bbox_inches='tight',
                facecolor='#040d1c', edgecolor='none')
    buf.seek(0)
    return 'data:image/png;base64,' + base64.b64encode(buf.read()).decode()


# ── 4. Chart builders ──────────────────────────────────────────────

def make_world_choropleth(metric='total_cases'):
    label_map = {
        'total_cases':      'Total Cases',
        'total_deaths':     'Total Deaths',
        'vaccination_rate': 'Vaccination Rate (%)',
        'cases_per_100k':   'Cases per 100k',
        'cfr':              'Case Fatality Rate (%)',
    }
    cs = country_sum.copy()
    if metric == 'vaccination_rate': cs['_val'] = cs['vaccination_rate'] * 100
    elif metric == 'cfr':            cs['_val'] = cs['cfr'] * 100
    else:                            cs['_val'] = cs[metric]

    color_scales = {
        'total_cases':      [[0,'#071428'],[0.5,'#7c3aed'],[1,'#00e5ff']],
        'total_deaths':     [[0,'#071428'],[0.5,'#7c0000'],[1,'#ff3860']],
        'vaccination_rate': [[0,'#071428'],[0.5,'#064e3b'],[1,'#00ff9d']],
        'cases_per_100k':   [[0,'#071428'],[0.5,'#78350f'],[1,'#fbbf24']],
        'cfr':              [[0,'#071428'],[0.5,'#7c1a0e'],[1,'#f97316']],
    }

    fig = go.Figure(go.Choropleth(
        locations   = cs['country'],
        locationmode= 'country names',
        z           = cs['_val'],
        text        = cs['country'],
        colorscale  = color_scales.get(metric, color_scales['total_cases']),
        showscale   = True,
        colorbar    = dict(
            bgcolor='rgba(4,13,28,0.8)',
            bordercolor='rgba(0,229,255,0.15)',
            tickfont=dict(color='#7b9fc4', size=10),
            title=dict(text=label_map[metric], font=dict(color='#7b9fc4', size=11)),
            len=0.65, thickness=12, x=1.01,
        ),
        hovertemplate='<b>%{text}</b><br>' + label_map[metric] + ': %{z:,.1f}<extra></extra>',
    ))
    fig.update_geos(
        bgcolor     ='rgba(0,0,0,0)',
        showframe   = False,
        showcoastlines=True,
        coastlinecolor='rgba(255,255,255,0.08)',
        showland    = True,
        landcolor   ='rgba(15,23,42,0.9)',
        showocean   = True,
        oceancolor  ='rgba(2,8,16,0.95)',
        showlakes   = False,
        showrivers  = False,
        showcountries = True,
        countrycolor  ='rgba(255,255,255,0.08)',
        projection_type='natural earth',
    )
    fig.update_layout(**PLOTLY_LAYOUT, height=440, title=dict(
        text=f'<b>World {label_map[metric]}</b>',
        font=dict(family='Space Grotesk', size=16, color='#f0f6ff'),
        x=0.01, y=0.98,
    ))
    return fig


def make_global_trend(ma='7', start_date=None, end_date=None):
    window = int(ma)
    g = global_df.copy()
    if start_date: g = g[g['date'] >= pd.Timestamp(start_date)]
    if end_date:   g = g[g['date'] <= pd.Timestamp(end_date)]
    g['ma'] = g['daily_cases'].rolling(window, min_periods=1).mean()
    g['ma_d']= g['daily_deaths'].rolling(window, min_periods=1).mean()

    fig = make_subplots(rows=2, cols=1, shared_xaxes=True,
                        row_heights=[0.65,0.35], vertical_spacing=0.04)

    fig.add_trace(go.Bar(
        x=g['date'], y=g['daily_cases'],
        name='Daily Cases', marker_color='rgba(0,229,255,0.18)',
        hovertemplate='%{x|%b %d, %Y}<br>Cases: %{y:,.0f}<extra></extra>',
    ), row=1, col=1)

    fig.add_trace(go.Scatter(
        x=g['date'], y=g['ma'],
        name=f'{window}-Day MA',
        line=dict(color='#00e5ff', width=2),
        hovertemplate='%{x|%b %d, %Y}<br>MA: %{y:,.0f}<extra></extra>',
    ), row=1, col=1)

    fig.add_trace(go.Scatter(
        x=g['date'], y=g['ma_d'],
        name='Deaths MA', fill='tozeroy',
        line=dict(color='#ff3860', width=1.5),
        fillcolor='rgba(255,56,96,0.12)',
        hovertemplate='%{x|%b %d, %Y}<br>Deaths: %{y:,.0f}<extra></extra>',
    ), row=2, col=1)

    fig.update_layout(**PLOTLY_LAYOUT, height=430,
        title=dict(text='<b>Global Daily Cases & Deaths</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'),
                   x=0.01, y=0.98))
    fig.update_yaxes(gridcolor='rgba(255,255,255,0.04)')
    return fig


def make_top_countries(n=15, metric='total_cases', start_date=None, end_date=None):
    label = {'total_cases':'Total Cases','total_deaths':'Total Deaths',
             'cases_per_100k':'Cases / 100k','vaccination_rate':'Vax Rate %'}
    scale_map = {
        'total_cases':      [[ 0, 'rgba(0,229,255,0.10)'],  [1, '#00e5ff']],
        'total_deaths':     [[ 0, 'rgba(255,56,96,0.10)'],   [1, '#ff3860']],
        'vaccination_rate': [[ 0, 'rgba(0,255,157,0.10)'],  [1, '#00ff9d']],
        'cases_per_100k':   [[ 0, 'rgba(251,191,36,0.10)'], [1, '#fbbf24']],
    }
    # Filter to date range then take last snapshot per country
    src = df.copy()
    if start_date: src = src[src['date'] >= pd.Timestamp(start_date)]
    if end_date:   src = src[src['date'] <= pd.Timestamp(end_date)]
    cs = src.groupby('country').last().reset_index()
    cs['cases_per_100k'] = cs['total_cases'] / cs['population'] * 100_000
    if metric == 'vaccination_rate': cs['_v'] = cs['vaccination_rate'] * 100
    else: cs['_v'] = cs[metric]
    top = cs.nlargest(n, '_v').sort_values('_v')
    fig = go.Figure(go.Bar(
        x=top['_v'], y=top['country'],
        orientation='h',
        marker=dict(
            color=top['_v'],
            colorscale=scale_map.get(metric, scale_map['total_cases']),
            line=dict(width=0),
        ),
        hovertemplate='<b>%{y}</b><br>' + label[metric] + ': %{x:,.1f}<extra></extra>',
    ))
    fig.update_layout(**PLOTLY_LAYOUT, height=420,
        title=dict(text=f'<b>Top {n} Countries — {label[metric]}</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98),
        margin=dict(l=130, r=16, t=42, b=12),
    )
    return fig


def make_forecast_chart(country='United States'):
    country_data = df[df['country'] == country].copy()
    res = forecast_series(country_data, 'daily_cases', train_days=120, forecast_days=30)
    r_num = compute_r_number(country_data['daily_cases'].rolling(7, min_periods=1).mean())

    fig = make_subplots(rows=2, cols=1, shared_xaxes=True,
                        row_heights=[0.72, 0.28], vertical_spacing=0.06,
                        subplot_titles=['Daily Cases + 30-Day Forecast', 'Reproduction Number R(t)'])

    # Historical
    fig.add_trace(go.Bar(
        x=pd.DatetimeIndex(res['historical_dates']),
        y=res['historical_values'],
        name='Daily Cases', marker_color='rgba(0,229,255,0.15)',
        hovertemplate='%{x|%b %d, %Y}<br>Cases: %{y:,.0f}<extra></extra>',
    ), row=1, col=1)
    fig.add_trace(go.Scatter(
        x=pd.DatetimeIndex(res['historical_dates']),
        y=res['ma7'],
        name='7-Day MA', line=dict(color='#00e5ff', width=2),
    ), row=1, col=1)
    # Forecast
    fig.add_trace(go.Scatter(
        x=list(res['forecast_dates']) + list(res['forecast_dates'])[::-1],
        y=list(res['ci_upper']) + list(res['ci_lower'])[::-1],
        fill='toself', fillcolor='rgba(168,85,247,0.12)',
        line=dict(color='rgba(0,0,0,0)'), name='95% CI', showlegend=True,
    ), row=1, col=1)
    fig.add_trace(go.Scatter(
        x=res['forecast_dates'], y=res['forecast_values'],
        name='Forecast', line=dict(color='#a855f7', width=2.5, dash='dot'),
        hovertemplate='%{x|%b %d, %Y}<br>Forecast: %{y:,.0f}<extra></extra>',
    ), row=1, col=1)

    # R(t)
    fig.add_hline(y=1, line_dash='dash', line_color='rgba(251,191,36,0.5)',
                  annotation_text='R=1', row=2, col=1)
    fig.add_trace(go.Scatter(
        x=country_data['date'], y=r_num.clip(0, 4),
        name='R(t)', line=dict(color='#fbbf24', width=1.5),
        fill='tozeroy', fillcolor='rgba(251,191,36,0.07)',
        hovertemplate='%{x|%b %d, %Y}<br>R(t): %{y:.2f}<extra></extra>',
    ), row=2, col=1)

    fig.update_layout(**PLOTLY_LAYOUT, height=520,
        title=dict(text=f'<b>Trend Forecast — {country}</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.99))
    fig.update_annotations(font=dict(color='#7b9fc4', size=11))
    return fig


def make_country_comparison(countries=None):
    if not countries:
        countries = ['United States', 'Brazil', 'India', 'United Kingdom', 'Germany']
    sub = df[df['country'].isin(countries)].copy()
    sub['ma7'] = sub.groupby('country')['daily_cases'].transform(
        lambda x: x.rolling(7, min_periods=1).mean()
    )

    fig = go.Figure()
    colors = ['#00e5ff','#a855f7','#00ff9d','#fbbf24','#ff3860',
              '#60a5fa','#f472b6','#fb923c']
    for i, c in enumerate(countries):
        cdf = sub[sub['country'] == c]
        fig.add_trace(go.Scatter(
            x=cdf['date'], y=cdf['ma7'],
            name=c, line=dict(color=colors[i % len(colors)], width=1.8),
            hovertemplate=f'<b>{c}</b><br>%{{x|%b %d}}<br>7-Day MA: %{{y:,.0f}}<extra></extra>',
        ))

    fig.update_layout(**PLOTLY_LAYOUT, height=380,
        title=dict(text='<b>Country Comparison — 7-Day MA Cases</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98))
    return fig


def make_vaccination_progress():
    cs = country_sum.sort_values('vaccination_rate', ascending=True).tail(20)
    fig = go.Figure(go.Bar(
        x=cs['vaccination_rate'] * 100,
        y=cs['country'],
        orientation='h',
        marker=dict(
            color=cs['vaccination_rate'] * 100,
            colorscale=[[0,'#071428'],[0.5,'#064e3b'],[1,'#00ff9d']],
            line=dict(width=0),
        ),
        hovertemplate='<b>%{y}</b><br>Vaccinated: %{x:.1f}%<extra></extra>',
    ))
    fig.update_layout(**PLOTLY_LAYOUT, height=460,
        title=dict(text='<b>Vaccination Progress by Country</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98),
        xaxis_title='Population Vaccinated (%)', margin=dict(l=140, r=16, t=42, b=12),
    )
    return fig


def make_vax_cfr_scatter():
    scatter_data = vax_vs_cfr_scatter(vax_impact)
    r_val = scatter_data.attrs.get('r_value', 0)
    fig = go.Figure()
    fig.add_trace(go.Scatter(
        x=scatter_data['final_vax_rate'],
        y=scatter_data['after_cfr'],
        mode='markers+text',
        text=scatter_data['country'],
        textposition='top center',
        textfont=dict(size=9, color='rgba(123,159,196,0.8)'),
        marker=dict(
            size=12,
            color=scatter_data['cfr_reduction_pct'],
            colorscale=[[0,'#ff3860'],[0.5,'#fbbf24'],[1,'#00ff9d']],
            showscale=True,
            colorbar=dict(
                title='CFR Reduction %',
                tickfont=dict(color='#7b9fc4', size=9),
                bgcolor='rgba(4,13,28,0.8)',
                bordercolor='rgba(0,229,255,0.1)',
            ),
            line=dict(color='rgba(255,255,255,0.15)', width=1),
        ),
        hovertemplate='<b>%{text}</b><br>Vax: %{x:.1f}%<br>CFR: %{y:.3f}%<extra></extra>',
    ))
    # Regression line
    x_range = np.linspace(scatter_data['final_vax_rate'].min(),
                          scatter_data['final_vax_rate'].max(), 100)
    fig.add_trace(go.Scatter(
        x=x_range, y=scatter_data.attrs.get('slope', 0) * x_range + scatter_data.attrs.get('intercept', 0),
        mode='lines', name=f'R = {r_val}',
        line=dict(color='rgba(168,85,247,0.5)', width=1.5, dash='dot'),
    ))
    fig.update_layout(**PLOTLY_LAYOUT, height=430,
        xaxis_title='Vaccination Rate (%)', yaxis_title='Case Fatality Rate (%)',
        title=dict(text=f'<b>Vaccination Rate vs CFR  |  r = {r_val}</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98))
    return fig


def make_vaccination_timeline(countries=None):
    if not countries:
        countries = ['United States','United Kingdom','Germany','Brazil','India']
    sub = df[df['country'].isin(countries)][['date','country','vaccination_rate']].copy()
    sub['vaccination_rate'] *= 100
    colors = ['#00e5ff','#a855f7','#00ff9d','#fbbf24','#ff3860',
              '#60a5fa','#f472b6','#fb923c']
    fig = go.Figure()
    for i, c in enumerate(countries):
        cdf = sub[sub['country'] == c]
        fig.add_trace(go.Scatter(
            x=cdf['date'], y=cdf['vaccination_rate'],
            name=c, line=dict(color=colors[i % len(colors)], width=2),
            hovertemplate=f'<b>{c}</b><br>%{{x|%b %d, %Y}}<br>Vaccinated: %{{y:.1f}}%<extra></extra>',
        ))
    fig.add_hline(y=70, line_dash='dash', line_color='rgba(0,255,157,0.3)',
                  annotation_text='Herd Immunity Target (70%)',
                  annotation_font=dict(color='#00ff9d', size=10))
    fig.update_layout(**PLOTLY_LAYOUT, height=370,
        yaxis=dict(title='Population Vaccinated (%)', range=[0, 100]),
        title=dict(text='<b>Vaccination Timeline</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98))
    return fig


def make_cfr_reduction_bar():
    top = vax_impact.head(15).sort_values('cfr_reduction_pct')
    fig = go.Figure(go.Bar(
        x=top['cfr_reduction_pct'], y=top['country'],
        orientation='h',
        marker=dict(
            color=top['cfr_reduction_pct'],
            colorscale=[[0,'#064e3b'],[1,'#00ff9d']],
            line=dict(width=0),
        ),
        hovertemplate='<b>%{y}</b><br>CFR Reduction: %{x:.1f}%<extra></extra>',
    ))
    fig.update_layout(**PLOTLY_LAYOUT, height=420,
        xaxis_title='CFR Reduction After Vaccination (%)',
        title=dict(text='<b>CFR Reduction Due to Vaccination</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98),
        margin=dict(l=140, r=16, t=42, b=12),
    )
    return fig


def make_age_distribution_seaborn(country='United States'):
    sub = demo_df[demo_df['country'] == country].copy()
    fig, axes = plt.subplots(1, 2, figsize=(12, 5), facecolor='#040d1c')

    ax1, ax2 = axes
    for ax in axes:
        ax.set_facecolor('#071428')
        ax.tick_params(colors='#7b9fc4', labelsize=9)
        for sp in ax.spines.values():
            sp.set_edgecolor((1, 1, 1, 0.06))

    palette = sns.color_palette(['#00e5ff','#ff3860','#a855f7','#00ff9d',
                                  '#fbbf24','#60a5fa','#f472b6','#fb923c','#34d399'])

    # Cases by age
    bars1 = ax1.barh(sub['age_group'], sub['cases'] / 1e3,
                     color=[palette[i % len(palette)] for i in range(len(sub))],
                     edgecolor='none', height=0.65)
    ax1.set_xlabel('Cases (thousands)', color='#7b9fc4', fontsize=10)
    ax1.set_title(f'Cases by Age Group — {country}', color='#f0f6ff',
                  fontsize=11, fontweight='bold', pad=12)
    for bar in bars1:
        ax1.text(bar.get_width() + bar.get_width() * 0.02, bar.get_y() + bar.get_height() / 2,
                 f'{bar.get_width():.0f}k', va='center', ha='left',
                 color='#7b9fc4', fontsize=8)

    # CFR by age
    colors_cfr = ['#00ff9d' if v < 0.01 else '#fbbf24' if v < 0.05 else '#ff3860'
                  for v in sub['cfr']]
    ax2.barh(sub['age_group'], sub['cfr'] * 100,
             color=colors_cfr, edgecolor='none', height=0.65)
    ax2.set_xlabel('Case Fatality Rate (%)', color='#7b9fc4', fontsize=10)
    ax2.set_title('Case Fatality Rate by Age Group', color='#f0f6ff',
                  fontsize=11, fontweight='bold', pad=12)
    for i, v in enumerate(sub['cfr']):
        ax2.text(v * 100 + 0.05, i,
                 f'{v*100:.2f}%', va='center', ha='left',
                 color='#7b9fc4', fontsize=8)

    fig.tight_layout(pad=2.5)
    return fig_to_b64(fig)


def make_correlation_heatmap():
    cols = ['total_cases','total_deaths','vaccination_rate','cases_per_100k','cfr','population']
    corr = country_sum[cols].corr()
    labels = ['Cases','Deaths','Vax Rate','Cases/100k','CFR','Population']

    fig_s, ax = plt.subplots(figsize=(8, 6.5), facecolor='#040d1c')
    ax.set_facecolor('#040d1c')

    mask = np.triu(np.ones_like(corr, dtype=bool))
    cmap = sns.diverging_palette(220, 10, as_cmap=True)
    sns.heatmap(
        corr, mask=mask, cmap=cmap, vmax=1, vmin=-1, center=0,
        annot=True, fmt='.2f', linewidths=0.5,
        linecolor=(1, 1, 1, 0.05),
        ax=ax,
        cbar_kws={'shrink': 0.75,
                  'label': 'Pearson r',
                  'format': '%.1f'},
        annot_kws={'size': 9, 'color': '#f0f6ff'},
        xticklabels=labels, yticklabels=labels,
    )
    ax.set_title('Feature Correlation Matrix', color='#f0f6ff',
                 fontsize=12, fontweight='bold', pad=14)
    ax.tick_params(colors='#7b9fc4', labelsize=9)
    ax.collections[0].colorbar.ax.tick_params(colors='#7b9fc4', labelsize=8)
    ax.collections[0].colorbar.set_label('Pearson r', color='#7b9fc4', fontsize=9)
    for sp in ax.spines.values():
        sp.set_edgecolor((1, 1, 1, 0.06))

    fig_s.tight_layout(pad=2)
    return fig_to_b64(fig_s)


def make_gender_breakdown(country='United States'):
    sub = demo_df[demo_df['country'] == country].copy()
    fig = go.Figure()
    fig.add_trace(go.Bar(
        name='Male', x=sub['age_group'], y=sub['male_cases'] / 1e3,
        marker_color='#60a5fa', hovertemplate='%{x}<br>Male: %{y:.0f}k<extra></extra>',
    ))
    fig.add_trace(go.Bar(
        name='Female', x=sub['age_group'], y=sub['female_cases'] / 1e3,
        marker_color='#f472b6', hovertemplate='%{x}<br>Female: %{y:.0f}k<extra></extra>',
    ))
    fig.update_layout(**PLOTLY_LAYOUT, barmode='group', height=340,
        xaxis_title='Age Group', yaxis_title='Cases (thousands)',
        title=dict(text=f'<b>Gender Breakdown — {country}</b>',
                   font=dict(family='Space Grotesk', size=15, color='#f0f6ff'), x=0.01, y=0.98))
    return fig


# ── 5. Pre-compute static charts ──────────────────────────────────
CORR_IMG = make_correlation_heatmap()


# ── 6. App Init ───────────────────────────────────────────────────
app = dash.Dash(
    __name__,
    external_stylesheets=[dbc.themes.BOOTSTRAP],
    suppress_callback_exceptions=True,
    meta_tags=[{'name': 'viewport', 'content': 'width=device-width, initial-scale=1'}],
    title='CovidWatch Analytics',
)
server = app.server


# ── 7. KPI Cards ──────────────────────────────────────────────────
def kpi_cards():
    latest = global_df.iloc[-1]
    prev   = global_df.iloc[-8]

    def fmt(n):
        if n >= 1e9: return f'{n/1e9:.2f}B'
        if n >= 1e6: return f'{n/1e6:.1f}M'
        if n >= 1e3: return f'{n/1e3:.0f}K'
        return str(int(n))

    def delta(now, old, reverse=False):
        pct = (now - old) / max(abs(old), 1) * 100
        direction = 'up' if (pct > 0) != reverse else 'down'
        arrow = '↑' if pct > 0 else '↓'
        return html.Span([arrow, f' {abs(pct):.1f}% vs last week'],
                         className=f'kpi-delta {direction}')

    cards = [
        ('🌐', 'Total Confirmed', fmt(latest['total_cases']),
         'cyan', 'cyan-accent', delta(latest['total_cases'], prev['total_cases'])),
        ('💀', 'Total Deaths', fmt(latest['total_deaths']),
         'red', 'red-accent', delta(latest['total_deaths'], prev['total_deaths'])),
        ('💚', 'Recovered', fmt(latest['total_recoveries']),
         'green', 'green-accent', delta(latest['total_recoveries'], prev['total_recoveries'], reverse=True)),
        ('💉', 'Global Vax Rate', f'{latest["vaccination_rate"]*100:.1f}%',
         'amber', 'amber-accent', delta(latest['vaccination_rate'], prev['vaccination_rate'], reverse=True)),
    ]
    items = []
    for icon, label, val, color, accent, d in cards:
        items.append(
            html.Div([
                html.Div(icon, className=f'kpi-icon {color}'),
                html.Div(label, className='kpi-label'),
                html.Div(val,   className=f'kpi-value {color}'),
                d,
            ], className=f'glass-card kpi-card {accent}')
        )
    return html.Div(items, className='kpi-grid')


# ── 8. Layout Sections ────────────────────────────────────────────

def tab_overview():
    return html.Div([
        kpi_cards(),
        html.Div([
            # Choropleth
            html.Div([
                html.Div([
                    html.Div('World Map', className='section-title'),
                    dcc.Dropdown(
                        id='map-metric',
                        options=[
                            {'label': '🌐 Total Cases',       'value': 'total_cases'},
                            {'label': '💀 Total Deaths',      'value': 'total_deaths'},
                            {'label': '💉 Vaccination Rate',  'value': 'vaccination_rate'},
                            {'label': '📊 Cases per 100k',    'value': 'cases_per_100k'},
                            {'label': '☠️ Case Fatality Rate','value': 'cfr'},
                        ],
                        value='total_cases', clearable=False,
                        style={'width': '220px'},
                    ),
                ], className='section-header'),
                dcc.Graph(id='world-map', config={'displayModeBar': False},
                          figure=make_world_choropleth()),
            ], className='glass-card chart-card'),
        ], style={'marginBottom': '20px'}),

        html.Div([
            html.Div([
                html.Div([
                    html.Div('Global Daily Trend', className='section-title'),
                    dcc.RadioItems(
                        id='ma-selector',
                        options=[{'label': f' {d}-Day MA', 'value': d}
                                 for d in ['7','14','30']],
                        value='7', inline=True,
                        className='d-flex gap-12',
                        inputStyle={'marginRight': '4px'},
                        labelStyle={'fontSize': '0.82rem', 'color': '#7b9fc4',
                                    'cursor': 'pointer'},
                    ),
                ], className='section-header'),
                dcc.Graph(id='global-trend', config={'displayModeBar': 'hover'},
                          figure=make_global_trend()),
            ], className='glass-card chart-card'),

            html.Div([
                html.Div([
                    html.Div('Top Countries', className='section-title'),
                    dcc.Dropdown(
                        id='top-metric',
                        options=[
                            {'label': 'Cases',           'value': 'total_cases'},
                            {'label': 'Deaths',          'value': 'total_deaths'},
                            {'label': 'Cases / 100k',    'value': 'cases_per_100k'},
                            {'label': 'Vaccination %',   'value': 'vaccination_rate'},
                        ],
                        value='total_cases', clearable=False, style={'width': '160px'},
                    ),
                ], className='section-header'),
                dcc.Graph(id='top-countries', config={'displayModeBar': False},
                          figure=make_top_countries()),
            ], className='glass-card chart-card'),
        ], className='grid-2'),
    ])


def tab_trends():
    return html.Div([
        html.Div([
            html.Div([
                html.Div('Country', className='section-title'),
                dcc.Dropdown(
                    id='forecast-country',
                    options=[{'label': c, 'value': c} for c in country_list],
                    value='United States', clearable=False,
                ),
            ], className='glass-card chart-card', style={'marginBottom': '20px'}),

            html.Div([
                dcc.Graph(id='forecast-chart', config={'displayModeBar': 'hover'},
                          figure=make_forecast_chart()),
            ], className='glass-card chart-card'),
        ], style={'marginBottom': '20px'}),

        html.Div([
            html.Div([
                html.Div([
                    html.Div('Country Comparison', className='section-title'),
                    html.Span('7-Day MA', className='section-badge'),
                ], className='section-header'),
                dcc.Dropdown(
                    id='compare-countries',
                    options=[{'label': c, 'value': c} for c in country_list],
                    value=['United States','Brazil','India','United Kingdom','Germany'],
                    multi=True, clearable=False,
                    style={'marginBottom': '12px'},
                ),
                dcc.Graph(id='country-comparison', config={'displayModeBar': 'hover'},
                          figure=make_country_comparison()),
            ], className='glass-card chart-card'),
        ]),
    ])


def tab_vaccination():
    return html.Div([
        html.Div([
            html.Div([
                dcc.Graph(id='vax-progress', config={'displayModeBar': False},
                          figure=make_vaccination_progress()),
            ], className='glass-card chart-card'),
            html.Div([
                dcc.Graph(id='vax-cfr-scatter', config={'displayModeBar': False},
                          figure=make_vax_cfr_scatter()),
            ], className='glass-card chart-card'),
        ], className='grid-2', style={'marginBottom': '20px'}),

        html.Div([
            html.Div([
                html.Div([
                    html.Div('Vaccination Timeline', className='section-title'),
                    dcc.Dropdown(
                        id='vax-timeline-countries',
                        options=[{'label': c, 'value': c} for c in country_list],
                        value=['United States','United Kingdom','Germany','Brazil','India'],
                        multi=True, clearable=False, style={'width': '500px'},
                    ),
                ], className='section-header'),
                dcc.Graph(id='vax-timeline', config={'displayModeBar': 'hover'},
                          figure=make_vaccination_timeline()),
            ], className='glass-card chart-card'),
            html.Div([
                dcc.Graph(id='cfr-reduction', config={'displayModeBar': False},
                          figure=make_cfr_reduction_bar()),
            ], className='glass-card chart-card'),
        ], className='grid-2'),
    ])


def tab_geospatial():
    return html.Div([
        html.Div([
            html.Div([
                html.Div([
                    html.Div('Interactive Bubble Map', className='section-title'),
                    html.Span('Circle radius ∝ log(cases)', className='section-badge'),
                ], className='section-header'),
                html.Div(
                    html.Iframe(
                        srcDoc=FOLIUM_BUBBLE, height='520',
                        style={'width': '100%', 'border': 'none'},
                    ),
                    className='map-container',
                ),
            ], className='glass-card chart-card'),
        ], style={'marginBottom': '20px'}),

        html.Div([
            html.Div([
                html.Div([
                    html.Div('Density Heatmap', className='section-title'),
                    html.Span('Log-scaled daily cases', className='section-badge'),
                ], className='section-header'),
                html.Div(
                    html.Iframe(
                        srcDoc=FOLIUM_HEAT, height='460',
                        style={'width': '100%', 'border': 'none'},
                    ),
                    className='map-container',
                ),
            ], className='glass-card chart-card'),

            html.Div([
                html.Div([
                    html.Div('Country Statistics', className='section-title'),
                ], className='section-header'),
                html.Div([
                    html.Table([
                        html.Thead(html.Tr([
                            html.Th('Country'),
                            html.Th('Cases'),
                            html.Th('Deaths'),
                            html.Th('Vax %'),
                            html.Th('CFR %'),
                        ]), className=''),
                        html.Tbody([
                            html.Tr([
                                html.Td(row['country']),
                                html.Td(f"{int(row['total_cases']):,}", className='highlight'),
                                html.Td(f"{int(row['total_deaths']):,}",
                                        style={'color': '#ff3860'}),
                                html.Td(f"{row['vaccination_rate']*100:.1f}%",
                                        style={'color': '#00ff9d'}),
                                html.Td(f"{row['cfr']*100:.2f}%",
                                        style={'color': '#fbbf24'}),
                            ]) for _, row in country_sum.sort_values(
                                'total_cases', ascending=False).head(20).iterrows()
                        ]),
                    ], className='data-table'),
                ], className='scroll-panel'),
            ], className='glass-card chart-card'),
        ], className='grid-1-2'),
    ])


def tab_demographics():
    return html.Div([
        html.Div([
            html.Div([
                html.Div([
                    html.Div('Age Distribution', className='section-title'),
                    dcc.Dropdown(
                        id='demo-country',
                        options=[{'label': c, 'value': c}
                                 for c in demo_df['country'].unique()],
                        value='United States', clearable=False, style={'width': '200px'},
                    ),
                ], className='section-header'),
                html.Div(id='age-dist-img', className='seaborn-img-wrapper',
                         children=html.Img(
                             src=make_age_distribution_seaborn(),
                             style={'width': '100%'},
                         )),
            ], className='glass-card chart-card'),
        ], style={'marginBottom': '20px'}),

        html.Div([
            html.Div([
                dcc.Graph(id='gender-chart', config={'displayModeBar': False},
                          figure=make_gender_breakdown()),
            ], className='glass-card chart-card'),

            html.Div([
                html.Div([
                    html.Div('Feature Correlation Matrix', className='section-title'),
                ], className='section-header'),
                html.Div(
                    html.Img(src=CORR_IMG, style={'width': '100%', 'borderRadius': '8px'}),
                    className='seaborn-img-wrapper',
                ),
            ], className='glass-card chart-card'),
        ], className='grid-2'),
    ])


# ── 9. Sidebar ────────────────────────────────────────────────────
sidebar = html.Div([
    html.Div([
        html.Div('Filters', className='sidebar-section-title'),
        html.Div('Date Range', className='control-label'),
        dcc.DatePickerRange(
            id='date-range',
            min_date_allowed='2020-01-01',
            max_date_allowed='2023-12-31',
            start_date='2020-01-01',
            end_date='2023-12-31',
            display_format='MMM D, YYYY',
            style={'width': '100%'},
        ),
    ]),
    html.Div([
        html.Div('Continent', className='sidebar-section-title'),
        dcc.Checklist(
            id='continent-filter',
            options=[
                {'label': ' Americas',  'value': 'americas'},
                {'label': ' Europe',    'value': 'europe'},
                {'label': ' Asia',      'value': 'asia'},
                {'label': ' Africa',    'value': 'africa'},
                {'label': ' Oceania',   'value': 'oceania'},
            ],
            value=['americas','europe','asia','africa','oceania'],
            labelStyle={'display': 'block', 'padding': '4px 0'},
        ),
    ]),
    html.Div(className='divider'),
    html.Div([
        html.Div('Dataset', className='sidebar-section-title'),
        html.Div([
            html.Div('30', className='kpi-value cyan text-mono', style={'fontSize':'1.3rem'}),
            html.Div('Countries', className='kpi-label'),
        ], className='mb-16'),
        html.Div([
            html.Div('1,461', className='kpi-value green text-mono', style={'fontSize':'1.3rem'}),
            html.Div('Days (2020–2023)', className='kpi-label'),
        ], className='mb-16'),
        html.Div([
            html.Div(f"{len(df):,}", className='kpi-value amber text-mono', style={'fontSize':'1.1rem'}),
            html.Div('Total Records', className='kpi-label'),
        ]),
    ]),
    html.Div(className='divider'),
    html.Div([
        html.Div('Stack', className='sidebar-section-title'),
        html.Div([
            html.Span('Pandas', className='footer-tag pandas'),
            html.Span('Plotly', className='footer-tag plotly'),
            html.Span('Folium', className='footer-tag folium'),
            html.Span('Seaborn', className='footer-tag seaborn'),
        ], className='d-flex flex-wrap gap-8'),
    ]),
], className='sidebar')


# ── 10. Full App Layout ────────────────────────────────────────────
app.layout = html.Div([

    # Particle canvas (behind everything)
    html.Canvas(id='particle-canvas', style={
        'position': 'fixed', 'top': 0, 'left': 0,
        'width': '100%', 'height': '100%',
        'zIndex': -1, 'pointerEvents': 'none',
    }),

    # ── Header ────
    html.Header([
        html.Div([
            html.Div('🦠', className='logo-icon'),
            html.Div([
                html.Div('CovidWatch Analytics', className='logo-text'),
                html.Div('Global Pandemic Intelligence Platform', className='logo-sub'),
            ]),
        ], className='header-logo'),
        html.Div([
            html.Span(className='live-dot'),
            html.Span('LIVE DATA  ·  2020–2023'),
        ], className='header-badge'),
    ], className='app-header'),

    # ── Tab Navigation ────
    html.Div([
        dcc.Tabs(
            id='main-tabs',
            value='overview',
            className='custom-tabs',
            children=[
                dcc.Tab(label='🌍  Overview',       value='overview'),
                dcc.Tab(label='📈  Trends',          value='trends'),
                dcc.Tab(label='💉  Vaccination',     value='vaccination'),
                dcc.Tab(label='🗺️  Geospatial',      value='geospatial'),
                dcc.Tab(label='👥  Demographics',    value='demographics'),
            ],
        ),
    ], className='tab-nav-wrapper'),

    # ── Body ────
    html.Div([
        sidebar,
        html.Div(id='tab-content', className='content-area'),
    ], className='main-layout'),

    # ── Footer ────
    html.Footer([
        html.Div('CovidWatch Analytics · Synthetic Educational Dataset · 2020–2023',
                 className='footer-text'),
        html.Div([
            html.Span('Pandas',  className='footer-tag pandas'),
            html.Span('Plotly',  className='footer-tag plotly'),
            html.Span('Folium',  className='footer-tag folium'),
            html.Span('Seaborn', className='footer-tag seaborn'),
            html.Span('Dash',    className='footer-tag', style={
                'background':'rgba(255,255,255,0.06)','color':'#94a3b8'}),
        ], className='footer-tags'),
    ], className='app-footer'),

], id='app-container')


# ── 11. Callbacks ─────────────────────────────────────────────────

@app.callback(Output('tab-content', 'children'),
              Input('main-tabs', 'value'))
def render_tab(tab):
    if tab == 'overview':    return tab_overview()
    if tab == 'trends':      return tab_trends()
    if tab == 'vaccination': return tab_vaccination()
    if tab == 'geospatial':  return tab_geospatial()
    if tab == 'demographics':return tab_demographics()
    return tab_overview()


@app.callback(Output('world-map', 'figure'),
              Input('map-metric', 'value'),
              prevent_initial_call=True)
def update_world_map(metric):
    return make_world_choropleth(metric)


@app.callback(Output('global-trend', 'figure'),
              Input('ma-selector', 'value'),
              Input('date-range', 'start_date'),
              Input('date-range', 'end_date'),
              prevent_initial_call=True)
def update_global_trend(ma, start_date, end_date):
    return make_global_trend(ma, start_date, end_date)


@app.callback(Output('top-countries', 'figure'),
              Input('top-metric', 'value'),
              Input('date-range', 'start_date'),
              Input('date-range', 'end_date'),
              prevent_initial_call=True)
def update_top_countries(metric, start_date, end_date):
    return make_top_countries(metric=metric, start_date=start_date, end_date=end_date)


@app.callback(Output('forecast-chart', 'figure'),
              Input('forecast-country', 'value'),
              prevent_initial_call=True)
def update_forecast(country):
    return make_forecast_chart(country)


@app.callback(Output('country-comparison', 'figure'),
              Input('compare-countries', 'value'),
              prevent_initial_call=True)
def update_comparison(countries):
    return make_country_comparison(countries)


@app.callback(Output('vax-timeline', 'figure'),
              Input('vax-timeline-countries', 'value'),
              prevent_initial_call=True)
def update_vax_timeline(countries):
    return make_vaccination_timeline(countries)


@app.callback(
    [Output('age-dist-img', 'children'),
     Output('gender-chart',  'figure')],
    Input('demo-country', 'value'),
    prevent_initial_call=True,
)
def update_demographics(country):
    img = html.Img(src=make_age_distribution_seaborn(country),
                   style={'width': '100%'})
    return img, make_gender_breakdown(country)


# ── 12. Run ───────────────────────────────────────────────────────
if __name__ == '__main__':
    app.run(debug=False, host='0.0.0.0', port=8060)
