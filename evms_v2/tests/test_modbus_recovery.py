import json
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

from evms.modbus_recovery import STOP_EVENT, RecoveryEvidenceError, recover_stop
from evms.transactions import OpenModbusTransaction


class ModbusRecoveryTest(unittest.TestCase):
    def setUp(self):
        self.directory = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.transaction = OpenModbusTransaction('QA-MODBUS', 1901, 'qa-member', 'AB123456', 100, 'power:tou', 1)
        self.path = self.directory / '1901_QA-MODBUS.log'
        self.header = {
            'charger_id': 'QA-MODBUS', 'transaction_id': 1901, 'connector_id': 0,
            'start_time': 100, 'meter_start': 10, 'mode': 'power:tou',
            'current_user': {'account': 'qa-member', 'id_tag': 'AB123456', 'pricing_rate': 0.8},
        }
        self.first = self.sample(100, 10, 0, 0)
        self.interval = self.sample(130, 11, 1, 2.904, tou_price=3.63, tou_name='sub_peak')
        self.final = self.sample(190, 11.5, 1.5, 5.224, tou_price=5.8, tou_name='peak', event=STOP_EVENT)

    @staticmethod
    def sample(time, meter, energy, fee, **fields):
        return {'record_time': time, 'last_update': time, 'elpsed_time': time - 100,
                'meter_value': meter, 'charged_energy': energy, 'charge_fee': fee,
                'tou_price': 0, 'tou_name': 'N/A', **fields}

    def write(self, *records, tail=''):
        self.path.write_text(''.join(json.dumps(record) + '\n' for record in records) + tail, encoding='utf-8')

    def test_validates_tou_totals_and_returns_original_final_values(self):
        self.write(self.header, self.first, self.interval, self.final)
        stop = recover_stop(self.directory, self.transaction)
        self.assertEqual((stop.stop_time, stop.energy, stop.fee), (190, 1.5, 5.224))

    def test_fixed_time_and_per_session_fees(self):
        for mode, initial_fee, sample_fee, final_fee in [
            ('power:4', 0, 3.2, 4.8), ('time:4', 0, 1.6, 4.8), ('once:6', 4.8, 4.8, 4.8),
        ]:
            with self.subTest(mode=mode):
                self.write({**self.header, 'mode': mode}, {**self.first, 'charge_fee': initial_fee},
                           {**self.interval, 'charge_fee': sample_fee}, {**self.final, 'charge_fee': final_fee})
                stop = recover_stop(self.directory, replace(self.transaction, mode=mode))
                self.assertEqual((stop.energy, stop.fee), (1.5, 4.8))

    def test_absent_ambiguous_or_incomplete_evidence_requires_review(self):
        with self.assertRaisesRegex(RecoveryEvidenceError, 'missing_log'):
            recover_stop(self.directory, self.transaction)
        for records, tail, reason in [
            ((self.header, self.first, self.interval), '', 'missing_stop_evidence'),
            ((self.header, self.first, self.interval), json.dumps(self.final), 'incomplete_log'),
            ((self.header, self.first, self.interval, {**self.final, 'charge_fee': 2.32}), '', 'inconsistent_meter_or_fee'),
            ((self.header, self.first, self.interval, {**self.final, 'meter_value': 9}), '', 'inconsistent_meter_or_fee'),
            ((self.header, self.first, self.interval, {**self.final, 'tou_name': ''}), '', 'missing_recorded_tariff'),
            ((self.header, self.first, self.interval, self.final, self.final), '', 'unexpected_record_after_stop'),
            (({**self.header, 'transaction_id': 1902}, self.first, self.interval, self.final), '', 'identity_mismatch'),
        ]:
            with self.subTest(reason=reason):
                self.write(*records, tail=tail)
                with self.assertRaisesRegex(RecoveryEvidenceError, reason):
                    recover_stop(self.directory, self.transaction)
        with self.assertRaisesRegex(RecoveryEvidenceError, 'ambiguous_transaction'):
            recover_stop(self.directory, replace(self.transaction, matches=2))
