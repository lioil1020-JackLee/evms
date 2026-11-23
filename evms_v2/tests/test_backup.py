import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from evms import backup


TABLES = backup.CORE_TABLES | {'modbusreconciliationaudit'}


def dump_bytes(tables=TABLES, *, footer=True):
    header = b'-- MariaDB dump 10.19\n'
    ddl = ''.join(f'CREATE TABLE `{name}` (id int NOT NULL);\n' for name in sorted(tables)).encode()
    return header + ddl + (b'-- Dump completed on 2026-11-23 12:34:56\n' if footer else b'')


class BackupTest(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.object(backup, '_dump_command', return_value=['dump']))
        self.enterContext(patch.object(backup, '_inventory', return_value=TABLES))

    def _dump(self, contents, returncode=0, stderr=b''):
        def run(command, **options):
            options['stdout'].write(contents)
            return subprocess.CompletedProcess(command, returncode, stderr=stderr)

        with patch.object(backup.subprocess, 'run', side_effect=run):
            return backup.create_backup(self.path)

    def test_publish_pair_and_verify_checksum_after_copy(self):
        path = self._dump(dump_bytes())
        contents = backup.verify_backup(path, require_audit=True)
        self.assertEqual(contents.tables, sorted(TABLES))
        self.assertEqual(contents.size_bytes, path.stat().st_size)
        copied = self.path / 'restored-copy.sql'
        copied.write_bytes(path.read_bytes())
        backup.manifest_path(copied).write_bytes(backup.manifest_path(path).read_bytes())
        self.assertEqual(backup.verify_backup(copied), contents)
        copied.write_bytes(copied.read_bytes().replace(b'id int', b'id INT', 1))
        with self.assertRaisesRegex(backup.BackupError, 'SHA-256'):
            backup.verify_backup(copied)

    def test_rejects_empty_truncated_and_incomplete_dump_even_on_exit_zero(self):
        for contents, message in [
            (b'', 'empty'), (dump_bytes(footer=False), 'footer'),
            (dump_bytes(backup.CORE_TABLES), 'expected table'), (dump_bytes()[:-1], 'footer'),
        ]:
            with self.subTest(message=message):
                with self.assertRaisesRegex(backup.BackupError, message):
                    self._dump(contents)
                self.assertEqual(list(self.path.rglob('*.sql')), [])
                self.assertEqual(list(self.path.rglob('.evms-backup-*')), [])

    def test_failed_or_timed_out_run_keeps_previous_backup_and_redacts_stderr(self):
        previous = self._dump(dump_bytes())
        with self.assertRaises(backup.BackupError) as failed:
            self._dump(dump_bytes(), 2, b'Access denied for user private_account from private_host')
        self.assertIn('exit code 2', str(failed.exception))
        self.assertIn('permissions', str(failed.exception))
        self.assertNotIn('private_account', str(failed.exception))
        with patch.object(backup.subprocess, 'run', side_effect=subprocess.TimeoutExpired('dump', 900)):
            with self.assertRaisesRegex(backup.BackupError, 'timed out'):
                backup.create_backup(self.path)
        self.assertEqual(list(self.path.rglob('*.sql')), [previous])
        self.assertEqual(list(self.path.rglob('.evms-backup-*')), [])
        self.assertEqual(backup.verify_backup(previous).tables, sorted(TABLES))

    def test_legacy_without_manifest_requires_explicit_mode_and_audit_flag(self):
        path = self.path / 'legacy.sql'
        path.write_bytes(dump_bytes(backup.CORE_TABLES))
        with self.assertRaisesRegex(backup.BackupError, 'manifest is missing'):
            backup.verify_backup(path)
        self.assertEqual(backup.verify_backup(path, allow_legacy=True).tables, sorted(backup.CORE_TABLES))
        with self.assertRaisesRegex(backup.BackupError, 'expected table'):
            backup.verify_backup(path, allow_legacy=True, require_audit=True)
        backup.manifest_path(path).write_text('{invalid', encoding='utf-8')
        with self.assertRaisesRegex(backup.BackupError, 'manifest is invalid'):
            backup.verify_backup(path, allow_legacy=True)
