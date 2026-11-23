import json
import math
from collections import deque
from dataclasses import asdict
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field, StringConstraints, model_validator

from .modbus_recovery import STOP_EVENT, RecoveryEvidenceError, modbus_log_path
from .modbus_settlement import stop_journal
from .public import Link_MySQL, get_utc_timestamp
from .settings import SQL_DB, TRA_LOG_PATH
from .transactions import (
    MODBUS_RESOLUTION_PERMISSION, ResolutionPermissionError, TransactionError, resolve_modbus_transaction,
)


router = APIRouter(prefix='/modbusReconciliation')
db = Link_MySQL(SQL_DB)
Amount = Annotated[Decimal, Field(ge=0, max_digits=20, decimal_places=4)]
ChargerId = Annotated[str, Query(min_length=1, max_length=45)]
AUDIT_FIELDS = ('`TransactionNo` AS transaction_no, `ChargerId` AS charger_id, `TransactionId` AS transaction_id, '
                '`Account` AS account, `Operator` AS operator, `ReviewReason` AS reason, `Decision` AS decision, '
                '`Note` AS note, `SampleTime` AS sample_time, `StopTime` AS stop_time, '
                '`ResolvedAt` AS resolved_at, `Energy` AS energy, `Fee` AS fee, `DebitedAmount` AS debited_amount')


class Resolution(BaseModel):
    decision: Literal['debit', 'record_only']
    expected_account: Annotated[str, Field(max_length=45)] | None
    energy: Amount
    fee: Amount
    sample_time: Annotated[int, Field(strict=True, ge=0)] | None = None
    note: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
    confirmed: Literal[True]

    @model_validator(mode='after')
    def validate_debit(self):
        if self.decision == 'debit' and (self.fee <= 0 or not self.expected_account):
            raise ValueError('Debit requires a positive fee and a member account')
        return self


def _review(charger_id, transaction_id):
    return next((row for row in stop_journal.reviews()
                 if (row['charger_id'], row['transaction_id']) == (charger_id, transaction_id)), None)


async def _transaction_rows(charger_id, transaction_id):
    return await db.link_and_exec('''
        SELECT `No` AS transaction_no, `ConnectorId` AS connector, `Account` AS account, `CardId` AS card_id,
               `StartTime` AS start_time, `StopTime` AS stop_time, `Mode` AS mode
        FROM `Transaction` WHERE `ChargerId` = %s AND `TransactionId` = %s ORDER BY `No` LIMIT 2
    ''', params=(charger_id, transaction_id))


async def _audit(charger_id, transaction_id):
    rows = await db.link_and_exec(f'SELECT {AUDIT_FIELDS} FROM `ModbusReconciliationAudit` '
                                  'WHERE `ChargerId` = %s AND `TransactionId` = %s', params=(charger_id, transaction_id))
    return rows[0] if rows else None


def _number(value):
    try:
        if type(value) in (int, float) and math.isfinite(value) and value >= 0:
            return value
    except OverflowError:
        pass
    return None


def _sample_time(value):
    return value if type(value) is int and 0 <= value <= 2147483647 else None


def _evidence(charger_id, transaction_id, transaction):
    samples = deque(maxlen=100)
    total = invalid = 0
    meter_start = None
    header_matches = False
    status = 'available'
    try:
        path = modbus_log_path(Path(TRA_LOG_PATH), charger_id, transaction_id)
        with path.open(encoding='utf-8', errors='replace') as log:
            for index, line in enumerate(log):
                try:
                    row = json.loads(line) if line.endswith('\n') else None
                except (ValueError, RecursionError):
                    row = None
                if not isinstance(row, dict):
                    invalid += 1
                    continue
                if index == 0:
                    user = row.get('current_user')
                    header_matches = bool(transaction and isinstance(user, dict) and (
                        row.get('charger_id'), row.get('transaction_id'), row.get('connector_id'), row.get('start_time'),
                        row.get('mode'), user.get('account'), user.get('id_tag'),
                    ) == (charger_id, transaction_id, 0, transaction['start_time'], transaction['mode'],
                          transaction['account'], transaction['card_id']))
                    meter_start = _number(row.get('meter_start'))
                    continue
                sample = {
                    'time': _sample_time(row.get('record_time')), 'meter': _number(row.get('meter_value')),
                    'energy': _number(row.get('charged_energy')), 'fee': _number(row.get('charge_fee')),
                    'tou_price': _number(row.get('tou_price')), 'is_stop': row.get('event') == STOP_EVENT,
                }
                samples.append(sample)
                total += 1
    except FileNotFoundError:
        status = 'missing'
    except (OSError, RecoveryEvidenceError, RuntimeError):
        status = 'unreadable'
    snapshot = next((stop for stop in stop_journal.pending()
                     if (stop.charger_id, stop.transaction_id) == (charger_id, transaction_id)), None)
    return {'status': status, 'header_matches': header_matches, 'meter_start': meter_start,
            'sample_count': total, 'invalid_lines': invalid, 'samples': list(samples),
            'snapshot': asdict(snapshot) if snapshot else None}


@router.get('/history')
async def history(offset: Annotated[int, Query(ge=0)] = 0):
    rows = await db.link_and_exec(f'SELECT {AUDIT_FIELDS} FROM `ModbusReconciliationAudit` '
                                  'ORDER BY `ResolvedAt` DESC, `TransactionNo` DESC LIMIT 31 OFFSET %s',
                                  params=(offset,))
    return {'items': rows[:30], 'has_more': len(rows) > 30}


@router.get('/{transaction_id}')
async def detail(request: Request, transaction_id: int, charger_id: ChargerId):
    review = _review(charger_id, transaction_id)
    resolution = await _audit(charger_id, transaction_id)
    if not review and not resolution:
        raise HTTPException(404, '此交易未列入人工對帳。')
    if not review:
        review = {'charger_id': charger_id, 'transaction_id': transaction_id,
                  'reason': resolution['reason'], 'marked_at': None}
    rows = await _transaction_rows(charger_id, transaction_id)
    transaction = rows[0] if len(rows) == 1 and rows[0]['connector'] == 0 else None
    evidence = _evidence(charger_id, transaction_id, transaction)
    permitted = request.state.api_user[1] >= MODBUS_RESOLUTION_PERMISSION
    public_transaction = {key: transaction[key] for key in ('account', 'start_time', 'stop_time', 'mode')} if transaction else None
    return {'review': review, 'transaction': public_transaction, 'evidence': evidence, 'resolution': resolution,
            'permitted': permitted, 'can_resolve': permitted and transaction is not None and transaction['stop_time'] is None}


@router.post('/{transaction_id}/resolve')
async def resolve(request: Request, transaction_id: int, charger_id: ChargerId, body: Resolution):
    operator, permission = request.state.api_user
    if permission < MODBUS_RESOLUTION_PERMISSION:
        raise HTTPException(403, '需要管理權限 9 才能結案。')
    previous = await _audit(charger_id, transaction_id)
    if previous:
        return {'already_resolved': True, 'resolution': previous}
    review = _review(charger_id, transaction_id)
    if not review:
        raise HTTPException(404, '此交易未列入人工對帳。')

    if body.sample_time is not None:
        rows = await _transaction_rows(charger_id, transaction_id)
        if len(rows) != 1 or rows[0]['connector'] != 0:
            raise HTTPException(409, '交易身分不唯一，請先核對原始資料。')
        evidence = _evidence(charger_id, transaction_id, rows[0])
        times = {sample['time'] for sample in evidence['samples']} if evidence['header_matches'] else set()
        snapshot = evidence['snapshot']
        if snapshot and snapshot['account'] == rows[0]['account']:
            times.add(snapshot['stop_time'])
        if body.sample_time not in times:
            raise HTTPException(422, '選擇的時間無法與這筆交易的紀錄核對。')

    try:
        fresh = await resolve_modbus_transaction(
            charger_id=charger_id, transaction_id=transaction_id, operator=operator,
            reason=review['reason'], decision=body.decision, note=body.note, expected_account=body.expected_account,
            sample_time=body.sample_time, closing_time=get_utc_timestamp(), energy=body.energy, fee=body.fee,
        )
    except ResolutionPermissionError as error:
        raise HTTPException(403, '管理員目前沒有結案權限。') from error
    except TransactionError as error:
        raise HTTPException(409, '交易已結算或資料有異動，請重新查詢並核對。') from error
    return {'already_resolved': not fresh, 'resolution': await _audit(charger_id, transaction_id)}
