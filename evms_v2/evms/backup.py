import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

import pymysql

from .settings import SQL_BACKUP_PATH, SQL_DB, SQL_DUMP_EXECUTABLE


CORE_TABLES = frozenset({'admin', 'audituser', 'charger', 'floor', 'lineevent', 'livesettings',
                         'tou', 'transaction', 'user'})
TABLE_DDL = re.compile(rb'^CREATE TABLE (?:IF NOT EXISTS )?`((?:[^`]|``)+)`\s*\(', re.I)
DUMP_HEADER = (b'-- MySQL dump ', b'-- MariaDB dump ')
DUMP_FOOTER = re.compile(rb'-- Dump completed on \d{4}-\d{2}-\d{2} +\d{1,2}:\d{2}:\d{2}\r?\n')


class BackupError(RuntimeError):
    """The backup cannot be published or verified."""


@dataclass(frozen=True)
class DumpContents:
    size_bytes: int
    sha256: str
    tables: list[str]


def inspect_dump(path: Path, required_tables=CORE_TABLES) -> DumpContents:
    """Read a dump once to verify its boundaries, schema coverage and checksum."""
    checksum = hashlib.sha256()
    header = False
    footer = b''
    size = 0
    tables = set()
    with path.open('rb') as stream:
        for line in stream:
            checksum.update(line)
            size += len(line)
            if line.startswith(DUMP_HEADER):
                header = True
            if not line.isspace():
                footer = line
            match = TABLE_DDL.match(line)
            if match:
                name = match[1].replace(b'``', b'`').decode('utf-8', errors='replace').casefold()
                tables.add(name)
    if not size:
        raise BackupError('SQL dump is empty')
    if not header or not DUMP_FOOTER.fullmatch(footer):
        raise BackupError('SQL dump header or complete footer is missing')
    missing = required_tables - tables
    if missing:
        raise BackupError(f'SQL dump is missing {len(missing)} expected table definitions')
    return DumpContents(size, checksum.hexdigest(), sorted(tables))


def manifest_path(path: Path) -> Path:
    return path.with_suffix('.sql.json')


def verify_backup(path: Path, *, allow_legacy=False, require_audit=False) -> DumpContents:
    required = CORE_TABLES | ({'modbusreconciliationaudit'} if require_audit else set())
    try:
        manifest = json.loads(manifest_path(path).read_text(encoding='utf-8'))
    except FileNotFoundError:
        if allow_legacy:
            return inspect_dump(path, required)
        raise BackupError('Verification manifest is missing') from None
    except (ValueError, UnicodeError):
        raise BackupError('Verification manifest is invalid') from None
    if not isinstance(manifest, dict) or manifest.get('version') != 1:
        raise BackupError('Unsupported verification manifest')
    listed = manifest.get('required_tables')
    if not isinstance(listed, list) or not all(isinstance(table, str) for table in listed):
        raise BackupError('Manifest table inventory is invalid')
    contents = inspect_dump(path, required | set(listed))
    if manifest.get('contents') != asdict(contents):
        raise BackupError('SQL size, table inventory or SHA-256 differs from the manifest')
    return contents


def _inventory(db_settings) -> frozenset[str]:
    connection_settings = {key: value for key, value in db_settings.items() if key != 'db'}
    try:
        with pymysql.connect(**connection_settings, database=db_settings['db'], connect_timeout=10,
                             read_timeout=30) as connection:
            with connection.cursor() as cursor:
                cursor.execute('SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES '
                               'WHERE TABLE_SCHEMA = %s AND TABLE_TYPE = %s', (db_settings['db'], 'BASE TABLE'))
                rows = cursor.fetchall()
    except pymysql.MySQLError as error:
        code = error.args[0] if error.args and isinstance(error.args[0], int) else 0
        raise BackupError(f'Could not read MySQL table inventory (error {code}); '
                          'check database settings and backup account permissions') from None
    tables = frozenset(name.casefold() for name, _ in rows)
    if not CORE_TABLES <= tables:
        raise BackupError('Source inventory lacks required EVMS tables; check the database and permissions')
    if any((engine or '').casefold() != 'innodb' for _, engine in rows):
        raise BackupError('Source has non-InnoDB tables; a transaction-consistent dump cannot be verified')
    return tables


def _dump_command(db_settings, executable):
    dump = shutil.which(executable) if executable else (shutil.which('mysqldump') or shutil.which('mariadb-dump'))
    if dump is None:
        raise BackupError('mysqldump or mariadb-dump not found; set EVMS_SQL_DUMP_EXECUTABLE')
    try:
        version = subprocess.run([dump, '--version'], capture_output=True, timeout=10, check=True).stdout.lower()
    except subprocess.SubprocessError:
        raise BackupError('Could not read the SQL dump client version') from None
    command = [dump, '--no-defaults', '--protocol=TCP', '--host', db_settings['host'], '--port', str(db_settings['port']),
               '--user', db_settings['user'], '--single-transaction', '--quick', '--no-tablespaces',
               '--default-character-set=utf8mb4', '--comments', '--dump-date']
    if b'mariadb' not in version:
        command.append('--set-gtid-purged=OFF')
    return [*command, '--', db_settings['db']]


def _dump_failure(returncode, stderr):
    data = stderr.lower()
    if b'access denied' in data or b'permission denied' in data:
        reason = 'check the backup account and server permissions'
    elif b"can't connect" in data or b'connection refused' in data or b'lost connection' in data:
        reason = 'check the database connection'
    elif b'unknown option' in data or b'unknown variable' in data:
        reason = 'check the SQL dump client and its supported options'
    else:
        reason = 'check the SQL dump client and database server logs'
    return BackupError(f'SQL dump failed with exit code {returncode}; {reason}')


def create_backup(output_dir: Path, *, db_settings=SQL_DB, executable=SQL_DUMP_EXECUTABLE) -> Path:
    command = _dump_command(db_settings, executable)
    required_tables = _inventory(db_settings)
    now = datetime.now(timezone.utc)
    directory = output_dir / f'{now:%Y_%m}' / f'{now:%d}'
    directory.mkdir(parents=True, exist_ok=True)
    name = f'sql_{now:%Y%m%d_%H%M%SZ}_{uuid4().hex[:8]}'
    destination = directory / name
    with tempfile.TemporaryDirectory(prefix='.evms-backup-', dir=directory) as temp:
        staging = Path(temp)
        path = staging / f'{name}.sql'
        with path.open('wb') as stream:
            try:
                result = subprocess.run(command, env={**os.environ, 'MYSQL_PWD': db_settings['password']},
                                        stdout=stream, stderr=subprocess.PIPE, timeout=900)
            except subprocess.TimeoutExpired:
                raise BackupError('SQL dump timed out after 900 seconds') from None
            if result.returncode:
                raise _dump_failure(result.returncode, result.stderr)
            stream.flush()
            os.fsync(stream.fileno())
        contents = inspect_dump(path, required_tables)
        manifest = {'version': 1, 'created_at_utc': datetime.now(timezone.utc).isoformat(),
                    'required_tables': sorted(required_tables), 'contents': asdict(contents)}
        with manifest_path(path).open('w', encoding='utf-8') as stream:
            json.dump(manifest, stream, indent=2)
            stream.write('\n')
            stream.flush()
            os.fsync(stream.fileno())
        staging.rename(destination)
    return destination / path.name


def main():
    parser = argparse.ArgumentParser(description='Create or verify an EVMS SQL backup.')
    commands = parser.add_subparsers(dest='action', required=True)
    create = commands.add_parser('create')
    create.add_argument('--output-dir', type=Path, default=Path(SQL_BACKUP_PATH))
    verify = commands.add_parser('verify')
    verify.add_argument('path', type=Path)
    verify.add_argument('--legacy', action='store_true', help='Allow a legacy dump without a verification manifest')
    verify.add_argument('--require-audit', action='store_true', help='Require the reconciliation audit table')
    args = parser.parse_args()
    try:
        if args.action == 'create':
            path = create_backup(args.output_dir)
            print(path)
        else:
            contents = verify_backup(args.path, allow_legacy=args.legacy, require_audit=args.require_audit)
            print(json.dumps(asdict(contents)))
    except (BackupError, OSError) as error:
        parser.exit(1, f'EVMS backup: {error}\n')


if __name__ == '__main__':
    main()
