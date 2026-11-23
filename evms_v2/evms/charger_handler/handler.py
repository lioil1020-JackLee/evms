from dataclasses import dataclass
from aiomysql import MySQLError
from fastapi import WebSocket
from ..public import Link_MySQL,  LOGGER_STYLES, Tou_Toolbox
from ..public import formatted_to_struct, get_utc_timestamp, camel_to_snake, get_utc_formated, formatted_to_timestamp, get_utc_formatted_tomorrow
from ..settings import SQL_DB, TRA_LOG_PATH, DEFAULT_TOU, LINE_SERVICE
from ..transactions import (
    TransactionError, create_transaction, open_transaction_id, settle_transaction, transaction_is_settled,
)
from typing import Any
from .tariff import get_tou_rate

from .manufactor.ZerovaTech import ZerovaTech_7kw
from .manufactor.TongYa import TongYa_7kw
from .manufactor.Phoenix import Phoenix_AC

import logging, coloredlogs, json, base64
from datetime import timedelta
if LINE_SERVICE == True:
    from .. line_bot import send_line_message

@dataclass
class Charger_Status:
    charger_no: int
    charger_id: str
    alias: str
    ip_addr: str
    last_update: int
    status: dict[str, str]
    error_code: dict[str, str]
    info: dict[str, str]
    transaction_info: dict

brand_sel = {
    'ZerovaTech': ZerovaTech_7kw,
    'TongYa': TongYa_7kw,
    'Phoenix': Phoenix_AC
}

SUPPORTED_ACTIONS = {
    'boot_notification', 'status_notification', 'heartbeat', 'authorize',
    'start_transaction', 'meter_values', 'stop_transaction',
}

my_sql = Link_MySQL(SQL_DB)
tou_tool = Tou_Toolbox()

logger = logging.getLogger('chargers')
coloredlogs.install(
    level="DEBUG",
    fmt=LOGGER_STYLES.FORMAT,
    field_styles=LOGGER_STYLES.FIELD_STYLES)

def get_b64_encoded(raw_str: str)-> str:
    return base64.b64encode(raw_str.encode()).decode()


class Ocpp_v16:
    def __init__(self, manufactor: str, charger_no: int, charger_id: str, alias:str, websocket: WebSocket, demand_control: bool = False):
        self._handled_msg: dict #整理過的訊息
        self._response_payload: dict # => [3, msg_id: str, payload: dict] 回應的訊息
        self._send_command: list # [] 送出的命令
        self._ocpp_function: str #ocpp訊息類型識別
        self._msg_handler = brand_sel[manufactor]()
        # self._msg_handler = ZerovaTech_7kw()
        self._waiting: dict = {}
        self._sended_json: dict = {}
        client_info:Any = websocket.client
        self.websocket = websocket
        self._tou_table: dict = {}
        self.current_transaction: dict = {}
        self._start_requests = {}
        self._stop_notification = None
        self.demand_control:bool = demand_control
        self._rated_power:float = 0

        # 定義transaction info
        self._default_transaction_info = {
                'transaction_id': 0,
                'charged_energy': 0,
                'charge_fee': 0,
                'start_time': 0,
                'elpsed_time': 0,
                'meter_start': 0,
                'meter_value': 0,
                'charging_power': 0,
                'last_update': 0,
                'current_user': {
                    'account': None,
                    'name': None,
                    'line_uid': None,
                    'balance': 0,
                    'id_tag': None,
                    'pricing_rate': 1
                },
                # 'demand': {'rated': 0, 'limited': 0, 'request': 0, "queue": 999},
                'mode': 'power:tou'
        }

        self.charger_info = Charger_Status(
            charger_no = charger_no,
            charger_id = charger_id,
            alias = alias,
            ip_addr = client_info.host,
            last_update=get_utc_timestamp(),
            status= {'c1':'', 'c2':''},
            error_code = {'c1':'', 'c2':''},
            info = {'c1':'', 'c2':''},
            transaction_info = {
                'c1': dict(self._default_transaction_info),
                'c2': dict(self._default_transaction_info)
            }
        )

    async def _load_tariff(self):
        profiles = await my_sql.link_and_exec(
            'SELECT t.* FROM `Tou` t JOIN `LiveSettings` s ON s.`Tou` = t.`ProfileName` '
            'WHERE s.`Name` = %s', params=('Default',),
        )
        self._tou_table = tou_tool.from_sql_to_tou(profiles[0]) if profiles else DEFAULT_TOU

    def _get_rate(self, mode, charger_time):
        kind, _, price = mode.partition(':')
        if kind != 'power':
            return 'N/A', 0
        try:
            return 'fix', float(price)
        except ValueError:
            current_time = formatted_to_struct(charger_time) + timedelta(hours=8)
            return get_tou_rate(self._tou_table, current_time)

    def _updated_transaction_info(self, transaction_info, meter_kwh, meter_kw, tou_price):
        current_time = get_utc_timestamp()
        elapsed = max(0, current_time - transaction_info['start_time'])
        # A reordered or regressed reading must not undo a previously billed sample.
        meter_kwh = max(meter_kwh, transaction_info['meter_value'])
        period_energy = meter_kwh - transaction_info['meter_value']
        pricing_rate = transaction_info['current_user']['pricing_rate']
        fee = transaction_info['charge_fee'] + period_energy * tou_price * pricing_rate
        mode, _, price = transaction_info['mode'].partition(':')
        if mode == 'time':
            fee = (elapsed // 60) * float(price)
        return {
            **transaction_info,
            'charged_energy': meter_kwh - transaction_info['meter_start'],
            'charge_fee': fee,
            'elpsed_time': elapsed,
            'meter_value': meter_kwh,
            'charging_power': meter_kw,
            'last_update': current_time,
        }

    def _transaction_logging(self, transaction_id, charger_time, tou_price, tou_name, transaction_info, *, starting=False):
        connector_id = transaction_id % 10
        charger_id = self.charger_info.charger_id
        current_user = transaction_info['current_user']
        log_string: str = ''

        log = {
            'record_time': formatted_to_timestamp(charger_time),
            'charging_power': round(transaction_info['charging_power'], 4),
            'charged_energy': round(transaction_info['charged_energy'], 2),
            'charge_fee': round(transaction_info['charge_fee'],4),
            'meter_value': transaction_info['meter_value'],
            'elpsed_time': transaction_info['elpsed_time'],
            'tou_price': tou_price,
            'tou_name': tou_name,
            # 'demand': transaction_info['demand'],
            'last_update': get_utc_timestamp()
        }
        log_string = json.dumps(log, ensure_ascii=False) + '\n'

        if starting:
            log0 = {
                'transaction_id': transaction_id,
                'charger_id': charger_id,
                'connector_id': connector_id,
                'alias': self.charger_info.alias,
                'ip_addr': self.charger_info.ip_addr,
                'current_user': current_user,
                'start_time': transaction_info['start_time'],
                'meter_start': transaction_info['meter_start'],
                'charger_start_time': charger_time,
                'mode': transaction_info['mode']
            }
            log_string = json.dumps(log0, ensure_ascii=False) + '\n' + log_string


        file_name = f'{TRA_LOG_PATH}/{transaction_id}_{charger_id}.log'

        try:
            with open(file_name, mode='a', encoding='utf-8') as log_file:
                log_file.write(log_string)
        except OSError:
            logger.exception('Could not write OCPP transaction log %s', file_name)

    def _read_transaction_log(self, transaction_id):
        charger_id = self.charger_info.charger_id
        file_name = f'{TRA_LOG_PATH}/{transaction_id}_{charger_id}.log'
        with open(file_name, mode = 'r', encoding= 'utf-8') as fr:
            recovery_data = [json.loads(line.rstrip('\n')) for line in fr.readlines()]
        first_data = recovery_data[0]
        last_data = recovery_data[-1]
        if first_data['transaction_id'] != transaction_id or first_data['charger_id'] != charger_id:
            raise TransactionError(f'Mismatched recovery log for transaction {transaction_id}')
        return first_data, last_data

    async def _recover_transaction(self, transaction_id):
        await self._load_tariff()
        first_data, last_data = self._read_transaction_log(transaction_id)
        return {
            'transaction_id': transaction_id,
            'charged_energy': last_data['charged_energy'],
            'charge_fee': last_data['charge_fee'],
            'start_time': first_data['start_time'],
            'elpsed_time': last_data['elpsed_time'],
            'meter_start': first_data['meter_start'],
            'meter_value': last_data['meter_value'],
            'charging_power': last_data['charging_power'],
            'last_update': last_data['last_update'],
            'current_user': first_data['current_user'],
            # 'demand': last_data['demand'],
            'mode': first_data['mode']
        }

    async def on_handler(self, ocpp_msg: list):
        ocpp_msgid = ocpp_msg[1]
        self._ocpp_function = camel_to_snake(ocpp_msg[2])
        if self._ocpp_function not in SUPPORTED_ACTIONS:
            response = [4, ocpp_msgid, 'NotImplemented', 'Unsupported OCPP action', {}]
            await self.websocket.send_json(response)
            return response

        self._handled_msg = getattr(self._msg_handler, self._ocpp_function)(recv_msg=ocpp_msg)
        try:
            await getattr(self, f'_on_{self._ocpp_function}')()
        except (TransactionError, MySQLError) as error:
            logger.warning('%s: %s', self.charger_info.charger_id, error)
            response = [4, ocpp_msgid, 'InternalError', 'Transaction operation failed', {}]
        else:
            response = [3, ocpp_msgid, self.response_payload]
        await self.websocket.send_json(response)

        return response

    async def _on_boot_notification(self): #->self.response_payload ###########完成#####################
        # self._handled_msg = {
        #     'charger_id': str,
        #     'model': str,
        #     'serial_number': str,
        #     'firmware_ver': str,
        #     'vendor': str
        # }
        boot_auth = 'Rejected'
        try:
            charger_id = self._handled_msg.get('charger_id')
            sql = my_sql.get_sql_of_query(target=['*'], table='Charger', like = {'ChargerId': charger_id})
            sql_result = await my_sql.link_and_exec(sql)
            if len(sql_result) > 0:
                boot_auth = 'Accepted'
                mode = sql_result[0]['Mode']
                self._rated_power = sql_result[0]['RatedPower']

                for connector in ['c1', 'c2']:
                    self.charger_info.transaction_info[connector]['mode'] = mode
                    # self.charger_info.transaction_info[connector]['demand'] = {
                    #     'rated': rated_power,
                    #     'limited': rated_power,
                    #     'request': rated_power,
                    #     "queue": 999
                    # }



        except Exception as ex:
            logging.warning(str(ex))

        self.response_payload = {'currentTime': get_utc_formated(), 'interval': 60, 'status': 'Accepted'}

    async def _on_status_notification(self): #->self.response_payload ###########完成#####################
        # self._handled_msg = {
        #     'connector_id': int,
        #     'error_code': str,
        #     'info': str,
        #     'status': str,
        #     'timestamp': str
        # }
        self.response_payload = {}

    async def _on_heartbeat(self): #->self.response_payload ###########完成#####################
        self.response_payload = {'currentTime': get_utc_formated()}

    async def _on_authorize(self): ###完成####
        # self._handled_msg = {
        #     'id_tag': str
        # }
        auth = 'Invalid'
        try:
            charger_id = self.charger_info.charger_id
            id_tag = self._handled_msg['id_tag']

            if len(self._waiting) == 0: #沒人在等待充電
                sql = my_sql.get_sql_of_query(target = ['Exclusive'], table = 'Charger', like = {'ChargerId': charger_id})
                sql_result = await my_sql.link_and_exec(sql)
                exclusive = sql_result[0]['Exclusive']

                sql = my_sql.get_sql_of_query(target = ['Account', 'Balance', 'Deactive', 'LineUid', 'Name', 'PricingRate'], table = 'User', like = {'CardId': f'{id_tag}'})
                sql_result = await my_sql.link_and_exec(sql)
                if len(sql_result) >0: #有此張卡
                    balance = sql_result[0]['Balance']
                    deactive = sql_result[0]['Deactive']
                    account = sql_result[0]['Account']
                    if balance > 10 and deactive != 1:
                        if exclusive == None or exclusive == account:
                            auth = 'Accepted'
                            self._waiting = {
                                'account': account,
                                'name': sql_result[0]['Name'],
                                'line_uid': sql_result[0]['LineUid'],
                                'balance': balance,
                                'id_tag': id_tag,
                                'pricing_rate': sql_result[0]['PricingRate']
                            }
                        else:
                            auth = 'Blocked'
                    else:
                        auth = 'Expired'

        except Exception as ex:
            logging.warning(str(ex))

        self.response_payload = {"idTagInfo": {"status": auth}}

    async def _on_start_transaction(self):
        self._new_start = False
        connector_id = self._handled_msg['connector_id']
        connector = f'c{connector_id}'
        meter_start = self._handled_msg['meter_start']
        card_id = self._handled_msg['id_tag']
        charger_time = self._handled_msg['timestamp']
        request = (card_id, charger_time, meter_start)
        previous = self._start_requests.get(connector)
        if previous and previous[0] == request:
            self.response_payload = {'transactionId': previous[1], 'idTagInfo': {'status': 'Accepted'}}
            return

        charger_id = self.charger_info.charger_id
        if connector in self.charger_info.transaction_info:
            active_id = await open_transaction_id(charger_id, connector_id)
            if active_id is not None:
                try:
                    first, _ = self._read_transaction_log(active_id)
                    original = (first['current_user']['id_tag'], first['charger_start_time'], first['meter_start'])
                except (OSError, KeyError, ValueError, IndexError) as error:
                    raise TransactionError(f'Unable to confirm replay of open transaction {active_id}') from error
                if original != request:
                    raise TransactionError(f'Unsettled transaction {active_id} on connector {connector_id}')
                self._start_requests[connector] = (request, active_id)
                self.response_payload = {'transactionId': active_id, 'idTagInfo': {'status': 'Accepted'}}
                return

        user = self._waiting
        if connector not in self.charger_info.transaction_info or user.get('id_tag') != card_id:
            self.response_payload = {'transactionId': 0, 'idTagInfo': {'status': 'Invalid'}}
            return

        settings = await my_sql.link_and_exec('SELECT `Mode` FROM `Charger` WHERE `ChargerId` = %s',
                                              params=(charger_id,))
        if not settings:
            raise TransactionError(f'Missing charger {charger_id}')
        mode = settings[0]['Mode']
        kind, _, price = mode.partition(':')
        try:
            formatted_to_struct(charger_time)
            fee = int(price) if kind == 'once' else 0.0
        except ValueError as error:
            raise TransactionError('Invalid OCPP start time or fee') from error
        if kind == 'power':
            await self._load_tariff()
        start_time = get_utc_timestamp()
        transaction_id = await create_transaction(
            charger_id=charger_id, alias=self.charger_info.alias, connector_id=connector_id,
            id_suffix=self.charger_info.charger_no * 10 + connector_id, account=user['account'],
            card_id=card_id, user_name=user['name'], start_time=start_time, mode=mode,
        )
        transaction_info = {
            **self._default_transaction_info,
            'transaction_id': transaction_id,
            'charge_fee': fee,
            'start_time': start_time,
            'last_update': start_time,
            'meter_start': meter_start,
            'meter_value': meter_start,
            'current_user': user,
            'mode': mode,
        }
        self._waiting = {}
        self.charger_info.transaction_info[connector] = transaction_info
        self._start_requests[connector] = (request, transaction_id)
        self._new_start = True
        self._transaction_logging(transaction_id, charger_time, 0, 'N/A', transaction_info, starting=True)
        self.current_transaction[transaction_id] = {
            'charger_id': charger_id,
            'rated': self._rated_power,
            'limit_req': self._rated_power,
            'limit_now': self._rated_power,
            'queue': 999,
        }
        self.response_payload = {'transactionId': transaction_id, 'idTagInfo': {'status': 'Accepted'}}

    async def _on_meter_values(self):
        self._process_meter = False
        transaction_id = self._handled_msg['transaction_id']
        connector = f'c{self._handled_msg["connector_id"]}'
        transaction_info = self.charger_info.transaction_info[connector]
        self.response_payload = {}
        if transaction_id <= 0:
            return
        if transaction_info['transaction_id'] == transaction_id:
            self._process_meter = True
        elif transaction_info['transaction_id'] == 0:
            try:
                if not await transaction_is_settled(self.charger_info.charger_id, transaction_id):
                    self.charger_info.transaction_info[connector] = await self._recover_transaction(transaction_id)
                    self._process_meter = True
            except (TransactionError, OSError, ValueError, KeyError, IndexError):
                logger.warning('Unable to recover OCPP transaction %s', transaction_id, exc_info=True)
                await self.websocket.send_json([2, 'fail-stop', 'RemoteStopTransaction', {'transactionId': transaction_id}])

    async def _on_stop_transaction(self):
        self._stop_notification = None
        transaction_id = self._handled_msg['transaction_id']
        charger_id = self.charger_info.charger_id
        connector = f'c{transaction_id % 10}'
        settled = await transaction_is_settled(charger_id, transaction_id)
        if not settled:
            transaction_info = self.charger_info.transaction_info.get(connector, {})
            try:
                if transaction_info.get('transaction_id') != transaction_id:
                    transaction_info = await self._recover_transaction(transaction_id)
                charger_time = self._handled_msg['timestamp']
                formatted_to_struct(charger_time)
                tou_name, tou_price = self._get_rate(transaction_info['mode'], charger_time)
                final = self._updated_transaction_info(
                    transaction_info, self._handled_msg['meter_stop'], 0, tou_price,
                )
            except (OSError, ValueError, KeyError, IndexError) as error:
                raise TransactionError(f'Unable to calculate stop for transaction {transaction_id}') from error

            if await settle_transaction(
                charger_id=charger_id, transaction_id=transaction_id,
                account=final['current_user']['account'], stop_time=final['last_update'],
                energy=final['charged_energy'], fee=final['charge_fee'],
            ):
                self._transaction_logging(transaction_id, charger_time, tou_price, tou_name, final)
                self._stop_notification = final

        self.current_transaction.pop(transaction_id, None)
        active = self.charger_info.transaction_info.get(connector)
        if active and active['transaction_id'] == transaction_id:
            self.charger_info.transaction_info[connector] = dict(self._default_transaction_info)
        self.response_payload = {'idTagInfo': {'status': 'Accepted'}}

    async def after_handler(self):
        await getattr(self, f'_after_{self._ocpp_function}')()

    async def _after_boot_notification(self):
        # self._handled_msg = {
        #     'charger_id': str,
        #     'model': str,
        #     'serial_number': str,
        #     'firmware_ver': str,
        #     'vendor': str
        # }
        default_tx_profile = {
            "connectorId": 1,
            "csChargingProfiles": {
                "chargingProfileId": 3,

                "stackLevel": 1,
                "chargingProfilePurpose": "TxDefaultProfile",
                "chargingProfileKind": "Absolute",
                "chargingSchedule": {
                    "chargingRateUnit": "W",
                    "chargingSchedulePeriod": [{"startPeriod": 0, "limit": 7000, "numberPhases": 1}]
                }
            }
        }
        set_default_charging_profile = [2, 'Set-Default-TxProfile', 'SetChargingProfile', default_tx_profile]
        await self.websocket.send_json(set_default_charging_profile)

    async def _after_status_notification(self):
        # self._handled_msg = {
        #     'connector_id': int,
        #     'error_code': str,
        #     'info': str,
        #     'status': str,
        #     'timestamp': str
        # }
        # 從charger info讀入
        connector_id = self._handled_msg['connector_id']

        # Drop掉connector_id=0的資訊
        if connector_id >0:
            connector = f"c{self._handled_msg.get('connector_id')}"
            # 結束充電後復歸
            last_status = self.charger_info.status[connector]
            idle_status = ['Available']
            if (self._handled_msg['status'] == 'Available') and (last_status not in idle_status):
                self.charger_info.transaction_info[connector] = dict(self._default_transaction_info)
                self._waiting = {}

            # 更新狀態
            self.charger_info.status[connector] = self._handled_msg['status']
            self.charger_info.info[connector] = self._handled_msg['info']
            self.charger_info.error_code[connector] = self._handled_msg['error_code']
            self.charger_info.last_update = formatted_to_timestamp(self._handled_msg['timestamp'])

    async def _after_heartbeat(self): #####沒事情可做#####
        pass

    async def _after_authorize(self): #####沒事情可做#####
        # self._handled_msg = {
        #     'id_tag': str
        # }
        pass

    async def _after_start_transaction(self):
        if not self._new_start:
            return
        connector = f"c{self._handled_msg['connector_id']}"
        transaction_info = self.charger_info.transaction_info[connector]
        user_info = transaction_info['current_user']
        m_name, _, m_price = transaction_info['mode'].partition(':')
        if LINE_SERVICE == True:
            translate = {'once': '計次收費', 'power': '計量收費', 'time': '以分計費', 'tou': '時間電價'}
            fee_mode = translate[m_name]
            try:
                fee_price = translate[m_price]
            except:
                fee_price = m_price

            current_user = user_info
            try:
                if 'line_uid' in current_user:
                    if current_user['line_uid'] != None:
                        if len(current_user['line_uid'])>0:
                            line_uid = current_user['line_uid']
                            l_msg  = f'親愛的 {current_user["name"]} 您好:\n'
                            l_msg += f'您的餘額尚有 {round(current_user["balance"], 2)},\n'
                            l_msg += f'即將開始為您的車輛充電.\n'
                            l_msg += f'計費模式為 {fee_mode} : {fee_price}'
                            send_line_message(line_uid, l_msg)
            except:
                pass


    async def _after_meter_values(self):
        if not self._process_meter:
            return
        transaction_id = self._handled_msg['transaction_id']
        connector = f"c{self._handled_msg['connector_id']}"
        transaction_info = self.charger_info.transaction_info[connector]
        charger_time = self._handled_msg['timestamp']
        tou_name, tou_price = self._get_rate(transaction_info['mode'], charger_time)
        updated = self._updated_transaction_info(
            transaction_info, self._handled_msg['meter_kwh'], self._handled_msg['meter_kw'], tou_price,
        )
        self.charger_info.transaction_info[connector] = updated
        self._transaction_logging(transaction_id, charger_time, tou_price, tou_name, updated)

        demand = self.current_transaction.get(transaction_id)
        if self.demand_control and demand and demand['limit_req'] != demand['limit_now']:
            await self.set_power_limit(transaction_id=transaction_id, power_limit=demand['limit_req'])

    async def _after_stop_transaction(self):
        final = self._stop_notification
        self._stop_notification = None
        if LINE_SERVICE and final:
            current_user = final['current_user']
            line_uid = current_user.get('line_uid')
            if line_uid:
                message = (f'親愛的 {current_user["name"]} 您好:\n'
                           '已經停止您的車輛充電。\n'
                           f'此次充電度數為 {final["charged_energy"]:.4f} kWh，'
                           f'費用為 {final["charge_fee"]:.2f} 元。')
                send_line_message(line_uid, message)

    async def send_remote_start_transaction(self, account, connector_id):
        websocket = self.websocket
        msg = ''
        try:
            sql = my_sql.get_sql_of_query(target = ['*'], table = 'User', like = {'Account': account})
            sql_result = await my_sql.link_and_exec(sql)

            if len(sql_result)>0:
                id_tag = sql_result[0]['CardId']
                if self._msg_handler.should_keep_data_first == True: #決定是否在這裡塞入資料
                    self._waiting = {
                        'account': sql_result[0]['Account'],
                        'name': sql_result[0]['Name'],
                        'line_uid': sql_result[0]['LineUid'],
                        'balance': sql_result[0]['Balance'],
                        'id_tag': id_tag,
                        'pricing_rate': sql_result[0]['PricingRate']
                    }
                msg_id = get_b64_encoded(f'remoteStart-{get_utc_timestamp()}')
                msg = [2, msg_id, 'RemoteStartTransaction', {'idTag': id_tag, 'connectorId': connector_id}]
                await websocket.send_json(msg)
                self._sended_json = {msg_id: 'RemoteStartTransaction'}
                logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def send_remote_stop_transaction(self, connector_id):
        websocket = self.websocket
        msg = ''
        transaction_id = self.charger_info.transaction_info[f'c{connector_id}']['transaction_id']
        try:
            msg_id = get_b64_encoded(f'remoteStop-{get_utc_timestamp()}')
            msg = [2, msg_id, 'RemoteStopTransaction', {"transactionId": transaction_id}]
            await websocket.send_json(msg)
            self._sended_json = {msg_id: 'RemoteStopTransaction'}
            logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def set_power_limit(self, transaction_id: int, power_limit: float, unit: str = 'w', off_peak_charge: bool = False):
        connector_id = transaction_id%10
        msg = self._msg_handler.get_power_limit_payload(connector_id=connector_id, transaction_id=transaction_id, power_limit=power_limit, unit=unit, off_peak = False)
        # msg[1] = f'powerLimit-{get_utc_timestamp()}'
        try:
            self.current_transaction[transaction_id]['limit_req'] = power_limit
            await self.websocket.send_json(msg)
            self._sended_json = {msg[1] : 'SetChargingProfile'}
            self.current_transaction[transaction_id]['limit_now'] = power_limit
            logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def send_reset(self, set_type): #Hard, Soft
        msg: list = []
        try:
            msg_id = get_b64_encoded(f'setCharging-{get_utc_timestamp()}')
            msg = [2, msg_id, 'Reset', {"type": set_type}]
            await self.websocket.send_json(msg)
            self._sended_json = {msg_id : 'Reset'}
            logger.debug(f'To   CP: {self.charger_info.charger_id} >\t{msg}')
        except:
            pass
        return msg

    async def response_handler(self, recv: list):
        print(f'AWAIT SEND -> {self._sended_json},')
        # print(f'I got {recv} back')
        sended_function = recv[2]
        self._sended_json = {}

class Ocpp_v201:
    pass
