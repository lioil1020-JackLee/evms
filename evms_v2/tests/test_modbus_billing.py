import unittest
from unittest.mock import AsyncMock, patch

from evms import no_ocpp


class ModbusBillingTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        with patch.object(no_ocpp, 'AsyncModbusTcpClient'):
            self.charger = no_ocpp.no_ocpp('127.0.0.1', 502, 'QA-MODBUS', 7000, 'Test', 901, 'power:4', 0)
        self.enterContext(patch.object(self.charger, '_write_samples'))

    def _start(self, mode, fee=0):
        self.charger.t_start = {'start_time': 100, 'meter_start': 10, 'mode': mode}
        self.charger.t_info = {'meter_value': 10, 'charge_fee': fee}
        self.charger.user_info = {'PricingRate': 0.8}

    def _sample(self, meter):
        self.charger.meter = {'total_energy': meter, 'power': 7}
        with patch.object(no_ocpp, 'get_utc_timestamp', return_value=190):
            return self.charger.log_t_info()

    def test_fixed_price_does_not_rebill_regressed_or_repeated_readings(self):
        self._start('power:4')
        self.assertEqual(self._sample(11), 1.0)
        with self.assertLogs('noOCPP', level='WARNING'):
            self.assertEqual(self._sample(10.5), 0)
        self.assertEqual(self._sample(11), 0)
        self.assertEqual(self._sample(11.5), 0.5)
        self.assertEqual(self.charger.t_info['charged_energy'], 1.5)
        self.assertAlmostEqual(self.charger.t_info['charge_fee'], 4.8)

    def test_time_and_once_track_total_energy_with_original_fee_rules(self):
        for mode, initial_fee in [('time:4', 0), ('once:6', 4.8)]:
            with self.subTest(mode=mode):
                self._start(mode, initial_fee)
                self._sample(11)
                self._sample(11.5)
                self.assertEqual(self.charger.t_info['charged_energy'], 1.5)
                self.assertAlmostEqual(self.charger.t_info['charge_fee'], 4.8)

    async def test_low_power_uses_consecutive_sample_increments(self):
        charger = self.charger
        self._start('power:4')
        with patch.object(charger, 'stop_transaction', AsyncMock()) as stop:
            for reading in (11, 11, 11, 11.3, 11.3, 11.3):
                charger.charge_timer = 6
                charger.meter = {'total_energy': reading, 'power': 7}
                await charger.during_transaction()
            stop.assert_not_called()
            charger.charge_timer = 6
            await charger.during_transaction()
            stop.assert_awaited_once()

    async def test_held_card_does_not_stop_then_reopen_a_transaction(self):
        charger = self.charger
        charger.card = 'ABCDEF01'
        charger.meter = {'switch': False}
        charger._last_card = charger.card
        with patch.object(charger, 'stop_transaction', AsyncMock()) as stop:
            charger.user_info = {'CardId': charger.card}
            charger.t_start = {'transaction_id': 1901}
            await charger.control_loop()
            stop.assert_not_called()
            charger.card = '00000000'
            await charger.control_loop()
            charger.card = 'ABCDEF01'
            await charger.control_loop()
            stop.assert_awaited_once()
        charger.t_start = {}
        with patch.object(no_ocpp.my_sql, 'link_and_exec', AsyncMock()) as lookup:
            await charger.control_loop()
            lookup.assert_not_called()
