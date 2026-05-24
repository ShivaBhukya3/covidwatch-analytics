import numpy as np
import folium
from folium.plugins import HeatMap, MarkerCluster
import pandas as pd


def _cases_color(cases_per_100k: float) -> str:
    if cases_per_100k > 20_000:  return '#ff1744'
    if cases_per_100k > 12_000:  return '#ff6d00'
    if cases_per_100k > 6_000:   return '#ffd600'
    if cases_per_100k > 2_000:   return '#00e676'
    return '#00b0ff'


def create_bubble_map(country_summary: pd.DataFrame) -> str:
    """Folium dark bubble map – circle size ~ total cases, color ~ cases/100k."""
    m = folium.Map(
        location=[20, 10],
        zoom_start=2,
        tiles='CartoDB dark_matter',
        prefer_canvas=True,
    )

    for _, row in country_summary.iterrows():
        radius = np.clip(np.log1p(row['total_cases']) * 1.8, 4, 40)
        color  = _cases_color(row['cases_per_100k'])

        popup_html = f"""
        <div style="font-family:Inter,sans-serif;background:#0f172a;color:#e2e8f0;
                    padding:12px 16px;border-radius:8px;min-width:200px;
                    border:1px solid rgba(0,229,255,0.25);">
          <b style="color:#00e5ff;font-size:14px;">{row['country']}</b><br>
          <hr style="border-color:rgba(255,255,255,0.1);margin:6px 0">
          <span style="color:#94a3b8;">Total Cases:</span>
          <b style="color:#f8fafc;">{int(row['total_cases']):,}</b><br>
          <span style="color:#94a3b8;">Total Deaths:</span>
          <b style="color:#f43f5e;">{int(row['total_deaths']):,}</b><br>
          <span style="color:#94a3b8;">CFR:</span>
          <b style="color:#f59e0b;">{row['cfr']*100:.2f}%</b><br>
          <span style="color:#94a3b8;">Vaccinated:</span>
          <b style="color:#10b981;">{row['vaccination_rate']*100:.1f}%</b>
        </div>
        """

        folium.CircleMarker(
            location=[row['lat'], row['lon']],
            radius=radius,
            color=color,
            weight=1.5,
            fill=True,
            fill_color=color,
            fill_opacity=0.65,
            popup=folium.Popup(popup_html, max_width=260),
            tooltip=f"{row['country']}: {int(row['total_cases']):,} cases",
        ).add_to(m)

    return m._repr_html_()


def create_heatmap(df: pd.DataFrame, date_str: str | None = None) -> str:
    """Folium heatmap of daily new cases at a given date (or latest)."""
    if date_str:
        snap = df[df['date'] == pd.Timestamp(date_str)]
    else:
        snap = df[df['date'] == df['date'].max()]

    heat_data = [
        [row['lat'], row['lon'], np.log1p(row['daily_cases'])]
        for _, row in snap.iterrows()
        if row['daily_cases'] > 0
    ]

    m = folium.Map(location=[20, 10], zoom_start=2, tiles='CartoDB dark_matter')
    HeatMap(
        heat_data,
        radius=35,
        blur=25,
        max_zoom=6,
        gradient={0.2: '#00b0ff', 0.5: '#ffd600', 0.8: '#ff6d00', 1.0: '#ff1744'},
    ).add_to(m)

    return m._repr_html_()


def create_cluster_map(country_summary: pd.DataFrame) -> str:
    """Folium marker cluster map."""
    m = folium.Map(location=[20, 10], zoom_start=2, tiles='CartoDB dark_matter')
    cluster = MarkerCluster().add_to(m)

    for _, row in country_summary.iterrows():
        folium.Marker(
            location=[row['lat'], row['lon']],
            popup=folium.Popup(
                f"<b>{row['country']}</b><br>Cases: {int(row['total_cases']):,}", max_width=200
            ),
            icon=folium.Icon(color='red', icon='info-sign'),
        ).add_to(cluster)

    return m._repr_html_()
