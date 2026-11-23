import sqlite3
from contextlib import closing, contextmanager
from dataclasses import dataclass
from pathlib import Path

from .transactions import settle_transaction


@dataclass(frozen=True)
class ModbusStop:
    charger_id: str
    transaction_id: int
    account: str
    stop_time: int
    energy: float
    fee: float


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
            return db.execute('SELECT 1 FROM pending_stop WHERE charger_id = ? LIMIT 1',
                              (charger_id,)).fetchone() is not None

    async def settle(self, stop: ModbusStop) -> None:
        await settle_transaction(charger_id=stop.charger_id, transaction_id=stop.transaction_id,
                                 account=stop.account, stop_time=stop.stop_time, energy=stop.energy, fee=stop.fee)
        # Both a fresh commit and an already-settled result make removal safe.
        with self._connect() as db:
            db.execute('DELETE FROM pending_stop WHERE charger_id = ? AND transaction_id = ?',
                       (stop.charger_id, stop.transaction_id))
