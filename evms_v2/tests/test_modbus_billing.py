import sqlite3
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path
from unittest.mock import AsyncMock, patch

from evms import no_ocpp
from evms.modbus_settlement import ManualReconciliationRequired, ModbusSettlementJournal, ModbusStop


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

    async def test_card_held_during_restart_needs_a_new_tap(self):
        charger = self.charger
        charger.card = 'ABCDEF01'
        charger.meter = {'switch': False}
        with patch.object(no_ocpp.my_sql, 'link_and_exec', AsyncMock(return_value=[])) as lookup:
            await charger.control_loop()
            await charger.control_loop()
            lookup.assert_not_called()
            charger.card = '00000000'
            await charger.control_loop()
            charger.card = 'ABCDEF01'
            await charger.control_loop()
            lookup.assert_awaited_once()

    async def test_journal_write_error_retains_stop_sample_and_defers_settlement(self):
        charger = self.charger
        self._start('time:4')
        charger.switch = True
        charger.t_start['transaction_id'] = 1901
        charger.user_info['Account'] = 'qa-member'
        self._sample(11)
        charger.meter['total_energy'] = 11.5
        stop = ModbusStop('QA-MODBUS', 1901, 'qa-member', 190, 1.5, 4.8)
        with (patch.object(no_ocpp.stop_journal, 'record', side_effect=[sqlite3.OperationalError('test'), stop]) as record,
              patch.object(no_ocpp.stop_journal, 'settle', AsyncMock()) as settle):
            with patch.object(no_ocpp, 'get_utc_timestamp', return_value=190), self.assertRaises(sqlite3.Error):
                await charger.stop_transaction()
            self.assertFalse(charger.switch)
            settle.assert_not_called()
            charger.meter['total_energy'] = 20
            with patch.object(no_ocpp, 'get_utc_timestamp', return_value=500):
                await charger.control_loop()
            first, second = [call.args[0] for call in record.call_args_list]
            self.assertEqual(first, second)
            self.assertEqual((second.stop_time, second.energy), (190, 1.5))
            self.assertAlmostEqual(second.fee, 4.8)
            settle.assert_awaited_once_with(stop)


class ModbusSettlementJournalTest(unittest.IsolatedAsyncioTestCase):
    def test_first_sample_survives_reopen_and_duplicate_record(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'modbus_settlement.sqlite3'
            path.touch()  # Service exited during the first initialization.
            journal = ModbusSettlementJournal(path)
            self.assertFalse(journal.has_pending('QA-MODBUS'))
            stop = ModbusStop('QA-MODBUS', 1901, 'qa-member', 190, 1.5, 4.8)
            self.assertEqual(journal.record(stop), stop)
            reopened = ModbusSettlementJournal(path)
            self.assertEqual(reopened.record(replace(stop, energy=6, fee=9, stop_time=200)), stop)
            self.assertEqual(reopened.pending(), [stop])
            self.assertTrue(reopened.has_pending('QA-MODBUS'))
            self.assertFalse(reopened.has_pending('QA-OTHER'))

    async def test_manual_review_preserves_snapshot_and_blocks_automatic_debit(self):
        with tempfile.TemporaryDirectory() as directory:
            journal = ModbusSettlementJournal(Path(directory) / 'modbus_settlement.sqlite3')
            stop = ModbusStop('QA-MODBUS', 1901, 'qa-member', 190, 1.5, 4.8)
            journal.record(stop)
            journal.mark_review(stop.charger_id, stop.transaction_id, 'settlement_conflict')
            with (patch('evms.modbus_settlement.settle_transaction', new_callable=AsyncMock) as settle,
                  patch('evms.modbus_settlement.transaction_is_settled', new_callable=AsyncMock) as settled):
                settled.return_value = False
                with self.assertRaises(ManualReconciliationRequired):
                    await journal.settle(stop)
                settled.return_value = True
                await journal.settle(stop)
            settle.assert_not_called()
            self.assertEqual(journal.pending(), [stop])
            self.assertFalse(journal.has_pending(stop.charger_id))
