import numpy as np
import pandas as pd


def _holt_winters_forecast(series: pd.Series, periods: int = 30):
    """Triple exponential smoothing (additive) with weekly seasonality."""
    try:
        from statsmodels.tsa.holtwinters import ExponentialSmoothing
        model = ExponentialSmoothing(
            series, trend='add', seasonal='add', seasonal_periods=7,
            initialization_method='estimated',
        )
        fit = model.fit(optimized=True, remove_bias=True)
        forecast = fit.forecast(periods)
        residuals = fit.resid
        sigma = residuals.std()
        ci_upper = forecast + 1.64 * sigma
        ci_lower = (forecast - 1.64 * sigma).clip(lower=0)
        return forecast, ci_lower, ci_upper
    except Exception:
        return _simple_ema_forecast(series, periods)


def _simple_ema_forecast(series: pd.Series, periods: int):
    """Fallback: double EMA trend + 90-day seasonal average as additive."""
    alpha, beta = 0.25, 0.08
    level = float(series.iloc[0])
    trend = 0.0
    for v in series:
        prev_level = level
        level = alpha * v + (1 - alpha) * (level + trend)
        trend = beta * (level - prev_level) + (1 - beta) * trend

    forecast_vals = [max(level + (i + 1) * trend, 0) for i in range(periods)]
    forecast = pd.Series(forecast_vals)
    sigma = series.diff().dropna().std() * np.sqrt(np.arange(1, periods + 1))
    ci_upper = forecast + 1.64 * sigma
    ci_lower = (forecast - 1.64 * sigma).clip(lower=0)
    return forecast, ci_lower, ci_upper


def forecast_series(df_country: pd.DataFrame, column: str = 'daily_cases',
                    train_days: int = 120, forecast_days: int = 30):
    """
    Returns a dict with:
      - historical:  DataFrame with 'date' and column
      - forecast_dates
      - forecast_values
      - ci_lower, ci_upper
    """
    series = df_country[column].clip(lower=0).astype(float)
    last_date = df_country['date'].max()

    train = series.iloc[-train_days:]
    train_smooth = train.rolling(7, min_periods=1).mean()

    forecast, ci_low, ci_high = _holt_winters_forecast(train_smooth, forecast_days)

    future_dates = pd.date_range(last_date + pd.Timedelta(days=1), periods=forecast_days)

    return {
        'historical_dates':  df_country['date'].values,
        'historical_values': series.values,
        'ma7':               series.rolling(7, min_periods=1).mean().values,
        'forecast_dates':    future_dates,
        'forecast_values':   forecast.values,
        'ci_lower':          ci_low.values,
        'ci_upper':          ci_high.values,
    }


def compute_r_number(daily_cases: pd.Series, window: int = 7) -> pd.Series:
    """Approximate reproduction number R via growth rate ratio over serial interval."""
    serial_interval = 5
    smoothed = daily_cases.rolling(window, min_periods=1).mean().clip(lower=0.1)
    r = smoothed / smoothed.shift(serial_interval).clip(lower=0.1)
    return r.clip(0, 6)
