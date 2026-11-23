from datetime import datetime

from . import tou_holidays


def get_tou_rate(profile: dict, local_time: datetime) -> tuple[str, float]:
    """Select the rate for a Taiwan-local timestamp and the given TOU profile."""
    date = local_time.month * 100 + local_time.day
    time = local_time.hour * 100 + local_time.minute
    summer_start = profile['summer_date']['start']
    summer_end = profile['summer_date']['end']
    if summer_start <= summer_end:
        is_summer = summer_start <= date <= summer_end
    else:
        is_summer = date >= summer_start or date <= summer_end
    season = profile['data']['summer' if is_summer else 'non_summer']

    weekday = local_time.weekday()
    if weekday == 6 or date in tou_holidays.get(local_time.year):
        rate = season['sunday'][0]
        return rate['name'], rate['price']

    rate_name, price = '', 0
    periods = season['saturday' if weekday == 5 else 'normal_day']
    for period in periods:
        if period['start'] <= time < period['end']:
            rate_name, price = period['name'], period['price']
    return rate_name, price
