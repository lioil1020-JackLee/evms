import sqlite3
import time
from contextlib import closing, contextmanager
from dataclasses import dataclass
from pathlib import Path

from .settings import MODBUS_STOP_DB
from .transactions import TransactionError, settle_transaction, transaction_is_settled


@dataclass(frozen=True)
class ModbusStop:
    charger_id: str
    transaction_id: int
    account: str
    stop_time: int
    energy: float
    fee: float


class ManualReconciliationRequired(TransactionError):
    """A recorded manual review prevents an automatic debit."""


class ModbusSettlementJournal:
    """Store the first final sample until MySQL confirms the settlement."""

    def __init__(self, path: Path):
        self.path = path

    @contextmanager
    def _connect(self):
        with closing(sqlite3.connect(self.path, timeout=1.0)) as db, db:
            db.execute('PRAGMA synchronous = FULL')
            db.execute('''
                CREATE TABLE IF NOT EXISTS pending_stop (
                    charger_id TEXT NOT NULL,
                    transaction_id INTEGER NOT NULL,
                    account TEXT NOT NULL,
                    stop_time INTEGER NOT NULL,
                    energy REAL NOT NULL,
                    fee REAL NOT NULL,
                    PRIMARY KEY (charger_id, transaction_id)
                )
            ''')
            db.execute('''
                CREATE TABLE IF NOT EXISTS manual_review (
                    charger_id TEXT NOT NULL,
                    transaction_id INTEGER NOT NULL,
                    reason TEXT NOT NULL,
                    marked_at INTEGER NOT NULL,
                    PRIMARY KEY (charger_id, transaction_id)
                )
            ''')
            yield db

    def record(self, stop: ModbusStop) -> ModbusStop:
        with self._connect() as db:
            db.execute('''
                INSERT INTO pending_stop (charger_id, transaction_id, account, stop_time, energy, fee)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (charger_id, transaction_id) DO NOTHING
            ''', (stop.charger_id, stop.transaction_id, stop.account, stop.stop_time, stop.energy, stop.fee))
            row = db.execute('SELECT charger_id, transaction_id, account, stop_time, energy, fee '
                             'FROM pending_stop WHERE charger_id = ? AND transaction_id = ?',
                             (stop.charger_id, stop.transaction_id)).fetchone()
            return ModbusStop(*row)

    def pending(self) -> list[ModbusStop]:
        if not self.path.exists():
            return []
        with self._connect() as db:
            rows = db.execute('SELECT charger_id, transaction_id, account, stop_time, energy, fee '
                              'FROM pending_stop ORDER BY stop_time, charger_id, transaction_id')
            return [ModbusStop(*row) for row in rows]

    def has_pending(self, charger_id: str) -> bool:
        if not self.path.exists():
            return False
        with self._connect() as db:
            # Reviewed rows are retained for evidence. MySQL separately blocks
            # new charging while the earlier transaction remains open.
            return db.execute('''
                SELECT 1 FROM pending_stop p WHERE p.charger_id = ?
                AND NOT EXISTS (SELECT 1 FROM manual_review r WHERE r.charger_id = p.charger_id
                                AND r.transaction_id = p.transaction_id)
                LIMIT 1
            ''', (charger_id,)).fetchone() is not None

    def mark_review(self, charger_id: str, transaction_id: int, reason: str) -> None:
        with self._connect() as db:
            db.execute('''
                INSERT INTO manual_review (charger_id, transaction_id, reason, marked_at)
                VALUES (?, ?, ?, ?) ON CONFLICT (charger_id, transaction_id) DO NOTHING
            ''', (charger_id, transaction_id, reason, int(time.time())))

    def reviews(self) -> list[dict]:
        if not self.path.exists():
            return []
        with self._connect() as db:
            db.row_factory = sqlite3.Row
            return [dict(row) for row in db.execute(
                'SELECT charger_id, transaction_id, reason, marked_at FROM manual_review '
                'ORDER BY marked_at, charger_id, transaction_id',
            )]

    async def settle(self, stop: ModbusStop) -> None:
        with self._connect() as db:
            review = db.execute('SELECT 1 FROM manual_review WHERE charger_id = ? AND transaction_id = ?',
                                (stop.charger_id, stop.transaction_id)).fetchone()
        if review:
            if await transaction_is_settled(stop.charger_id, stop.transaction_id):
                return
            raise ManualReconciliationRequired(f'Modbus transaction {stop.transaction_id} requires review')
        await settle_transaction(charger_id=stop.charger_id, transaction_id=stop.transaction_id,
                                 account=stop.account, stop_time=stop.stop_time, energy=stop.energy, fee=stop.fee)
        # Both a fresh commit and an already-settled result make removal safe.
        with self._connect() as db:
            db.execute('DELETE FROM pending_stop WHERE charger_id = ? AND transaction_id = ?',
                       (stop.charger_id, stop.transaction_id))


stop_journal = ModbusSettlementJournal(MODBUS_STOP_DB)
