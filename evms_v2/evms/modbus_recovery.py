import json
import math
from pathlib import Path

from .modbus_settlement import ModbusStop
from .transactions import OpenModbusTransaction


STOP_EVENT = 'modbus_stop'


class RecoveryEvidenceError(ValueError):
    """The exception message is the reason recorded for manual reconciliation."""


def _amount(value):
    if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
        raise RecoveryEvidenceError('invalid_log')
    return value


def _same_amount(actual, expected):
    if not math.isclose(actual, expected, rel_tol=1e-9, abs_tol=1e-6):
        raise RecoveryEvidenceError('inconsistent_meter_or_fee')


def _records(log):
    for line in log:
        if not line.endswith('\n'):
            raise RecoveryEvidenceError('incomplete_log')
        record = json.loads(line)
        if not isinstance(record, dict):
            raise RecoveryEvidenceError('invalid_log')
        yield record


def _read_final_stop(log, transaction: OpenModbusTransaction) -> ModbusStop:
    records = _records(log)
    start = next(records, None)
    if not start:
        raise RecoveryEvidenceError('incomplete_log')
    user = start['current_user']
    if (start['charger_id'], start['transaction_id'], start['connector_id'], start['start_time'], start['mode'],
            user['account'], user['id_tag']) != (
            transaction.charger_id, transaction.transaction_id, 0, transaction.start_time, transaction.mode,
            transaction.account, transaction.card_id,
    ):
        raise RecoveryEvidenceError('identity_mismatch')

    rate_multiplier = _amount(user['pricing_rate'])
    meter_start = _amount(start['meter_start'])
    last_meter = meter_start
    last_time = transaction.start_time
    mode, _, price = transaction.mode.partition(':')
    if mode not in {'power', 'time', 'once'}:
        raise RecoveryEvidenceError('unsupported_mode')
    uses_tou = mode == 'power' and price == 'tou'
    rate = 0.0 if uses_tou else _amount(float(price))
    expected_fee = rate * rate_multiplier if mode == 'once' else 0.0
    final = None

    for index, sample in enumerate(records):
        if final is not None:
            raise RecoveryEvidenceError('unexpected_record_after_stop')
        event = sample.get('event')
        if event not in (None, STOP_EVENT) or (index == 0 and event is not None):
            raise RecoveryEvidenceError('invalid_log')

        sample_time = sample['record_time']
        if (type(sample_time) is not int or sample_time < last_time or sample['last_update'] != sample_time
                or (index == 0 and sample_time != transaction.start_time)):
            raise RecoveryEvidenceError('inconsistent_sample_time')
        elapsed = sample_time - transaction.start_time
        if sample['elpsed_time'] != elapsed:
            raise RecoveryEvidenceError('inconsistent_sample_time')

        meter = _amount(sample['meter_value'])
        energy = _amount(sample['charged_energy'])
        fee = _amount(sample['charge_fee'])
        if meter < last_meter or (index == 0 and meter != meter_start):
            raise RecoveryEvidenceError('inconsistent_meter_or_fee')
        _same_amount(energy, round(meter - meter_start, 2))
        delta = round(meter - last_meter, 2)
        if mode == 'power':
            if uses_tou:
                rate = _amount(sample['tou_price'])
                band = sample.get('tou_name')
                if delta and (not isinstance(band, str) or not band.strip() or band == 'N/A'):
                    raise RecoveryEvidenceError('missing_recorded_tariff')
            expected_fee += delta * rate * rate_multiplier
        elif mode == 'time':
            expected_fee = (elapsed / 60) * rate * rate_multiplier
        _same_amount(fee, expected_fee)

        last_meter, last_time = meter, sample_time
        if event == STOP_EVENT:
            final = ModbusStop(transaction.charger_id, transaction.transaction_id, transaction.account,
                               sample_time, energy, fee)

    if final is None:
        raise RecoveryEvidenceError('missing_stop_evidence')
    return final


def modbus_log_path(log_dir: Path, charger_id: str, transaction_id: int) -> Path:
    if any(char in charger_id for char in '/\\:\0'):
        raise RecoveryEvidenceError('invalid_log_path')
    path = (log_dir / f'{transaction_id}_{charger_id}.log').resolve()
    if path.parent != log_dir.resolve():
        raise RecoveryEvidenceError('invalid_log_path')
    return path


def recover_stop(log_dir: Path, transaction: OpenModbusTransaction) -> ModbusStop:
    if transaction.matches != 1:
        raise RecoveryEvidenceError('ambiguous_transaction')
    if not transaction.account:
        raise RecoveryEvidenceError('missing_account')
    try:
        path = modbus_log_path(log_dir, transaction.charger_id, transaction.transaction_id)
        with path.open(encoding='utf-8') as log:
            return _read_final_stop(log, transaction)
    except FileNotFoundError as error:
        raise RecoveryEvidenceError('missing_log') from error
    except OSError as error:
        raise RecoveryEvidenceError('unreadable_log') from error
    except RecoveryEvidenceError:
        raise
    except (ValueError, TypeError, KeyError, OverflowError) as error:
        raise RecoveryEvidenceError('invalid_log') from error
