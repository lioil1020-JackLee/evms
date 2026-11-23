import asyncio
import json
import logging
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

import coloredlogs
from aiomysql import MySQLError
from fastapi import APIRouter, Request
from fastapi_utilities import repeat_every
from pymodbus.client import AsyncModbusTcpClient
from pymodbus.exceptions import ConnectionException, ModbusIOException
from pymodbus.framer import ModbusRtuFramer

from .charger_handler.tariff import get_tou_rate
from .modbus_recovery import STOP_EVENT, RecoveryEvidenceError, recover_stop
from .modbus_settlement import ModbusStop, stop_journal
from .public import LOGGER_STYLES, Link_MySQL, Tou_Toolbox, get_utc_timestamp
from .settings import SQL_DB, TRA_LOG_PATH
from .transactions import TransactionError, create_transaction, list_open_modbus_transactions


# no_ocpp_charger = FastAPI()
no_ocpp_charger = APIRouter()
my_sql = Link_MySQL(SQL_DB)
tou_tool = Tou_Toolbox()

logger = logging.getLogger('noOCPP')
coloredlogs.install(
    level="INFO",
    fmt=LOGGER_STYLES.FORMAT,
    field_styles=LOGGER_STYLES.FIELD_STYLES)

class no_ocpp():
    def __init__(self, host: str, port: int, charger_id: str, rated_power: int, alias: str, charger_num: int, mode: str, dev_id: int):
        self.meter = {}
        self.card = None
        self._last_card = None
        self.host = host
        self.port = port
        self.legal = False

        self.switch = False
        self.beep = 0
        self.user_info = {}
        self.t_info = {}
        self.t_start = {}
        self.charge_timer = 0
        self._transaction_lock = asyncio.Lock()
        self._pending_stop: ModbusStop | None = None
        self._stop_recorded = False

        self.charger_id = charger_id
        self.rated_power = rated_power
        self.alias = alias
        self.charger_num = charger_num

        self.mode = mode
        self.tou_table = {}

        self.low_power = 0
        self.client = AsyncModbusTcpClient(host=self.host, port=self.port, framer=ModbusRtuFramer)

    async def init_connect(self):
        await self.client.connect()

    def f1_format(self, dword: list, unit: float):
        low_word, high_word = dword
        ticks = ((high_word & 0x00FF) << 16) | low_word
        return ticks * unit

    def f5_format(self, raw_data: int):
        return True if raw_data%2 == 1 else False

    def fill_digits(self, hex_str: str, digits: int):
        temp = hex_str
        while len(temp)<digits:
            temp = '0' + temp
        return temp

    def get_meter_value(self, raw_data: list):
        read_data = {}
        value_data = raw_data[16:]
        read_data['total_energy'] = round(self.f1_format(value_data[0:2], unit=0.01), 2)
        read_data['voltage'] = round(self.f1_format(value_data[2:4], unit=0.1), 1)
        read_data['current'] = round(self.f1_format(value_data[4:6], unit=0.001), 3)
        read_data['power'] = round(self.f1_format(value_data[6:8], unit=0.001), 3)
        read_data['switch'] = self.f5_format(raw_data[3])
        return read_data

    def get_card_value(self, raw_data: list):
        lo = hex(raw_data[0])[2:].upper()
        hi = hex(raw_data[1])[2:].upper()
        return self.fill_digits(hi, 4) + self.fill_digits(lo, 4)

    async def device_com(self):
        try:
            # async with AsyncModbusTcpClient(host=self.host, port=self.port, framer=ModbusRtuFramer) as client:
            # self.client = AsyncModbusTcpClient(host=self.host, port=self.port, framer=ModbusRtuFramer)
            if self.client.is_closing:
                await self.client.connect()

            meter_raw = await self.client.read_holding_registers(address=0, count=24, slave=1)
            self.meter = self.get_meter_value(meter_raw.registers)
            if self.beep > 0:
                await self.client.write_register(address=4, value=self.beep, slave=2)
                self.beep = 0
            if self.meter['switch'] != self.switch:
                await self.client.write_coil(address=2, value = self.switch, slave = 1)
                self.meter['switch'] = self.switch
            logger.debug(f'{self.charger_id} Meter: {self.meter}')

            card_raw = await self.client.read_holding_registers(address=0, count=2, slave=2)
            self.card = self.get_card_value(card_raw.registers)
            logger.debug(f'{self.charger_id} Card: {self.card}')

            # self.client.close()

        except ModbusIOException as ex:
            if not self.client.is_closing:
                self.client.close()
            logger.error(f'{self.charger_id}: {str(ex)}')
        except ConnectionException as ex:
            if not self.client.is_closing:
                self.client.close()
            logger.error(f'{self.charger_id}: {str(ex)}')

    async def start_transaction(self, user):
        async with self._transaction_lock:
            if self.t_start:
                return
            if stop_journal.has_pending(self.charger_id):
                raise TransactionError(f'Pending Modbus settlement on {self.charger_id}')

            mode, _, price = self.mode.partition(':')
            start_fee = float(price) * user['PricingRate'] if mode == 'once' else 0
            if mode == 'power' and price == 'tou':
                profiles = await my_sql.link_and_exec(
                    'SELECT t.* FROM `Tou` t JOIN `LiveSettings` s ON s.`Tou` = t.`ProfileName` '
                    'WHERE s.`Name` = %s', params=('Default',),
                )
                if not profiles:
                    raise TransactionError('Missing Modbus TOU profile')
                self.tou_table = tou_tool.from_sql_to_tou(profiles[0])
            elif mode in {'power', 'time'}:
                float(price)  # Reject malformed rates before energizing the relay.

            start_time = get_utc_timestamp()
            start_meter = self.meter['total_energy']
            t_id = await create_transaction(
                charger_id=self.charger_id, alias=self.alias, connector_id=0,
                id_suffix=self.charger_num, account=user['Account'], card_id=user['CardId'],
                user_name=user['Name'], start_time=start_time, mode=self.mode,
            )
            self.user_info = user
            self.t_start = {
                'transaction_id': t_id,
                'charger_id': self.charger_id,
                'connector_id': 0,
                'alias': self.alias,
                'ip_addr': self.host,
                'current_user': {
                    'account': user['Account'],
                    'name': user['Name'],
                    'line_uid': user['LineUid'],
                    'balance': user['Balance'],
                    'id_tag': user['CardId'],
                    'pricing_rate': user['PricingRate'],
                },
                'start_time': start_time,
                'meter_start': start_meter,
                'mode': self.mode,
            }
            self.t_info = {
                'record_time': start_time,
                'charging_power': 0.0,
                'charged_energy': 0.0,
                'charge_fee': start_fee,
                'meter_value': start_meter,
                'elpsed_time': 0,
                'tou_price': 0,
                'tou_name': 'N/A',
                'last_update': start_time,
            }
            self.low_power = 0
            self._write_samples(self.t_start, self.t_info)
            self.switch = True
            logger.info('%s started transaction %s', self.charger_id, t_id)

    def _write_samples(self, *samples, durable=False):
        file_name = f"{TRA_LOG_PATH}/{self.t_start['transaction_id']}_{self.charger_id}.log"
        try:
            with open(file_name, mode='a', encoding='utf-8') as log:
                log.write(''.join(json.dumps(sample, ensure_ascii=False) + '\n' for sample in samples))
                if durable:
                    log.flush()
                    os.fsync(log.fileno())
        except OSError:
            logger.exception('Could not write Modbus transaction log %s', file_name)

    def get_tou(self):
        return get_tou_rate(self.tou_table, datetime.now(timezone(timedelta(hours=8))))

    def log_t_info(self, *, write=True):
        last_meter = self.t_info['meter_value']
        reading = self.meter['total_energy']
        if reading < last_meter:
            logger.warning('%s meter regressed from %s to %s', self.charger_id, last_meter, reading)
        meter = max(last_meter, reading)
        period_energy = round(meter - last_meter, 2)
        now = get_utc_timestamp()
        elapsed = max(0, now - self.t_start['start_time'])
        mode, _, price = self.t_start['mode'].partition(':')
        tou_price = 0
        tou_name = 'N/A'
        charge_fee = self.t_info['charge_fee']
        pricing_rate = self.user_info['PricingRate']

        if mode == 'time':
            charge_fee = (elapsed / 60) * float(price) * pricing_rate
        elif mode == 'power':
            if price == 'tou':
                tou_name, tou_price = self.get_tou()
                fee_rate = tou_price
            else:
                fee_rate = float(price)
            charge_fee += period_energy * fee_rate * pricing_rate

        self.t_info = {
            'record_time': now,
            'charging_power': self.meter['power'],
            'charged_energy': round(meter - self.t_start['meter_start'], 2),
            'charge_fee': charge_fee,
            'meter_value': meter,
            'elpsed_time': elapsed,
            'tou_price': tou_price,
            'tou_name': tou_name,
            'last_update': now,
        }
        if write:
            self._write_samples(self.t_info)
        return period_energy

    async def stop_transaction(self):
        async with self._transaction_lock:
            if not self.t_start:
                return
            self.switch = False
            if self._pending_stop is None:
                self.log_t_info(write=False)
                self._pending_stop = ModbusStop(
                    charger_id=self.charger_id, transaction_id=self.t_start['transaction_id'],
                    account=self.user_info['Account'], stop_time=self.t_info['last_update'],
                    energy=self.t_info['charged_energy'], fee=self.t_info['charge_fee'],
                )
                self._write_samples({**self.t_info, 'event': STOP_EVENT}, durable=True)
            if not self._stop_recorded:
                self._pending_stop = stop_journal.record(self._pending_stop)
                self._stop_recorded = True

            await stop_journal.settle(self._pending_stop)
            self.user_info = {}
            self.t_info = {}
            self.t_start = {}
            self.charge_timer = 0
            self.low_power = 0
            self._pending_stop = None
            self._stop_recorded = False

    async def during_transaction(self):
        self.charge_timer += 1
        if self.charge_timer >= 7:
            period_energy = self.log_t_info()
            logger.info(f'{self.charger_id} Meter: {self.meter}')
            if period_energy <= 0.1:
                self.low_power += 1
                logger.info(f'{self.charger_id} Low Power Output Detected.({self.low_power}/3)')
            else:
                self.low_power = 0
            if self.low_power >=3:
                logger.info(f'{self.charger_id}                      Looks Like No EV is Charging. Transaction Will Stop Automatically.')
                await self.stop_transaction()
                return
            self.charge_timer = 0

        await asyncio.sleep(0.1)

    async def control_loop(self):
        new_card = (self._last_card is not None and self.card not in (None, '00000000')
                    and self.card != self._last_card)
        self._last_card = self.card
        if self._pending_stop:
            await self.stop_transaction()
            return
        if self.t_start:
            if new_card:
                if self.card == self.user_info['CardId']:
                    self.beep = 1
                    await self.stop_transaction()
                    return
                self.beep = 2
            if self.meter.get('switch'):
                await self.during_transaction()
        elif new_card and self.meter.get('switch') is False:
            users = await my_sql.link_and_exec(
                'SELECT `Account`, `Balance`, `Deactive`, `LineUid`, `Name`, `PricingRate`, `CardId` '
                'FROM `User` WHERE `CardId` = %s', params=(self.card,),
            )
            if users:
                await self.start_transaction(users[0])
                self.beep = 1
            else:
                self.beep = 2

@no_ocpp_charger.get('/')
async def root(request: Request):
    return 'hello world'


class devices:
    device: list = []
    runner = [False, False, False, False, False]


@no_ocpp_charger.on_event('startup')
async def recover_unqueued_stops():
    transactions = await list_open_modbus_transactions()
    known = {(item.charger_id, item.transaction_id) for item in stop_journal.pending()}
    known.update((row['charger_id'], row['transaction_id']) for row in stop_journal.reviews())
    for transaction in transactions:
        key = (transaction.charger_id, transaction.transaction_id)
        if key in known:
            continue
        try:
            stop = recover_stop(Path(TRA_LOG_PATH), transaction)
        except RecoveryEvidenceError as error:
            stop_journal.mark_review(*key, str(error))
            logger.warning('Modbus transaction %s on %s requires manual reconciliation: %s',
                           transaction.transaction_id, transaction.charger_id, error)
        else:
            stop_journal.record(stop)
        known.add(key)


@no_ocpp_charger.on_event('startup')
@repeat_every(seconds=5)
async def retry_pending_stops():
    try:
        pending = stop_journal.pending()
        review = {(row['charger_id'], row['transaction_id']) for row in stop_journal.reviews()}
    except (OSError, sqlite3.Error):
        logger.exception('Could not read the Modbus settlement journal')
        return

    for stop in pending:
        if (stop.charger_id, stop.transaction_id) in review:
            continue
        try:
            await stop_journal.settle(stop)
        except TransactionError:
            logger.exception('Modbus settlement %s on %s requires manual reconciliation',
                             stop.transaction_id, stop.charger_id)
            try:
                stop_journal.mark_review(stop.charger_id, stop.transaction_id, 'settlement_conflict')
            except (OSError, sqlite3.Error):
                logger.exception('Could not mark the Modbus settlement for reconciliation')
        except (MySQLError, OSError, sqlite3.Error):
            logger.exception('Modbus settlement %s on %s will be retried', stop.transaction_id, stop.charger_id)


@no_ocpp_charger.on_event('startup')
async def init_the_chargers():
    sql = my_sql.get_sql_of_query(table = 'Charger', target = ['ChargerId', 'RatedPower', 'Alias', 'ChargerNo', 'Mode', 'IP'], like = {'ChargerId': '%NoOCPP%'})
    sql_result = await my_sql.link_and_exec(sql)
    if len(sql_result) >0:
        for n, i in enumerate(sql_result):
            devices.device.append(no_ocpp(
                host = i['IP'],
                port = 502,
                charger_id = i['ChargerId'],
                rated_power = i['RatedPower'],
                alias = i['Alias'],
                charger_num = 9*100 + i['ChargerNo'],
                mode = i['Mode'],
                dev_id = n
            ))
            devices.runner[n] = True
            await devices.device[n].init_connect()
            logger.info(f'{i["ChargerId"]}({i["Alias"]}) initialize finished. Start Running in {i["Mode"]} mode.')


@no_ocpp_charger.on_event('startup')
@repeat_every(seconds=1, wait_first=True, raise_exceptions=True)
async def device1_control():
    if devices.runner[0] == True:
        local_device = devices.device[0]
        await local_device.device_com()
        try:
            await local_device.control_loop()
        except (TransactionError, MySQLError, OSError, ValueError, sqlite3.Error):
            logger.exception('%s transaction operation failed', local_device.charger_id)
    else:
        pass


@no_ocpp_charger.on_event('startup')
@repeat_every(seconds=1, wait_first=True, raise_exceptions=True)
async def wait_in_line():
    pass
