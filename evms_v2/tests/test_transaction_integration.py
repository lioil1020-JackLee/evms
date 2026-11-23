import asyncio
import json
import logging
import os
import shutil
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

import aiomysql
from fastapi import HTTPException

from evms import administration, backup, modbus_reconciliation, no_ocpp, transactions
from evms.charger_handler import handler
from evms.modbus_recovery import STOP_EVENT
from evms.modbus_settlement import ModbusSettlementJournal
from evms.seed_dev_db import seed
from evms.transactions import TransactionError, create_transaction, settle_transaction


@unittest.skipUnless(os.getenv('EVMS_TEST_DB_PORT'), 'Set EVMS_TEST_DB_PORT for isolated database tests')
class TransactionIntegrationTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.object(logging.getLogger('asyncio'), 'level', logging.WARNING))
        self.server = {
            'host': '127.0.0.1',
            'port': int(os.environ['EVMS_TEST_DB_PORT']),
            'user': os.getenv('EVMS_TEST_DB_USER', 'root'),
            'password': os.getenv('EVMS_TEST_DB_PASSWORD', ''),
        }
        self.database = await self._new_database()
        self.enterContext(patch.dict(transactions.SQL_DB, {**self.server, 'db': self.database}, clear=True))
        self.assets = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.logs = self.assets / 'schemas' / 'transaction_log'
        self.logs.mkdir(parents=True)
        self.journal = ModbusSettlementJournal(self.logs.parent / 'modbus_settlement.sqlite3')
        self.enterContext(patch.object(handler, 'TRA_LOG_PATH', str(self.logs)))
        self.enterContext(patch.object(no_ocpp, 'TRA_LOG_PATH', str(self.logs)))
        self.enterContext(patch.object(no_ocpp, 'stop_journal', self.journal))
        self.enterContext(patch.object(administration, 'stop_journal', self.journal))
        self.enterContext(patch.object(modbus_reconciliation, 'stop_journal', self.journal))
        self.enterContext(patch.object(modbus_reconciliation, 'TRA_LOG_PATH', str(self.logs)))
        schema = Path(__file__).resolve().parents[1] / 'db' / 'schema.sql'
        for statement in schema.read_text(encoding='utf-8').split(';'):
            if statement.strip():
                await self._execute(statement)
        await seed('qa-admin', 'Synthetic admin password')
        await self._execute(
            'INSERT INTO `User` (`Account`,`CardId`,`Name`,`Balance`,`PricingRate`,`LastUpdate`) '
            'VALUES (%s,%s,%s,%s,%s,%s)', ('qa-member', 'ABCDEF01', 'Test Member', 100, 0.8, 1),
        )

    async def _new_database(self):
        name = 'evms_test_' + uuid4().hex
        async with aiomysql.connect(**self.server) as connection:
            async with connection.cursor() as cursor:
                await cursor.execute(f'CREATE DATABASE `{name}` CHARACTER SET utf8mb4')
        self.addAsyncCleanup(self._drop_database, name)
        return name

    async def _drop_database(self, name):
        async with aiomysql.connect(**self.server) as connection:
            async with connection.cursor() as cursor:
                await cursor.execute(f'DROP DATABASE `{name}`')

    async def _execute(self, sql, values=None):
        async with aiomysql.connect(**transactions.SQL_DB) as connection:
            async with connection.cursor() as cursor:
                await cursor.execute(sql, values)
                result = await cursor.fetchall()
            await connection.commit()
        return result

    async def _snapshot_database(self):
        snapshot = {}
        for (name,) in await self._execute('SHOW TABLES'):
            identifier = '`' + name.replace('`', '``') + '`'
            [(_, definition)] = await self._execute(f'SHOW CREATE TABLE {identifier}')
            rows = await self._execute(f'SELECT * FROM {identifier}')
            snapshot[name.casefold()] = (definition, Counter(rows))
        return snapshot

    async def _restore_backup(self, path, *, require_audit=False):
        client = shutil.which('mariadb') or shutil.which('mysql')
        self.assertIsNotNone(client, 'Install a MariaDB or MySQL command-line client for restore tests')

        copy_dir = self.assets / (path.stem + '-restore')
        copy_dir.mkdir()
        copy = copy_dir / path.name
        shutil.copy2(path, copy)
        shutil.copy2(backup.manifest_path(path), backup.manifest_path(copy))
        backup.verify_backup(copy, require_audit=require_audit)

        name = await self._new_database()
        with copy.open('rb') as dump:
            process = await asyncio.create_subprocess_exec(
                client, '--no-defaults', '--protocol=TCP', '--host=127.0.0.1',
                f'--port={self.server["port"]}', f'--user={self.server["user"]}',
                '--default-character-set=utf8mb4', '--binary-mode', f'--database={name}',
                stdin=dump, stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE,
                env={**os.environ, 'MYSQL_PWD': self.server['password']},
            )
            _, errors = await process.communicate()
        self.assertEqual(process.returncode, 0, errors.decode(errors='replace'))
        return name

    async def _create(self, charger='QA-1', connector=1):
        return await create_transaction(
            charger_id=charger, alias='Test Charger', connector_id=connector, id_suffix=10 + connector,
            account='qa-member', card_id='ABCDEF01', user_name='Test Member', start_time=10, mode='power:4',
        )

    async def _settle(self, transaction_id, charger='QA-1', fee=5.25, energy=1.5):
        return await settle_transaction(charger_id=charger, transaction_id=transaction_id,
                                        account='qa-member', stop_time=20, energy=energy, fee=fee)

    async def _charge(self, transaction_id, charger='QA-1'):
        [row] = await self._execute('SELECT `StopTime`,`TotalEnergy`,`Fee` FROM `Transaction` '
                                    'WHERE `ChargerId`=%s AND `TransactionId`=%s', (charger, transaction_id))
        return row

    async def _balance(self):
        [(balance,)] = await self._execute('SELECT `Balance` FROM `User` WHERE `Account`=%s', ('qa-member',))
        return balance

    @staticmethod
    def _admin(username='qa-admin', permission=9):
        return SimpleNamespace(state=SimpleNamespace(api_user=(username, permission)))

    @staticmethod
    def _resolution(**overrides):
        fields = {'decision': 'debit', 'expected_account': 'qa-member', 'energy': '1.5', 'fee': '5.224',
                  'note': 'Synthetic meter and collection checked', 'confirmed': True, **overrides}
        return modbus_reconciliation.Resolution(**fields)

    async def _run_service_process(self, script, expected_exit=0):
        env = {
            **os.environ,
            'EVMS_ASSETS_PATH': str(self.assets),
            'EVMS_DB_HOST': self.server['host'],
            'EVMS_DB_PORT': str(self.server['port']),
            'EVMS_DB_USER': self.server['user'],
            'EVMS_DB_PASSWORD': self.server['password'],
            'EVMS_DB_NAME': self.database,
            'EVMS_JWT_SECRET': uuid4().hex,
            'EVMS_SQL_BACKUP_ENABLED': 'false',
            'EVMS_LINE_SERVICE': 'false',
        }
        process = await asyncio.create_subprocess_exec(
            sys.executable, '-c', script,
            cwd=Path(__file__).resolve().parents[1], env=env,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT,
        )
        try:
            output, _ = await asyncio.wait_for(process.communicate(), timeout=20)
        finally:
            if process.returncode is None:
                process.kill()
                await process.wait()
        self.assertEqual(process.returncode, expected_exit, output.decode(errors='replace'))

    async def _restart_service(self):
        # A fresh process uses the normal FastAPI startup handlers. With no
        # charger configured it has no way to obtain a new meter sample.
        await self._run_service_process('''
import asyncio
from evms.main import app
from evms.no_ocpp import stop_journal

async def start():
    async with app.router.lifespan_context(app):
        for _ in range(120):
            if not stop_journal.pending():
                return
            await asyncio.sleep(0.1)
        raise RuntimeError('Modbus settlement still pending after service startup')

asyncio.run(start())
''')

    async def _modbus_charger(self, mode='power:tou'):
        with patch.object(no_ocpp, 'AsyncModbusTcpClient'):
            charger = no_ocpp.no_ocpp('127.0.0.1', 502, 'QA-MODBUS', 7000, 'Test', 901, mode, 0)
        member = {'Account': 'qa-member', 'CardId': 'ABCDEF01', 'Name': 'Test Member',
                  'LineUid': None, 'Balance': 100, 'PricingRate': 0.8}
        self._set_meter(charger, 2 * 65536 - 50)
        await charger.start_transaction(member)
        return charger

    @staticmethod
    def _set_meter(charger, ticks):
        words = [0] * 24
        words[16:18] = [ticks & 0xFFFF, ticks >> 16]
        charger.meter = charger.get_meter_value(words)

    async def test_concurrent_duplicate_stops_and_replay_charge_once(self):
        transaction_id = await self._create()
        results = await asyncio.gather(*(self._settle(transaction_id) for _ in range(8)))
        self.assertEqual(results.count(True), 1)
        self.assertFalse(await self._settle(transaction_id, fee=99, energy=999))
        self.assertEqual(await self._charge(transaction_id), (20, 1.5, 5.25))
        self.assertEqual(await self._balance(), 94.75)

    async def test_concurrent_starts_and_distinct_debits_for_one_member(self):
        first, second = await asyncio.gather(self._create(), self._create(charger='QA-2'))
        self.assertNotEqual(first, second)
        same_connector = await asyncio.gather(self._create(charger='QA-3'), self._create(charger='QA-3'),
                                              return_exceptions=True)
        self.assertEqual(sum(isinstance(result, int) for result in same_connector), 1)
        self.assertEqual(sum(isinstance(result, TransactionError) for result in same_connector), 1)
        results = await asyncio.gather(self._settle(first), self._settle(second, charger='QA-2'))
        self.assertEqual(results, [True, True])
        self.assertEqual(await self._balance(), 89.50)

    async def test_debit_failure_rolls_back_and_retry_closes_transaction(self):
        transaction_id = await self._create()
        await self._execute(
            "CREATE TRIGGER reject_test_debit BEFORE UPDATE ON `User` FOR EACH ROW "
            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic debit failure'",
        )
        with self.assertRaises(aiomysql.MySQLError):
            await self._settle(transaction_id)
        self.assertEqual(await self._charge(transaction_id), (None, None, None))
        self.assertEqual(await self._balance(), 100.0)
        await self._execute('DROP TRIGGER reject_test_debit')
        self.assertTrue(await self._settle(transaction_id))
        self.assertFalse(await self._settle(transaction_id))
        self.assertEqual(await self._balance(), 94.75)

    async def test_historical_closed_row_and_ambiguous_duplicate_are_never_debited(self):
        transaction_id = await self._create()
        await self._execute('UPDATE `Transaction` SET `StopTime`=19, `Fee`=2 WHERE `TransactionId`=%s',
                            (transaction_id,))
        self.assertFalse(await self._settle(transaction_id))
        self.assertEqual(await self._charge(transaction_id), (19, None, 2.0))
        await self._execute(
            'INSERT INTO `Transaction` (`TransactionId`,`ChargerId`,`ConnectorId`,`Account`, '
            '`CardId`,`UserName`,`StartTime`) VALUES (%s,%s,%s,%s,%s,%s,%s)',
            (transaction_id, 'QA-1', 1, 'qa-member', 'ABCDEF01', 'Test Member', 10),
        )
        with self.assertRaisesRegex(TransactionError, 'Ambiguous transaction'):
            await self._settle(transaction_id)
        self.assertEqual(await self._balance(), 100.0)

    async def test_missing_or_mismatched_member_never_closes_transaction(self):
        transaction_id = await self._create()
        with self.assertRaisesRegex(TransactionError, 'Account mismatch'):
            await settle_transaction(charger_id='QA-1', transaction_id=transaction_id, account='wrong-account',
                                     stop_time=20, energy=1.5, fee=5.25)
        await self._execute('DELETE FROM `User` WHERE `Account`=%s', ('qa-member',))
        with self.assertRaisesRegex(TransactionError, 'Missing member'):
            await self._settle(transaction_id)
        self.assertEqual(await self._charge(transaction_id), (None, None, None))

    async def test_modbus_tou_persists_total_and_retries_frozen_stop(self):
        charger = await self._modbus_charger()
        transaction_id = charger.t_start['transaction_id']
        with patch.object(charger, 'get_tou', side_effect=[('sub_peak', 3.63), ('peak', 5.8), ('peak', 5.8)]):
            self._set_meter(charger, 2 * 65536 + 50)
            self.assertEqual(charger.log_t_info(), 1.0)
            self.assertEqual(charger.log_t_info(), 0.0)
            self._set_meter(charger, 2 * 65536 + 100)
            await self._execute("CREATE TRIGGER reject_test_debit BEFORE UPDATE ON `User` FOR EACH ROW "
                                "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic debit failure'")
            with self.assertRaises(aiomysql.MySQLError):
                await charger.stop_transaction()
        self.assertFalse(charger.switch)
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), (None, None, None))
        self._set_meter(charger, 2 * 65536 + 120)
        await self._execute('DROP TRIGGER reject_test_debit')
        await asyncio.gather(charger.control_loop(), charger.stop_transaction(), charger.stop_transaction())
        _, energy, fee = await self._charge(transaction_id, 'QA-MODBUS')
        self.assertEqual(energy, 1.5)
        self.assertAlmostEqual(fee, 5.224, places=3)
        self.assertAlmostEqual(await self._balance(), 94.776, places=3)
        self.assertEqual(self.journal.pending(), [])
        log = self.logs / f'{transaction_id}_QA-MODBUS.log'
        self.assertEqual([json.loads(line)['charged_energy'] for line in log.read_text(encoding='utf-8').splitlines()[1:]],
                         [0.0, 1.0, 1.0, 1.5])

    async def test_modbus_restart_replays_tou_stop_after_database_failure(self):
        charger = await self._modbus_charger()
        transaction_id = charger.t_start['transaction_id']
        stop_time = charger.t_start['start_time'] + 60
        with patch.object(charger, 'get_tou', side_effect=[('sub_peak', 3.63), ('peak', 5.8)]):
            self._set_meter(charger, 2 * 65536 + 50)
            self.assertEqual(charger.log_t_info(), 1.0)
            self._set_meter(charger, 2 * 65536 + 100)
            await self._execute("CREATE TRIGGER reject_test_debit BEFORE UPDATE ON `User` FOR EACH ROW "
                                "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic debit failure'")
            with patch.object(no_ocpp, 'get_utc_timestamp', return_value=stop_time), self.assertRaises(aiomysql.MySQLError):
                await charger.stop_transaction()
        [snapshot] = self.journal.pending()
        self.assertEqual(snapshot.stop_time, stop_time)
        self.assertEqual(snapshot.energy, 1.5)
        self.assertAlmostEqual(snapshot.fee, 5.224)
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), (None, None, None))
        self.assertEqual(await self._balance(), 100)

        await self._execute('DROP TRIGGER reject_test_debit')
        await self._execute('UPDATE `User` SET `PricingRate`=3 WHERE `Account`=%s', ('qa-member',))
        await self._execute('UPDATE `LiveSettings` SET `Tou`=%s WHERE `Name`=%s', ('changed-rate', 'Default'))
        await self._restart_service()
        await self._restart_service()
        stopped, energy, fee = await self._charge(transaction_id, 'QA-MODBUS')
        self.assertEqual((stopped, energy), (stop_time, 1.5))
        self.assertAlmostEqual(fee, 5.224, places=3)
        self.assertAlmostEqual(await self._balance(), 94.776, places=3)
        self.assertEqual(self.journal.pending(), [])

    async def test_modbus_restart_after_commit_before_journal_cleanup_debits_once(self):
        charger = await self._modbus_charger('power:4')
        transaction_id = charger.t_start['transaction_id']
        self._set_meter(charger, 2 * 65536 + 100)

        async def commit_then_interrupt(**data):
            self.assertTrue(await settle_transaction(**data))
            raise asyncio.CancelledError

        with patch('evms.modbus_settlement.settle_transaction', commit_then_interrupt), self.assertRaises(asyncio.CancelledError):
            await charger.stop_transaction()
        self.assertEqual(len(self.journal.pending()), 1)
        closed = await self._charge(transaction_id, 'QA-MODBUS')
        self.assertEqual(closed[1], 1.5)
        self.assertAlmostEqual(closed[2], 4.8, places=3)
        self.assertAlmostEqual(await self._balance(), 95.2, places=3)
        await self._restart_service()
        self.assertEqual(self.journal.pending(), [])
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), closed)
        self.assertAlmostEqual(await self._balance(), 95.2, places=3)

    async def test_modbus_process_exit_before_sqlite_replays_durable_stop_once(self):
        await self._run_service_process('''
import asyncio
import os
from unittest.mock import patch
from evms import no_ocpp

async def run():
    charger = no_ocpp.no_ocpp('127.0.0.1', 502, 'QA-MODBUS', 7000, 'Test', 901, 'power:tou', 0)
    member = {'Account': 'qa-member', 'CardId': 'ABCDEF01', 'Name': 'Test Member',
              'LineUid': None, 'Balance': 100, 'PricingRate': 0.8}
    charger.meter = {'total_energy': 10.0, 'power': 7}
    with patch.object(no_ocpp, 'get_utc_timestamp', side_effect=[100, 130, 190]):
        await charger.start_transaction(member)
        with patch.object(charger, 'get_tou', side_effect=[('sub_peak', 3.63), ('peak', 5.8)]):
            charger.meter['total_energy'] = 11.0
            charger.log_t_info()
            charger.meter['total_energy'] = 11.5
            with patch.object(no_ocpp.stop_journal, 'record', side_effect=lambda stop: os._exit(23)):
                await charger.stop_transaction()

asyncio.run(run())
''', expected_exit=23)
        [(transaction_id,)] = await self._execute('SELECT `TransactionId` FROM `Transaction`')
        self.assertFalse(self.journal.path.exists())
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), (None, None, None))
        log = self.logs / f'{transaction_id}_QA-MODBUS.log'
        self.assertEqual(json.loads(log.read_text(encoding='utf-8').splitlines()[-1])['event'], STOP_EVENT)
        self.assertEqual(await self._balance(), 100)

        await self._execute('UPDATE `User` SET `PricingRate`=3 WHERE `Account`=%s', ('qa-member',))
        await self._execute('UPDATE `LiveSettings` SET `Tou`=%s WHERE `Name`=%s', ('changed-rate', 'Default'))
        await self._restart_service()
        await self._restart_service()
        stopped, energy, fee = await self._charge(transaction_id, 'QA-MODBUS')
        self.assertEqual((stopped, energy), (190, 1.5))
        self.assertAlmostEqual(fee, 5.224, places=3)
        self.assertAlmostEqual(await self._balance(), 94.776, places=3)
        self.assertEqual(self.journal.pending(), [])
        self.assertEqual(await administration.list_modbus_reconciliation(), [])

    async def test_modbus_restart_marks_insufficient_records_for_manual_reconciliation(self):
        charger = await self._modbus_charger('power:4')
        transaction_id = charger.t_start['transaction_id']
        self._set_meter(charger, 2 * 65536 + 50)
        charger.log_t_info()  # A valid interval without proof of a final stop.
        missing_id = await self._create(charger='QA-MISSING', connector=0)
        damaged_id = await self._create(charger='QA-DAMAGED', connector=0)
        header = {**charger.t_start, 'charger_id': 'QA-DAMAGED', 'transaction_id': damaged_id, 'start_time': 10}
        (self.logs / f'{damaged_id}_QA-DAMAGED.log').write_text(
            json.dumps(header) + '\n' + '{"event":"modbus_stop"', encoding='utf-8',
        )
        with self.assertLogs('noOCPP', level='WARNING'):
            await no_ocpp.recover_unqueued_stops()
        marks = await administration.list_modbus_reconciliation()
        self.assertEqual({(row['transaction_id'], row['reason'], row['status']) for row in marks}, {
            (transaction_id, 'missing_stop_evidence', 'manual_reconciliation'),
            (missing_id, 'missing_log', 'manual_reconciliation'),
            (damaged_id, 'incomplete_log', 'manual_reconciliation'),
        })
        await self._restart_service()
        self.assertEqual(await administration.list_modbus_reconciliation(), marks)
        self.assertEqual(self.journal.pending(), [])
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), (None, None, None))
        self.assertEqual(await self._charge(missing_id, 'QA-MISSING'), (None, None, None))
        self.assertEqual(await self._charge(damaged_id, 'QA-DAMAGED'), (None, None, None))
        self.assertEqual(await self._balance(), 100)

    async def test_concurrent_manual_debit_and_replay_write_one_audit_row(self):
        transaction_id = await self._create(charger='QA-MODBUS', connector=0)
        self.journal.mark_review('QA-MODBUS', transaction_id, 'missing_stop_evidence')
        await self._execute('INSERT INTO `Admin` (`username`,`hashed_password`,`permission`) '
                            'SELECT %s,`hashed_password`,9 FROM `Admin` WHERE `username`=%s', ('qa-second', 'qa-admin'))
        first, second = await asyncio.gather(*(
            modbus_reconciliation.resolve(self._admin(name), transaction_id, 'QA-MODBUS', self._resolution())
            for name in ('qa-admin', 'qa-second')
        ))
        self.assertEqual(sorted([first['already_resolved'], second['already_resolved']]), [False, True])
        self.assertEqual(first['resolution'], second['resolution'])
        replay = await modbus_reconciliation.resolve(
            self._admin(), transaction_id, 'QA-MODBUS', self._resolution(fee='99'),
        )
        self.assertTrue(replay['already_resolved'])
        self.assertEqual(replay['resolution'], first['resolution'])
        self.assertEqual(replay['resolution']['reason'], 'missing_stop_evidence')
        self.assertAlmostEqual(float(replay['resolution']['debited_amount']), 5.224)
        self.assertAlmostEqual(await self._balance(), 94.776, places=3)
        history = await modbus_reconciliation.history(offset=0)
        self.assertEqual(history['items'], [first['resolution']])
        self.assertEqual(await administration.list_modbus_reconciliation(), [])

    async def test_manual_record_only_checks_permission_and_reads_partial_meter_log(self):
        charger = await self._modbus_charger('power:4')
        transaction_id = charger.t_start['transaction_id']
        self._set_meter(charger, 2 * 65536 + 50)
        with patch.object(no_ocpp, 'get_utc_timestamp', return_value=charger.t_start['start_time'] + 1):
            charger.log_t_info()
        sample_time = charger.t_info['record_time']
        log = self.logs / f'{transaction_id}_QA-MODBUS.log'
        with log.open('a', encoding='utf-8') as stream:
            stream.write('{"event":')
        self.journal.mark_review('QA-MODBUS', transaction_id, 'incomplete_log')
        staff = self._admin('qa-reader', 1)
        detail = await modbus_reconciliation.detail(staff, transaction_id, 'QA-MODBUS')
        self.assertFalse(detail['can_resolve'])
        self.assertEqual(detail['evidence']['invalid_lines'], 1)
        sample = detail['evidence']['samples'][-1]
        self.assertEqual((sample['time'], sample['energy']), (sample_time, 1.0))
        self.assertAlmostEqual(sample['fee'], 3.2, places=3)
        decision = self._resolution(decision='record_only', sample_time=sample_time, note='Paid separately')
        with self.assertRaises(HTTPException) as denied:
            await modbus_reconciliation.resolve(staff, transaction_id, 'QA-MODBUS', decision)
        self.assertEqual(denied.exception.status_code, 403)
        await self._execute('UPDATE `Admin` SET `permission`=1 WHERE `username`=%s', ('qa-admin',))
        with self.assertRaises(HTTPException) as revoked:
            await modbus_reconciliation.resolve(self._admin(), transaction_id, 'QA-MODBUS', decision)
        self.assertEqual(revoked.exception.status_code, 403)
        await self._execute('UPDATE `Admin` SET `permission`=9 WHERE `username`=%s', ('qa-admin',))
        with patch.object(modbus_reconciliation, 'get_utc_timestamp', return_value=sample_time + 10):
            result = await modbus_reconciliation.resolve(self._admin(), transaction_id, 'QA-MODBUS', decision)
        self.assertEqual(result['resolution']['debited_amount'], 0)
        self.assertEqual(result['resolution']['stop_time'], sample_time)
        self.assertEqual(await self._balance(), 100)

    async def test_manual_audit_failure_rolls_back_debit_and_transaction(self):
        transaction_id = await self._create(charger='QA-MODBUS', connector=0)
        self.journal.mark_review('QA-MODBUS', transaction_id, 'missing_log')
        await self._execute("CREATE TRIGGER reject_test_audit BEFORE INSERT ON `ModbusReconciliationAudit` FOR EACH ROW "
                            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic audit failure'")
        with self.assertRaises(aiomysql.MySQLError):
            await modbus_reconciliation.resolve(self._admin(), transaction_id, 'QA-MODBUS', self._resolution())
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), (None, None, None))
        self.assertEqual(await self._balance(), 100)
        self.assertEqual((await modbus_reconciliation.history(offset=0))['items'], [])

    async def test_manual_close_rejects_unmarked_or_previously_closed_transactions(self):
        transaction_id = await self._create(charger='QA-MODBUS', connector=0)
        with self.assertRaises(HTTPException) as unmarked:
            await modbus_reconciliation.resolve(self._admin(), transaction_id, 'QA-MODBUS', self._resolution())
        self.assertEqual(unmarked.exception.status_code, 404)
        self.journal.mark_review('QA-MODBUS', transaction_id, 'missing_log')
        with self.assertRaises(HTTPException) as changed:
            await modbus_reconciliation.resolve(self._admin(), transaction_id, 'QA-MODBUS',
                                                self._resolution(expected_account='wrong-member'))
        self.assertEqual(changed.exception.status_code, 409)
        self.assertTrue(await self._settle(transaction_id, charger='QA-MODBUS'))
        with self.assertRaises(HTTPException) as closed:
            await modbus_reconciliation.resolve(self._admin(), transaction_id, 'QA-MODBUS', self._resolution())
        self.assertEqual(closed.exception.status_code, 409)
        self.assertEqual(await self._balance(), 94.75)
        self.assertEqual((await modbus_reconciliation.history(offset=0))['items'], [])

    async def test_manual_audit_migration_can_be_reapplied_to_existing_database(self):
        transaction_id = await self._create(charger='QA-MODBUS', connector=0)
        await self._execute('DROP TABLE `ModbusReconciliationAudit`')
        migration = Path(__file__).resolve().parents[1] / 'db/migrations/001_modbus_reconciliation.sql'
        statement = migration.read_text(encoding='utf-8')
        await self._execute(statement)
        await self._execute(statement)
        self.assertEqual(await self._charge(transaction_id, 'QA-MODBUS'), (None, None, None))
        self.assertEqual((await modbus_reconciliation.history(offset=0))['items'], [])

    async def test_backup_and_migration_preserve_history_and_prevent_a_second_debit_after_restore(self):
        closed = await self._create(charger='QA-LEGACY', connector=0)
        self.assertTrue(await self._settle(closed, charger='QA-LEGACY', fee=2.5))
        charger = 'QA-MODBUS'
        pending = await self._create(charger=charger, connector=0)
        self.journal.mark_review(charger, pending, 'missing_log')
        await self._execute('DROP TABLE `ModbusReconciliationAudit`')
        before = await self._snapshot_database()
        self.assertEqual(set(before), backup.CORE_TABLES)
        self.assertEqual(await self._charge(pending, charger), (None, None, None))
        baseline_balance = await self._balance()

        backup_dir = self.assets / 'sql_backup'
        db = {**self.server, 'db': self.database}
        executable = backup.SQL_DUMP_EXECUTABLE or shutil.which('mariadb-dump') or shutil.which('mysqldump')
        before_dump = await asyncio.to_thread(backup.create_backup, backup_dir, db_settings=db, executable=executable)
        verified = backup.verify_backup(before_dump)
        with self.assertRaises(backup.BackupError):
            await asyncio.to_thread(backup.create_backup, backup_dir,
                                    db_settings={**db, 'user': 'missing_' + uuid4().hex}, executable=executable)
        self.assertEqual(list(backup_dir.rglob('*.sql')), [before_dump])
        self.assertEqual(backup.verify_backup(before_dump), verified)

        rollback_db = await self._restore_backup(before_dump)
        with patch.dict(transactions.SQL_DB, db=rollback_db):
            self.assertEqual(await self._snapshot_database(), before)

        migration = Path(__file__).resolve().parents[1] / 'db/migrations/001_modbus_reconciliation.sql'
        for _ in range(2):
            await self._execute(migration.read_text(encoding='utf-8'))
            migrated = await self._snapshot_database()
            audit_definition, audit_rows = migrated.pop('modbusreconciliationaudit')
            self.assertIn('ENGINE=InnoDB', audit_definition)
            self.assertFalse(audit_rows)
            self.assertEqual(migrated, before)

        results = await asyncio.gather(*(
            modbus_reconciliation.resolve(self._admin(), pending, charger, self._resolution())
            for _ in range(2)
        ))
        self.assertEqual(sorted(item['already_resolved'] for item in results), [False, True])
        resolution = results[0]['resolution']
        self.assertEqual(results[1]['resolution'], resolution)
        self.assertAlmostEqual(float(resolution['debited_amount']), 5.224, places=3)
        self.assertAlmostEqual(await self._balance(), baseline_balance - 5.224, places=3)
        self.assertEqual((await modbus_reconciliation.history(offset=0))['items'], [resolution])

        after = await self._snapshot_database()
        after_dump = await asyncio.to_thread(backup.create_backup, backup_dir, db_settings=db, executable=executable)
        restored_db = await self._restore_backup(after_dump, require_audit=True)
        empty_journal = ModbusSettlementJournal(self.assets / 'restored.sqlite3')
        with patch.dict(transactions.SQL_DB, db=restored_db), patch.object(modbus_reconciliation, 'stop_journal', empty_journal):
            self.assertEqual(await self._snapshot_database(), after)
            replay = await modbus_reconciliation.resolve(self._admin(), pending, charger, self._resolution(fee='99'))
            self.assertEqual(replay, {'already_resolved': True, 'resolution': resolution})
            self.assertEqual(await self._snapshot_database(), after)

    async def test_ocpp_start_reconnect_and_concurrent_stop_use_the_same_transaction(self):
        await self._execute(
            'INSERT INTO `Charger` (`ChargerId`,`Manufactor`,`Alias`,`RatedPower`,`Mode`,`LastUpdate`) '
            'VALUES (%s,%s,%s,%s,%s,%s)', ('QA-OCPP', 'Phoenix', 'Test Charger', 7000, 'power:4', 1),
        )

        def connect():
            wire = SimpleNamespace(client=SimpleNamespace(host='127.0.0.1'), send_json=AsyncMock())
            return handler.Ocpp_v16('Phoenix', 1, 'QA-OCPP', 'Test Charger', wire)

        async def request(charger, message_id, action, payload):
            result = await charger.on_handler([2, message_id, action, payload])
            if result[0] == 3:
                await charger.after_handler()
            return result

        original, reconnect = connect(), connect()
        start = {'connectorId': 1, 'idTag': 'ABCDEF01', 'meterStart': 10000, 'timestamp': '2026-07-15T07:58:00Z'}
        await request(original, 'auth', 'Authorize', {'idTag': 'ABCDEF01'})
        started = await request(original, 'start', 'StartTransaction', start)
        transaction_id = started[2]['transactionId']
        replay = await request(reconnect, 'start-resent', 'StartTransaction', start)
        self.assertEqual(replay[2]['transactionId'], transaction_id)
        stop = {'transactionId': transaction_id, 'meterStop': 11500, 'reason': 'Local',
                'timestamp': '2026-07-15T08:00:00Z'}
        await self._execute("CREATE TRIGGER reject_test_debit BEFORE UPDATE ON `User` FOR EACH ROW "
                            "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic debit failure'")
        with self.assertLogs('chargers', level='WARNING'):
            failed = await request(original, 'stop-failed', 'StopTransaction', stop)
        self.assertEqual(failed[:3], [4, 'stop-failed', 'InternalError'])
        self.assertEqual(await self._charge(transaction_id, 'QA-OCPP'), (None, None, None))
        self.assertEqual(original.charger_info.transaction_info['c1']['transaction_id'], transaction_id)
        await self._execute('DROP TRIGGER reject_test_debit')
        results = await asyncio.gather(request(original, 'stop', 'StopTransaction', stop),
                                       request(reconnect, 'stop-resent', 'StopTransaction', stop))
        self.assertTrue(all(reply[0] == 3 for reply in results))
        _, energy, fee = await self._charge(transaction_id, 'QA-OCPP')
        self.assertEqual(energy, 1.5)
        self.assertAlmostEqual(fee, 4.8, places=3)
        (self.logs / f'{transaction_id}_QA-OCPP.log').unlink()
        await request(original, 'auth2', 'Authorize', {'idTag': 'ABCDEF01'})
        next_start = {**start, 'meterStart': 11500, 'timestamp': '2026-07-15T08:01:00Z'}
        new_transaction = await request(original, 'start2', 'StartTransaction', next_start)
        new_id = new_transaction[2]['transactionId']
        self.assertNotEqual(new_id, transaction_id)
        late_reply = await request(original, 'stop-late', 'StopTransaction', stop)
        self.assertEqual(late_reply[0], 3)
        self.assertEqual(original.charger_info.transaction_info['c1']['transaction_id'], new_id)
        self.assertEqual(await self._charge(new_id, 'QA-OCPP'), (None, None, None))
        self.assertAlmostEqual(await self._balance(), 95.2, places=3)
