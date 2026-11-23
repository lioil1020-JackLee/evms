import copy
import unittest
from datetime import datetime

from evms.charger_handler.tariff import get_tou_rate
from evms.settings import DEFAULT_TOU


class TariffTest(unittest.TestCase):
    def test_summer_dates_are_inclusive(self):
        profile = copy.deepcopy(DEFAULT_TOU)
        profile['summer_date'] = {'start': 615, 'end': 616}
        for day, expected in [(14, ('off_peak', 1.58)), (15, ('peak', 5.8)),
                              (16, ('peak', 5.8)), (17, ('sub_peak', 3.4))]:
            with self.subTest(day=day):
                self.assertEqual(get_tou_rate(profile, datetime(2026, 6, day, 17)), expected)

    def test_period_boundary_is_end_exclusive(self):
        self.assertEqual(get_tou_rate(DEFAULT_TOU, datetime(2026, 7, 15, 15, 59)), ('sub_peak', 3.63))
        self.assertEqual(get_tou_rate(DEFAULT_TOU, datetime(2026, 7, 15, 16)), ('peak', 5.8))

    def test_saturday_sunday_and_holiday_rates(self):
        for local_time, expected in [
            (datetime(2026, 7, 18, 17), ('sub_peak', 1.78)),
            (datetime(2026, 7, 19, 17), ('off_peak', 1.58)),
            (datetime(2026, 6, 19, 17), ('off_peak', 1.58)),
        ]:
            with self.subTest(local_time=local_time):
                self.assertEqual(get_tou_rate(DEFAULT_TOU, local_time), expected)

    def test_summer_range_can_cross_year_boundary(self):
        profile = copy.deepcopy(DEFAULT_TOU)
        profile['summer_date'] = {'start': 1101, 'end': 215}
        for date, expected in [
            (datetime(2025, 12, 15, 17), ('peak', 5.8)),
            (datetime(2026, 1, 12, 17), ('peak', 5.8)),
            (datetime(2026, 3, 16, 17), ('sub_peak', 3.4)),
        ]:
            with self.subTest(date=date):
                self.assertEqual(get_tou_rate(profile, date), expected)
