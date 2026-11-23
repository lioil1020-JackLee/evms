import math
import time
from dataclasses import dataclass

import aiomysql

from .settings import SQL_DB


class TransactionError(RuntimeError):
    """The stored transaction cannot safely be started or settled."""


MODBUS_RESOLUTION_PERMISSION = 9


class ResolutionPermissionError(TransactionError):
    """The operator can no longer approve a reconciliation."""


@dataclass(frozen=True)
class OpenModbusTransaction:
    charger_id: str
    transaction_id: int
    account: str | None
    card_id: str
    start_time: int
    mode: str
    matches: int


async def list_open_modbus_transactions() -> list[OpenModbusTransaction]:
    async with aiomysql.connect(**SQL_DB) as connection:
        async with connection.cursor() as cursor:
            await cursor.execute('''
                SELECT t.`ChargerId`, t.`TransactionId`, t.`Account`, t.`CardId`, t.`StartTime`, t.`Mode`,
                       (SELECT COUNT(*) FROM `Transaction` other
                        WHERE other.`ChargerId` = t.`ChargerId` AND other.`TransactionId` = t.`TransactionId`)
                FROM `Transaction` t
                WHERE t.`ConnectorId` = 0 AND t.`StopTime` IS NULL
            ''')
            return [OpenModbusTransaction(*row) for row in await cursor.fetchall()]


async def _find_transaction(cursor, charger_id, transaction_id):
    await cursor.execute(
        'SELECT `No`, `Account`, `StopTime` FROM `Transaction` '
        'WHERE `ChargerId` = %s AND `TransactionId` = %s LIMIT 2',
        (charger_id, transaction_id),
    )
    rows = await cursor.fetchall()
    if len(rows) > 1:
        raise TransactionError(f'Ambiguous transaction {transaction_id} on {charger_id}')
    return rows[0] if rows else None


async def _find_open_transaction(cursor, charger_id, connector_id):
    await cursor.execute(
        'SELECT `TransactionId` FROM `Transaction` WHERE `ChargerId` = %s '
        'AND `ConnectorId` = %s AND `StopTime` IS NULL LIMIT 2',
        (charger_id, connector_id),
    )
    rows = await cursor.fetchall()
    if len(rows) > 1:
        raise TransactionError(f'Multiple open transactions on {charger_id} connector {connector_id}')
    return rows[0][0] if rows else None


async def open_transaction_id(charger_id, connector_id):
    async with aiomysql.connect(**SQL_DB) as connection:
        async with connection.cursor() as cursor:
            return await _find_open_transaction(cursor, charger_id, connector_id)


async def create_transaction(*, charger_id, alias, connector_id, id_suffix, account,
                             card_id, user_name, start_time, mode):
    """Allocate a sequence number and insert its transaction in one commit."""
    async with aiomysql.connect(**SQL_DB, autocommit=False) as connection:
        async with connection.cursor() as cursor:
            await cursor.execute(
                'SELECT `ChargedAmount` FROM `LiveSettings` WHERE `Name` = %s FOR UPDATE',
                ('Default',),
            )
            counter = await cursor.fetchone()
            if counter is None or counter[0] is None:
                raise TransactionError('Missing transaction counter in LiveSettings.Default')

            if await _find_open_transaction(cursor, charger_id, connector_id) is not None:
                raise TransactionError(f'Unsettled transaction on {charger_id} connector {connector_id}')

            sequence = counter[0] + 1
            transaction_id = sequence * 1000 + id_suffix
            if await _find_transaction(cursor, charger_id, transaction_id) is not None:
                raise TransactionError(f'Transaction counter would reuse {transaction_id} on {charger_id}')

            await cursor.execute(
                'INSERT INTO `Transaction` (`TransactionId`, `ChargerId`, `ChargerAlias`, '
                '`ConnectorId`, `Account`, `CardId`, `UserName`, `StartTime`, `Mode`) '
                'VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)',
                (transaction_id, charger_id, alias, connector_id, account, card_id, user_name, start_time, mode),
            )
            await cursor.execute('UPDATE `LiveSettings` SET `ChargedAmount` = %s WHERE `Name` = %s',
                                 (sequence, 'Default'))
        await connection.commit()
    return transaction_id


async def transaction_is_settled(charger_id, transaction_id):
    async with aiomysql.connect(**SQL_DB) as connection:
        async with connection.cursor() as cursor:
            row = await _find_transaction(cursor, charger_id, transaction_id)
            if row is None:
                raise TransactionError(f'Unknown transaction {transaction_id} on {charger_id}')
            return row[2] is not None


async def _lock_transaction(cursor, charger_id, transaction_id):
    row = await _find_transaction(cursor, charger_id, transaction_id)
    if row is None:
        raise TransactionError(f'Unknown transaction {transaction_id} on {charger_id}')
    await cursor.execute(
        'SELECT `No`, `Account`, `StopTime`, `ConnectorId`, `StartTime` '
        'FROM `Transaction` WHERE `No` = %s FOR UPDATE', (row[0],),
    )
    locked_row = await cursor.fetchone()
    if locked_row is None:
        raise TransactionError(f'Transaction {transaction_id} disappeared before settlement')
    return locked_row


async def _write_settlement(cursor, row_id, account, stop_time, energy, fee, *, debit, balance_update_time=None):
    if not all(math.isfinite(value) and value >= 0 for value in (energy, fee)):
        raise TransactionError('Invalid energy or fee')
    user = None
    if debit:
        if not account:
            raise TransactionError('Transaction has no member account')
        await cursor.execute('SELECT `UserId` FROM `User` WHERE `Account` = %s FOR UPDATE', (account,))
        user = await cursor.fetchone()
        if user is None:
            raise TransactionError('Missing member for transaction')
    await cursor.execute(
        'UPDATE `Transaction` SET `StopTime` = %s, `TotalEnergy` = %s, `Fee` = %s WHERE `No` = %s',
        (stop_time, energy, fee, row_id),
    )
    if user is not None:
        await cursor.execute(
            'UPDATE `User` SET `Balance` = `Balance` - %s, `LastUpdate` = %s WHERE `UserId` = %s',
            (fee, balance_update_time if balance_update_time is not None else stop_time, user[0]),
        )


async def settle_transaction(*, charger_id, transaction_id, account, stop_time, energy, fee):
    """Return True for the caller that closes the transaction and deducts the fee."""
    async with aiomysql.connect(**SQL_DB, autocommit=False) as connection:
        async with connection.cursor() as cursor:
            row_id, stored_account, stored_stop, _, _ = await _lock_transaction(cursor, charger_id, transaction_id)
            if stored_stop is not None:
                return False
            if not stored_account or stored_account != account:
                raise TransactionError(f'Account mismatch for transaction {transaction_id}')
            await _write_settlement(cursor, row_id, stored_account, stop_time, energy, fee, debit=True)
        await connection.commit()
    return True


async def resolve_modbus_transaction(*, charger_id, transaction_id, operator, reason, decision, note,
                                     energy, fee, sample_time, closing_time, expected_account) -> bool:
    """Close a marked Modbus transaction and audit the financial decision in one commit."""
    if decision not in {'debit', 'record_only'} or (decision == 'debit' and fee <= 0):
        raise TransactionError('Invalid reconciliation decision or debit amount')

    async with aiomysql.connect(**SQL_DB, autocommit=False) as connection:
        async with connection.cursor() as cursor:
            await cursor.execute('SELECT `permission` FROM `Admin` WHERE `username` = %s FOR UPDATE', (operator,))
            permission = await cursor.fetchone()
            if permission is None or permission[0] < MODBUS_RESOLUTION_PERMISSION:
                raise ResolutionPermissionError('Insufficient reconciliation permission')

            row_id, account, stored_stop, connector, start_time = await _lock_transaction(
                cursor, charger_id, transaction_id,
            )
            if connector != 0:
                raise TransactionError('Transaction is not a Modbus transaction')
            if stored_stop is not None:
                await cursor.execute('SELECT 1 FROM `ModbusReconciliationAudit` WHERE `TransactionNo` = %s FOR UPDATE',
                                     (row_id,))
                if await cursor.fetchone():
                    return False
                raise TransactionError('Transaction was already closed outside manual reconciliation')
            if account != expected_account:
                raise TransactionError('The member account changed after review')

            stop_time = sample_time if sample_time is not None else closing_time
            if stop_time < start_time or stop_time > closing_time:
                raise TransactionError('Stop time is outside the transaction interval')
            debit = decision == 'debit'
            await _write_settlement(cursor, row_id, account, stop_time, energy, fee, debit=debit,
                                    balance_update_time=closing_time)
            await cursor.execute('''
                INSERT INTO `ModbusReconciliationAudit` (
                    `TransactionNo`, `ChargerId`, `TransactionId`, `Account`, `Operator`, `ReviewReason`,
                    `Decision`, `Note`, `SampleTime`, `StopTime`, `ResolvedAt`, `Energy`, `Fee`, `DebitedAmount`
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ''', (row_id, charger_id, transaction_id, account, operator, reason, decision, note, sample_time,
                  stop_time, int(time.time()), energy, fee, fee if debit else 0))
        await connection.commit()
    return True
